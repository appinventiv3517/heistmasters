import type { JailLock } from './rules';
import type { SurpriseKind } from './constants';
import type { BotLevel, ClassId, Difficulty, GadgetType, LootType, MatchDuration } from './constants';
import type { BankId } from './map';

// ── Profiles ─────────────────────────────────────────────────
export interface Avatar {
  emoji: number; // index into AVATAR_EMOJIS
  color: number; // index into AVATAR_COLORS
}

export interface ProfileStats {
  gamesPlayed: number;
  wins: number;
  totalSecured: number;
  bestHeist: number;
}

export interface LeaderboardEntry extends ProfileStats {
  name: string;
  avatar: Avatar;
  rank: number;
}

// ── Rooms ────────────────────────────────────────────────────
export type RoomStatus = 'lobby' | 'countdown' | 'playing';

export interface RoomSettings {
  bank: BankId;
  maxPlayers: number;
  duration: MatchDuration;
  difficulty: Difficulty;
  isPublic: boolean;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  avatar: Avatar;
  classId: ClassId;
  ready: boolean;
  isHost: boolean;
  connected: boolean;
  color: number;
  inMatch: boolean;
  rematchVote: boolean;
  /** Set for computer players. */
  bot?: BotLevel;
}

export interface BotSetup {
  classId: ClassId;
  level: BotLevel;
}

export interface RoomState {
  code: string;
  /** The recipient's own member id in this room. */
  you: string;
  status: RoomStatus;
  hostId: string;
  settings: RoomSettings;
  players: LobbyPlayer[];
  countdownEndsAt: number | null;
  serverNow: number;
  lastResults: MatchResults | null;
  matchId: string | null;
}

// ── Match ────────────────────────────────────────────────────
export type Phase = 'prep' | 'heist' | 'escalation' | 'final' | 'ended';
export type PlayerStatus = 'active' | 'stunned' | 'detained' | 'extracted' | 'left';
export type ActionKind = 'collect' | 'hack' | 'force' | 'extract' | 'camera' | 'console' | 'crate';

export interface MatchPlayerInfo {
  id: string;
  name: string;
  avatar: Avatar;
  classId: ClassId;
  color: number;
}

export interface LootItemNet {
  id: number;
  type: LootType;
  x: number;
  y: number;
  dropped?: boolean;
}

export interface PlayerNet {
  id: string;
  x: number;
  y: number;
  dir: number;
  moving: boolean;
  status: PlayerStatus;
  dashing: boolean;
  shielded: boolean; // Pillow Fort active
  connected: boolean;
  action: { kind: ActionKind; progress: number } | null;
  carried: number; // number of items in bag (public)
  secured: number; // banked value (public)
}

export type GuardState = 'patrol' | 'investigate' | 'chase' | 'return';
/** Why a guard is out of action. */
export type GuardHold = 'briar' | 'stun';
export interface GuardNet {
  id: number;
  x: number;
  y: number;
  dir: number;
  state: GuardState;
  alert: number; // 0..1 suspicion
  police?: boolean; // reinforcement officer
  held?: GuardHold; // cannot move, see or arrest
}

export interface CameraNet {
  id: number;
  angle: number;
  disabled: boolean;
  alert: boolean;
}

export interface SmokeNet {
  id: number;
  x: number;
  y: number;
  r: number;
  until: number;
}

export interface DecoyNet {
  id: number;
  x: number;
  y: number;
  until: number;
}

export interface Snapshot {
  t: number; // server time (ms)
  phase: Phase;
  remaining: number; // seconds left in the current phase-clock (heist time once started)
  alarm: number;
  players: PlayerNet[];
  guards: GuardNet[];
  cameras: CameraNet[];
  lasers: boolean[];
  doors: boolean[];
  crates: boolean[];
  smokes: SmokeNet[];
  decoys: DecoyNet[];
  blackout: boolean;
  double: boolean;
}

export interface CarriedItem {
  id: number;
  type: LootType;
}

export interface SelfState {
  tp: number; // teleport/correction generation
  x: number;
  y: number;
  status: PlayerStatus;
  inventory: CarriedItem[];
  weight: number;
  capacity: number;
  carriedValue: number;
  secured: number;
  gadgets: GadgetType[];
  abilityReadyAt: number;
  abilityActiveUntil: number;
  rewindReadyAt: number;
  dashReadyAt: number;
  /** Extra cash from grabbing in quick succession; banked with the loot. */
  bonus: number;
  streak: number;
  streakUntil: number;
  jail: JailLock | null;
  stunReadyAt: number;
  gadgetReadyAt: number;
  statusUntil: number;
  action: { kind: ActionKind; label: string; progress: number; total: number } | null;
  speed: number; // current max movement speed (px/s) for client prediction
  everDetected: boolean;
}

export interface MatchInit {
  matchId: string;
  bank: BankId;
  you: string;
  serverNow: number;
  prepEndsAt: number;
  endsAt: number;
  duration: number;
  difficulty: Difficulty;
  players: MatchPlayerInfo[];
  loot: LootItemNet[];
  snapshot: Snapshot;
  self: SelfState;
}

export type GameEvent =
  | { type: 'loot_taken'; lootId: number; by: string; lootType: LootType; value: number; bonus: number; streak: number }
  | { type: 'dash'; playerId: string; x: number; y: number; dir: number }
  | { type: 'tackled'; playerId: string; by: string; x: number; y: number; lostValue: number }
  | { type: 'pick'; playerId: string; ok: boolean; hits: number }
  | { type: 'surprise'; kind: SurpriseKind; x: number; y: number; place: string }
  | { type: 'loot_spawned'; items: LootItemNet[]; reason: 'drop' | 'escalation' | 'surprise' }
  | { type: 'alarm_level'; level: number; alarm: number }
  | { type: 'detected'; playerId: string; source: 'camera' | 'guard' | 'laser'; x: number; y: number }
  | { type: 'arrested'; playerId: string; x: number; y: number; lostValue: number }
  | { type: 'released'; playerId: string }
  | { type: 'stunned'; playerId: string; by: string; x: number; y: number; fromX: number; fromY: number; lostValue: number }
  | { type: 'gadget'; playerId: string; gadget: GadgetType; x: number; y: number }
  | { type: 'ability'; playerId: string; classId: ClassId; x: number; y: number; /** pinball route, world points */ path?: [number, number][] }
  | { type: 'rewind'; playerId: string; /** where they were, newest first */ path: [number, number][] }
  | { type: 'extracted'; playerId: string; value: number; zone: string }
  | { type: 'door'; doorId: number; open: boolean; by: string | null; forced: boolean }
  | { type: 'phase'; phase: Phase }
  | { type: 'hack_fail'; playerId: string; x: number; y: number }
  | { type: 'cameras_disabled'; cameraIds: number[]; by: string }
  | { type: 'crate'; crateId: number; playerId: string; gadget: GadgetType }
  | { type: 'laser_trip'; playerId: string; laserId: number; x: number; y: number }
  | { type: 'reinforcements'; count: number }
  | { type: 'player_left'; playerId: string }
  | { type: 'player_connection'; playerId: string; connected: boolean };

export type AchievementId = 'ghost' | 'speed' | 'bigscore' | 'hacker' | 'lastsecond' | 'saboteur' | 'clean';

export interface PlayerResult {
  id: string;
  name: string;
  avatar: Avatar;
  classId: ClassId;
  color: number;
  rank: number;
  secured: number;
  collected: number;
  lost: number;
  extracted: boolean;
  extractedAt: number | null; // seconds since heist start
  extractionZone: string | null;
  timesCaught: number;
  timesDetected: number;
  devicesDisabled: number;
  stunsLanded: number;
  itemsCollected: number;
  achievements: AchievementId[];
  left: boolean;
  bot?: BotLevel;
}

export interface MatchResults {
  matchId: string;
  endedAt: number;
  duration: number;
  winnerId: string | null;
  rankings: PlayerResult[];
}

// ── Client → server payloads ─────────────────────────────────
export interface HelloPayload {
  profileId: string;
  sessionId: string;
  name: string;
  avatar: Avatar;
}

export interface MovePayload {
  x: number;
  y: number;
  dir: number;
  moving: boolean;
  tp: number;
}

export type InteractTarget =
  | { kind: 'loot'; id: number }
  | { kind: 'door'; id: number }
  | { kind: 'camera'; id: number }
  | { kind: 'console' }
  | { kind: 'crate'; id: number }
  | { kind: 'extract'; id: number };

export type Ack<T = undefined> = { ok: true; data: T } | { ok: false; error: string; code?: string };
