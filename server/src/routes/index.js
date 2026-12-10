import { Router } from 'express';
import authRoutes from './authRoutes.js';
import flightRoutes from './flightRoutes.js';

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

export default router;
