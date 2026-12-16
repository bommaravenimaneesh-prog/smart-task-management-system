import express from 'express';
import {
  apiRateLimiter,
  corsMiddleware,
  securityHeaders,
} from './middleware/securityMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import apiRoutes from './routes/index.js';

/**
 * Creates and configures the Express application instance without binding a port.
 * Separating app creation from server startup allows clean integration testing with Supertest.
 */
export function createApp() {
  const app = express();

  // Security headers and cross-origin configuration
  app.use(securityHeaders);
  app.use(corsMiddleware);

  // Request body parsing with payload size limits
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Rate limiting across API endpoints
  app.use('/api', apiRateLimiter);

  // API routes
  app.use('/api', apiRoutes);

  // Fallback 404 and centralized error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
