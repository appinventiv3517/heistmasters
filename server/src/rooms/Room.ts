// A Room is an isolated multiplayer session: lobby → countdown → match → results → lobby.
import {
  AVATAR_COLORS,
  AVATAR_EMOJIS,
  BOT_LEVELS,
  BOT_NAMES,
  CLASS_IDS,
  DEFAULT_BANK,
  DEFAULT_MATCH_DURATION,
  DISCONNECT_GRACE_LOBBY_MS,
  DISCONNECT_GRACE_MATCH_MS,
  isBankId,
  LOBBY_COUNTDOWN_SECONDS,
  MATCH_DURATIONS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_COLORS,
  SERVER_TICK_MS,
  type Avatar,
  type BotLevel,
  type BotSetup,
  type ClassId,
  type Difficulty,
  type LobbyPlayer,
  type MatchResults,
  type RoomSettings,
  type RoomState,
  type RoomStatus,
} from '@heist/shared';
import { Match } from '../game/Match';
import { shortId } from '../utils/ids';
import { log } from '../utils/logger';
import type { RoomIO } from './RoomManager';

export interface Member {
  id: string;
  sessionId: string;
  profileId: string;
  name: string;
  avatar: Avatar;
  classId: ClassId;
  ready: boolean;
  color: number;
  socketId: string | null;
  connected: boolean;
  inMatch: boolean;
  rematchVote: boolean;
  joinedAt: number;
  graceTimer: NodeJS.Timeout | null;
  bot?: BotLevel;
}

export function sanitizeSettings(input: Partial<RoomSettings> | undefined, base?: RoomSettings): RoomSettings {
  const s: RoomSettings = base ? { ...base } : { bank: DEFAULT_BANK, maxPlayers: MAX_PLAYERS, duration: DEFAULT_MATCH_DURATION, difficulty: 'normal', isPublic: false };
  if (!input || typeof input !== 'object') return s;
  if (isBankId(input.bank)) s.bank = input.bank;
  if (Number.isInteger(input.maxPlayers)) s.maxPlayers = Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, input.maxPlayers!));
  if ((MATCH_DURATIONS as readonly number[]).includes(input.duration as number)) s.duration = input.duration!;
  if (['easy', 'normal', 'hard'].includes(input.difficulty as string)) s.difficulty = input.difficulty as Difficulty;
  if (typeof input.isPublic === 'boolean') s.isPublic = input.isPublic;
  return s;
}

export class Room {
  status: RoomStatus = 'lobby';
  hostId = '';
  members = new Map<string, Member>();
  match: Match | null = null;
  lastResults: MatchResults | null = null;
  countdownEndsAt: number | null = null;
  private countdownTimer: NodeJS.Timeout | null = null;
  private tickTimer: NodeJS.Timeout | null = null;
  private banned = new Set<string>();
  readonly createdAt = Date.now();

  constructor(
    readonly code: string,
    public settings: RoomSettings,
    private io: RoomIO,
    private opts: { prepSeconds?: number; onMatchEnd?: (room: Room, results: MatchResults) => void; onEmpty?: (room: Room) => void },
  ) {}

  get channel() {
    return `room:${this.code}`;
  }
  get matchChannel() {
    return `match:${this.code}`;
  }

  isBanned(sessionId: string, profileId: string) {
    return this.banned.has(sessionId) || this.banned.has(profileId);
  }

  isFull() {
    return this.members.size >= this.settings.maxPlayers;
  }

  findBySession(sessionId: string): Member | undefined {
    for (const m of this.members.values()) if (m.sessionId === sessionId) return m;
    return undefined;
  }

  private freeColor() {
    const used = new Set([...this.members.values()].map((m) => m.color));
    return PLAYER_COLORS.find((c) => !used.has(c)) ?? PLAYER_COLORS[this.members.size % PLAYER_COLORS.length];
  }

  humans() {
    return [...this.members.values()].filter((m) => !m.bot);
  }

  // ── Computer players ──────────────────────────────────────
  addBot(by: Member, setup: Partial<BotSetup>): boolean {
    if (by.id !== this.hostId || this.status !== 'lobby' || this.isFull()) return false;
    if (!CLASS_IDS.includes(setup.classId as ClassId) || !BOT_LEVELS.includes(setup.level as BotLevel)) return false;
    const taken = new Set([...this.members.values()].map((m) => m.name));
    const free = BOT_NAMES.map((n) => `CPU ${n}`).filter((n) => !taken.has(n));
    const id = shortId();
    this.members.set(id, {
      id,
      // ':' never passes the session id check, so no client can claim a bot's seat.
      sessionId: `bot:${id}`,
      profileId: `bot:${id}`,
      name: this.uniqueName(free[Math.floor(Math.random() * free.length)] ?? 'CPU'),
      avatar: { emoji: Math.floor(Math.random() * AVATAR_EMOJIS.length), color: Math.floor(Math.random() * AVATAR_COLORS.length) },
      classId: setup.classId!,
      ready: true,
      color: this.freeColor(),
      socketId: null,
      connected: true,
      inMatch: false,
      rematchVote: false,
      joinedAt: Date.now(),
      graceTimer: null,
      bot: setup.level,
    });
    this.broadcast();
    return true;
  }

  updateBot(by: Member, botId: string, patch: Partial<BotSetup>) {
    const b = this.members.get(botId);
    if (!b?.bot || by.id !== this.hostId || this.status !== 'lobby') return;
    if (CLASS_IDS.includes(patch.classId as ClassId)) b.classId = patch.classId!;
    if (BOT_LEVELS.includes(patch.level as BotLevel)) b.bot = patch.level;
    this.broadcast();
  }

  addMember(input: { sessionId: string; profileId: string; name: string; avatar: Avatar; socketId: string }): Member {
    const color = this.freeColor();
    const m: Member = {
      id: shortId(),
      sessionId: input.sessionId,
      profileId: input.profileId,
      name: this.uniqueName(input.name),
      avatar: input.avatar,
      classId: CLASS_IDS[this.members.size % CLASS_IDS.length],
      ready: false,
      color,
      socketId: input.socketId,
      connected: true,
      inMatch: false,
      rematchVote: false,
      joinedAt: Date.now(),
      graceTimer: null,
    };
    this.members.set(m.id, m);
    if (!this.hostId || !this.members.has(this.hostId)) this.hostId = m.id;
    return m;
  }

  private uniqueName(name: string, selfId?: string) {
    const taken = new Set([...this.members.values()].filter((m) => m.id !== selfId).map((m) => m.name.toLowerCase()));
    if (!taken.has(name.toLowerCase())) return name;
    for (let i = 2; i < 20; i++) {
      const n = `${name.slice(0, 13)} ${i}`;
      if (!taken.has(n.toLowerCase())) return n;
    }
    return `${name.slice(0, 10)} ${shortId().slice(0, 4)}`;
  }

  renameMember(m: Member, name: string, avatar: Avatar) {
    if (m.inMatch && this.status === 'playing') return; // names are frozen during a heist
    m.name = this.uniqueName(name, m.id);
    m.avatar = avatar;
  }

  state(forId = ''): RoomState {
    return {
      code: this.code,
      you: forId,
      status: this.status,
      hostId: this.hostId,
      settings: this.settings,
      players: [...this.members.values()]
        .sort((a, b) => a.joinedAt - b.joinedAt)
        .map<LobbyPlayer>((m) => ({
          id: m.id,
          name: m.name,
          avatar: m.avatar,
          classId: m.classId,
          ready: m.ready,
          isHost: m.id === this.hostId,
          connected: m.connected,
          color: m.color,
          inMatch: m.inMatch,
          rematchVote: m.rematchVote,
          bot: m.bot,
        })),
      countdownEndsAt: this.countdownEndsAt,
      serverNow: Date.now(),
      lastResults: this.lastResults,
      matchId: this.match?.id ?? null,
    };
  }

  /** Room state is sent per member so each client knows which player it is. */
  broadcast() {
    for (const m of this.members.values()) if (m.socketId) this.io.toSocket(m.socketId, 'room:state', this.state(m.id));
  }

  // ── Lobby actions ─────────────────────────────────────────
  setReady(m: Member, ready: boolean) {
    if (this.status === 'playing' && m.inMatch) return;
    m.ready = !!ready;
    if (!m.ready && this.status === 'countdown') this.cancelCountdown('A player is no longer ready.');
    this.broadcast();
  }

  setClass(m: Member, classId: ClassId) {
    if (!CLASS_IDS.includes(classId)) return;
    if (this.status === 'playing' && m.inMatch) return;
    if (this.status === 'countdown' && m.ready) return;
    m.classId = classId;
    this.broadcast();
  }

  updateSettings(m: Member, s: Partial<RoomSettings>) {
    if (m.id !== this.hostId || this.status !== 'lobby') return;
    const next = sanitizeSettings(s, this.settings);
    if (next.maxPlayers < this.members.size) next.maxPlayers = Math.max(this.members.size, MIN_PLAYERS);
    this.settings = next;
    this.broadcast();
  }

  kick(by: Member, targetId: string): Member | null {
    if (by.id !== this.hostId || targetId === by.id) return null;
    const t = this.members.get(targetId);
    if (!t) return null;
    if (this.status === 'playing' && t.inMatch) return null; // only from the lobby
    if (!t.bot) {
      this.banned.add(t.sessionId);
      this.banned.add(t.profileId);
    }
    return t;
  }

  voteRematch(m: Member, vote: boolean) {
    if (this.status === 'playing') return;
    m.rematchVote = !!vote;
    m.ready = !!vote;
    this.broadcast();
  }

  readyCount() {
    return [...this.members.values()].filter((m) => m.ready && m.connected).length;
  }

  requestStart(m: Member): string | null {
    if (m.id !== this.hostId) return 'Only the host can start the heist.';
    if (this.status !== 'lobby') return 'A heist is already starting.';
    m.ready = true;
    if (this.readyCount() < MIN_PLAYERS) {
      this.broadcast();
      return `At least ${MIN_PLAYERS} players must be ready.`;
    }
    this.status = 'countdown';
    this.countdownEndsAt = Date.now() + LOBBY_COUNTDOWN_SECONDS * 1000;
    this.countdownTimer = setTimeout(() => this.startMatch(), LOBBY_COUNTDOWN_SECONDS * 1000);
    this.broadcast();
    return null;
  }

  private cancelCountdown(reason: string) {
    if (this.countdownTimer) clearTimeout(this.countdownTimer);
    this.countdownTimer = null;
    this.countdownEndsAt = null;
    this.status = 'lobby';
    this.io.toRoom(this.channel, 'room:notice', { text: `Countdown cancelled – ${reason}`, tone: 'warn' });
  }

  private startMatch() {
    this.countdownTimer = null;
    this.countdownEndsAt = null;
    const participants = [...this.members.values()].filter((m) => m.ready && m.connected);
    if (participants.length < MIN_PLAYERS) {
      this.status = 'lobby';
      this.io.toRoom(this.channel, 'room:notice', { text: 'Not enough ready players – heist aborted.', tone: 'warn' });
      this.broadcast();
      return;
    }
    const now = Date.now();
    const matchId = shortId();
    this.match = new Match(
      participants.map((m) => ({ id: m.id, profileId: m.profileId, name: m.name, avatar: m.avatar, classId: m.classId, color: m.color, bot: m.bot })),
      { matchId, duration: this.settings.duration, difficulty: this.settings.difficulty, bank: this.settings.bank, prepSeconds: this.opts.prepSeconds },
      {
        events: (e) => this.io.toRoom(this.matchChannel, 'match:events', e),
        snapshot: (s) => this.io.toRoom(this.matchChannel, 'match:snapshot', s),
        self: (pid, s) => {
          const mem = this.members.get(pid);
          if (mem?.socketId) this.io.toSocket(mem.socketId, 'match:self', s);
        },
        deny: (pid, reason) => {
          const mem = this.members.get(pid);
          if (mem?.socketId) this.io.toSocket(mem.socketId, 'match:denied', { reason });
        },
        end: (r) => this.onMatchEnd(r),
      },
      now,
    );
    this.status = 'playing';
    for (const m of this.members.values()) {
      m.rematchVote = false;
      m.inMatch = participants.includes(m);
      if (m.inMatch && m.socketId) {
        this.io.joinChannel(m.socketId, this.matchChannel);
        const init = this.match.getInit(m.id, now);
        if (init) this.io.toSocket(m.socketId, 'match:init', init);
      }
    }
    this.tickTimer = setInterval(() => this.tick(), SERVER_TICK_MS);
    log.info(`Room ${this.code}: match ${matchId} started with ${participants.length} players`);
    this.broadcast();
  }

  private tick() {
    try {
      this.match?.update(Date.now());
    } catch (e) {
      log.error(`Room ${this.code} tick failed`, e);
    }
  }

  private onMatchEnd(results: MatchResults) {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
    this.lastResults = results;
    this.io.toRoom(this.matchChannel, 'match:end', results);
    for (const m of this.members.values()) {
      if (m.socketId) this.io.leaveChannel(m.socketId, this.matchChannel);
      m.inMatch = false;
      m.ready = !!m.bot;
      m.rematchVote = false;
    }
    this.match = null;
    this.status = 'lobby';
    this.opts.onMatchEnd?.(this, results);
    log.info(`Room ${this.code}: match ended, winner ${results.winnerId ?? 'none'}`);
    // Remove members whose grace period expired during the match.
    for (const m of [...this.members.values()]) if (!m.connected && !m.graceTimer) this.removeMember(m.id);
    this.broadcast();
  }

  // ── Connection lifecycle ──────────────────────────────────
  attachSocket(m: Member, socketId: string) {
    if (m.graceTimer) clearTimeout(m.graceTimer);
    m.graceTimer = null;
    m.socketId = socketId;
    m.connected = true;
    this.io.joinChannel(socketId, this.channel);
    if (this.match && m.inMatch) {
      this.io.joinChannel(socketId, this.matchChannel);
      this.match.setConnected(m.id, true, Date.now());
      const init = this.match.getInit(m.id, Date.now());
      if (init) this.io.toSocket(socketId, 'match:init', init);
    }
    this.broadcast();
  }

  sendMatchInit(m: Member) {
    if (!this.match || !m.inMatch || !m.socketId) return;
    const init = this.match.getInit(m.id, Date.now());
    if (init) this.io.toSocket(m.socketId, 'match:init', init);
  }

  detachSocket(m: Member) {
    m.socketId = null;
    m.connected = false;
    if (this.status === 'countdown' && m.ready) this.cancelCountdown(`${m.name} disconnected.`);
    const inMatch = this.status === 'playing' && m.inMatch;
    if (inMatch) this.match?.setConnected(m.id, false, Date.now());
    const grace = inMatch ? DISCONNECT_GRACE_MATCH_MS : DISCONNECT_GRACE_LOBBY_MS;
    if (m.graceTimer) clearTimeout(m.graceTimer);
    m.graceTimer = setTimeout(() => {
      m.graceTimer = null;
      if (!m.connected) this.removeMember(m.id);
    }, grace);
    m.graceTimer.unref?.();
    this.broadcast();
  }

  removeMember(id: string) {
    const m = this.members.get(id);
    if (!m) return;
    if (m.graceTimer) clearTimeout(m.graceTimer);
    if (m.socketId) {
      this.io.leaveChannel(m.socketId, this.channel);
      this.io.leaveChannel(m.socketId, this.matchChannel);
    }
    if (this.match && m.inMatch) this.match.removePlayer(m.id);
    if (this.status === 'countdown' && m.ready) this.cancelCountdown(`${m.name} left.`);
    this.members.delete(id);
    if (this.hostId === id) {
      const next = this.humans().sort((a, b) => Number(b.connected) - Number(a.connected) || a.joinedAt - b.joinedAt)[0];
      this.hostId = next?.id ?? '';
      if (next) this.io.toRoom(this.channel, 'room:notice', { text: `${next.name} is now the host.`, tone: 'info' });
    }
    if (this.humans().length === 0) {
      this.dispose();
      this.opts.onEmpty?.(this);
      return;
    }
    // If nobody connected remains in the match the match ends naturally on its next tick.
    this.broadcast();
  }

  dispose() {
    if (this.countdownTimer) clearTimeout(this.countdownTimer);
    if (this.tickTimer) clearInterval(this.tickTimer);
    for (const m of this.members.values()) if (m.graceTimer) clearTimeout(m.graceTimer);
    this.countdownTimer = null;
    this.tickTimer = null;
    this.match = null;
  }
}
