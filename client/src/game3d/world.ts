// Turns a bank definition into a 3D building: textured floor, walls and furniture.
import * as THREE from 'three';
import { extractionRect, MAP_H, MAP_W, TILE, Tile, type BankDef, type DoorDef, type FurnitureDef } from '@heist/shared';
import { FLOOR_BASE, shade } from '../game/maps/palette';
import { wallTexture } from './textures';
import { Bag, ball, box, gem, pill, ringGeo, tube } from './bag';

export const WALL_H = 1.45;
const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Where lamps hang: one per ordinary room, several along halls. */
function lampSpots(bank: BankDef) {
  const out: { x: number; z: number; r: number; color: number }[] = [];
  for (const q of bank.rooms) {
    const w = q.x2 - q.x1 + 1;
    const d = q.y2 - q.y1 + 1;
    const nx = Math.max(1, Math.round(w / 9));
    const nz = Math.max(1, Math.round(d / 9));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push({ x: q.x1 + ((i + 0.5) / nx) * w, z: q.y1 + ((j + 0.5) / nz) * d, r: 4.6, color: q.id === 'vault' ? bank.theme.accent : 0xffdca6 });
  }
  return out;
}

function paintFloor(bank: BankDef, px: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = MAP_W * px;
  c.height = MAP_H * px;
  const g = c.getContext('2d')!;
  const { theme, grid } = bank;
  g.fillStyle = css(shade(theme.wall, 0.5));
  g.fillRect(0, 0, c.width, c.height);
  const isWall = (x: number, y: number) => x < 0 || y < 0 || x >= MAP_W || y >= MAP_H || grid.tiles[y * MAP_W + x] === Tile.Wall;
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      if (isWall(x, y)) continue;
      const room = bank.rooms.find((r) => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2);
      const base = room ? (theme.floors[room.floor] ?? FLOOR_BASE[room.floor]) : shade(theme.wall, 1.3);
      const n = noise(x, y);
      const polished = room && ['marble', 'lobby', 'vault', 'deposit'].includes(room.floor);
      g.fillStyle = css(shade(base, 1.7 * (polished && (x + y) % 2 ? 1.18 : 0.96 + n * 0.1)));
      g.fillRect(x * px, y * px, px, px);
      g.strokeStyle = 'rgba(0,0,0,.38)';
      g.lineWidth = px * 0.035;
      g.strokeRect(x * px, y * px, px, px);
      if (polished && n > 0.55) {
        g.strokeStyle = 'rgba(255,255,255,.1)';
        g.beginPath();
        g.moveTo((x + n * 0.6) * px, y * px);
        g.lineTo((x + 1) * px, (y + 0.3 + n * 0.5) * px);
        g.stroke();
      }
      if (theme.motif === 'stars' && n > 0.35) {
        g.fillStyle = css(n > 0.7 ? 0xffffff : theme.secondary, 0.75);
        g.beginPath();
        g.arc((x + noise(y, x)) * px, (y + n) * px, px * (n > 0.9 ? 0.05 : 0.025), 0, 7);
        g.fill();
      } else if (theme.motif === 'bubbles') {
        g.strokeStyle = css(0x9ff5ee, 0.16);
        g.beginPath();
        g.arc((x + 0.5) * px, (y + 0.6 + n * 0.2) * px, px * 0.4, Math.PI * 1.15, Math.PI * 1.8);
        g.stroke();
      } else if (theme.motif === 'gears' && n > 0.85) {
        g.strokeStyle = css(theme.accent, 0.4);
        g.beginPath();
        g.arc((x + 0.5) * px, (y + 0.5) * px, px * 0.15, 0, 7);
        g.stroke();
      }
    }
  // Emblems, corridor strips and room names.
  for (const r of bank.rooms) {
    const cx = ((r.x1 + r.x2 + 1) / 2) * px;
    const cy = ((r.y1 + r.y2 + 1) / 2) * px;
    if (r.id === 'lobby' || r.id === 'vault') {
      for (const [k, w] of [[2.6, 0.14], [2.1, 0.06], [1, 0.06]]) {
        g.strokeStyle = css(k === 2.1 ? theme.secondary : theme.accent, 0.6);
        g.lineWidth = px * w;
        g.beginPath();
        g.arc(cx, cy + (r.id === 'lobby' ? px * 1.5 : 0), px * k, 0, 7);
        g.stroke();
      }
    }
    if (r.floor === 'corridor') {
      g.fillStyle = css(theme.accent, 0.32);
      if (r.x2 - r.x1 >= r.y2 - r.y1) g.fillRect(r.x1 * px, cy - px * 0.05, (r.x2 - r.x1 + 1) * px, px * 0.1);
      else g.fillRect(cx - px * 0.05, r.y1 * px, px * 0.1, (r.y2 - r.y1 + 1) * px);
    }
    if (!r.label) continue;
    g.save();
    g.font = `700 ${px * 0.5}px "Chakra Petch", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(235,242,255,.42)';
    const vertical = r.label === 'vertical';
    g.translate(cx, vertical ? (r.y1 + 3) * px : r.label === 'repeat' ? cy - px * 0.6 : (r.y2 - 0.9) * px);
    if (vertical) g.rotate(-Math.PI / 2);
    g.fillText(r.name.toUpperCase(), 0, 0);
    g.restore();
  }
  // Contact shadows: soft dark edges where floor meets walls and furniture.
  // Drawn small and blurred once: a filter on every rectangle would freeze the page.
  const q = 12;
  const flat = document.createElement('canvas');
  const soft = document.createElement('canvas');
  flat.width = soft.width = MAP_W * q;
  flat.height = soft.height = MAP_H * q;
  const fg = flat.getContext('2d')!;
  for (const f of bank.furniture) if (f.solid) fg.fillRect((f.x1 - 0.12) * q, (f.y1 - 0.05) * q, (f.x2 - f.x1 + 1.24) * q, (f.y2 - f.y1 + 1.3) * q);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (isWall(x, y)) fg.fillRect((x - 0.22) * q, (y - 0.12) * q, 1.44 * q, 1.42 * q);
  const sg = soft.getContext('2d')!;
  sg.filter = 'blur(2.5px)';
  sg.drawImage(flat, 0, 0);
  g.globalAlpha = 0.6;
  g.drawImage(soft, 0, 0, c.width, c.height);
  g.globalAlpha = 1;
  // Pools of lamplight.
  g.globalCompositeOperation = 'soft-light';
  for (const l of lampSpots(bank)) {
    const rad = l.r * px;
    const grd = g.createRadialGradient(l.x * px, l.z * px, 0, l.x * px, l.z * px, rad);
    grd.addColorStop(0, css(l.color, 0.95));
    grd.addColorStop(1, css(l.color, 0));
    g.fillStyle = grd;
    g.fillRect(l.x * px - rad, l.z * px - rad, rad * 2, rad * 2);
  }
  g.globalCompositeOperation = 'source-over';
  for (const e of bank.extractions) {
    const r = extractionRect(e);
    const k = px / TILE;
    g.fillStyle = 'rgba(34,227,154,.34)';
    g.fillRect(r.x * k, r.y * k, r.w * k, r.h * k);
    g.strokeStyle = 'rgba(94,255,193,.95)';
    g.lineWidth = px * 0.1;
    g.strokeRect((r.x + 3) * k, (r.y + 3) * k, (r.w - 6) * k, (r.h - 6) * k);
    g.fillStyle = '#d6ffef';
    g.font = `700 ${px * 0.62}px "Chakra Petch", sans-serif`;
    g.textAlign = 'center';
    g.fillText('EXIT', (r.x + r.w / 2) * k, (r.y + r.h / 2) * k);
  }
  return c;
}

function furnish(b: Bag, f: FurnitureDef, bank: BankDef) {
  const { accent, secondary, wallFace } = bank.theme;
  const w = f.x2 - f.x1 + 1;
  const d = f.y2 - f.y1 + 1;
  const x = f.x1 + w / 2;
  const z = f.y1 + d / 2;
  /** A box measured from the floor up. */
  const block = (color: number, bw: number, h: number, bd: number, y = 0, dx = 0, dz = 0, lit = false) => b.add(box(), color, { at: [x + dx, y + h / 2, z + dz], size: [bw, h, bd], glow: lit });
  const everyTile = (f2: (tx: number, tz: number, i: number) => void) => {
    let i = 0;
    for (let tz = 0; tz < d; tz++) for (let tx = 0; tx < w; tx++) f2(tx - w / 2 + 0.5, tz - d / 2 + 0.5, i++);
  };
  switch (f.kind) {
    case 'rack':
      block(0x111827, w - 0.16, 1.15, d - 0.06);
      everyTile((tx, tz, i) => {
        for (let k = 0; k < 4; k++) for (const s of [-1, 1]) block((i + k) % 3 ? secondary : 0x22e39a, 0.02, 0.05, 0.62, 0.2 + k * 0.24, tx + s * 0.43, tz, true);
        block(0x1f2a3d, 0.6, 0.03, 0.7, 1.15, tx, tz);
      });
      break;
    case 'console':
      block(0x1b2333, w, 0.55, 0.7);
      everyTile((tx, _t, i) => {
        block(0x0b1220, 0.86, 0.5, 0.08, 0.55, tx, -0.2);
        block([0x22e39a, 0x38bdf8, 0xffb020][i % 3], 0.74, 0.36, 0.02, 0.62, tx, -0.15, true);
      });
      break;
    case 'table':
    case 'desk': {
      const wood = f.kind === 'desk' ? 0x8a5a38 : 0x55637a;
      block(wood, w - 0.1, 0.1, d - 0.1, 0.5);
      for (const sx of [-1, 1]) block(shade(wood, 0.6), 0.14, 0.5, d - 0.3, 0, sx * (w / 2 - 0.2));
      if (f.kind === 'desk') {
        block(0x0f172a, 0.7, 0.42, 0.06, 0.62, 0, -0.2);
        block(0x6cc8ff, 0.6, 0.32, 0.02, 0.67, 0, -0.16, true);
        block(0xf1f5f9, 0.3, 0.03, 0.36, 0.6, -w / 2 + 0.5, 0.3);
      } else block(accent, 0.5, 0.03, 0.4, 0.6, 0.3, 0, true);
      break;
    }
    case 'locker':
    case 'cabinet':
    case 'deposit': {
      const steel = f.kind === 'deposit' ? 0xa9b3c2 : f.kind === 'locker' ? 0x46556e : 0x7b8494;
      block(steel, w - 0.06, 1.05, d - 0.06);
      everyTile((tx, tz) => {
        for (let k = 0; k < 3; k++) {
          for (const s of [-1, 1]) {
            block(shade(steel, 0.65), 0.02, 0.26, 0.8, 0.1 + k * 0.32, tx + s * 0.475, tz);
            block(shade(steel, 0.65), 0.8, 0.26, 0.02, 0.1 + k * 0.32, tx, tz + s * 0.475);
            block(0xf4c84a, 0.1, 0.05, 0.03, 0.2 + k * 0.32, tx + 0.2, tz + s * 0.485);
          }
        }
      });
      break;
    }
    case 'shelf':
      block(0x5b3f28, w - 0.04, 1.1, 0.5, 0, 0, -0.15);
      for (let i = 0; i < w * 6; i++) for (const y of [0.18, 0.62]) block([0x9b2c2c, 0x2b4aa0, 0x2f7d46, 0xb7791f][Math.floor(noise(i + f.x1, y * 9) * 4)], 0.12, 0.3 + noise(i, y) * 0.08, 0.3, y, -w / 2 + 0.12 + i * 0.163, 0.02);
      break;
    case 'pedestal':
      b.add(tube(0.85), 0x8b8f9a, { at: [x, 0.14, z], size: [0.86, 0.28, 0.86] }).add(ringGeo(0.05), accent, { at: [x, 0.28, z], size: 0.74, rot: [Math.PI / 2, 0, 0], glow: true });
      break;
    case 'display':
      block(0x4a3222, w, 0.16, d);
      block(0xbfdbfe, w - 0.1, 0.03, 0.04, 0.17, 0, d / 2 - 0.06, true);
      break;
    case 'pillar':
      b.add(tube(1, 18), 0xd6d3cb, { at: [x, WALL_H / 2, z], size: [0.7, WALL_H, 0.7] });
      block(0xb5b0a6, 0.84, 0.14, 0.84, 0);
      block(0xc9c4ba, 0.84, 0.12, 0.84, WALL_H - 0.02);
      b.add(ringGeo(0.07), accent, { at: [x, WALL_H - 0.14, z], size: 0.72, rot: [Math.PI / 2, 0, 0] });
      break;
    case 'plant':
      b.add(tube(1.25), 0x9a4f2a, { at: [x, 0.17, z], size: [0.4, 0.34, 0.4] });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283;
        b.add(gem(), i % 2 ? 0x2f9e44 : 0x51cf66, { at: [x + Math.cos(a) * 0.2, 0.6, z + Math.sin(a) * 0.2], size: [0.52, 0.18, 0.2], rot: [0, -a, 0.8] });
      }
      break;
    case 'sofa':
      block(0xa32a2a, w - 0.06, 0.3, d - 0.1, 0.06);
      if (w >= d) block(0x7f1d1d, w - 0.06, 0.5, 0.24, 0.1, 0, -d / 2 + 0.2);
      else block(0x7f1d1d, 0.24, 0.5, d - 0.1, 0.1, w / 2 - 0.2);
      break;
    case 'counter':
    case 'reception':
      block(0x5a3d26, w, 0.62, 0.7);
      block(0xe7e2d8, w + 0.06, 0.08, 0.84, 0.62);
      block(accent, w - 0.3, 0.06, 0.02, 0.3, 0, 0.36, true);
      break;
    case 'crate':
      everyTile((tx, tz, i) => {
        const h = 0.7 + noise(f.x1 + i, f.y1) * 0.32;
        block(0x8a5a30, 0.92, h, 0.92, 0, tx, tz);
        block(0x5f3b1c, 0.96, 0.08, 0.96, h - 0.12, tx, tz);
        block(0x5f3b1c, 0.96, 0.08, 0.96, 0.04, tx, tz);
      });
      break;
    case 'pallet':
      block(0xa9742f, w - 0.1, 0.12, d - 0.1);
      block(0x52637d, w - 0.4, 0.42, d - 0.35, 0.12);
      break;
    case 'truck':
      block(0xe5e7eb, w - 0.2, 1.25, d - 1.5, 0.22, 0, -0.65);
      block(0x2563eb, w - 0.3, 0.85, 1.2, 0.22, 0, d / 2 - 0.7);
      block(0xa5d8ff, w - 0.6, 0.3, 0.04, 0.68, 0, d / 2 - 0.1);
      for (const s of [-1, 1]) {
        block(0xfff6cf, 0.24, 0.14, 0.04, 0.36, s * (w / 2 - 0.5), d / 2 - 0.09, true);
        for (const dz of [-d / 2 + 0.8, d / 2 - 0.8]) b.add(tube(), 0x15171d, { at: [x + s * (w / 2 - 0.12), 0.26, z + dz], size: [0.52, 0.2, 0.52], rot: [0, 0, Math.PI / 2] });
      }
      break;
    case 'car': {
      const paint = [0xe03131, 0x1c9ddb, 0x2f9e44][(f.variant ?? 0) % 3];
      block(paint, w - 0.35, 0.36, d - 0.2, 0.18);
      block(0x182033, w - 0.6, 0.32, d * 0.48, 0.54);
      block(paint, w - 0.66, 0.05, d * 0.42, 0.85);
      for (const s of [-1, 1]) {
        block(0xfff6cf, 0.24, 0.1, 0.03, 0.36, s * 0.5, -d / 2 + 0.09, true);
        block(0xff2f4a, 0.24, 0.1, 0.03, 0.36, s * 0.5, d / 2 - 0.09, true);
        for (const dz of [-d / 2 + 0.6, d / 2 - 0.6]) b.add(tube(), 0x15171d, { at: [x + s * (w / 2 - 0.2), 0.2, z + dz], size: [0.4, 0.16, 0.4], rot: [0, 0, Math.PI / 2] });
      }
      break;
    }
    case 'tank':
      block(shade(wallFace, 0.9), w - 0.08, 0.22, d - 0.08);
      b.add(pill(), secondary, { at: [x, 0.62, z], size: [w * 0.62, 0.36, d * 0.62], glow: false });
      block(accent, w - 0.2, 0.05, d - 0.2, 0.22, 0, 0, true);
      break;
    case 'gear': {
      const r = Math.min(w, d) / 2 - 0.3;
      block(shade(wallFace, 0.6), w - 0.05, 0.3, d - 0.05);
      b.add(tube(1, 24), accent, { at: [x, 0.42, z], size: [r * 2, 0.24, r * 2] }).add(tube(), shade(accent, 0.55), { at: [x, 0.58, z], size: [r * 0.7, 0.16, r * 0.7] });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.283;
        b.add(box(), accent, { at: [x + Math.cos(a) * r, 0.42, z + Math.sin(a) * r], size: [0.34, 0.24, 0.24], rot: [0, -a, 0] });
      }
      break;
    }
    case 'reactor':
      b.add(tube(1.1, 24), 0x2a2550, { at: [x, 0.2, z], size: [w * 0.9, 0.4, d * 0.9] }).add(ball(), accent, { at: [x, 0.95, z], size: 1.3, glow: true });
      for (const r of [0.5, 1.6, 2.6]) b.add(ringGeo(0.03), secondary, { at: [x, 0.95, z], size: 2.1, rot: [r, r * 0.7, 0], glow: true });
      break;
  }
}

/** Places that should cast coloured light; the view gives real lights to the nearest few. */
export interface Lamp {
  x: number;
  z: number;
  color: number;
  power: number;
}

export function buildWorld(bank: BankDef, quality: { floorPx: number; outline: boolean; anisotropy: number }) {
  const root = new THREE.Group();
  const tex = new THREE.CanvasTexture(paintFloor(bank, quality.floorPx));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = quality.anisotropy;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W, MAP_H), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.2, envMapIntensity: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(MAP_W / 2, 0, MAP_H / 2);
  floor.receiveShadow = true;
  root.add(floor);

  // Walls: one block per horizontal run, only where they touch open floor.
  const { theme, grid } = bank;
  const wall = (x: number, y: number) => x < 0 || y < 0 || x >= MAP_W || y >= MAP_H || grid.tiles[y * MAP_W + x] === Tile.Wall;
  const visible = (x: number, y: number) => {
    if (!wall(x, y)) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!wall(x + dx, y + dy)) return true;
    return false;
  };
  const walls = new Bag();
  const faces: { x: number; y: number; ry: number }[] = [];
  for (let y = 0; y < MAP_H; y++)
    for (let x = 0; x < MAP_W; x++) {
      if (!visible(x, y)) continue;
      const start = x;
      while (x < MAP_W && visible(x, y)) x++;
      const len = x - start;
      const cx = start + len / 2;
      walls.add(box(), shade(theme.wall, 1.25), { at: [cx, WALL_H + 0.03, y + 0.5], size: [len, 0.07, 1] });
      for (let t = start; t < start + len; t++) {
        if (!wall(t, y + 1)) {
          faces.push({ x: t + 0.5, y: y + 1, ry: 0 });
          walls.add(box(), theme.accent, { at: [t + 0.5, WALL_H + 0.01, y + 1.015], size: [1, 0.05, 0.03], glow: true });
          // Wall lamps and pilasters break up long walls.
          if (t % 5 === 2) walls.add(box(), shade(theme.accent, 0.7), { at: [t + 0.5, 0.92, y + 1.06], size: [0.16, 0.3, 0.1] }).add(ball(), 0xffe2a8, { at: [t + 0.5, 1.12, y + 1.12], size: 0.2, glow: true });
          if (t % 5 === 0) walls.add(box(), shade(theme.wallFace, 1.7), { at: [t + 0.5, WALL_H / 2, y + 1.05], size: [0.34, WALL_H, 0.12] }).add(box(), shade(theme.accent, 0.8), { at: [t + 0.5, WALL_H - 0.12, y + 1.06], size: [0.42, 0.1, 0.16] }).add(box(), shade(theme.wallFace, 1.1), { at: [t + 0.5, 0.09, y + 1.07], size: [0.44, 0.18, 0.18] });
        }
        if (!wall(t, y - 1)) faces.push({ x: t + 0.5, y, ry: Math.PI });
        if (!wall(t + 1, y)) faces.push({ x: t + 1, y: y + 0.5, ry: Math.PI / 2 });
        if (!wall(t - 1, y)) faces.push({ x: t, y: y + 0.5, ry: -Math.PI / 2 });
      }
    }
  root.add(walls.build(false));
  const panel = wallTexture(theme.wallFace, theme.accent, theme.motif);
  const panels = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, WALL_H), new THREE.MeshStandardMaterial({ map: panel.map, bumpMap: panel.bump, bumpScale: 3, roughness: 0.5, metalness: 0.25 }), faces.length);
  const at = new THREE.Object3D();
  faces.forEach((f, i2) => {
    at.position.set(f.x, WALL_H / 2, f.y);
    at.rotation.set(0, f.ry, 0);
    at.updateMatrix();
    panels.setMatrixAt(i2, at.matrix);
  });
  panels.castShadow = panels.receiveShadow = true;
  root.add(panels);
  // Hanging light shafts, one instanced mesh.
  const spots = lampSpots(bank);
  const cone = new THREE.CylinderGeometry(0.16, 1.9, 3.4, 20, 1, true);
  const fade = new Float32Array(cone.getAttribute('position').count * 3);
  for (let v = 0; v < fade.length / 3; v++) fade.fill(cone.getAttribute('position').getY(v) > 0 ? 1 : 0, v * 3, v * 3 + 3);
  cone.setAttribute('color', new THREE.BufferAttribute(fade, 3));
  const shafts = new THREE.InstancedMesh(cone, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.075, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), spots.length);
  spots.forEach((l, i2) => {
    shafts.setMatrixAt(i2, new THREE.Matrix4().makeTranslation(l.x, 1.7, l.z));
    shafts.setColorAt(i2, new THREE.Color(l.color));
  });
  root.add(shafts);
  // The world outside: the bank's own painting, far below and out of focus.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(MAP_W * 2.6, MAP_H * 2.8), new THREE.MeshBasicMaterial({ color: 0x5a5f70, fog: false }));
  sky.rotation.x = -Math.PI / 2;
  sky.position.set(MAP_W / 2, -9, MAP_H / 2);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 340;
    const x = c.getContext('2d')!;
    x.filter = 'blur(7px) saturate(1.2)';
    x.drawImage(img, -12, -12, 536, 364);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    sky.material.map = t;
    sky.material.needsUpdate = true;
  };
  img.src = `/art/bank-${bank.id}.webp`;
  root.add(sky);

  const things = new Bag();
  for (const f of bank.furniture) furnish(things, f, bank);
  root.add(things.build(quality.outline));

  const mid = (f: { x1: number; x2: number; y1: number; y2: number }) => ({ x: (f.x1 + f.x2 + 1) / 2, z: (f.y1 + f.y2 + 1) / 2 });
  const lamps: Lamp[] = [];
  for (const f of bank.furniture) {
    if (f.kind === 'reactor') lamps.push({ ...mid(f), color: theme.accent, power: 26 });
    else if (f.kind === 'console') lamps.push({ x: mid(f).x, z: mid(f).z + 1, color: 0x22e39a, power: 9 });
    else if (f.kind === 'tank') lamps.push({ ...mid(f), color: theme.accent, power: 6 });
  }
  for (const e of bank.extractions) lamps.push({ ...mid(e), color: 0x22e39a, power: 9 });
  for (const r of bank.rooms) lamps.push({ ...mid(r), color: r.id === 'vault' ? theme.accent : 0xffe3b8, power: r.id === 'vault' ? 14 : 7 });
  return { root, lamps };
}

/** Two sliding halves; the vault also gets a wheel. */
export class Door3D {
  root = new THREE.Group();
  private halves: THREE.Object3D[];
  private wheel: THREE.Object3D | null = null;
  private amount = 0;
  open = false;

  constructor(
    private def: DoorDef,
    accent: number,
  ) {
    const w = def.x2 - def.x1 + 1;
    const vault = def.kind === 'vault';
    this.halves = [-1, 1].map((s) => {
      const b = new Bag().add(box(), vault ? 0xaab4c3 : 0x4a586f, { at: [0, 0.52, 0], size: [w / 2 - 0.02, 1.04, vault ? 0.6 : 0.3] });
      b.add(box(), vault ? 0x6b7688 : 0xf59e0b, { at: [0, 0.2, 0], size: [w / 2 - 0.1, 0.1, vault ? 0.64 : 0.34] }).add(box(), vault ? 0x6b7688 : 0xf59e0b, { at: [0, 0.85, 0], size: [w / 2 - 0.1, 0.1, vault ? 0.64 : 0.34] });
      b.add(box(), 0xff3b5c, { at: [s * (-w / 4 + 0.12), 0.55, vault ? 0.31 : 0.17], size: [0.08, 0.2, 0.03], glow: true });
      const g = b.build();
      this.root.add(g);
      return g;
    });
    if (vault) {
      const b = new Bag().add(ringGeo(0.09), accent, { at: [0, 0, 0], size: 0.8 }).add(ball(), 0xe5e7eb, { at: [0, 0, 0], size: 0.24 });
      for (let i = 0; i < 3; i++) b.add(box(), 0xe5e7eb, { at: [0, 0, 0], size: [0.78, 0.07, 0.07], rot: [0, 0, (i / 3) * Math.PI] });
      this.wheel = b.build();
      this.wheel.position.set(0, 0.55, 0.38);
      this.root.add(this.wheel);
    }
    this.root.position.set((def.x1 + def.x2 + 1) / 2, 0, def.y1 + 0.5);
    this.update(0);
  }

  update(dt: number) {
    const speed = this.def.kind === 'vault' ? 1.1 : 2.8;
    this.amount = THREE.MathUtils.clamp(this.amount + (this.open ? dt : -dt) * speed, 0, 1);
    const e = this.amount * this.amount * (3 - 2 * this.amount);
    const w = this.def.x2 - this.def.x1 + 1;
    this.halves.forEach((h, i) => h.position.set((i ? 1 : -1) * (w / 4 + (e * w) / 2), 0, 0));
    if (this.wheel) {
      this.wheel.rotation.z = -e * 5;
      this.wheel.visible = e < 0.6;
    }
  }
  /** Skip the animation, used when joining a match in progress. */
  snap(open: boolean) {
    this.open = open;
    this.amount = open ? 1 : 0;
  }
}
