import { Router } from 'express';
import {
  addMember,
  create,
  getOne,
  list,
  listActivity,
  remove,
  removeMember,
  update,
  updateMemberRole,
} from '../controllers/projectController.js';
import { create as createProjectTask } from '../controllers/taskController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  validateBody,
  validateObjectId,
  validateQuery,
} from '../middleware/validateMiddleware.js';
import { paginationQuerySchema } from '../validators/commentValidator.js';
import {
  addMemberSchema,
  createProjectSchema,
  projectFilterQuerySchema,
  updateMemberRoleSchema,
  updateProjectSchema,
} from '../validators/projectValidator.js';
import { createTaskSchema } from '../validators/taskValidator.js';

const router = Router();

router.use(authenticate);

router.post('/', validateBody(createProjectSchema), create);
router.get('/', validateQuery(projectFilterQuerySchema), list);

router.get('/:id', validateObjectId('id'), getOne);
router.patch('/:id', validateObjectId('id'), validateBody(updateProjectSchema), update);
router.delete('/:id', validateObjectId('id'), remove);

// Project member management
router.post(
  '/:id/members',
  validateObjectId('id'),
  validateBody(addMemberSchema),
  addMember
);
router.delete(
  '/:id/members/:memberId',
  validateObjectId('id', 'memberId'),
  removeMember
);
router.patch(
  '/:id/members/:memberId/role',
  validateObjectId('id', 'memberId'),
  validateBody(updateMemberRoleSchema),
  updateMemberRole
);

// Project-scoped activity logs & task creation
router.get(
  '/:id/activity',
  validateObjectId('id'),
  validateQuery(paginationQuerySchema),
  listActivity
);
router.post(
  '/:projectId/tasks',
  validateObjectId('projectId'),
  validateBody(createTaskSchema),
  createProjectTask
);

export default router;
