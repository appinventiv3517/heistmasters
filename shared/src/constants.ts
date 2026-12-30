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
export const DETENTION_SECONDS = 9; // people can pick the lock and get out sooner
export const BOT_DETENTION_SECONDS = 5;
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
export type ClassId = 'kilnheart' | 'monsoon' | 'tiltstrike' | 'quiltguard' | 'clockburst' | 'rosebriar' | 'paperwing' | 'gravitide' | 'fogbreaker';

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
  kilnheart: {
    id: 'kilnheart',
    name: 'Kilnheart',
    tagline: 'Fired up. Never cracked.',
    description: 'A living furnace of glazed clay with a fire where a heart should be. Doors glow, sag and give up.',
    color: 0xff8038,
    speed: 0.93,
    capacity: 16,
    hackSpeed: 1.0,
    forceSpeed: 2.0,
    detectionMult: 1.15,
    noiseRadius: 58,
    ability: { name: 'Meltdown', description: 'Melts the nearest closed security door within 6 tiles for good. Loud: it raises the alarm. Does not work on the vault.', cooldown: 24, duration: 0.6 },
    perks: ['Forces doors 2× faster', 'Capacity 16', 'Heavy footsteps'],
    stats: { speed: 2, stealth: 2, capacity: 5, tech: 1 },
  },
  monsoon: {
    id: 'monsoon',
    name: 'Monsoon',
    tagline: 'The forecast is trouble',
    description: 'A storm dancer in a whirling raincoat. Electronics hate the rain, and so do guards.',
    color: 0xa3e635,
    speed: 1.0,
    capacity: 10,
    hackSpeed: 2.0,
    forceSpeed: 0.8,
    detectionMult: 1.0,
    noiseRadius: 46,
    ability: { name: 'Downpour', description: 'Blows nearby guards back and shorts out cameras, lasers and electronic doors within 8 tiles for 8s.', cooldown: 26, duration: 8 },
    perks: ['Can disable cameras directly', 'Hacks 2× faster, never fails', 'Capacity 10'],
    stats: { speed: 3, stealth: 3, capacity: 2, tech: 5 },
  },
  tiltstrike: {
    id: 'tiltstrike',
    name: 'Tiltstrike',
    tagline: 'High score or nothing',
    description: 'An arcade champion in chrome and neon who sees every angle in the room before you have found the door.',
    color: 0x22d3ee,
    speed: 1.02,
    capacity: 12,
    hackSpeed: 1.0,
    forceSpeed: 1.0,
    detectionMult: 0.95,
    noiseRadius: 44,
    ability: { name: 'Multiball', description: 'Fires a pinball that bounces off walls. The first guard it hits is stunned for 5s.', cooldown: 18, duration: 5 },
    perks: ['Sees loot through darkness', 'Wider vision radius', 'Capacity 12'],
    stats: { speed: 3, stealth: 3, capacity: 3, tech: 3 },
  },
  quiltguard: {
    id: 'quiltguard',
    name: 'Quiltguard',
    tagline: 'Soft landing. Hard to stop.',
    description: 'A towering patchwork guardian, stitched from a hundred blankets. Silent on every floor.',
    color: 0xc4a1ff,
    speed: 1.0,
    capacity: 11,
    hackSpeed: 1.0,
    forceSpeed: 0.8,
    detectionMult: 0.6,
    noiseRadius: 24,
    ability: { name: 'Pillow Fort', description: 'For 4s you cannot be arrested or stunned.', cooldown: 26, duration: 4 },
    perks: ['Detected 40% slower', 'Almost silent footsteps', 'Capacity 11'],
    stats: { speed: 3, stealth: 5, capacity: 2, tech: 2 },
  },
  clockburst: {
    id: 'clockburst',
    name: 'Clockburst',
    tagline: 'Always one second ahead',
    description: 'A brass speedster wound tighter than any spring, skipping the moments in between.',
    color: 0xf2b84b,
    speed: 1.08,
    capacity: 9,
    hackSpeed: 1.1,
    forceSpeed: 0.8,
    detectionMult: 1.0,
    noiseRadius: 50,
    ability: { name: 'Skip a Beat', description: 'Jump up to 5 tiles in the direction you are facing. Stops at walls and closed doors.', cooldown: 13, duration: 0.4 },
    perks: ['Fastest on foot', 'Shortest cooldown', 'Capacity 9'],
    stats: { speed: 5, stealth: 3, capacity: 1, tech: 3 },
  },
  rosebriar: {
    id: 'rosebriar',
    name: 'Rosebriar',
    tagline: 'Every rose has a getaway plan',
    description: 'Crowned in petals and cloaked in thorns. The garden grows wherever they point.',
    color: 0xf472a8,
    speed: 0.98,
    capacity: 12,
    hackSpeed: 0.9,
    forceSpeed: 1.3,
    detectionMult: 0.95,
    noiseRadius: 42,
    ability: { name: 'Briar Snare', description: 'Roots every guard within 6 tiles for 4s. Rooted guards cannot see or arrest anyone.', cooldown: 25, duration: 4 },
    perks: ['Stops guards cold', 'Good at prying doors', 'Capacity 12'],
    stats: { speed: 3, stealth: 3, capacity: 3, tech: 2 },
  },
  paperwing: {
    id: 'paperwing',
    name: 'Paperwing',
    tagline: 'Folds under no pressure',
    description: 'An origami avian with razor-sharp wings and a flock of paper birds for company.',
    color: 0xff5d4a,
    speed: 1.04,
    capacity: 10,
    hackSpeed: 1.0,
    forceSpeed: 0.7,
    detectionMult: 0.75,
    noiseRadius: 30,
    ability: { name: 'Paper Flock', description: 'Releases 3 noisy paper birds in different directions. Nearby guards go to investigate them.', cooldown: 21, duration: 6 },
    perks: ['Detected 25% slower', 'Light footsteps', 'Capacity 10'],
    stats: { speed: 4, stealth: 4, capacity: 2, tech: 2 },
  },
  gravitide: {
    id: 'gravitide',
    name: 'Gravitide',
    tagline: 'What falls to me is mine',
    description: 'Ruler of a pocket-sized moon with real pull. Heavy loot practically climbs into the bag.',
    color: 0x7c8cff,
    speed: 0.96,
    capacity: 14,
    hackSpeed: 1.0,
    forceSpeed: 1.0,
    detectionMult: 1.05,
    noiseRadius: 46,
    ability: { name: 'Gravity Well', description: 'For 7s you grab loot 3× faster.', cooldown: 24, duration: 7 },
    perks: ['Clears a room in seconds', 'Capacity 14', 'Slightly slower'],
    stats: { speed: 2, stealth: 3, capacity: 4, tech: 3 },
  },
  fogbreaker: {
    id: 'fogbreaker',
    name: 'Fogbreaker',
    tagline: 'Visibility: poor',
    description: 'A deep-sea titan in copper armour who brings the weather along. Slow, sturdy and hard to find.',
    color: 0x2fc4b2,
    speed: 0.94,
    capacity: 15,
    hackSpeed: 0.9,
    forceSpeed: 1.4,
    detectionMult: 1.1,
    noiseRadius: 56,
    ability: { name: 'Fog Bank', description: 'Fills a wide area with fog for 9s. Security cannot see anyone inside, rivals included.', cooldown: 27, duration: 9 },
    perks: ['Cover for the whole room', 'Good at prying doors', 'Capacity 15'],
    stats: { speed: 2, stealth: 3, capacity: 5, tech: 1 },
  },
};
export const CLASS_IDS: ClassId[] = ['kilnheart', 'monsoon', 'tiltstrike', 'quiltguard', 'clockburst', 'rosebriar', 'paperwing', 'gravitide', 'fogbreaker'];

// Every hero can step back along their own path through time.
export const REWIND_SECONDS = 3;
export const REWIND_COOLDOWN = 35;

// Dash: a short burst of speed that also knocks loot out of a rival's bag.
export const DASH_SPEED = 2.7;
export const DASH_SECONDS = 0.26;
export const DASH_COOLDOWN = 3.2;
export const TACKLE_RADIUS = 34;

// Grab things in quick succession for bonus cash.
export const STREAK_SECONDS = 9;
export const STREAK_STEP = 0.15;
export const STREAK_MAX = 0.75;

// Surprises that shake up a heist.
export type SurpriseKind = 'jackpot' | 'blackout' | 'cashrain' | 'double';
export const SURPRISE_SECONDS: Record<SurpriseKind, number> = { jackpot: 0, blackout: 13, cashrain: 0, double: 13 };
export const BLACKOUT_SIGHT = 0.55;

// Ability tuning used by the server and by client visuals.
export const MELTDOWN_RADIUS = 192;
export const DOWNPOUR_RADIUS = 260;
export const DOWNPOUR_PUSH_RADIUS = 200;
export const DOWNPOUR_PUSH = 120;
export const PINBALL_RANGE = 900;
export const PINBALL_BOUNCES = 6;
export const BLINK_DISTANCE = 160;
export const SNARE_RADIUS = 192;
export const FLOCK_DISTANCE = 150;
export const FLOCK_LURE_RADIUS = 340;
export const GRAVITY_COLLECT_MULT = 3;
export const FOG_RADIUS = 150;

// ── Computer players ─────────────────────────────────────────
export type BotLevel = 'easy' | 'medium' | 'hard';
export const BOT_LEVELS: BotLevel[] = ['easy', 'medium', 'hard'];
export const BOT_LEVEL_INFO: Record<BotLevel, { name: string; hint: string }> = {
  easy: { name: 'Easy', hint: 'Slow, grabs what is close, leaves doors alone' },
  medium: { name: 'Medium', hint: 'Opens security doors, dodges lasers and guards' },
  hard: { name: 'Hard', hint: 'Full speed, picks the best loot, zaps loaded rivals' },
};
export const BOT_NAMES = ['Rusty', 'Pixel', 'Gizmo', 'Biscuit', 'Widget', 'Sprocket', 'Noodle', 'Domino', 'Pepper', 'Turbo'];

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
export const HACK_FAIL_CHANCE = 0.3;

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
