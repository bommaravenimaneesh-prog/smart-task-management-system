import { getDatabaseStatus } from '../config/db.js';
import { env } from '../config/env.js';

/**
 * GET /api/health
 * Returns API uptime, runtime environment, and live Mongoose connection status.
 */
export function getHealth(_req, res) {
  res.status(200).json({
    status: 'ok',
    service: 'smart-task-management-api',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    database: getDatabaseStatus(),
  });
}
