import { Router } from 'express';
import {
  list,
  markAllRead,
  markRead,
  remove,
  unreadCount,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  validateObjectId,
  validateQuery,
} from '../middleware/validateMiddleware.js';
import { notificationQuerySchema } from '../validators/notificationValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', validateQuery(notificationQuerySchema), list);
router.get('/unread-count', unreadCount);
router.patch('/read-all', markAllRead);
router.patch('/:id/read', validateObjectId('id'), markRead);
router.delete('/:id', validateObjectId('id'), remove);

export default router;
