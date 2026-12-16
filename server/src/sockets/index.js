import { Server } from 'socket.io';
import { env } from '../config/env.js';
import User from '../models/User.js';
import { verifyAccessToken } from '../utils/jwt.js';

let ioInstance = null;

export function getUserRoom(userId) {
  return `user:${userId.toString()}`;
}

/**
 * Initializes Socket.IO with strict JWT handshake authentication.
 * Each authenticated socket is joined exclusively to its own private user room.
 */
export function initializeSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const authToken = socket.handshake.auth?.token;
      const headerAuth = socket.handshake.headers?.authorization;
      const bearerToken =
        headerAuth && headerAuth.startsWith('Bearer ')
          ? headerAuth.slice(7).trim()
          : null;

      const rawToken = (authToken || bearerToken || '').replace(/^Bearer\s+/i, '').trim();
      if (!rawToken) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyAccessToken(rawToken);
      const user = await User.findById(decoded.sub);

      if (!user || !user.isActive) {
        return next(new Error('Invalid or inactive user'));
      }

      socket.user = {
        userId: user._id.toString(),
        role: user.role,
        name: user.name,
      };

      return next();
    } catch {
      return next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const privateRoom = getUserRoom(socket.user.userId);
    socket.join(privateRoom);

    if (env.nodeEnv !== 'test') {
      console.info(`[Socket.IO] Authenticated user ${socket.user.userId} connected (${socket.id})`);
    }

    socket.emit('socket:ready', { userId: socket.user.userId });

    socket.on('disconnect', () => {
      if (env.nodeEnv !== 'test') {
        console.info(`[Socket.IO] Client disconnected: ${socket.id}`);
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getSocketInstance() {
  return ioInstance;
}

/**
 * Emits an event strictly to a single authenticated user's private room.
 */
export function emitToUser(userId, eventName, payload) {
  if (!ioInstance || !userId) return;
  ioInstance.to(getUserRoom(userId)).emit(eventName, payload);
}
