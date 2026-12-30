import type {
  ActionKind,
  Avatar,
  BotLevel,
  CarriedItem,
  ClassId,
  GadgetType,
  InteractTarget,
  JailLock,
  LootType,
  PlayerStatus,
} from '@heist/shared';

export interface MatchPlayerSeed {
  id: string;
  profileId: string;
  name: string;
  avatar: Avatar;
  classId: ClassId;
  color: number;
  bot?: BotLevel;
}

export interface PlayerAction {
  kind: ActionKind;
  target: InteractTarget;
  label: string;
  startedAt: number;
  duration: number; // ms
  ax: number;
  ay: number;
  range: number;
  willFail: boolean;
}

export interface SPlayer extends MatchPlayerSeed {
  x: number;
  y: number;
  dir: number;
  moving: boolean;
  tp: number;
  moveBudget: number;
  lastMoveAt: number;
  status: PlayerStatus;
  statusUntil: number;
  connected: boolean;
  disconnectedAt: number;

  inventory: CarriedItem[];
  weight: number;
  secured: number;
  collected: number;
  itemsCollected: number;
  extractedAt: number | null;
  extractionZone: string | null;

  gadgets: GadgetType[];
  gadgetReadyAt: number;
  stunReadyAt: number;
  stunImmuneUntil: number;
  abilityReadyAt: number;
  abilityActiveUntil: number;
  rewindReadyAt: number;
  dashReadyAt: number;
  dashUntil: number;
  tackled: boolean;
  bonus: number;
  streak: number;
  streakUntil: number;
  jail: JailLock | null;
  /** Recent positions, oldest first, for rewinding. */
  trail: { x: number; y: number; at: number }[];
  action: PlayerAction | null;

  exposure: number;
  cameraCooldownUntil: number;
  laserCooldownUntil: number;
  everDetected: boolean;
  timesDetected: number;
  timesCaught: number;
  devicesDisabled: number;
  stunsLanded: number;
}

export interface SLoot {
  id: number;
  type: LootType;
  x: number;
  y: number;
  dropped: boolean;
}
