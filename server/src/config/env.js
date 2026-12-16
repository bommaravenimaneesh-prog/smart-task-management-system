import dotenv from 'dotenv';

dotenv.config();

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/**
 * Centralized environment configuration.
 * Secrets such as MONGO_URI and JWT_SECRET are read strictly from process.env
 * and are never hardcoded.
 */
export const env = {
  port: parsePositiveInt(process.env.PORT, 5001),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI?.trim() || '',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 100),
};

/**
 * Validates that a MongoDB connection URI is present and uses a valid scheme.
 * Never returns or logs raw credentials on failure.
 */
export function validateMongoUri(uri = env.mongoUri) {
  if (!uri) {
    throw new Error('MONGO_URI environment variable is missing.');
  }
  const hasValidPrefix =
    uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://');
  if (!hasValidPrefix) {
    throw new Error('MONGO_URI must start with mongodb:// or mongodb+srv://.');
  }
  return uri;
}
