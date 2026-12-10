import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { RecommendationLog } from '../models/RecommendationLog.js';
import { AirlineReliability } from '../models/AirlineReliability.js';
import {
  DEFAULT_AIRLINE_PROFILES,
  computeReliabilityScore,
} from './flightProvider/airlineDirectory.js';
import { AppError } from '../utils/AppError.js';

export async function getAdminOverview() {
  const [
    totalUsers,
    totalAdmins,
    bookingStats,
    totalRecommendations,
    mockRecommendations,
    topRoutes,
  ] = await Promise.all([
    User.countDocuments({}),
    User.countDocuments({ role: 'admin' }),
    Booking.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          revenue: { $sum: '$pricing.totalAmount' },
          aiBookings: {
            $sum: { $cond: ['$aiRecommendationMeta.wasAiRecommended', 1, 0] },
          },
        },
      },
    ]),
    RecommendationLog.countDocuments({}),
    RecommendationLog.countDocuments({ dataSource: 'mock' }),
    RecommendationLog.aggregate([
      {
        $group: {
          _id: { origin: '$origin', destination: '$destination' },
          searches: { $sum: 1 },
        },
      },
      { $sort: { searches: -1 } },
      { $limit: 5 },
    ]),
  ]);

  let confirmedCount = 0;
  let cancelledCount = 0;
  let totalRevenue = 0;
  let aiRecommendedBookings = 0;

  for (const row of bookingStats) {
    if (row._id === 'CONFIRMED') {
      confirmedCount = row.count;
      totalRevenue = Math.round(row.revenue * 100) / 100;
      aiRecommendedBookings += row.aiBookings;
    } else if (row._id === 'CANCELLED') {
      cancelledCount = row.count;
      aiRecommendedBookings += row.aiBookings;
    }
  }

  const totalBookings = confirmedCount + cancelledCount;

  return {
    users: {
      total: totalUsers,
      admins: totalAdmins,
    },
    bookings: {
      total: totalBookings,
      confirmed: confirmedCount,
      cancelled: cancelledCount,
      totalRevenue,
      aiRecommendedBookings,
      aiAdoptionRate: totalBookings
        ? Math.round((aiRecommendedBookings / totalBookings) * 1000) / 10
        : 0,
    },
    recommendations: {
      totalSearches: totalRecommendations,
      liveSearches: totalRecommendations - mockRecommendations,
      mockSearches: mockRecommendations,
      topRoutes: topRoutes.map((r) => ({
        origin: r._id.origin,
        destination: r._id.destination,
        searches: r.searches,
      })),
    },
  };
}

export async function listAllBookings({ status, search, page = 1, limit = 20 }) {
  const filter = {};
  if (status) {
    filter.status = status;
  }
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [
      { bookingReference: regex },
      { 'flightSnapshot.flightNumber': regex },
      { 'flightSnapshot.origin': regex },
      { 'flightSnapshot.destination': regex },
    ];
  }

  const skip = (page - 1) * limit;
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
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

export async function listAllUsers({ page = 1, limit = 20 }) {
  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments({}),
  ]);

  return {
    users: users.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function listRecommendationLogs({ page = 1, limit = 20 }) {
  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    RecommendationLog.find({})
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    RecommendationLog.countDocuments({}),
  ]);

  return {
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function listAirlinesWithReliability() {
  const dbOverrides = await AirlineReliability.find({}).lean();
  const byCode = new Map();

  for (const [code, profile] of Object.entries(DEFAULT_AIRLINE_PROFILES)) {
    byCode.set(code, {
      carrierCode: code,
      airlineName: profile.airlineName,
      onTimePerformance: profile.onTimePerformance,
      cancellationRate: profile.cancellationRate,
      customerRating: profile.customerRating,
      reliabilityScore: computeReliabilityScore(profile),
      source: 'default_profile',
    });
  }

  for (const rec of dbOverrides) {
    byCode.set(rec.carrierCode, {
      carrierCode: rec.carrierCode,
      airlineName: rec.airlineName,
      onTimePerformance: rec.onTimePerformance,
      cancellationRate: rec.cancellationRate,
      customerRating: rec.customerRating,
      reliabilityScore: computeReliabilityScore(rec),
      source: 'database',
      updatedAt: rec.updatedAt,
    });
  }

  return [...byCode.values()].sort((a, b) => b.reliabilityScore - a.reliabilityScore);
}

export async function upsertAirlineReliability(carrierCode, payload) {
  const record = await AirlineReliability.findOneAndUpdate(
    { carrierCode: carrierCode.toUpperCase() },
    {
      carrierCode: carrierCode.toUpperCase(),
      ...payload,
    },
    { upsert: true, new: true, runValidators: true }
  ).lean();

  return {
    ...record,
    reliabilityScore: computeReliabilityScore(record),
    source: 'database',
  };
}

export async function deleteAirlineReliabilityOverride(carrierCode) {
  const deleted = await AirlineReliability.findOneAndDelete({
    carrierCode: carrierCode.toUpperCase(),
  });
  if (!deleted) {
    throw new AppError(
      `No database override found for airline ${carrierCode.toUpperCase()}`,
      404,
      'AIRLINE_OVERRIDE_NOT_FOUND'
    );
  }
  return { carrierCode: carrierCode.toUpperCase(), removed: true };
}
