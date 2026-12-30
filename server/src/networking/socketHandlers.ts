import type { Server, Socket } from 'socket.io';
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  CLASS_IDS,
  sanitizeName,
  type Avatar,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@heist/shared';
import type { RoomManager, SessionInfo } from '../rooms/RoomManager';
import { JOIN_ERROR_TEXT } from '../rooms/RoomManager';
import type { ProfileStore } from '../systems/profiles';
import { isUuidLike } from '../utils/ids';
import { log } from '../utils/logger';
import { SocketRateLimiter, type RateCategory } from './rateLimiter';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;
type Sock = Socket<ClientToServerEvents, ServerToClientEvents>;

interface SocketData {
  session: SessionInfo | null;
  limiter: SocketRateLimiter;
}

function sanitizeAvatar(a: unknown): Avatar {
  const o = (a ?? {}) as Partial<Avatar>;
  const emoji = Number.isInteger(o.emoji) && o.emoji! >= 0 && o.emoji! < AVATAR_EMOJIS.length ? o.emoji! : 0;
  const color = Number.isInteger(o.color) && o.color! >= 0 && o.color! < AVATAR_COLORS.length ? o.color! : 0;
  return { emoji, color };
}

const isFn = (f: unknown): f is (...a: unknown[]) => void => typeof f === 'function';

export function registerSocketHandlers(io: IO, rooms: RoomManager, profiles: ProfileStore) {
  /** sessionId → socket id currently owning that session */
  const owners = new Map<string, string>();
  let onlineTimer: NodeJS.Timeout | null = null;
  const broadcastOnline = () => {
    if (onlineTimer) return;
    onlineTimer = setTimeout(() => {
      onlineTimer = null;
      io.emit('meta:online', { count: owners.size });
    }, 500);
  };

  io.on('connection', (socket: Sock) => {
    const data: SocketData = { session: null, limiter: new SocketRateLimiter() };

    const guard = (cat: RateCategory): SessionInfo | null => {
      if (!data.limiter.allow(cat)) {
        if (data.limiter.violations > 400) {
          log.warn(`Disconnecting abusive socket ${socket.id}`);
          socket.disconnect(true);
        }
        return null;
      }
      return data.session;
    };

    const ctx = () => (data.session ? rooms.roomOfSession(data.session.sessionId) : null);
    const matchCtx = () => {
      const c = ctx();
      if (!c || !c.room.match || !c.member.inMatch) return null;
      return { match: c.room.match, member: c.member };
    };

    socket.on('session:hello', (p, ack) => {
      if (!isFn(ack)) return;
      if (!data.limiter.allow('meta')) return ack({ ok: false, error: 'Slow down.' });
      if (!p || !isUuidLike(p.sessionId) || !isUuidLike(p.profileId)) return ack({ ok: false, error: 'Invalid session.' });
      const name = sanitizeName(p.name) ?? `Thief-${p.profileId.slice(0, 4)}`;
      const avatar = sanitizeAvatar(p.avatar);
      data.session = { sessionId: p.sessionId, profileId: p.profileId, name, avatar, socketId: socket.id };
      profiles.touch(p.profileId, name, avatar);

      const prevOwner = owners.get(p.sessionId);
      owners.set(p.sessionId, socket.id);
      let resumed = null;
      const cur = rooms.roomOfSession(p.sessionId);
      if (cur) {
        cur.room.attachSocket(cur.member, socket.id);
        resumed = cur.room.state(cur.member.id);
      }
      if (prevOwner && prevOwner !== socket.id) {
        const old = io.sockets.sockets.get(prevOwner);
        if (old) {
          old.emit('session:replaced');
          old.disconnect(true);
        }
      }
      broadcastOnline();
      ack({ ok: true, data: { online: owners.size, stats: profiles.stats(p.profileId), resumed } });
    });

    socket.on('profile:update', (p, ack) => {
      const s = guard('meta');
      if (!isFn(ack)) return;
      if (!s) return ack({ ok: false, error: 'Say hello first.' });
      const name = sanitizeName(p?.name);
      if (!name) return ack({ ok: false, error: 'Names must be 2–16 letters, numbers, spaces, - _ or .' });
      s.name = name;
      s.avatar = sanitizeAvatar(p?.avatar);
      profiles.touch(s.profileId, s.name, s.avatar);
      const c = ctx();
      if (c) {
        c.room.renameMember(c.member, s.name, s.avatar);
        c.room.broadcast();
      }
      ack({ ok: true, data: { name } });
    });

    socket.on('meta:leaderboard', (ack) => {
      if (!isFn(ack)) return;
      if (!data.limiter.allow('meta')) return ack({ ok: false, error: 'Slow down.' });
      ack({ ok: true, data: profiles.leaderboard() });
    });

    socket.on('meta:stats', (ack) => {
      if (!isFn(ack)) return;
      const s = guard('meta');
      if (!s) return ack({ ok: false, error: 'Say hello first.' });
      ack({ ok: true, data: profiles.stats(s.profileId) });
    });

    // ── Rooms ───────────────────────────────────────────────
    socket.on('room:create', (p, ack) => {
      if (!isFn(ack)) return;
      const s = guard('room');
      if (!s) return ack({ ok: false, error: 'Not connected – please wait a moment.' });
      const room = rooms.create(s, p?.settings);
      ack({ ok: true, data: room.state(room.findBySession(s.sessionId)?.id) });
    });

    socket.on('room:solo', (p, ack) => {
      if (!isFn(ack)) return;
      const s = guard('room');
      if (!s) return ack({ ok: false, error: 'Not connected – please wait a moment.' });
      const res = rooms.solo(s, p?.settings, p?.classId, Array.isArray(p?.bots) ? p.bots : []);
      if ('error' in res) return ack({ ok: false, error: res.error });
      ack({ ok: true, data: res.state(res.findBySession(s.sessionId)?.id) });
    });

    socket.on('room:addBot', (p) => {
      if (!guard('room')) return;
      const c = ctx();
      if (c) c.room.addBot(c.member, p ?? {});
    });

    socket.on('room:updateBot', (p) => {
      if (!guard('room')) return;
      const c = ctx();
      if (c && typeof p?.playerId === 'string') c.room.updateBot(c.member, p.playerId, p);
    });

    socket.on('room:join', (p, ack) => {
      if (!isFn(ack)) return;
      const s = guard('room');
      if (!s) return ack({ ok: false, error: 'Not connected – please wait a moment.' });
      const res = rooms.join(s, String(p?.code ?? ''));
      if ('error' in res) return ack({ ok: false, error: JOIN_ERROR_TEXT[res.error], code: res.error });
      ack({ ok: true, data: res.room.state(res.room.findBySession(s.sessionId)?.id) });
    });

    socket.on('room:quickplay', (ack) => {
      if (!isFn(ack)) return;
      const s = guard('room');
      if (!s) return ack({ ok: false, error: 'Not connected – please wait a moment.' });
      const room = rooms.quickplay(s);
      ack({ ok: true, data: room.state(room.findBySession(s.sessionId)?.id) });
    });

    socket.on('room:leave', () => {
      const s = guard('room');
      if (s) rooms.leave(s.sessionId);
    });

    socket.on('room:ready', (p) => {
      if (!guard('room')) return;
      const c = ctx();
      if (c) c.room.setReady(c.member, !!p?.ready);
    });

    socket.on('room:class', (p) => {
      if (!guard('room')) return;
      const c = ctx();
      if (c && CLASS_IDS.includes(p?.classId)) c.room.setClass(c.member, p.classId);
    });

    socket.on('room:settings', (p) => {
      if (!guard('room')) return;
      const c = ctx();
      if (c) c.room.updateSettings(c.member, p ?? {});
    });

    socket.on('room:kick', (p) => {
      const s = guard('room');
      if (s && typeof p?.playerId === 'string') rooms.kick(s.sessionId, p.playerId);
    });

    socket.on('room:start', (ack) => {
      if (!isFn(ack)) return;
      if (!guard('room')) return ack({ ok: false, error: 'Slow down.' });
      const c = ctx();
      if (!c) return ack({ ok: false, error: 'You are not in a room.' });
      const err = c.room.requestStart(c.member);
      ack(err ? { ok: false, error: err } : { ok: true, data: undefined });
    });

    socket.on('room:rematch', (p) => {
      if (!guard('room')) return;
      const c = ctx();
      if (c) c.room.voteRematch(c.member, !!p?.vote);
    });

    // ── Gameplay ────────────────────────────────────────────
    socket.on('game:move', (p) => {
      if (!guard('move')) return;
      const m = matchCtx();
      if (m && p && typeof p === 'object') m.match.handleMove(m.member.id, p, Date.now());
    });

    socket.on('game:interact', (p) => {
      if (!guard('action')) return;
      const m = matchCtx();
      if (m) m.match.handleInteract(m.member.id, p, Date.now());
    });

    socket.on('game:cancel', () => {
      if (!guard('action')) return;
      const m = matchCtx();
      if (m) m.match.handleCancel(m.member.id);
    });

    socket.on('game:ability', () => {
      if (!guard('action')) return;
      const m = matchCtx();
      if (m) m.match.handleAbility(m.member.id, Date.now());
    });

    socket.on('game:dash', () => {
      if (!guard('action')) return;
      const m = matchCtx();
      if (m) m.match.handleDash(m.member.id, Date.now());
    });

    socket.on('game:pick', (p) => {
      if (!guard('action')) return;
      const m = matchCtx();
      if (m) m.match.handlePick(m.member.id, Number(p?.t), Date.now());
    });

    socket.on('game:rewind', () => {
      if (!guard('action')) return;
      const m = matchCtx();
      if (m) m.match.handleRewind(m.member.id, Date.now());
    });

    socket.on('game:gadget', (p) => {
      if (!guard('action')) return;
      const m = matchCtx();
      if (m) m.match.handleGadget(m.member.id, Number(p?.slot), Date.now());
    });

    socket.on('game:sync', () => {
      if (!guard('meta')) return;
      const c = ctx();
      if (c) c.room.sendMatchInit(c.member);
    });

    socket.on('disconnect', () => {
      const s = data.session;
      if (!s) return;
      if (owners.get(s.sessionId) === socket.id) owners.delete(s.sessionId);
      rooms.onDisconnect(s.sessionId, socket.id);
      broadcastOnline();
    });
  });

  return { onlineCount: () => owners.size };
}
