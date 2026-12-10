import { Router } from 'express';
import authRoutes from './authRoutes.js';
import flightRoutes from './flightRoutes.js';
import aiRoutes from './aiRoutes.js';
import bookingRoutes from './bookingRoutes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/flights', flightRoutes);
router.use('/ai', aiRoutes);
router.use('/bookings', bookingRoutes);

export default router;
