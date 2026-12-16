import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

/**
 * Validates req.body against a Zod schema and strips/rejects unexpected fields.
 * Forwards ZodError directly to the centralized error handler.
 */
export function validateBody(schema) {
  return async (req, _res, next) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Validates req.query against a Zod schema and stores parsed values on req.validatedQuery
 * (avoids mutating Express 5's read-only req.query getter).
 */
export function validateQuery(schema) {
  return async (req, _res, next) => {
    try {
      req.validatedQuery = await schema.parseAsync(req.query);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Ensures specified route parameters are valid MongoDB ObjectIds before hitting controllers.
 */
export function validateObjectId(...paramNames) {
  return (req, _res, next) => {
    for (const paramName of paramNames) {
      const value = req.params[paramName];
      if (!mongoose.Types.ObjectId.isValid(value)) {
        return next(new AppError(`Invalid ${paramName} format.`, 400));
      }
    }
    return next();
  };
}
