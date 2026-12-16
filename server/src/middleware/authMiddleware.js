import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * Authenticates incoming requests by verifying the Bearer JWT in the Authorization header
 * and loading the corresponding active user from MongoDB.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please provide a valid token.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication required. Please provide a valid token.', 401);
  }

  const decoded = verifyAccessToken(token);
  const user = await User.findById(decoded.sub);

  if (!user) {
    throw new AppError('Authenticated user no longer exists.', 401);
  }

  if (!user.isActive) {
    throw new AppError('User account is inactive.', 403);
  }

  req.user = user;
  req.auth = {
    userId: user._id.toString(),
    role: user.role,
  };

  next();
});
