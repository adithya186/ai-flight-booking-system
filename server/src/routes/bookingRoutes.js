import { Router } from 'express';
import { authenticate } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  getSeatMapHandler,
  createBookingHandler,
  listMyBookingsHandler,
  getBookingHandler,
  cancelBookingHandler,
} from '../controllers/bookingController.js';
import {
  seatMapQuerySchema,
  createBookingSchema,
  listBookingsQuerySchema,
  bookingIdParamsSchema,
  cancelBookingBodySchema,
} from '../validators/bookingValidators.js';

const router = Router();

router.get('/seats', validate({ query: seatMapQuerySchema }), getSeatMapHandler);

router.use(authenticate);

router.post('/', validate({ body: createBookingSchema }), createBookingHandler);
router.get('/', validate({ query: listBookingsQuerySchema }), listMyBookingsHandler);
router.get('/:id', validate({ params: bookingIdParamsSchema }), getBookingHandler);
router.patch(
  '/:id/cancel',
  validate({ params: bookingIdParamsSchema, body: cancelBookingBodySchema }),
  cancelBookingHandler
);

export default router;
