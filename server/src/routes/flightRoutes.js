import { Router } from 'express';
import { searchFlightsHandler, searchAirportsHandler } from '../controllers/flightController.js';
import { validate } from '../middleware/validate.js';
import {
  searchFlightsQuerySchema,
  airportSearchQuerySchema,
} from '../validators/flightValidators.js';

const router = Router();

router.get('/search', validate({ query: searchFlightsQuerySchema }), searchFlightsHandler);
router.get('/airports', validate({ query: airportSearchQuerySchema }), searchAirportsHandler);

export default router;
