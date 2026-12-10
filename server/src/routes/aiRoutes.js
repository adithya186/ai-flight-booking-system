import { Router } from 'express';
import { recommendFlightsHandler } from '../controllers/aiController.js';
import { optionalAuthenticate } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { recommendBodySchema } from '../validators/aiValidators.js';

const router = Router();

router.post(
  '/recommend',
  optionalAuthenticate,
  validate({ body: recommendBodySchema }),
  recommendFlightsHandler
);

export default router;
