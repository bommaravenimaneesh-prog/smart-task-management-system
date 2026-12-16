import { Router } from 'express';
import { remove, update } from '../controllers/commentController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
} from '../middleware/validateMiddleware.js';
import { updateCommentSchema } from '../validators/commentValidator.js';

const router = Router();

router.use(authenticate);

router.patch('/:id', validateObjectId('id'), validateBody(updateCommentSchema), update);
router.delete('/:id', validateObjectId('id'), remove);

export default router;
