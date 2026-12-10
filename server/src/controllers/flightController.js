import { asyncHandler } from '../utils/asyncHandler.js';
import { searchFlights, searchAirports } from '../services/flightProvider/flightSearchService.js';

export const searchFlightsHandler = asyncHandler(async (req, res) => {
  const result = await searchFlights(req.query);
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const searchAirportsHandler = asyncHandler(async (req, res) => {
  const airports = searchAirports(req.query.q);
  res.status(200).json({
    success: true,
    data: { airports },
  });
});
