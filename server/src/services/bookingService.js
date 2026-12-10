import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { SeatReservation } from '../models/SeatReservation.js';
import { AppError } from '../utils/AppError.js';
import { buildCabinLayout, deriveFlightKey } from './seatMapService.js';

function generatePnr() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

async function createUniqueBookingReference() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const ref = generatePnr();
    const exists = await Booking.exists({ bookingReference: ref });
    if (!exists) return ref;
  }
  return `AF${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function roundMoney(amount) {
  return Math.round(amount * 100) / 100;
}

function computeCancellationRefund(booking) {
  const totalPaid = Number(booking.pricing?.totalAmount || 0);
  const rules = booking.flightSnapshot?.fareRules || {};

  if (rules.refundable) {
    const penalty = Number(rules.cancellationPenalty || 0);
    return roundMoney(Math.max(0, totalPaid - penalty));
  }
  if (rules.changeable) {
    const penalty = typeof rules.cancellationPenalty === 'number' ? rules.cancellationPenalty : totalPaid * 0.25;
    return roundMoney(Math.max(0, totalPaid - penalty));
  }
  // Standard non-refundable cancellation returns taxes/50% credit minus penalty
  return roundMoney(totalPaid * 0.5);
}

export async function createBooking({ userId, flight, passengers, aiRecommendationMeta }) {
  const flightKey = deriveFlightKey(flight);
  const cabinClass = flight.cabinClass || 'ECONOMY';
  const layout = buildCabinLayout(cabinClass);

  // Validate seats exist in layout & are unique across passengers
  const requestedSeats = passengers.map((p) => p.seatNumber.toUpperCase());
  const uniqueSeats = new Set(requestedSeats);
  if (uniqueSeats.size !== requestedSeats.length) {
    throw new AppError('Each passenger must select a distinct seat', 400, 'DUPLICATE_SEAT_SELECTION');
  }

  const enrichedPassengers = passengers.map((p) => {
    const seatCode = p.seatNumber.toUpperCase();
    const seatMeta = layout.seatIndex.get(seatCode);
    if (!seatMeta) {
      throw new AppError(`Seat ${seatCode} is not valid for cabin ${cabinClass}`, 400, 'INVALID_SEAT');
    }
    return {
      ...p,
      seatNumber: seatCode,
      seatFee: seatMeta.fee,
    };
  });

  const baseFarePerPassenger = Number(flight.price?.total || 0);
  const seatFeesTotal = enrichedPassengers.reduce((sum, p) => sum + p.seatFee, 0);
  const subtotal = baseFarePerPassenger * enrichedPassengers.length;
  const taxesAndFees = roundMoney(subtotal * 0.08);
  const totalAmount = roundMoney(subtotal + seatFeesTotal + taxesAndFees);

  const bookingId = new mongoose.Types.ObjectId();
  const bookingReference = await createUniqueBookingReference();

  // Atomically reserve seats using unique index on { flightKey, seatNumber }
  const seatDocs = requestedSeats.map((seatNumber) => ({
    flightKey,
    seatNumber,
    bookingId,
    userId,
  }));

  try {
    await SeatReservation.insertMany(seatDocs, { ordered: true });
  } catch (err) {
    // Roll back any seats inserted before conflict in multi-seat booking
    await SeatReservation.deleteMany({ bookingId });
    if (err.code === 11000) {
      throw new AppError(
        'One or more selected seats have already been booked on this flight',
        409,
        'SEAT_ALREADY_BOOKED'
      );
    }
    throw err;
  }

  try {
    const booking = await Booking.create({
      _id: bookingId,
      bookingReference,
      userId,
      flightKey,
      flightSnapshot: {
        id: flight.id,
        airlineCode: flight.airlineCode,
        airlineName: flight.airlineName,
        flightNumber: flight.flightNumber,
        origin: flight.origin,
        destination: flight.destination,
        departureTime: flight.departureTime,
        arrivalTime: flight.arrivalTime,
        totalDurationMinutes: flight.totalDurationMinutes,
        stops: flight.stops,
        layovers: flight.layovers || [],
        segments: flight.segments || [],
        baggage: flight.baggage || {},
        fareRules: flight.fareRules || {},
        cabinClass,
        dataSource: flight.dataSource,
        isMock: Boolean(flight.isMock),
      },
      passengers: enrichedPassengers,
      selectedSeats: requestedSeats,
      pricing: {
        baseFarePerPassenger,
        seatFeesTotal,
        taxesAndFees,
        totalAmount,
        currency: flight.price?.currency || 'USD',
      },
      aiRecommendationMeta: aiRecommendationMeta || {
        wasAiRecommended: false,
        rank: null,
        overallScore: null,
      },
      status: 'CONFIRMED',
    });

    return booking;
  } catch (err) {
    await SeatReservation.deleteMany({ bookingId });
    throw err;
  }
}

export async function getUserBookings(userId, { status, page = 1, limit = 20 } = {}) {
  const filter = { userId };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [bookings, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Booking.countDocuments(filter),
  ]);

  return {
    bookings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getBookingById(bookingId, requesterId, requesterRole) {
  const booking = await Booking.findById(bookingId).lean();
  if (!booking) {
    throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  }

  if (requesterRole !== 'admin' && booking.userId.toString() !== requesterId.toString()) {
    throw new AppError('You are not authorized to view this booking', 403, 'FORBIDDEN');
  }

  return booking;
}

export async function cancelBooking(bookingId, requesterId, requesterRole, reason = '') {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  }

  if (requesterRole !== 'admin' && booking.userId.toString() !== requesterId.toString()) {
    throw new AppError('You are not authorized to cancel this booking', 403, 'FORBIDDEN');
  }

  if (booking.status === 'CANCELLED') {
    throw new AppError('This booking has already been cancelled', 400, 'ALREADY_CANCELLED');
  }

  const refundAmount = computeCancellationRefund(booking);
  booking.status = 'CANCELLED';
  booking.cancellation = {
    cancelledAt: new Date(),
    reason: reason || 'Cancelled by passenger',
    refundAmount,
  };
  await booking.save();

  // Release reserved seats immediately
  await SeatReservation.deleteMany({ bookingId: booking._id });

  return booking;
}
