import cors from 'cors';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from '../config/env.js';

/**
 * Configures HTTP security headers using Helmet.
 */
export const securityHeaders = helmet();

/**
 * Configures CORS to allow requests only from the configured frontend origin.
 */
export const corsMiddleware = cors({
  origin: env.clientUrl,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
});

/**
 * Applies API rate limiting to protect against brute-force and abuse.
 */
export const apiRateLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: {
    status: 'fail',
    message: 'Too many requests from this IP, please try again later.',
  },
});

/**
 * Stricter rate limiter for authentication endpoints (login/register) to deter brute force.
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: {
    status: 'fail',
    message: 'Too many authentication attempts. Please try again later.',
  },
});
