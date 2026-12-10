import { asyncHandler } from '../utils/asyncHandler.js';
import { recommendFlights } from '../services/ai/recommendationAgent.js';

export const recommendFlightsHandler = asyncHandler(async (req, res) => {
  const result = await recommendFlights({
    ...req.body,
    user: req.user || null,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});
