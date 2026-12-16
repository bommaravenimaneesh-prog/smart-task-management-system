import http from 'node:http';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { initializeSocket } from './sockets/index.js';
import { assertJwtConfigured } from './utils/jwt.js';

const httpServer = http.createServer(app);
initializeSocket(httpServer);

httpServer.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `[Startup Error] Port ${env.port} is already in use. Choose another PORT in server/.env.`
    );
  } else {
    console.error(`[Server Error] ${error.message}`);
  }
  process.exit(1);
});

async function startServer() {
  try {
    if (env.nodeEnv === 'production') {
      assertJwtConfigured();
    }

    if (env.mongoUri) {
      await connectDatabase(env.mongoUri);
    } else if (env.nodeEnv === 'production') {
      throw new Error('MONGO_URI is required in production mode.');
    } else {
      console.warn(
        '[Startup] MONGO_URI is not configured in server/.env. Starting server without an active MongoDB connection.'
      );
    }

    httpServer.listen(env.port, () => {
      console.info(
        `[Server] Running in ${env.nodeEnv} mode on http://localhost:${env.port}`
      );
      console.info(
        `[Server] Health check available at http://localhost:${env.port}/api/health`
      );
    });
  } catch (error) {
    console.error(`[Startup Error] ${error.message}`);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.info(`[Server] Received ${signal}. Closing server gracefully...`);
  httpServer.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
