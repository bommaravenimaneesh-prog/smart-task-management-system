import AppError from '../utils/AppError.js';

/**
 * Restricts route access to users possessing one of the permitted roles.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('Access denied. Insufficient permissions for this resource.', 403)
      );
    }

    return next();
  };
}

/**
 * Ensures a user can only access or modify their own user record unless they are an Admin.
 */
export function authorizeSelfOrAdmin(paramName = 'id') {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    const targetId = req.params[paramName];
    const isAdmin = req.user.role === 'admin';
    const isSelf = req.user._id.toString() === targetId;

    if (!isAdmin && !isSelf) {
      return next(
        new AppError('Access denied. You cannot access another user’s private data.', 403)
      );
    }

    return next();
  };
}
