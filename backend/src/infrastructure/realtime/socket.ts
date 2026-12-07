import { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import { env } from '../../config/env';
import { verifyAccessToken } from '../../common/utils/jwt';
import { prisma } from '../database/prisma';
import { logger } from '../../common/utils/logger';

let ioInstance: SocketServer | null = null;

export function initSocketServer(httpServer: HttpServer): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: {
      origin: env.APP_URL,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      const trackingToken = socket.handshake.auth?.trackingToken as string | undefined;

      if (token) {
        const payload = verifyAccessToken(token);
        const membership = await prisma.membership.findFirst({
          where: { userId: payload.sub, isActive: true },
        });
        if (!membership) {
          return next(new Error('No active restaurant membership'));
        }
        socket.data.restaurantId = membership.restaurantId;
        socket.data.userId = payload.sub;
        return next();
      }

      if (trackingToken) {
        const order = await prisma.order.findUnique({
          where: { trackingToken },
          select: { id: true, trackingToken: true },
        });
        if (!order) {
          return next(new Error('Invalid order tracking token'));
        }
        socket.data.trackingToken = order.trackingToken;
        return next();
      }

      return next(new Error('Authentication required for real-time updates'));
    } catch {
      return next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.data.restaurantId) {
      const room = `restaurant:${socket.data.restaurantId}`;
      socket.join(room);
      logger.info({ room, userId: socket.data.userId }, 'Staff socket joined restaurant room');
    } else if (socket.data.trackingToken) {
      const room = `order:${socket.data.trackingToken}`;
      socket.join(room);
      logger.info({ room }, 'Customer socket joined order room');
    }
  });

  ioInstance = io;
  return io;
}

export function emitRestaurantEvent(restaurantId: string, event: string, payload: unknown): void {
  ioInstance?.to(`restaurant:${restaurantId}`).emit(event, payload);
}

export function emitOrderEvent(trackingToken: string, event: string, payload: unknown): void {
  ioInstance?.to(`order:${trackingToken}`).emit(event, payload);
}
