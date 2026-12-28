// ─────────────────────────────────────────────────────────────
//  Bank data model. Every bank is a tile grid shared by the client
//  renderer and the authoritative server, so both sides use exactly
//  the same collision and line-of-sight data.
// ─────────────────────────────────────────────────────────────
import { TILE, type LootType } from './constants';

export const MAP_W = 64;
export const MAP_H = 44;
export const WORLD_W = MAP_W * TILE;
export const WORLD_H = MAP_H * TILE;

export const Tile = {
  Floor: 0,
  Wall: 1,
  Low: 2, // solid, does not block sight (desks, counters, cars)
  Tall: 3, // solid, blocks sight (racks, shelves, crates)
} as const;
export type SolidKind = 0 | 2 | 3;

export type FloorStyle =
  | 'server'
  | 'security'
  | 'vault'
  | 'gallery'
  | 'corridor'
  | 'office'
  | 'marble'
  | 'deposit'
  | 'storage'
  | 'dock'
  | 'lobby'
  | 'parking';

export interface RoomDef {
  id: string;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  floor: FloorStyle;
  /** 'floor' = bottom of the room, 'repeat' = twice along a corridor, 'vertical' = rotated. */
  label?: 'floor' | 'repeat' | 'vertical';
}

export type DoorKind = 'security' | 'vault';
export interface DoorDef {
  id: number;
  key: string;
  name: string;
  kind: DoorKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** world-space interaction anchor */
  ax: number;
  ay: number;
}

export type FurnitureKind =
  | 'rack'
  | 'console'
  | 'table'
  | 'locker'
  | 'deposit'
  | 'pedestal'
  | 'pillar'
  | 'display'
  | 'plant'
  | 'desk'
  | 'shelf'
  | 'sofa'
  | 'counter'
  | 'cabinet'
  | 'crate'
  | 'truck'
  | 'pallet'
  | 'reception'
  | 'car'
  | 'tank'
  | 'gear'
  | 'reactor';

export interface FurnitureDef {
  kind: FurnitureKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  solid: SolidKind;
  variant?: number;
}

export interface ExtractionDef {
  id: number;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
export function extractionRect(e: ExtractionDef) {
  return { x: e.x1 * TILE, y: e.y1 * TILE, w: (e.x2 - e.x1 + 1) * TILE, h: (e.y2 - e.y1 + 1) * TILE };
}
export function inExtraction(e: ExtractionDef, x: number, y: number): boolean {
  const r = extractionRect(e);
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export interface LootSpawnDef {
  x: number;
  y: number;
  pool: LootType[];
  chance: number; // probability that something spawns here
  room: string;
}

export interface CameraDef {
  id: number;
  x: number;
  y: number;
  base: number; // radians, 0 = east, +π/2 = south
  sweep: number; // half-angle of sweep (radians)
  speed: number; // sweep cycles per second (radians of phase)
}

export interface LaserDef {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  period: number;
  on: number;
  offset: number;
  escalationOnly: boolean;
}

export function laserActiveAt(l: LaserDef, t: number, escalated: boolean): boolean {
  if (l.escalationOnly && !escalated) return false;
  const period = escalated ? l.period * 0.8 : l.period;
  const on = escalated ? Math.min(period - 0.6, l.on * 0.95) : l.on;
  const p = (((t + l.offset) % period) + period) % period;
  return p < on;
}

export interface RouteDef {
  name: string;
  points: [number, number][];
}

export interface FacilityGrid {
  w: number;
  h: number;
  tiles: Uint8Array;
  /** door index + 1 for door tiles, 0 otherwise */
  doors: Uint8Array;
}

// ── Banks ────────────────────────────────────────────────────
export type BankId = 'meridian' | 'deepwater' | 'starfall' | 'clockwork';

export interface BankTheme {
  accent: number;
  secondary: number;
  wall: number;
  wallFace: number;
  wallEdge: number;
  /** Floor colour overrides; anything missing uses the default palette. */
  floors: Partial<Record<FloorStyle, number>>;
  /** Decorative floor pattern the client paints over the rooms. */
  motif: 'meridian' | 'bubbles' | 'stars' | 'gears';
}

export interface BankDef {
  id: BankId;
  name: string;
  short: string;
  tagline: string;
  description: string;
  icon: string;
  theme: BankTheme;
  rooms: RoomDef[];
  doors: DoorDef[];
  furniture: FurnitureDef[];
  extractions: ExtractionDef[];
  playerSpawns: { x: number; y: number }[];
  loot: LootSpawnDef[];
  escalationLoot: LootSpawnDef[];
  gadgetCrates: { x: number; y: number }[];
  console: { x: number; y: number };
  cameras: CameraDef[];
  lasers: LaserDef[];
  /** Ordered: the first N are used, depending on difficulty. */
  guardRoutes: RouteDef[];
  reinforcementRoutes: RouteDef[];
  /** Decorative glass entrance on the south wall (tile columns). */
  frontDoor: { x1: number; x2: number };
  grid: FacilityGrid;
}
