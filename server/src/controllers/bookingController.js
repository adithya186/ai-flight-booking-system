import { asyncHandler } from '../utils/asyncHandler.js';
import { getSeatMapForFlight } from '../services/seatMapService.js';
import {
  createBooking,
  getUserBookings,
  getBookingById,
  cancelBooking,
} from '../services/bookingService.js';

export const getSeatMapHandler = asyncHandler(async (req, res) => {
  const seatMap = await getSeatMapForFlight(req.query.flightKey, req.query.cabinClass);
  res.status(200).json({
    success: true,
    data: seatMap,
  });
});

export const createBookingHandler = asyncHandler(async (req, res) => {
  const booking = await createBooking({
    userId: req.user._id,
    flight: req.body.flight,
    passengers: req.body.passengers,
    aiRecommendationMeta: req.body.aiRecommendationMeta,
  });

  res.status(201).json({
    success: true,
    data: { booking },
  });
});

export const listMyBookingsHandler = asyncHandler(async (req, res) => {
  const result = await getUserBookings(req.user._id, req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getBookingHandler = asyncHandler(async (req, res) => {
  const booking = await getBookingById(req.params.id, req.user._id, req.user.role);
  res.status(200).json({
    success: true,
    data: { booking },
  });
});

export const cancelBookingHandler = asyncHandler(async (req, res) => {
  const booking = await cancelBooking(
    req.params.id,
    req.user._id,
    req.user.role,
    req.body.reason
  );
  res.status(200).json({
    success: true,
    data: { booking },
  });
});
