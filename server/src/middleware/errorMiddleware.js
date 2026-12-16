import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';

/**
 * Handles requests to undefined API routes.
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Centralized Express error-handling middleware.
 * Normalizes Mongoose, Zod, JWT, and operational AppError responses.
 */
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request payload.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const duplicateFields = Object.keys(err.keyPattern || {});
    message = duplicateFields.length
      ? `Duplicate value for field(s): ${duplicateFields.join(', ')}`
      : 'Duplicate resource conflict';
  } else if (err.name === 'ZodError') {
    statusCode = 400;
    message = 'Input validation failed';
    details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
    statusCode = 401;
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication token has expired';
  }

  const responsePayload = {
    status: `${statusCode}`.startsWith('4') ? 'fail' : 'error',
    message,
  };

  if (details) {
    responsePayload.errors = details;
  }

  if (env.nodeEnv === 'development' && statusCode >= 500) {
    responsePayload.stack = err.stack;
  }

  res.status(statusCode).json(responsePayload);
}
