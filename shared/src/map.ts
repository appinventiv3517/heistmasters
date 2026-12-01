// ─────────────────────────────────────────────────────────────
//  "First Meridian Reserve" – the facility layout.
//  Built programmatically on a tile grid so that the client
//  renderer and the authoritative server share exactly the
//  same collision and line-of-sight data.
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
  label?: boolean;
}

export const ROOMS: RoomDef[] = [
  { id: 'server', name: 'Server Room', x1: 1, y1: 1, x2: 14, y2: 11, floor: 'server', label: true },
  { id: 'security', name: 'Security Room', x1: 16, y1: 1, x2: 25, y2: 11, floor: 'security', label: true },
  { id: 'vault', name: 'Vault', x1: 27, y1: 1, x2: 40, y2: 11, floor: 'vault', label: true },
  { id: 'gallery', name: 'Laser Gallery', x1: 42, y1: 1, x2: 62, y2: 11, floor: 'gallery', label: true },
  { id: 'ncorr', name: 'North Patrol Corridor', x1: 1, y1: 13, x2: 62, y2: 15, floor: 'corridor', label: true },
  { id: 'offices', name: 'Executive Offices', x1: 1, y1: 17, x2: 14, y2: 27, floor: 'office', label: true },
  { id: 'teller', name: 'Teller Hall', x1: 16, y1: 17, x2: 28, y2: 27, floor: 'marble', label: true },
  { id: 'central', name: 'Central Corridor', x1: 30, y1: 16, x2: 33, y2: 28, floor: 'corridor', label: true },
  { id: 'deposit', name: 'Deposit Boxes', x1: 35, y1: 17, x2: 46, y2: 27, floor: 'deposit', label: true },
  { id: 'storage', name: 'Storage', x1: 48, y1: 17, x2: 62, y2: 27, floor: 'storage', label: true },
  { id: 'scorr', name: 'South Patrol Corridor', x1: 1, y1: 29, x2: 62, y2: 31, floor: 'corridor', label: true },
  { id: 'dock', name: 'Loading Dock', x1: 1, y1: 33, x2: 14, y2: 42, floor: 'dock', label: true },
  { id: 'lobby', name: 'Main Entrance', x1: 16, y1: 33, x2: 46, y2: 42, floor: 'lobby', label: true },
  { id: 'parking', name: 'Underground Parking', x1: 48, y1: 33, x2: 62, y2: 42, floor: 'parking', label: true },
];

/** Open doorways carved into walls (tile rects, inclusive). */
const DOORWAYS: [number, number, number, number][] = [
  [20, 12, 21, 12], // security -> north corridor
  [44, 12, 45, 12], // gallery -> north corridor
  [5, 16, 6, 16], // offices -> north corridor
  [9, 28, 10, 28], // offices -> south corridor
  [15, 21, 15, 22], // offices <-> teller hall
  [21, 16, 22, 16], // teller -> north corridor
  [17, 28, 18, 28], // teller -> south corridor
  [29, 21, 29, 23], // teller <-> central
  [34, 21, 34, 23], // central <-> deposit
  [44, 28, 45, 28], // deposit -> south corridor
  [47, 24, 47, 25], // deposit <-> storage
  [54, 16, 55, 16], // storage -> north corridor
  [7, 32, 8, 32], // dock -> south corridor
  [15, 37, 15, 38], // dock <-> lobby
  [22, 32, 25, 32], // lobby -> south corridor (west)
  [37, 32, 40, 32], // lobby -> south corridor (east)
  [55, 32, 56, 32], // parking -> south corridor
  [47, 37, 47, 38], // lobby <-> parking
];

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

const doorDefs: Omit<DoorDef, 'id' | 'ax' | 'ay'>[] = [
  { key: 'vault', name: 'Vault Door', kind: 'vault', x1: 32, y1: 12, x2: 35, y2: 12 },
  { key: 'server', name: 'Server Room Door', kind: 'security', x1: 7, y1: 12, x2: 8, y2: 12 },
  { key: 'deposit', name: 'Deposit Door', kind: 'security', x1: 40, y1: 16, x2: 41, y2: 16 },
  { key: 'storage', name: 'Storage Door', kind: 'security', x1: 51, y1: 28, x2: 52, y2: 28 },
];
export const DOORS: DoorDef[] = doorDefs.map((d, id) => ({
  ...d,
  id,
  ax: ((d.x1 + d.x2 + 1) / 2) * TILE,
  ay: ((d.y1 + d.y2 + 1) / 2) * TILE,
}));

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
  | 'car';

export interface FurnitureDef {
  kind: FurnitureKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  solid: SolidKind;
  variant?: number;
}

const F = (kind: FurnitureKind, x1: number, y1: number, x2: number, y2: number, solid: SolidKind, variant = 0): FurnitureDef => ({
  kind,
  x1,
  y1,
  x2,
  y2,
  solid,
  variant,
});

export const FURNITURE: FurnitureDef[] = [
  // Server room – rows of racks
  F('rack', 3, 2, 3, 5, Tile.Tall),
  F('rack', 3, 7, 3, 9, Tile.Tall),
  F('rack', 6, 2, 6, 5, Tile.Tall),
  F('rack', 6, 7, 6, 9, Tile.Tall),
  F('rack', 9, 2, 9, 5, Tile.Tall),
  F('rack', 9, 7, 9, 9, Tile.Tall),
  F('rack', 12, 2, 12, 5, Tile.Tall),
  // Security room
  F('console', 17, 1, 24, 1, Tile.Low),
  F('table', 19, 6, 22, 7, Tile.Low),
  F('locker', 25, 6, 25, 9, Tile.Tall),
  // Vault
  F('deposit', 27, 1, 27, 8, Tile.Tall),
  F('deposit', 40, 1, 40, 8, Tile.Tall),
  F('deposit', 29, 1, 30, 1, Tile.Tall),
  F('deposit', 37, 1, 38, 1, Tile.Tall),
  F('pedestal', 31, 3, 31, 3, 0),
  F('pedestal', 36, 3, 36, 3, 0),
  // Gallery
  F('pillar', 47, 3, 47, 3, Tile.Tall),
  F('pillar', 47, 9, 47, 9, Tile.Tall),
  F('display', 58, 3, 60, 3, 0),
  F('display', 58, 9, 60, 9, 0),
  F('pedestal', 61, 6, 61, 6, 0),
  // North corridor
  F('plant', 1, 13, 1, 13, Tile.Low),
  F('plant', 24, 15, 24, 15, Tile.Low),
  F('plant', 47, 13, 47, 13, Tile.Low),
  // Offices
  F('shelf', 8, 17, 12, 17, Tile.Tall),
  F('desk', 3, 19, 5, 20, Tile.Low),
  F('desk', 9, 19, 11, 20, Tile.Low),
  F('desk', 3, 24, 5, 25, Tile.Low),
  F('desk', 9, 24, 11, 25, Tile.Low),
  F('sofa', 13, 24, 14, 26, Tile.Low),
  F('plant', 1, 27, 1, 27, Tile.Low),
  // Teller hall
  F('counter', 18, 20, 20, 20, Tile.Low),
  F('counter', 24, 20, 27, 20, Tile.Low),
  F('pillar', 19, 25, 19, 25, Tile.Tall),
  F('pillar', 26, 25, 26, 25, Tile.Tall),
  // Deposit boxes
  F('deposit', 35, 17, 39, 17, Tile.Tall),
  F('deposit', 42, 17, 46, 17, Tile.Tall),
  F('cabinet', 37, 21, 39, 21, Tile.Tall),
  F('cabinet', 42, 21, 44, 21, Tile.Tall),
  // Storage
  F('crate', 50, 19, 51, 20, Tile.Tall),
  F('crate', 56, 19, 57, 20, Tile.Tall),
  F('crate', 60, 20, 61, 21, Tile.Tall),
  F('crate', 49, 24, 50, 25, Tile.Tall),
  F('crate', 56, 24, 58, 25, Tile.Tall),
  F('pallet', 53, 23, 54, 23, Tile.Low),
  // South corridor
  F('plant', 14, 29, 14, 29, Tile.Low),
  F('plant', 46, 31, 46, 31, Tile.Low),
  // Loading dock
  F('pallet', 2, 34, 3, 35, Tile.Low),
  F('crate', 12, 33, 13, 33, Tile.Tall),
  F('truck', 9, 36, 12, 41, Tile.Tall),
  // Main entrance
  F('reception', 29, 35, 34, 35, Tile.Low),
  F('pillar', 20, 36, 20, 36, Tile.Tall),
  F('pillar', 42, 36, 42, 36, Tile.Tall),
  F('pillar', 20, 40, 20, 40, Tile.Tall),
  F('pillar', 42, 40, 42, 40, Tile.Tall),
  F('sofa', 24, 38, 25, 38, Tile.Low),
  F('sofa', 38, 38, 39, 38, Tile.Low),
  F('plant', 16, 33, 16, 33, Tile.Low),
  F('plant', 46, 33, 46, 33, Tile.Low),
  // Parking
  F('car', 50, 35, 51, 37, Tile.Low, 0),
  F('car', 54, 35, 55, 37, Tile.Low, 1),
  F('car', 58, 35, 59, 37, Tile.Low, 2),
  F('pillar', 52, 40, 52, 40, Tile.Tall),
  F('pillar', 56, 40, 56, 40, Tile.Tall),
];

// ── Extraction ───────────────────────────────────────────────
export interface ExtractionDef {
  id: number;
  name: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}
export const EXTRACTIONS: ExtractionDef[] = [
  { id: 0, name: 'Loading Dock', x1: 1, y1: 39, x2: 5, y2: 42 },
  { id: 1, name: 'Underground Parking', x1: 59, y1: 39, x2: 62, y2: 42 },
  { id: 2, name: 'Emergency Exit', x1: 59, y1: 13, x2: 62, y2: 15 },
];
export function extractionRect(e: ExtractionDef) {
  return { x: e.x1 * TILE, y: e.y1 * TILE, w: (e.x2 - e.x1 + 1) * TILE, h: (e.y2 - e.y1 + 1) * TILE };
}
export function inExtraction(e: ExtractionDef, x: number, y: number): boolean {
  const r = extractionRect(e);
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

// ── Spawns ───────────────────────────────────────────────────
const tc = (t: number) => (t + 0.5) * TILE;
export const PLAYER_SPAWNS: { x: number; y: number }[] = [
  [27, 40], [29, 40], [31, 40], [33, 40], [35, 40], [37, 40], [28, 41.6], [36, 41.6],
].map(([x, y]) => ({ x: tc(x), y: tc(y) }));

// ── Loot spawn table ─────────────────────────────────────────
export interface LootSpawnDef {
  x: number;
  y: number;
  pool: LootType[];
  chance: number; // probability that something spawns here
  room: string;
}
const L = (room: string, x: number, y: number, pool: LootType[], chance = 1): LootSpawnDef => ({
  room,
  x: tc(x),
  y: tc(y),
  pool,
  chance,
});
export const LOOT_SPAWNS: LootSpawnDef[] = [
  // Server room (behind security door)
  L('server', 4.5, 3, ['diamond', 'gold']),
  L('server', 7.5, 4, ['gold', 'jewellery']),
  L('server', 10.5, 8, ['diamond', 'gold']),
  L('server', 13, 10, ['gold']),
  L('server', 1.5, 10, ['jewellery', 'cash']),
  // Security room
  L('security', 17, 9, ['cash']),
  L('security', 23, 4, ['cash', 'jewellery']),
  // Vault
  L('vault', 31, 3, ['secret']),
  L('vault', 36, 3, ['secret']),
  L('vault', 29, 6, ['gold']),
  L('vault', 30, 9, ['gold']),
  L('vault', 37, 6, ['gold']),
  L('vault', 38, 9, ['diamond', 'gold']),
  L('vault', 33.5, 6, ['diamond']),
  // Gallery
  L('gallery', 44, 4, ['jewellery']),
  L('gallery', 59, 4.2, ['artifact']),
  L('gallery', 59, 7.8, ['artifact']),
  L('gallery', 61, 6, ['diamond']),
  // Offices
  L('offices', 7, 22, ['jewellery']),
  L('offices', 12.5, 22, ['diamond', 'jewellery']),
  L('offices', 2, 22, ['cash']),
  L('offices', 7, 18.5, ['cash', 'jewellery']),
  L('offices', 4, 26.5, ['cash']),
  // Teller hall
  L('teller', 19, 18, ['cash']),
  L('teller', 25, 18, ['cash']),
  L('teller', 27.5, 18, ['cash', 'jewellery']),
  L('teller', 22.5, 24, ['cash']),
  L('teller', 17, 26, ['jewellery']),
  L('teller', 24, 26, ['cash']),
  // Deposit boxes
  L('deposit', 36, 19, ['jewellery']),
  L('deposit', 45, 19, ['jewellery', 'gold']),
  L('deposit', 38, 24, ['jewellery']),
  L('deposit', 43.5, 24, ['gold']),
  L('deposit', 40.5, 22, ['gold', 'diamond']),
  L('deposit', 36, 26, ['gold']),
  // Storage
  L('storage', 53, 21, ['gold']),
  L('storage', 59, 23, ['gold', 'cash']),
  L('storage', 49, 22, ['cash']),
  L('storage', 54, 26, ['cash']),
  L('storage', 61, 18, ['diamond', 'gold']),
  // Corridors
  L('ncorr', 12, 14, ['cash'], 0.6),
  L('scorr', 34, 30, ['cash'], 0.6),
  // Dock
  L('dock', 6, 35, ['cash']),
  L('dock', 13.5, 35, ['gold', 'cash']),
  L('dock', 7, 41, ['cash'], 0.7),
  // Lobby
  L('lobby', 18, 38, ['cash']),
  L('lobby', 44, 38, ['cash']),
  // Parking
  L('parking', 53, 34, ['cash', 'jewellery']),
  L('parking', 61, 35, ['gold'], 0.7),
];

/** Bonus loot that appears when security escalates — high value, hard to reach. */
export const ESCALATION_LOOT: LootSpawnDef[] = [
  L('vault', 33.5, 3, ['secret']),
  L('gallery', 61, 3, ['artifact']),
  L('server', 13, 6.5, ['diamond']),
];

// ── Gadget crates ────────────────────────────────────────────
export const GADGET_CRATES: { x: number; y: number }[] = [
  [24, 10], [13, 18.5], [39.5, 26], [61, 26], [17, 41], [45, 41], [13.5, 42], [49, 42], [2, 15],
].map(([x, y]) => ({ x: tc(x), y: tc(y) }));

// ── Security console ─────────────────────────────────────────
export const SECURITY_CONSOLE = { x: tc(20.5), y: tc(2) - 8 };

// ── Cameras ──────────────────────────────────────────────────
export interface CameraDef {
  id: number;
  x: number;
  y: number;
  base: number; // radians, 0 = east, +π/2 = south
  sweep: number; // half-angle of sweep (radians)
  speed: number; // sweep cycles per second (radians of phase)
}
const deg = (d: number) => (d * Math.PI) / 180;
const C = (x: number, y: number, baseDeg: number, sweepDeg: number, speed = 0.45) => ({
  x: x * TILE,
  y: y * TILE,
  base: deg(baseDeg),
  sweep: deg(sweepDeg),
  speed,
});
export const CAMERAS: CameraDef[] = [
  C(14.75, 1.25, 135, 32),
  C(16.25, 1.25, 45, 30),
  C(27.25, 11.75, -45, 30, 0.38),
  C(40.75, 11.75, -135, 30, 0.38),
  C(42.25, 1.25, 40, 35, 0.5),
  C(28.75, 17.25, 135, 32),
  C(35.25, 27.75, -45, 32),
  C(25.5, 13.2, 90, 68, 0.32),
  C(47.5, 29.2, 90, 68, 0.32),
  C(62.75, 17.25, 135, 30),
  C(46.75, 33.25, 135, 28),
  C(62.75, 33.25, 135, 30),
  C(1.25, 33.25, 45, 30),
].map((c, id) => ({ id, ...c }));

// ── Lasers ───────────────────────────────────────────────────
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
const V = (col: number, r1: number, r2: number) => ({ x1: tc(col), y1: r1 * TILE, x2: tc(col), y2: (r2 + 1) * TILE });
const H = (row: number, c1: number, c2: number) => ({ x1: c1 * TILE, y1: tc(row), x2: (c2 + 1) * TILE, y2: tc(row) });
export const LASERS: LaserDef[] = [
  { ...V(49, 1, 11), period: 4, on: 2.4, offset: 0, escalationOnly: false },
  { ...V(52, 1, 11), period: 4, on: 2.4, offset: 1.3, escalationOnly: false },
  { ...V(55, 1, 11), period: 4, on: 2.4, offset: 2.6, escalationOnly: false },
  { ...H(22, 30, 33), period: 3.5, on: 1.8, offset: 0.5, escalationOnly: true },
  { ...H(5, 28, 39), period: 3.2, on: 1.9, offset: 1.1, escalationOnly: true },
].map((l, id) => ({ id, ...l }));

export function laserActiveAt(l: LaserDef, t: number, escalated: boolean): boolean {
  if (l.escalationOnly && !escalated) return false;
  const period = escalated ? l.period * 0.8 : l.period;
  const on = escalated ? Math.min(period - 0.6, l.on * 0.95) : l.on;
  const p = (((t + l.offset) % period) + period) % period;
  return p < on;
}

// ── Guard routes (tile coordinates) ──────────────────────────
export const GUARD_ROUTES: { name: string; points: [number, number][] }[] = [
  { name: 'North Patrol', points: [[3, 14], [57, 14]] },
  { name: 'South Patrol', points: [[58, 30], [3, 30]] },
  { name: 'Teller Sweep', points: [[22, 18], [22, 26], [27, 22], [31, 22], [31, 14], [22, 14]] },
  { name: 'Deposit Round', points: [[37, 23], [45, 25], [54, 22], [59, 26], [54, 18], [41, 19]] },
  { name: 'Office Round', points: [[4, 22], [12, 22], [7, 30], [7, 37], [13, 40], [7, 34]] },
  { name: 'Security Detail', points: [[20, 8], [20, 14], [12, 14], [26, 14]] },
  { name: 'Gallery Watch', points: [[44, 10], [60, 6], [44, 3]] },
  { name: 'Parking Sweep', points: [[49, 34], [61, 34], [57, 40], [49, 41]] },
];
export const GUARD_ROUTE_ORDER = [0, 1, 2, 3, 4, 5, 6, 7];
export const REINFORCEMENT_ROUTES: { name: string; points: [number, number][] }[] = [
  { name: 'Lobby Response', points: [[18, 34], [44, 34], [31, 37]] },
  { name: 'Vault Response', points: [[31, 14], [31, 30], [38, 14]] },
];

// ── Grid construction ────────────────────────────────────────
export interface FacilityGrid {
  w: number;
  h: number;
  tiles: Uint8Array;
  /** door index + 1 for door tiles, 0 otherwise */
  doors: Uint8Array;
}

let cachedGrid: FacilityGrid | null = null;

export function getFacilityGrid(): FacilityGrid {
  if (cachedGrid) return cachedGrid;
  const tiles = new Uint8Array(MAP_W * MAP_H).fill(Tile.Wall);
  const doors = new Uint8Array(MAP_W * MAP_H);
  const set = (x: number, y: number, v: number) => {
    if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) tiles[y * MAP_W + x] = v;
  };
  const fillRect = (x1: number, y1: number, x2: number, y2: number, v: number) => {
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) set(x, y, v);
  };
  for (const r of ROOMS) fillRect(r.x1, r.y1, r.x2, r.y2, Tile.Floor);
  for (const d of DOORWAYS) fillRect(d[0], d[1], d[2], d[3], Tile.Floor);
  for (const d of DOORS) {
    fillRect(d.x1, d.y1, d.x2, d.y2, Tile.Floor);
    for (let y = d.y1; y <= d.y2; y++) for (let x = d.x1; x <= d.x2; x++) doors[y * MAP_W + x] = d.id + 1;
  }
  for (const f of FURNITURE) if (f.solid) fillRect(f.x1, f.y1, f.x2, f.y2, f.solid);
  cachedGrid = { w: MAP_W, h: MAP_H, tiles, doors };
  return cachedGrid;
}

export function roomAt(x: number, y: number): RoomDef | undefined {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  return ROOMS.find((r) => tx >= r.x1 && tx <= r.x2 && ty >= r.y1 && ty <= r.y2);
}
