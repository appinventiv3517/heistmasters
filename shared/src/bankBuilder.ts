// Small helpers for authoring banks in tile coordinates.
import { TILE, type LootType } from './constants';
import {
  MAP_H,
  MAP_W,
  Tile,
  type BankDef,
  type CameraDef,
  type DoorDef,
  type FacilityGrid,
  type FurnitureDef,
  type FurnitureKind,
  type LaserDef,
  type LootSpawnDef,
  type SolidKind,
} from './map';

export { Tile };

type Rect = [number, number, number, number];
type Point = [number, number];

/** Tile coordinate → world-space centre of that tile. */
export const tc = (t: number) => (t + 0.5) * TILE;
const deg = (d: number) => (d * Math.PI) / 180;

export const F = (kind: FurnitureKind, x1: number, y1: number, x2: number, y2: number, solid: SolidKind, variant = 0): FurnitureDef => ({ kind, x1, y1, x2, y2, solid, variant });
export const L = (room: string, x: number, y: number, pool: LootType[], chance = 1): LootSpawnDef => ({ room, x: tc(x), y: tc(y), pool, chance });
export const C = (x: number, y: number, baseDeg: number, sweepDeg: number, speed = 0.45): Omit<CameraDef, 'id'> => ({ x: x * TILE, y: y * TILE, base: deg(baseDeg), sweep: deg(sweepDeg), speed });
/** Vertical laser in a column spanning rows r1..r2. */
export const V = (col: number, r1: number, r2: number) => ({ x1: tc(col), y1: r1 * TILE, x2: tc(col), y2: (r2 + 1) * TILE });
/** Horizontal laser in a row spanning columns c1..c2. */
export const H = (row: number, c1: number, c2: number) => ({ x1: c1 * TILE, y1: tc(row), x2: (c2 + 1) * TILE, y2: tc(row) });

export interface BankSpec extends Omit<BankDef, 'doors' | 'playerSpawns' | 'gadgetCrates' | 'cameras' | 'lasers' | 'grid'> {
  doorways: Rect[];
  /** Doors must be one tile tall (set into a horizontal wall) – the door art slides sideways. */
  doors: Omit<DoorDef, 'id' | 'ax' | 'ay'>[];
  playerSpawns: Point[];
  gadgetCrates: Point[];
  cameras: Omit<CameraDef, 'id'>[];
  lasers: Omit<LaserDef, 'id'>[];
}

function buildGrid(spec: BankSpec): FacilityGrid {
  const tiles = new Uint8Array(MAP_W * MAP_H).fill(Tile.Wall);
  const doors = new Uint8Array(MAP_W * MAP_H);
  const fill = (target: Uint8Array, x1: number, y1: number, x2: number, y2: number, v: number) => {
    for (let y = Math.max(0, y1); y <= Math.min(MAP_H - 1, y2); y++) for (let x = Math.max(0, x1); x <= Math.min(MAP_W - 1, x2); x++) target[y * MAP_W + x] = v;
  };
  for (const r of spec.rooms) fill(tiles, r.x1, r.y1, r.x2, r.y2, Tile.Floor);
  for (const d of spec.doorways) fill(tiles, ...d, Tile.Floor);
  spec.doors.forEach((d, id) => {
    fill(tiles, d.x1, d.y1, d.x2, d.y2, Tile.Floor);
    fill(doors, d.x1, d.y1, d.x2, d.y2, id + 1);
  });
  for (const f of spec.furniture) if (f.solid) fill(tiles, f.x1, f.y1, f.x2, f.y2, f.solid);
  return { w: MAP_W, h: MAP_H, tiles, doors };
}

const toPoint = ([x, y]: Point) => ({ x: tc(x), y: tc(y) });

export function defineBank(spec: BankSpec): BankDef {
  const { doorways: _doorways, ...rest } = spec;
  return {
    ...rest,
    doors: spec.doors.map((d, id) => ({ ...d, id, ax: ((d.x1 + d.x2 + 1) / 2) * TILE, ay: ((d.y1 + d.y2 + 1) / 2) * TILE })),
    playerSpawns: spec.playerSpawns.map(toPoint),
    gadgetCrates: spec.gadgetCrates.map(toPoint),
    cameras: spec.cameras.map((c, id) => ({ id, ...c })),
    lasers: spec.lasers.map((l, id) => ({ id, ...l })),
    grid: buildGrid(spec),
  };
}
