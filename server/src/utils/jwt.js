import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import AppError from './AppError.js';

const MIN_SECRET_LENGTH = 16;

function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim() || env.jwtSecret;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new AppError(
      'Server authentication is not properly configured.',
      500
    );
  }
  return secret;
}

export function assertJwtConfigured() {
  return getJwtSecret();
}

/**
 * Signs a short-to-medium-lived JWT access token containing only user ID and role.
 */
export function signAccessToken(user) {
  const secret = getJwtSecret();
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim() || env.jwtExpiresIn;

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    secret,
    {
      expiresIn,
      issuer: 'smart-task-management-api',
    }
  );
}

/**
 * Verifies a JWT access token and returns its decoded payload.
 */
export function verifyAccessToken(token) {
  const secret = getJwtSecret();
  return jwt.verify(token, secret, {
    issuer: 'smart-task-management-api',
  });
}
