import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getAdminOverview,
  listAllBookings,
  listAllUsers,
  listRecommendationLogs,
  listAirlinesWithReliability,
  upsertAirlineReliability,
  deleteAirlineReliabilityOverride,
} from '../services/adminService.js';
import { cancelBooking } from '../services/bookingService.js';

export const getOverviewHandler = asyncHandler(async (_req, res) => {
  const overview = await getAdminOverview();
  res.status(200).json({ success: true, data: overview });
});

export const listAdminBookingsHandler = asyncHandler(async (req, res) => {
  const result = await listAllBookings(req.query);
  res.status(200).json({ success: true, data: result });
});

export const adminCancelBookingHandler = asyncHandler(async (req, res) => {
  const booking = await cancelBooking(
    req.params.id,
    req.user._id,
    req.user.role,
    req.body.reason || 'Cancelled by administrator'
  );
  res.status(200).json({ success: true, data: { booking } });
});

export const listAdminUsersHandler = asyncHandler(async (req, res) => {
  const result = await listAllUsers(req.query);
  res.status(200).json({ success: true, data: result });
});

export const listRecommendationsHandler = asyncHandler(async (req, res) => {
  const result = await listRecommendationLogs(req.query);
  res.status(200).json({ success: true, data: result });
});

export const listAirlinesHandler = asyncHandler(async (_req, res) => {
  const airlines = await listAirlinesWithReliability();
  res.status(200).json({ success: true, data: { airlines } });
});

export const upsertAirlineHandler = asyncHandler(async (req, res) => {
  const airline = await upsertAirlineReliability(req.params.carrierCode, req.body);
  res.status(200).json({ success: true, data: { airline } });
});

export const deleteAirlineHandler = asyncHandler(async (req, res) => {
  const result = await deleteAirlineReliabilityOverride(req.params.carrierCode);
  res.status(200).json({ success: true, data: result });
});
