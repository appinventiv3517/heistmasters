import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@heist/shared';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

const url = (import.meta.env.VITE_SERVER_URL as string | undefined) || undefined;

/** Single shared Socket.IO connection. Same-origin by default (Vite proxies /socket.io in dev). */
export const socket: GameSocket = io(url ?? '', {
  autoConnect: false,
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionDelay: 500,
  reconnectionDelayMax: 4000,
  timeout: 8000,
});

export function emitAck<T>(fn: (cb: (r: T) => void) => void, timeoutMs = 6000): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('The server did not respond in time.')), timeoutMs);
    fn((r) => {
      clearTimeout(t);
      resolve(r);
    });
  });
}
