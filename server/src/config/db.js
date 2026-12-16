import mongoose from 'mongoose';
import { env, validateMongoUri } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    if (env.nodeEnv !== 'test') {
      console.info('[MongoDB] Connected to database successfully.');
    }
  });

  mongoose.connection.on('error', (error) => {
    console.error(`[MongoDB] Connection error: ${error.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    if (env.nodeEnv !== 'test') {
      console.warn('[MongoDB] Disconnected from database.');
    }
  });
}

/**
 * Establishes a Mongoose connection to MongoDB Atlas (or an injected test URI).
 */
export async function connectDatabase(uri = env.mongoUri) {
  const validatedUri = validateMongoUri(uri);
  registerConnectionListeners();

  try {
    await mongoose.connect(validatedUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return mongoose.connection;
  } catch (error) {
    throw new Error(`Database connection failed: ${error.message}`);
  }
}

/**
 * Cleanly closes the active Mongoose connection.
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Returns a sanitized snapshot of the current Mongoose connection state.
 */
export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    readyState,
    status: READY_STATE_LABELS[readyState] || 'unknown',
    name: readyState === 1 ? mongoose.connection.name : null,
  };
}
