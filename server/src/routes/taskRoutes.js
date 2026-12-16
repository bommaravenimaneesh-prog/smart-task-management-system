import { Router } from 'express';
import {
  create as createComment,
  listByTask as listComments,
} from '../controllers/commentController.js';
import {
  create,
  getOne,
  list,
  remove,
  update,
} from '../controllers/taskController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
  validateQuery,
} from '../middleware/validateMiddleware.js';
import {
  createCommentSchema,
  paginationQuerySchema,
} from '../validators/commentValidator.js';
import {
  createTaskSchema,
  taskFilterQuerySchema,
  updateTaskAssigneeSchema,
  updateTaskDeadlineSchema,
  updateTaskPositionSchema,
  updateTaskPrioritySchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from '../validators/taskValidator.js';

const router = Router();

router.use(authenticate);

router.post('/', validateBody(createTaskSchema), create);
router.get('/', validateQuery(taskFilterQuerySchema), list);

router.get('/:id', validateObjectId('id'), getOne);
router.patch('/:id', validateObjectId('id'), validateBody(updateTaskSchema), update);
router.delete('/:id', validateObjectId('id'), remove);

// Focused task workflow endpoints
router.patch(
  '/:id/assign',
  validateObjectId('id'),
  validateBody(updateTaskAssigneeSchema),
  update
);
router.patch(
  '/:id/priority',
  validateObjectId('id'),
  validateBody(updateTaskPrioritySchema),
  update
);
router.patch(
  '/:id/status',
  validateObjectId('id'),
  validateBody(updateTaskStatusSchema),
  update
);
router.patch(
  '/:id/deadline',
  validateObjectId('id'),
  validateBody(updateTaskDeadlineSchema),
  update
);
router.patch(
  '/:id/position',
  validateObjectId('id'),
  validateBody(updateTaskPositionSchema),
  update
);

// Task comments
router.post(
  '/:id/comments',
  validateObjectId('id'),
  validateBody(createCommentSchema),
  createComment
);
router.get(
  '/:id/comments',
  validateObjectId('id'),
  validateQuery(paginationQuerySchema),
  listComments
);

export default router;
