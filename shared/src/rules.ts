import { BASE_SPEED, CLASSES, MIN_WEIGHT_SPEED_FACTOR, USERNAME_MAX, USERNAME_MIN, type ClassId } from './constants';
import type { AchievementId, PlayerResult } from './types';

/** Movement speed in px/s. Shared so client prediction matches server validation. */
export function computeSpeed(classId: ClassId, weight: number, capacity: number): number {
  const c = CLASSES[classId];
  const load = capacity > 0 ? Math.min(1, weight / capacity) : 0;
  const weightFactor = 1 - (1 - MIN_WEIGHT_SPEED_FACTOR) * load;
  return BASE_SPEED * c.speed * weightFactor;
}

export const ACHIEVEMENTS: Record<AchievementId, { name: string; description: string; icon: string }> = {
  ghost: { name: 'The Ghost', description: 'Escaped with loot without ever being detected', icon: '👻' },
  speed: { name: 'Speed Thief', description: 'First player to escape with loot', icon: '⚡' },
  bigscore: { name: 'Big Score', description: 'Collected the most valuable haul', icon: '💎' },
  hacker: { name: 'Master Hacker', description: 'Disabled the most security devices', icon: '🖥️' },
  lastsecond: { name: 'Last Second Escape', description: 'Extracted during the final countdown', icon: '⏱️' },
  saboteur: { name: 'Saboteur', description: 'Landed the most stuns on rivals', icon: '🎯' },
  clean: { name: 'Untouchable', description: 'Extracted without ever being caught', icon: '🛡️' },
};

/**
 * Ranking order: secured value desc → total collected desc → earliest extraction.
 * Unsecured loot never counts towards the winner.
 */
export function compareResults(a: PlayerResult, b: PlayerResult): number {
  if (b.secured !== a.secured) return b.secured - a.secured;
  if (b.collected !== a.collected) return b.collected - a.collected;
  const ea = a.extractedAt ?? Infinity;
  const eb = b.extractedAt ?? Infinity;
  if (ea !== eb) return ea - eb;
  return a.name.localeCompare(b.name);
}

export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/[^\p{L}\p{N} _\-.]/gu, '').replace(/\s+/g, ' ').trim();
  if (s.length < USERNAME_MIN || s.length > USERNAME_MAX) return null;
  return s;
}

export function isRoomCode(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[A-Z0-9]{6}$/.test(raw);
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

// ── Jail lock ────────────────────────────────────────────────
export interface JailLock {
  since: number;
  hits: number;
  /** No attempt counts before this time. */
  readyAt: number;
}
export const JAIL_PINS = 3;
export const JAIL_ZONE = 0.1;
/** Position 0..1 of the sweeping pick. Shared so the screen and the server always agree. */
export function jailNeedle(l: JailLock, t: number): number {
  const phase = ((t - l.since) / (1350 - l.hits * 220)) % 2;
  return phase < 1 ? phase : 2 - phase;
}
/** Centre of the sweet spot for the current pin. */
export function jailZone(l: JailLock): number {
  const n = Math.sin((l.since % 100_000) * 0.0129 + l.hits * 78.233) * 43758.5453;
  return 0.16 + (n - Math.floor(n)) * 0.68;
}
