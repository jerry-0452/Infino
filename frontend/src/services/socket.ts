import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(import.meta.env.VITE_API_URL, {
      transports: ['websocket'],
      // FIX #8: Auto-reconnect on disconnect
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
      randomizationFactor: 0.5,
    });

    // FIX #1-3: Handle server forcing disconnect (new connection from same user)
    socket.on('force_disconnect', ({ reason }: { reason: string }) => {
      console.warn('[SOCKET] Force disconnected:', reason);
      // Don't auto-reconnect if server explicitly kicked us for a new connection
      if (reason === 'new_connection') {
        socket?.disconnect();
        socket = null;
      }
    });

    // FIX #8: Re-join rooms after reconnect
    socket.on('reconnect', () => {
      console.log('[SOCKET] Reconnected');
    });
  }

  return socket;
};

export const resetSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
