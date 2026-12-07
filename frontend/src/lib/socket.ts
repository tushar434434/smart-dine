import { io, Socket } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:4000';

export function createStaffSocket(accessToken: string): Socket {
  return io(SOCKET_URL, {
    auth: { token: accessToken },
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1000,
  });
}

export function createCustomerOrderSocket(trackingToken: string): Socket {
  return io(SOCKET_URL, {
    auth: { trackingToken },
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1000,
  });
}
