import { Router } from 'express';
import {
  changeUserRole,
  getMe,
  getUser,
  getUsers,
  updateMe,
  updateMyPassword,
} from '../controllers/userController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import {
  authorizeRoles,
  authorizeSelfOrAdmin,
} from '../middleware/roleMiddleware.js';
import { validateBody, validateObjectId } from '../middleware/validateMiddleware.js';
import {
  changePasswordSchema,
  updateProfileSchema,
  updateUserRoleSchema,
} from '../validators/userValidator.js';

const router = Router();

// All user endpoints require a valid JWT
router.use(authenticate);

// Current authenticated user profile endpoints
router.get('/me', getMe);
router.patch('/me', validateBody(updateProfileSchema), updateMe);
router.patch('/me/password', validateBody(changePasswordSchema), updateMyPassword);

// Role-protected & ownership-protected user management endpoints
router.get('/', authorizeRoles('admin', 'manager'), getUsers);
router.get('/:id', validateObjectId('id'), authorizeSelfOrAdmin('id'), getUser);
router.patch(
  '/:id/role',
  validateObjectId('id'),
  authorizeRoles('admin'),
  validateBody(updateUserRoleSchema),
  changeUserRole
);

export default router;
