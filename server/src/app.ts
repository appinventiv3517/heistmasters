import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@heist/shared';
import { config } from './config';
import { registerSocketHandlers } from './networking/socketHandlers';
import { RoomManager, type RoomIO } from './rooms/RoomManager';
import { ProfileStore } from './systems/profiles';

export interface AppOptions {
  prepSeconds?: number;
  dataDir?: string | null;
  serveClient?: boolean;
}

/** Builds the HTTP + Socket.IO server. Separated from index.ts so tests can spin it up on a random port. */
export function createGameServer(opts: AppOptions = {}) {
  const app = express();
  const origins = config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((s) => s.trim());
  app.use(cors({ origin: origins }));
  app.disable('x-powered-by');

  const server = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: { origin: origins },
    pingInterval: 10_000,
    pingTimeout: 20_000,
    maxHttpBufferSize: 32 * 1024,
  });

  const roomIO: RoomIO = {
    toRoom: (ch, ev, ...args) => io.to(ch).emit(ev, ...args),
    toSocket: (id, ev, ...args) => io.to(id).emit(ev, ...args),
    joinChannel: (id, ch) => io.sockets.sockets.get(id)?.join(ch),
    leaveChannel: (id, ch) => io.sockets.sockets.get(id)?.leave(ch),
  };

  const profiles = new ProfileStore(opts.dataDir === undefined ? (config.persistStats ? config.dataDir : null) : opts.dataDir);
  const rooms = new RoomManager(roomIO, {
    prepSeconds: opts.prepSeconds ?? config.prepSeconds,
    onMatchEnd: (room, results) => {
      // Stats and the leaderboard only count heists between real people.
      if (results.rankings.filter((r) => !r.bot).length < 2) return;
      const profileOf = new Map<string, string>();
      for (const m of room.members.values()) if (!m.bot) profileOf.set(m.id, m.profileId);
      profiles.record(results, (id) => profileOf.get(id));
    },
  });
  const sockets = registerSocketHandlers(io, rooms, profiles);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, online: sockets.onlineCount(), ...rooms.stats() });
  });
  app.get('/api/leaderboard', (_req, res) => {
    res.json(profiles.leaderboard());
  });

  if (opts.serveClient !== false && fs.existsSync(path.join(config.clientDist, 'index.html'))) {
    app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(config.clientDist, 'index.html')));
  }

  return { app, server, io, rooms, profiles };
}
