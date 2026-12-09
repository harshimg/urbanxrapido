import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import { ClientEvents } from '@uxr/shared/types';
import { corsOrigin } from '../config';
import { verifyToken } from '../auth/jwt';
import { onNotify } from './bus';
import { updateProviderLocation } from '../routes/provider';

/**
 * Socket.io transport. Each authenticated socket joins `user:<id>`; the notification bus
 * fans events out to those rooms. Connect with: io(URL, { auth: { token } }).
 */
export function attachRealtime(httpServer: HttpServer) {
  const io = new Server(httpServer, { cors: { origin: corsOrigin } });

  io.use((socket, next) => {
    try {
      socket.data.user = verifyToken(String(socket.handshake.auth?.token ?? ''));
      next();
    } catch {
      next(new Error('unauthenticated'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as { id: string; role: string };
    socket.join(`user:${user.id}`);

    if (user.role === 'provider') {
      const loc = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
      socket.on(ClientEvents.ProviderLocation, async (raw: unknown) => {
        const parsed = loc.safeParse(raw);
        if (!parsed.success) return;
        try {
          await updateProviderLocation(user.id, parsed.data.lat, parsed.data.lng);
        } catch (err) {
          console.error('[socket] location update failed', err);
        }
      });
    }
  });

  const off = onNotify(({ userId, event, payload }) => io.to(`user:${userId}`).emit(event, payload));
  return {
    io,
    close: () => {
      off();
      io.close();
    },
  };
}
