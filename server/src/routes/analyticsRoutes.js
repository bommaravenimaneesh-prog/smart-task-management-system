import { Router } from 'express';
import { overview } from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { validateQuery } from '../middleware/validateMiddleware.js';
import { analyticsFilterQuerySchema } from '../validators/analyticsValidator.js';

const router = Router();

router.use(authenticate);

router.get('/overview', validateQuery(analyticsFilterQuerySchema), overview);

export default router;
