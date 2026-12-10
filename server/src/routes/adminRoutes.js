import { Router } from 'express';
import { authenticate, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  getOverviewHandler,
  listAdminBookingsHandler,
  adminCancelBookingHandler,
  listAdminUsersHandler,
  listRecommendationsHandler,
  listAirlinesHandler,
  upsertAirlineHandler,
  deleteAirlineHandler,
} from '../controllers/adminController.js';
import {
  adminBookingsQuerySchema,
  adminPaginationQuerySchema,
  carrierCodeParamsSchema,
  upsertAirlineSchema,
} from '../validators/adminValidators.js';
import {
  bookingIdParamsSchema,
  cancelBookingBodySchema,
} from '../validators/bookingValidators.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/overview', getOverviewHandler);
router.get('/bookings', validate({ query: adminBookingsQuerySchema }), listAdminBookingsHandler);
router.patch(
  '/bookings/:id/cancel',
  validate({ params: bookingIdParamsSchema, body: cancelBookingBodySchema }),
  adminCancelBookingHandler
);
router.get('/users', validate({ query: adminPaginationQuerySchema }), listAdminUsersHandler);
router.get(
  '/recommendations',
  validate({ query: adminPaginationQuerySchema }),
  listRecommendationsHandler
);
router.get('/airlines', listAirlinesHandler);
router.put(
  '/airlines/:carrierCode',
  validate({ params: carrierCodeParamsSchema, body: upsertAirlineSchema }),
  upsertAirlineHandler
);
router.delete(
  '/airlines/:carrierCode',
  validate({ params: carrierCodeParamsSchema }),
  deleteAirlineHandler
);

export default router;
