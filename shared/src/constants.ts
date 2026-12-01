// ─────────────────────────────────────────────────────────────
//  Game balance & configuration shared by client and server.
//  The server is the authority for every value in here; the
//  client only uses them for prediction and presentation.
// ─────────────────────────────────────────────────────────────

export const TILE = 32;
export const PLAYER_RADIUS = 11;
export const GUARD_RADIUS = 11;

export const SERVER_TICK_MS = 50; // 20 Hz simulation + snapshots
export const CLIENT_MOVE_SEND_MS = 50;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const PREP_SECONDS = 10;
export const FINAL_ESCAPE_SECONDS = 45;
export const LOBBY_COUNTDOWN_SECONDS = 3;
export const DISCONNECT_GRACE_LOBBY_MS = 15_000;
export const DISCONNECT_GRACE_MATCH_MS = 45_000;

export const INTERACT_RANGE = 50;
export const EXTRACT_SECONDS = 3;
export const DETENTION_SECONDS = 4;
export const ARREST_DROP_FRACTION = 0.5;
export const STUN_DROP_FRACTION = 0.4;
export const MAX_GADGETS = 3;
export const BASE_SPEED = 150; // px / second
export const MIN_WEIGHT_SPEED_FACTOR = 0.72;

export const MATCH_DURATIONS = [180, 270, 360] as const;
export type MatchDuration = (typeof MATCH_DURATIONS)[number];
export const DEFAULT_MATCH_DURATION: MatchDuration = 270;

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTY_GUARDS: Record<Difficulty, number> = { easy: 4, normal: 6, hard: 8 };
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Rookie',
  normal: 'Professional',
  hard: 'Legendary',
};

// ── Character classes ────────────────────────────────────────
export type ClassId = 'hacker' | 'ghost' | 'muscle' | 'scout';

export interface ClassDef {
  id: ClassId;
  name: string;
  tagline: string;
  description: string;
  color: number; // accent colour (hex)
  speed: number; // multiplier of BASE_SPEED
  capacity: number; // carrying weight
  hackSpeed: number; // multiplier for hacking timers
  forceSpeed: number; // multiplier for forcing doors
  detectionMult: number; // how quickly security notices this class
  noiseRadius: number; // guards notice you inside this radius regardless of facing
  ability: { name: string; description: string; cooldown: number; duration: number };
  perks: string[];
  stats: { speed: number; stealth: number; capacity: number; tech: number }; // 1..5 for UI bars
}

export const CLASSES: Record<ClassId, ClassDef> = {
  hacker: {
    id: 'hacker',
    name: 'Hacker',
    tagline: 'Every lock is a puzzle',
    description:
      'Disables cameras with a touch and cracks electronic doors twice as fast without ever failing. Travels light.',
    color: 0x22e39a,
    speed: 1.0,
    capacity: 10,
    hackSpeed: 2.0,
    forceSpeed: 0.8,
    detectionMult: 1.0,
    noiseRadius: 46,
    ability: {
      name: 'System Override',
      description: 'Shuts down every camera, laser and electronic door within a wide radius for 8s.',
      cooldown: 26,
      duration: 8,
    },
    perks: ['Can disable cameras directly', 'Hacks 2× faster, never fails', 'Capacity 10'],
    stats: { speed: 3, stealth: 3, capacity: 2, tech: 5 },
  },
  ghost: {
    id: 'ghost',
    name: 'Ghost',
    tagline: 'Seen by no one',
    description:
      'Moves silently and is noticed far more slowly by guards and cameras. Can vanish completely for a few seconds.',
    color: 0xa78bfa,
    speed: 1.06,
    capacity: 9,
    hackSpeed: 1.0,
    forceSpeed: 0.8,
    detectionMult: 0.55,
    noiseRadius: 26,
    ability: {
      name: 'Vanish',
      description: 'Become invisible to guards and cameras for 4s. Guards chasing you lose track.',
      cooldown: 24,
      duration: 4,
    },
    perks: ['Detected 45% slower', 'Quiet footsteps', 'Capacity 9'],
    stats: { speed: 4, stealth: 5, capacity: 1, tech: 2 },
  },
  muscle: {
    id: 'muscle',
    name: 'Muscle',
    tagline: 'Doors are a suggestion',
    description:
      'Hauls the heaviest bags and forces doors and the vault in half the time. Slightly slower on foot.',
    color: 0xff8a3d,
    speed: 0.92,
    capacity: 16,
    hackSpeed: 1.0,
    forceSpeed: 2.0,
    detectionMult: 1.15,
    noiseRadius: 58,
    ability: {
      name: 'Adrenaline',
      description: 'Sprint at +55% speed for 3.5s and shrug off stuns while it lasts.',
      cooldown: 22,
      duration: 3.5,
    },
    perks: ['Forces doors 2× faster', 'Capacity 16', 'Heavier footsteps'],
    stats: { speed: 2, stealth: 2, capacity: 5, tech: 1 },
  },
  scout: {
    id: 'scout',
    name: 'Scout',
    tagline: 'Knowledge is loot',
    description:
      'Spots valuables through the dark and reads guard intentions. Recon Pulse reveals the whole facility.',
    color: 0x38bdf8,
    speed: 1.0,
    capacity: 12,
    hackSpeed: 1.0,
    forceSpeed: 1.0,
    detectionMult: 0.95,
    noiseRadius: 44,
    ability: {
      name: 'Recon Pulse',
      description: 'Reveals every loot item, guard and camera on the map for 6s.',
      cooldown: 20,
      duration: 6,
    },
    perks: ['Sees loot through darkness', 'Wider vision radius', 'Capacity 12'],
    stats: { speed: 3, stealth: 3, capacity: 3, tech: 3 },
  },
};
export const CLASS_IDS: ClassId[] = ['hacker', 'ghost', 'muscle', 'scout'];

// ── Loot ─────────────────────────────────────────────────────
export type LootType = 'cash' | 'jewellery' | 'gold' | 'diamond' | 'artifact' | 'secret';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface LootDef {
  type: LootType;
  name: string;
  value: number;
  collectSeconds: number;
  weight: number;
  rarity: Rarity;
  color: number;
}

export const LOOT: Record<LootType, LootDef> = {
  cash: { type: 'cash', name: 'Cash Bundle', value: 500, collectSeconds: 0.8, weight: 1, rarity: 'common', color: 0x4ade80 },
  jewellery: { type: 'jewellery', name: 'Jewellery', value: 1000, collectSeconds: 1.3, weight: 1, rarity: 'uncommon', color: 0xe879f9 },
  gold: { type: 'gold', name: 'Gold Bar', value: 2500, collectSeconds: 2.2, weight: 3, rarity: 'uncommon', color: 0xfacc15 },
  diamond: { type: 'diamond', name: 'Diamond Case', value: 5000, collectSeconds: 3.0, weight: 3, rarity: 'rare', color: 0x67e8f9 },
  artifact: { type: 'artifact', name: 'Rare Artifact', value: 8000, collectSeconds: 4.0, weight: 5, rarity: 'epic', color: 0xfb923c },
  secret: { type: 'secret', name: 'Secret Vault Item', value: 12000, collectSeconds: 5.0, weight: 6, rarity: 'legendary', color: 0xf43f5e },
};
export const LOOT_TYPES: LootType[] = ['cash', 'jewellery', 'gold', 'diamond', 'artifact', 'secret'];

export const RARITY_COLOR: Record<Rarity, string> = {
  common: '#4ade80',
  uncommon: '#a3e635',
  rare: '#38bdf8',
  epic: '#fb923c',
  legendary: '#f43f5e',
};

// ── Gadgets ──────────────────────────────────────────────────
export type GadgetType = 'emp' | 'smoke' | 'decoy' | 'stun';
export interface GadgetDef {
  type: GadgetType;
  name: string;
  description: string;
  radius: number;
  duration: number;
  icon: string;
}
export const GADGETS: Record<GadgetType, GadgetDef> = {
  emp: { type: 'emp', name: 'EMP Device', description: 'Knocks out cameras, lasers and opens electronic doors nearby.', radius: 170, duration: 12, icon: '⚡' },
  smoke: { type: 'smoke', name: 'Smoke Bomb', description: 'Cloud that hides everyone inside from security.', radius: 95, duration: 8, icon: '💨' },
  decoy: { type: 'decoy', name: 'Decoy Device', description: 'Loud signal that pulls nearby guards to investigate.', radius: 380, duration: 6, icon: '📡' },
  stun: { type: 'stun', name: 'Stun Gadget', description: 'Zap the nearest rival: they freeze and drop loot.', radius: 125, duration: 2.5, icon: '🎯' },
};
export const GADGET_TYPES: GadgetType[] = ['emp', 'smoke', 'decoy', 'stun'];
export const STUN_COOLDOWN = 10;
export const STUN_IMMUNITY = 6;
export const GADGET_CRATE_RESPAWN = 35;
export const GADGET_USE_COOLDOWN = 1.0;

// ── Security ─────────────────────────────────────────────────
export const CAMERA_DISABLE_SECONDS = 20;
export const CONSOLE_DISABLE_SECONDS = 25;
export const CAMERA_HACK_SECONDS = 1.0;
export const CONSOLE_HACK_SECONDS = 4.0;
export const DOOR_HACK_SECONDS = 3.5;
export const DOOR_FORCE_SECONDS = 4.0;
export const VAULT_HACK_SECONDS = 8.0;
export const VAULT_FORCE_SECONDS = 7.0;
export const NON_HACKER_FAIL_CHANCE = 0.3;

export const GUARD = {
  patrolSpeed: 78,
  investigateSpeed: 98,
  chaseSpeed: 140,
  visionRange: 190,
  visionFov: (100 * Math.PI) / 180,
  catchRadius: 24,
  loseSightSeconds: 2.6,
  lookAroundSeconds: 2.6,
  suspicionToChase: 1.0,
};

export const CAMERA_RANGE = 230;
export const CAMERA_FOV = (62 * Math.PI) / 180;

export const ALARM = {
  max: 100,
  decayPerSecond: 0.55,
  escalationFloor: 25,
  cameraDetect: 7,
  guardSpotted: 9,
  arrest: 6,
  doorForced: 10,
  vaultForced: 15,
  vaultHacked: 6,
  hackFail: 8,
  laserTrip: 11,
  consoleFail: 10,
};
export const ALARM_LEVEL_NAMES = ['Quiet', 'Alert', 'High Alert', 'Lockdown'] as const;
export function alarmLevel(alarm: number): 0 | 1 | 2 | 3 {
  if (alarm >= 75) return 3;
  if (alarm >= 50) return 2;
  if (alarm >= 25) return 1;
  return 0;
}

export const PLAYER_COLORS = [0xff4d6d, 0x3ddc97, 0x4cc9f0, 0xffd166, 0xc77dff, 0xff9f1c, 0x2ec4b6, 0xf72585];
export const AVATAR_EMOJIS = ['🦝', '🦊', '🐺', '🦉', '🐍', '🐈‍⬛', '🦈', '🐯', '🦅', '🐻'];
export const AVATAR_COLORS = ['#ff4d6d', '#3ddc97', '#4cc9f0', '#ffd166', '#c77dff', '#ff9f1c', '#2ec4b6', '#f72585'];

export const USERNAME_MIN = 2;
export const USERNAME_MAX = 16;

export function hex(n: number): string {
  return '#' + n.toString(16).padStart(6, '0');
}

export function formatMoney(v: number): string {
  return '$' + Math.round(v).toLocaleString('en-US');
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
