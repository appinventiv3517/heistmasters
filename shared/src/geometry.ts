// Collision, line-of-sight and math helpers shared by client prediction and
// the authoritative server simulation. Both sides MUST use these functions so
// that legitimate client movement always validates on the server.
import { TILE } from './constants';
import { MAP_H, MAP_W, Tile, type FacilityGrid } from './map';

/** Collision state of one running match: which bank it is in and which doors are open. */
export interface DoorState {
  readonly grid: FacilityGrid;
  readonly open: ReadonlyArray<boolean>; // index = door id
}

export interface Vec {
  x: number;
  y: number;
}

export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);
export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function lerpAngle(a: number, b: number, t: number): number {
  return a + angleDiff(a, b) * t;
}

export function pointSegmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = clamp(t, 0, 1);
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}

/** Is tile (tx,ty) solid for movement? */
export function tileSolid(tx: number, ty: number, doors: DoorState): boolean {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  const g = doors.grid;
  const i = ty * MAP_W + tx;
  if (g.tiles[i] !== Tile.Floor) return true;
  const d = g.doors[i];
  return d > 0 && !doors.open[d - 1];
}

/** Does tile (tx,ty) block sight? */
export function tileOpaque(tx: number, ty: number, doors: DoorState): boolean {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  const g = doors.grid;
  const i = ty * MAP_W + tx;
  const t = g.tiles[i];
  if (t === Tile.Wall || t === Tile.Tall) return true;
  const d = g.doors[i];
  return d > 0 && !doors.open[d - 1];
}

export function circleCollides(x: number, y: number, r: number, doors: DoorState): boolean {
  const minX = Math.floor((x - r) / TILE);
  const maxX = Math.floor((x + r) / TILE);
  const minY = Math.floor((y - r) / TILE);
  const maxY = Math.floor((y + r) / TILE);
  for (let ty = minY; ty <= maxY; ty++) {
    for (let tx = minX; tx <= maxX; tx++) {
      if (!tileSolid(tx, ty, doors)) continue;
      const cx = clamp(x, tx * TILE, tx * TILE + TILE);
      const cy = clamp(y, ty * TILE, ty * TILE + TILE);
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy < r * r - 0.01) return true;
    }
  }
  return false;
}

/**
 * Move a circle by (dx,dy) with axis-separated sliding collision. Deterministic
 * sub-stepping so long frames cannot tunnel through walls.
 */
export function moveCircle(x: number, y: number, dx: number, dy: number, r: number, doors: DoorState): Vec {
  const len = Math.hypot(dx, dy);
  if (len === 0) return { x, y };
  const steps = Math.max(1, Math.ceil(len / 4));
  const sx = dx / steps;
  const sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0) {
      const nx = x + sx;
      if (!circleCollides(nx, y, r, doors)) x = nx;
    }
    if (sy !== 0) {
      const ny = y + sy;
      if (!circleCollides(x, ny, r, doors)) y = ny;
    }
  }
  return { x, y };
}

/** Server-side path validation: does the straight path cross any solid geometry? */
export function pathBlocked(x0: number, y0: number, x1: number, y1: number, r: number, doors: DoorState): boolean {
  const len = dist(x0, y0, x1, y1);
  const steps = Math.max(1, Math.ceil(len / 3));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (circleCollides(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, doors)) return true;
  }
  return false;
}

/** Grid DDA ray cast. Returns distance travelled before hitting an opaque tile (or maxDist). */
export function raycast(x: number, y: number, angle: number, maxDist: number, doors: DoorState): number {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let tx = Math.floor(x / TILE);
  let ty = Math.floor(y / TILE);
  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const tDeltaX = dx === 0 ? Infinity : Math.abs(TILE / dx);
  const tDeltaY = dy === 0 ? Infinity : Math.abs(TILE / dy);
  let tMaxX = dx === 0 ? Infinity : ((dx > 0 ? (tx + 1) * TILE - x : x - tx * TILE) / Math.abs(dx));
  let tMaxY = dy === 0 ? Infinity : ((dy > 0 ? (ty + 1) * TILE - y : y - ty * TILE) / Math.abs(dy));
  let t = 0;
  // Cameras sit on walls – ignore the tile we start in.
  for (let i = 0; i < 200; i++) {
    if (tMaxX < tMaxY) {
      t = tMaxX;
      tMaxX += tDeltaX;
      tx += stepX;
    } else {
      t = tMaxY;
      tMaxY += tDeltaY;
      ty += stepY;
    }
    if (t >= maxDist) return maxDist;
    if (tileOpaque(tx, ty, doors)) return t;
  }
  return maxDist;
}

export function lineOfSight(x0: number, y0: number, x1: number, y1: number, doors: DoorState): boolean {
  const d = dist(x0, y0, x1, y1);
  if (d < 1) return true;
  const a = Math.atan2(y1 - y0, x1 - x0);
  return raycast(x0, y0, a, d, doors) >= d - 0.5;
}

export function inCone(ox: number, oy: number, facing: number, fov: number, range: number, px: number, py: number): boolean {
  const d = dist(ox, oy, px, py);
  if (d > range) return false;
  const a = Math.atan2(py - oy, px - ox);
  return Math.abs(angleDiff(facing, a)) <= fov / 2;
}

export function tileCenter(tx: number, ty: number): Vec {
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}

/** Find a free floor position near (x,y) for dropping items. */
export function findFreeSpot(x: number, y: number, r: number, doors: DoorState, rand: () => number = Math.random): Vec {
  for (let attempt = 0; attempt < 30; attempt++) {
    const rad = 14 + attempt * 2.5;
    const a = rand() * Math.PI * 2;
    const nx = x + Math.cos(a) * rad;
    const ny = y + Math.sin(a) * rad;
    if (!circleCollides(nx, ny, r, doors) && lineOfSight(x, y, nx, ny, doors)) return { x: nx, y: ny };
  }
  return { x, y };
}
