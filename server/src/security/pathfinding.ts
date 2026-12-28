// A* on the facility tile grid. Used by guards to navigate around walls.
import { MAP_H, MAP_W, TILE, tileSolid, type DoorState, type Vec } from '@heist/shared';

const N = MAP_W * MAP_H;
const gScore = new Float32Array(N);
const fScore = new Float32Array(N);
const cameFrom = new Int32Array(N);
const closed = new Uint8Array(N);
const inOpen = new Uint8Array(N);

const DIRS: [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

class MinHeap {
  private data: number[] = [];
  constructor(private score: Float32Array) {}
  get size() {
    return this.data.length;
  }
  push(v: number) {
    const d = this.data;
    d.push(v);
    let i = d.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.score[d[p]] <= this.score[d[i]]) break;
      [d[p], d[i]] = [d[i], d[p]];
      i = p;
    }
  }
  pop(): number {
    const d = this.data;
    const top = d[0];
    const last = d.pop()!;
    if (d.length > 0) {
      d[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < d.length && this.score[d[l]] < this.score[d[m]]) m = l;
        if (r < d.length && this.score[d[r]] < this.score[d[m]]) m = r;
        if (m === i) break;
        [d[m], d[i]] = [d[i], d[m]];
        i = m;
      }
    }
    return top;
  }
}

export function toTile(v: number) {
  return Math.max(0, Math.min(Math.floor(v / TILE), MAP_W - 1));
}

/** Nearest walkable tile to the given world point (spiral search). */
export function nearestWalkable(x: number, y: number, doors: DoorState): [number, number] | null {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (!tileSolid(tx, ty, doors)) return [tx, ty];
  for (let r = 1; r < 5; r++) {
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        if (!tileSolid(tx + dx, ty + dy, doors)) return [tx + dx, ty + dy];
      }
  }
  return null;
}

/**
 * Returns world-space waypoints (tile centres) from start to goal, excluding the start tile.
 * `extraCost` (one entry per tile) makes a route prefer to go round certain tiles.
 */
export function findPath(sx: number, sy: number, gx: number, gy: number, doors: DoorState, extraCost?: Float32Array, maxNodes = 3000): Vec[] | null {
  const s = nearestWalkable(sx, sy, doors);
  const g = nearestWalkable(gx, gy, doors);
  if (!s || !g) return null;
  const start = s[1] * MAP_W + s[0];
  const goal = g[1] * MAP_W + g[0];
  if (start === goal) return [{ x: gx, y: gy }];

  closed.fill(0);
  inOpen.fill(0);
  gScore.fill(Infinity);
  const h = (i: number) => {
    const x = i % MAP_W;
    const y = (i / MAP_W) | 0;
    const dx = Math.abs(x - g[0]);
    const dy = Math.abs(y - g[1]);
    return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
  };
  const open = new MinHeap(fScore);
  gScore[start] = 0;
  fScore[start] = h(start);
  cameFrom[start] = -1;
  open.push(start);
  inOpen[start] = 1;
  let expanded = 0;

  while (open.size > 0) {
    const cur = open.pop();
    if (closed[cur]) continue;
    if (cur === goal) break;
    closed[cur] = 1;
    if (++expanded > maxNodes) return null;
    const cx = cur % MAP_W;
    const cy = (cur / MAP_W) | 0;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (tileSolid(nx, ny, doors)) continue;
      if (dx !== 0 && dy !== 0 && (tileSolid(cx + dx, cy, doors) || tileSolid(cx, cy + dy, doors))) continue;
      const ni = ny * MAP_W + nx;
      if (closed[ni]) continue;
      const ng = gScore[cur] + cost + (extraCost ? extraCost[ni] : 0);
      if (ng < gScore[ni]) {
        gScore[ni] = ng;
        fScore[ni] = ng + h(ni);
        cameFrom[ni] = cur;
        open.push(ni);
        inOpen[ni] = 1;
      }
    }
  }
  if (gScore[goal] === Infinity) return null;
  const out: Vec[] = [];
  let c = goal;
  while (c !== start && c !== -1) {
    out.push({ x: ((c % MAP_W) + 0.5) * TILE, y: (((c / MAP_W) | 0) + 0.5) * TILE });
    c = cameFrom[c];
  }
  out.reverse();
  return out;
}
