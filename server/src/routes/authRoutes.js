import { Router } from 'express';
import { login, register } from '../controllers/authController.js';
import { authRateLimiter } from '../middleware/securityMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { loginSchema, registerSchema } from '../validators/authValidator.js';

const router = Router();

router.post('/register', authRateLimiter, validateBody(registerSchema), register);
router.post('/login', authRateLimiter, validateBody(loginSchema), login);

export default router;
