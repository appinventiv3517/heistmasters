import {
  BANK_IDS,
  MAX_PLAYERS,
  isRoomCode,
  normalizeRoomCode,
  type Avatar,
  type BotSetup,
  type ClassId,
  type MatchResults,
  type RoomSettings,
  type ServerToClientEvents,
} from '@heist/shared';
import { roomCode } from '../utils/ids';
import { log } from '../utils/logger';
import { Room, sanitizeSettings, type Member } from './Room';

/** Narrow IO surface so rooms never touch Socket.IO directly (and can be tested in isolation). */
export interface RoomIO {
  toRoom<E extends keyof ServerToClientEvents>(channel: string, ev: E, ...args: Parameters<ServerToClientEvents[E]>): void;
  toSocket<E extends keyof ServerToClientEvents>(socketId: string, ev: E, ...args: Parameters<ServerToClientEvents[E]>): void;
  joinChannel(socketId: string, channel: string): void;
  leaveChannel(socketId: string, channel: string): void;
}

export interface SessionInfo {
  sessionId: string;
  profileId: string;
  name: string;
  avatar: Avatar;
  socketId: string;
}

export type JoinError = 'NOT_FOUND' | 'FULL' | 'IN_PROGRESS' | 'KICKED' | 'INVALID';

export const JOIN_ERROR_TEXT: Record<JoinError, string> = {
  NOT_FOUND: 'No room with that code exists. Check the code and try again.',
  FULL: 'That room is full.',
  IN_PROGRESS: 'That heist is already underway. Wait for it to finish and try again.',
  KICKED: 'You were removed from that room by the host.',
  INVALID: 'Room codes are 6 letters or numbers.',
};

export class RoomManager {
  readonly rooms = new Map<string, Room>();
  /** sessionId → room code */
  private sessions = new Map<string, string>();

  constructor(
    private io: RoomIO,
    private opts: { prepSeconds?: number; onMatchEnd?: (room: Room, results: MatchResults) => void } = {},
  ) {}

  private newRoom(settings: RoomSettings): Room {
    let code = roomCode();
    while (this.rooms.has(code)) code = roomCode();
    const room = new Room(code, settings, this.io, {
      prepSeconds: this.opts.prepSeconds,
      onMatchEnd: this.opts.onMatchEnd,
      onEmpty: (r) => {
        this.rooms.delete(r.code);
        log.info(`Room ${r.code} closed`);
      },
    });
    this.rooms.set(code, room);
    log.info(`Room ${code} created (${settings.isPublic ? 'public' : 'private'})`);
    return room;
  }

  roomOfSession(sessionId: string): { room: Room; member: Member } | null {
    const code = this.sessions.get(sessionId);
    if (!code) return null;
    const room = this.rooms.get(code);
    const member = room?.findBySession(sessionId);
    if (!room || !member) {
      this.sessions.delete(sessionId);
      return null;
    }
    return { room, member };
  }

  create(s: SessionInfo, settings: Partial<RoomSettings> | undefined): Room {
    this.leave(s.sessionId);
    const room = this.newRoom(sanitizeSettings(settings));
    const m = room.addMember(s);
    this.sessions.set(s.sessionId, room.code);
    room.attachSocket(m, s.socketId);
    return room;
  }

  /** Private room against computer players; the countdown starts immediately. */
  solo(s: SessionInfo, settings: Partial<RoomSettings> | undefined, classId: ClassId, bots: Partial<BotSetup>[]): Room | { error: string } {
    const room = this.create(s, { ...settings, isPublic: false, maxPlayers: MAX_PLAYERS });
    const host = room.findBySession(s.sessionId)!;
    room.setClass(host, classId);
    const added = bots.slice(0, MAX_PLAYERS - 1).filter((b) => room.addBot(host, b ?? {})).length;
    const error = added === 0 ? 'Pick at least one computer opponent.' : room.requestStart(host);
    if (!error) return room;
    this.leave(s.sessionId);
    return { error };
  }

  join(s: SessionInfo, rawCode: string): { room: Room } | { error: JoinError } {
    const code = normalizeRoomCode(rawCode);
    if (!isRoomCode(code)) return { error: 'INVALID' };
    const room = this.rooms.get(code);
    if (!room) return { error: 'NOT_FOUND' };
    // Same session re-joining: re-attach instead of creating a duplicate player.
    const existing = room.findBySession(s.sessionId);
    if (existing) {
      room.attachSocket(existing, s.socketId);
      this.sessions.set(s.sessionId, room.code);
      return { room };
    }
    if (room.isBanned(s.sessionId, s.profileId)) return { error: 'KICKED' };
    if (room.status !== 'lobby') return { error: 'IN_PROGRESS' };
    if (room.isFull()) return { error: 'FULL' };
    this.leave(s.sessionId);
    const m = room.addMember(s);
    this.sessions.set(s.sessionId, room.code);
    room.attachSocket(m, s.socketId);
    return { room };
  }

  quickplay(s: SessionInfo): Room {
    const current = this.roomOfSession(s.sessionId);
    if (current?.room.settings.isPublic && current.room.status === 'lobby') return current.room;
    const open = [...this.rooms.values()]
      .filter((r) => r.settings.isPublic && r.status === 'lobby' && !r.isFull() && !r.isBanned(s.sessionId, s.profileId))
      .sort((a, b) => b.members.size - a.members.size)[0];
    if (open) {
      const res = this.join(s, open.code);
      if ('room' in res) return res.room;
    }
    return this.create(s, { isPublic: true, bank: BANK_IDS[Math.floor(Math.random() * BANK_IDS.length)] });
  }

  leave(sessionId: string) {
    const cur = this.roomOfSession(sessionId);
    if (!cur) return;
    this.sessions.delete(sessionId);
    cur.room.removeMember(cur.member.id);
  }

  kick(sessionId: string, targetId: string): Member | null {
    const cur = this.roomOfSession(sessionId);
    if (!cur) return null;
    const t = cur.room.kick(cur.member, targetId);
    if (!t) return null;
    this.sessions.delete(t.sessionId);
    const sock = t.socketId;
    cur.room.removeMember(t.id);
    if (sock) this.io.toSocket(sock, 'room:kicked', { reason: 'The host removed you from the room.' });
    return t;
  }

  onDisconnect(sessionId: string, socketId: string) {
    const cur = this.roomOfSession(sessionId);
    if (!cur || cur.member.socketId !== socketId) return;
    cur.room.detachSocket(cur.member);
  }

  stats() {
    let playing = 0;
    for (const r of this.rooms.values()) if (r.status === 'playing') playing++;
    return { rooms: this.rooms.size, playing };
  }
}
