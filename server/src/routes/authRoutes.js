import { Router } from 'express';
import { register, login, getMe, updatePreferences } from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  registerSchema,
  loginSchema,
  updatePreferencesSchema,
} from '../validators/authValidators.js';

const router = Router();

router.post('/register', validate({ body: registerSchema }), register);
router.post('/login', validate({ body: loginSchema }), login);
router.get('/me', authenticate, getMe);
router.patch('/preferences', authenticate, validate({ body: updatePreferencesSchema }), updatePreferences);

export default router;
