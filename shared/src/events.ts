import type { ClassId } from './constants';
import type {
  Ack,
  BotSetup,
  GameEvent,
  HelloPayload,
  InteractTarget,
  LeaderboardEntry,
  MatchInit,
  MatchResults,
  MovePayload,
  ProfileStats,
  RoomSettings,
  RoomState,
  SelfState,
  Snapshot,
} from './types';

export interface HelloResponse {
  online: number;
  stats: ProfileStats;
  /** Present if this session was in a room and has been re-attached. */
  resumed: RoomState | null;
}

/** Typed Socket.IO contract: events emitted by the client. */
export interface ClientToServerEvents {
  'session:hello': (p: HelloPayload, ack: (r: Ack<HelloResponse>) => void) => void;
  'profile:update': (p: { name: string; avatar: HelloPayload['avatar'] }, ack: (r: Ack<{ name: string }>) => void) => void;
  'meta:leaderboard': (ack: (r: Ack<LeaderboardEntry[]>) => void) => void;
  'meta:stats': (ack: (r: Ack<ProfileStats>) => void) => void;

  'room:create': (p: { settings: Partial<RoomSettings> }, ack: (r: Ack<RoomState>) => void) => void;
  /** Create a private room against computer players and start right away. */
  'room:solo': (p: { settings: Partial<RoomSettings>; classId: ClassId; bots: BotSetup[] }, ack: (r: Ack<RoomState>) => void) => void;
  'room:addBot': (p: BotSetup) => void;
  'room:updateBot': (p: { playerId: string } & Partial<BotSetup>) => void;
  'room:join': (p: { code: string }, ack: (r: Ack<RoomState>) => void) => void;
  'room:quickplay': (ack: (r: Ack<RoomState>) => void) => void;
  'room:leave': () => void;
  'room:ready': (p: { ready: boolean }) => void;
  'room:class': (p: { classId: ClassId }) => void;
  'room:settings': (p: Partial<RoomSettings>) => void;
  'room:kick': (p: { playerId: string }) => void;
  'room:start': (ack: (r: Ack) => void) => void;
  'room:rematch': (p: { vote: boolean }) => void;

  'game:move': (p: MovePayload) => void;
  'game:interact': (p: InteractTarget) => void;
  'game:cancel': () => void;
  'game:ability': () => void;
  'game:dash': () => void;
  /** Try the jail lock; `t` is the server time the player saw when pressing. */
  'game:pick': (p: { t: number }) => void;
  'game:rewind': () => void;
  'game:gadget': (p: { slot: number }) => void;
  'game:sync': () => void;
}

/** Typed Socket.IO contract: events emitted by the server. */
export interface ServerToClientEvents {
  'meta:online': (p: { count: number }) => void;
  'room:state': (s: RoomState) => void;
  'room:kicked': (p: { reason: string }) => void;
  'room:notice': (p: { text: string; tone: 'info' | 'warn' | 'error' }) => void;
  'session:replaced': () => void;

  'match:init': (p: MatchInit) => void;
  'match:snapshot': (s: Snapshot) => void;
  'match:self': (s: SelfState) => void;
  'match:events': (e: GameEvent[]) => void;
  'match:end': (r: MatchResults) => void;
  'match:denied': (p: { reason: string }) => void;
}
