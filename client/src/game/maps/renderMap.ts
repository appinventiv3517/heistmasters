// Bakes the static facility (floors, walls, furniture, signage) into one
// RenderTexture so the per-frame cost of the map is a single quad.
import Phaser from 'phaser';
import {
  extractionRect,
  MAP_H,
  MAP_W,
  TILE,
  Tile,
  WORLD_H,
  WORLD_W,
  type BankDef,
  type BankTheme,
  type FloorStyle,
  type FurnitureDef,
} from '@heist/shared';

import { detail } from '../quality';
import { halftoneTile, INK } from '../effects/comic';

type G = Phaser.GameObjects.Graphics;

const hash = (x: number, y: number, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

const shade = (c: number, f: number) => {
  const r = Math.min(255, Math.max(0, ((c >> 16) & 255) * f));
  const g = Math.min(255, Math.max(0, ((c >> 8) & 255) * f));
  const b = Math.min(255, Math.max(0, (c & 255) * f));
  return (r << 16) | (g << 8) | b;
};

const FLOOR_BASE: Record<FloorStyle, number> = {
  server: 0x101a24,
  security: 0x161c2a,
  vault: 0x2a2f38,
  gallery: 0x2a1d17,
  corridor: 0x1a2130,
  office: 0x1f2a3a,
  marble: 0x343a46,
  deposit: 0x252b36,
  storage: 0x23262b,
  dock: 0x2a2c30,
  lobby: 0x2e3440,
  parking: 0x1c1f24,
};

function drawFloorTile(g: G, style: FloorStyle, tx: number, ty: number, theme: BankTheme) {
  const x = tx * TILE;
  const y = ty * TILE;
  const base = theme.floors[style] ?? FLOOR_BASE[style];
  const n = hash(tx, ty);
  switch (style) {
    case 'marble':
    case 'lobby': {
      const checker = (tx + ty) % 2 === 0;
      g.fillStyle(shade(base, checker ? 1.08 : 0.92 + n * 0.05), 1);
      g.fillRect(x, y, TILE, TILE);
      g.lineStyle(1, 0xffffff, 0.05);
      g.lineBetween(x + n * 20, y, x + 32, y + 10 + n * 20);
      g.lineStyle(1, 0x000000, 0.25);
      g.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      break;
    }
    case 'server': {
      g.fillStyle(shade(base, 0.95 + n * 0.1), 1);
      g.fillRect(x, y, TILE, TILE);
      g.lineStyle(1, theme.secondary, 0.12);
      g.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      if (n > 0.8) {
        g.fillStyle(theme.secondary, 0.15);
        g.fillRect(x + 6, y + 6, 20, 20);
      }
      break;
    }
    case 'vault': {
      g.fillStyle(shade(base, 0.95 + n * 0.08), 1);
      g.fillRect(x, y, TILE, TILE);
      g.lineStyle(1, 0x000000, 0.4);
      g.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      g.fillStyle(0x9ca3af, 0.35);
      [3, 28].forEach((ox) => [3, 28].forEach((oy) => g.fillCircle(x + ox, y + oy, 1.3)));
      break;
    }
    case 'gallery': {
      // herringbone-ish parquet
      g.fillStyle(shade(base, 0.9 + n * 0.15), 1);
      g.fillRect(x, y, TILE, TILE);
      g.lineStyle(1, 0x000000, 0.3);
      for (let i = 0; i < 4; i++) g.lineBetween(x, y + i * 8, x + TILE, y + i * 8);
      g.lineBetween(x + ((ty % 2) * 16 + 8), y, x + ((ty % 2) * 16 + 8), y + TILE);
      break;
    }
    case 'office': {
      g.fillStyle(shade(base, 0.94 + n * 0.08), 1);
      g.fillRect(x, y, TILE, TILE);
      g.fillStyle(0xffffff, 0.025);
      for (let i = 0; i < 6; i++) g.fillRect(x + hash(tx, ty, i) * 30, y + hash(ty, tx, i) * 30, 2, 2);
      break;
    }
    case 'deposit': {
      g.fillStyle(shade(base, (tx + ty) % 2 ? 1.04 : 0.96), 1);
      g.fillRect(x, y, TILE, TILE);
      g.lineStyle(1, 0x000000, 0.25);
      g.strokeRect(x + 0.5, y + 0.5, 15, 15);
      g.strokeRect(x + 16.5, y + 16.5, 15, 15);
      break;
    }
    case 'storage':
    case 'dock': {
      g.fillStyle(shade(base, 0.92 + n * 0.12), 1);
      g.fillRect(x, y, TILE, TILE);
      if (n > 0.85) {
        g.fillStyle(0x000000, 0.18);
        g.fillCircle(x + n * 32, y + (1 - n) * 32, 6);
      }
      break;
    }
    case 'parking': {
      g.fillStyle(shade(base, 0.94 + n * 0.1), 1);
      g.fillRect(x, y, TILE, TILE);
      g.fillStyle(0xffffff, 0.03);
      g.fillRect(x + n * 28, y + hash(ty, tx) * 28, 3, 3);
      break;
    }
    default: {
      g.fillStyle(shade(base, 0.96 + n * 0.06), 1);
      g.fillRect(x, y, TILE, TILE);
      g.lineStyle(1, 0x000000, 0.18);
      g.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    }
  }
}

/** Pattern painted over the floors, one per bank theme. */
function themeDecals(g: G, bank: BankDef) {
  const { accent, secondary, motif } = bank.theme;
  if (motif === 'meridian') return meridianDecals(g, bank);
  const { grid } = bank;
  const isFloor = (tx: number, ty: number) => grid.tiles[ty * MAP_W + tx] !== Tile.Wall;
  for (let ty = 0; ty < MAP_H; ty++)
    for (let tx = 0; tx < MAP_W; tx++) {
      if (!isFloor(tx, ty)) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      const n = hash(tx, ty, 7);
      if (motif === 'bubbles') {
        // Light rippling down through the water above the dome.
        g.lineStyle(2, 0x9ff5ee, 0.07);
        g.beginPath();
        g.arc(x + 16, y + 16 + n * 10, 14, Math.PI * (1.1 + n * 0.2), Math.PI * (1.7 + n * 0.2), false);
        g.strokePath();
        if (n > 0.9) {
          g.lineStyle(1, 0xc9fffa, 0.35);
          g.strokeCircle(x + 8 + n * 10, y + 12, 3 + n * 2);
          g.strokeCircle(x + 20, y + 22, 2);
        }
      } else if (motif === 'stars') {
        // Reinforced glass floor panels with stars drifting underneath.
        for (let i = 0; i < 2; i++) {
          const a = hash(tx, ty, 11 + i);
          if (a < 0.55) continue;
          g.fillStyle(i ? 0xffffff : secondary, 0.25 + a * 0.35);
          g.fillCircle(x + a * 30, y + hash(ty, tx, 13 + i) * 30, a > 0.93 ? 1.8 : 0.9);
        }
      } else if (n > 0.93) {
        // Loose brass washers and rivets.
        g.lineStyle(2, accent, 0.3);
        g.strokeCircle(x + 10 + n * 8, y + 16, 4);
      }
    }
  // Emblem in the lobby and on the vault floor.
  for (const id of ['lobby', 'vault']) {
    const r = bank.rooms.find((q) => q.id === id);
    if (!r) continue;
    const cx = ((r.x1 + r.x2 + 1) / 2) * TILE;
    const cy = ((r.y1 + r.y2 + 1) / 2 + (id === 'lobby' ? 1.5 : 0)) * TILE;
    if (motif === 'gears') {
      drawGear(g, cx, cy, 84, 14, accent, 0.2);
      drawGear(g, cx, cy, 44, 10, secondary, 0.2);
    } else if (motif === 'stars') {
      g.lineStyle(3, accent, 0.4);
      g.strokeCircle(cx, cy, 44);
      g.lineStyle(2, secondary, 0.35);
      g.strokeEllipse(cx, cy, 200, 62);
      g.fillStyle(secondary, 0.7);
      g.fillCircle(cx + 88, cy - 14, 6);
    } else {
      g.lineStyle(3, accent, 0.3);
      for (const rad of [30, 52, 76]) g.strokeCircle(cx, cy, rad);
      g.lineStyle(2, secondary, 0.35);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.lineBetween(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, cx + Math.cos(a + 0.35) * 76, cy + Math.sin(a + 0.35) * 76);
      }
    }
  }
  // Accent strips along the corridors.
  g.fillStyle(accent, 0.14);
  for (const r of bank.rooms) {
    if (r.floor !== 'corridor') continue;
    const wide = r.x2 - r.x1 >= r.y2 - r.y1;
    if (wide) g.fillRect(r.x1 * TILE, ((r.y1 + r.y2 + 1) / 2) * TILE - 2, (r.x2 - r.x1 + 1) * TILE, 4);
    else g.fillRect(((r.x1 + r.x2 + 1) / 2) * TILE - 2, r.y1 * TILE, 4, (r.y2 - r.y1 + 1) * TILE);
  }
}

function drawGear(g: G, cx: number, cy: number, r: number, teeth: number, color: number, alpha: number) {
  g.lineStyle(5, color, alpha);
  g.strokeCircle(cx, cy, r);
  g.strokeCircle(cx, cy, r * 0.3);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    g.lineStyle(9, color, alpha);
    g.lineBetween(cx + Math.cos(a) * r, cy + Math.sin(a) * r, cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9));
  }
  g.lineStyle(4, color, alpha);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.lineBetween(cx + Math.cos(a) * r * 0.3, cy + Math.sin(a) * r * 0.3, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
}

function meridianDecals(g: G, bank: BankDef) {
  const R = (id: string) => bank.rooms.find((r) => r.id === id)!;
  // Lobby red carpet runner from the front doors to reception.
  g.fillStyle(0x7f1d1d, 0.85);
  g.fillRect(29 * TILE + 8, 36 * TILE, 6 * TILE - 16, 7 * TILE);
  g.lineStyle(2, 0xfacc15, 0.6);
  g.strokeRect(29 * TILE + 12, 36 * TILE + 4, 6 * TILE - 24, 7 * TILE - 4);
  // Lobby medallion
  g.lineStyle(3, 0xfacc15, 0.25);
  g.strokeCircle(31.75 * TILE, 39 * TILE, 52);
  // Corridor guide stripes
  for (const id of ['ncorr', 'scorr']) {
    const r = R(id);
    g.fillStyle(0x38bdf8, 0.08);
    g.fillRect(r.x1 * TILE, (r.y1 + 1) * TILE + 14, (r.x2 - r.x1 + 1) * TILE, 4);
  }
  const c = R('central');
  g.fillStyle(0x38bdf8, 0.08);
  g.fillRect((c.x1 + 2) * TILE - 2, c.y1 * TILE, 4, (c.y2 - c.y1 + 1) * TILE);
  // Storage + dock hazard markings
  const hazard = (x: number, y: number, w: number, h: number) => {
    g.fillStyle(0xfacc15, 0.55);
    g.fillRect(x, y, w, h);
    g.fillStyle(0x111111, 0.75);
    for (let i = -h; i < w; i += 14) g.fillPoints([{ x: x + i, y: y + h }, { x: x + i + 7, y: y + h }, { x: x + i + 7 + h, y }, { x: x + i + h, y }].map((p) => ({ x: Math.max(x, Math.min(x + w, p.x)), y: p.y })), true);
  };
  hazard(1 * TILE, 38 * TILE - 6, 5 * TILE, 6);
  hazard(48 * TILE, 28 * TILE + 26, 15 * TILE, 6);
  // Parking bays
  g.lineStyle(2, 0xe5e7eb, 0.35);
  for (const x of [49.5, 53.5, 57.5, 61.5]) g.lineBetween(x * TILE, 34.5 * TILE, x * TILE, 38.5 * TILE);
  g.lineStyle(3, 0xfacc15, 0.3);
  g.lineBetween(48 * TILE, 39 * TILE - 8, 63 * TILE, 39 * TILE - 8);
  // Vault floor seal
  g.lineStyle(4, 0xfacc15, 0.18);
  g.strokeCircle(34 * TILE, 6 * TILE, 70);
  g.lineStyle(2, 0xfacc15, 0.12);
  g.strokeCircle(34 * TILE, 6 * TILE, 90);
  // Server room cable trays
  g.lineStyle(3, 0x0ea5e9, 0.15);
  g.lineBetween(1 * TILE, 6.5 * TILE, 14 * TILE, 6.5 * TILE);
  // Gallery: velvet ropes before lasers
  g.lineStyle(3, 0xb91c1c, 0.6);
  g.lineBetween(48 * TILE, 1.2 * TILE, 48 * TILE, 2.6 * TILE);
  g.lineBetween(48 * TILE, 10.4 * TILE, 48 * TILE, 11.8 * TILE);
}

function drawFurniture(g: G, f: FurnitureDef, theme: BankTheme) {
  const x = f.x1 * TILE;
  const y = f.y1 * TILE;
  const w = (f.x2 - f.x1 + 1) * TILE;
  const h = (f.y2 - f.y1 + 1) * TILE;
  const shadow = () => {
    g.fillStyle(0x000000, 0.35);
    g.fillRoundedRect(x + 4, y + 6, w - 2, h - 2, 4);
  };
  switch (f.kind) {
    case 'tank': {
      // Glass cylinder / basin of glowing coolant.
      shadow();
      g.fillStyle(shade(theme.wallFace, 0.8), 1);
      g.fillRoundedRect(x + 1, y + 1, w - 2, h - 2, 9);
      g.fillStyle(shade(theme.accent, 0.35), 1);
      g.fillRoundedRect(x + 5, y + 5, w - 10, h - 10, 7);
      g.fillStyle(theme.accent, 0.35);
      g.fillRoundedRect(x + 7, y + 7, w - 14, (h - 14) * 0.6, 6);
      g.fillStyle(0xffffff, 0.5);
      for (let i = 0; i < 5; i++) g.fillCircle(x + 10 + hash(x, y, i) * (w - 20), y + 10 + hash(y, x, i) * (h - 20), 1.5 + (i % 2));
      g.lineStyle(2, theme.wallEdge, 0.9);
      g.strokeRoundedRect(x + 2, y + 2, w - 4, h - 4, 9);
      break;
    }
    case 'gear': {
      shadow();
      g.fillStyle(shade(theme.wall, 0.7), 1);
      g.fillRoundedRect(x + 1, y + 1, w - 2, h - 2, 6);
      const r = Math.min(w, h) / 2 - 13;
      drawGear(g, x + w / 2, y + h / 2, r, 10, shade(theme.accent, 0.8), 1);
      g.fillStyle(theme.accent, 1);
      g.fillCircle(x + w / 2, y + h / 2, r * 0.22);
      break;
    }
    case 'reactor': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) / 2;
      g.fillStyle(0x0b0a1c, 1);
      g.fillRoundedRect(x, y, w, h, 18);
      for (let i = 5; i > 0; i--) {
        g.fillStyle(i > 3 ? theme.wallFace : i > 1 ? theme.accent : 0xffffff, i > 1 ? 0.35 : 0.95);
        g.fillCircle(cx, cy, (r - 5) * (i / 5));
      }
      g.lineStyle(3, theme.secondary, 0.8);
      g.strokeCircle(cx, cy, r - 6);
      break;
    }
    case 'rack': {
      shadow();
      g.fillStyle(0x0b0f16, 1);
      g.fillRoundedRect(x + 2, y + 1, w - 4, h - 2, 3);
      g.fillStyle(0x1e293b, 1);
      g.fillRoundedRect(x + 4, y + 3, w - 8, h - 6, 2);
      for (let yy = y + 6; yy < y + h - 6; yy += 6) {
        g.fillStyle(0x0f172a, 1);
        g.fillRect(x + 6, yy, w - 12, 4);
        g.fillStyle(hash(x, yy) > 0.5 ? 0x22e39a : 0x38bdf8, 0.9);
        g.fillRect(x + 8, yy + 1, 2, 2);
        if (hash(yy, x) > 0.6) {
          g.fillStyle(0xf59e0b, 0.9);
          g.fillRect(x + 12, yy + 1, 2, 2);
        }
      }
      break;
    }
    case 'console': {
      shadow();
      g.fillStyle(0x111827, 1);
      g.fillRoundedRect(x, y + 4, w, h - 4, 4);
      for (let i = 0; i < f.x2 - f.x1 + 1; i++) {
        const mx = x + i * TILE + 3;
        g.fillStyle(0x0b1220, 1);
        g.fillRect(mx, y + 2, TILE - 6, 16);
        g.fillStyle(i % 3 === 0 ? 0x22e39a : i % 3 === 1 ? 0x38bdf8 : 0xf59e0b, 0.35);
        g.fillRect(mx + 2, y + 4, TILE - 10, 12);
        g.lineStyle(1, 0xffffff, 0.08);
        for (let l = 0; l < 3; l++) g.lineBetween(mx + 3, y + 7 + l * 3, mx + TILE - 12, y + 7 + l * 3);
      }
      g.fillStyle(0x374151, 1);
      g.fillRect(x + 4, y + 22, w - 8, 6);
      break;
    }
    case 'table':
    case 'desk': {
      shadow();
      g.fillStyle(f.kind === 'desk' ? 0x5b3a22 : 0x334155, 1);
      g.fillRoundedRect(x + 2, y + 2, w - 4, h - 4, 4);
      g.fillStyle(f.kind === 'desk' ? 0x7c5235 : 0x475569, 1);
      g.fillRoundedRect(x + 4, y + 4, w - 8, h - 8, 3);
      if (f.kind === 'desk') {
        g.fillStyle(0x0f172a, 1);
        g.fillRect(x + w / 2 - 12, y + 8, 24, 14);
        g.fillStyle(0x38bdf8, 0.5);
        g.fillRect(x + w / 2 - 10, y + 10, 20, 10);
        g.fillStyle(0xf8fafc, 0.85);
        g.fillRect(x + 10, y + h - 22, 14, 10);
        g.fillRect(x + w - 26, y + h - 20, 10, 12);
      } else {
        g.fillStyle(0xf8fafc, 0.6);
        g.fillRect(x + 20, y + 14, 18, 12);
        g.fillStyle(0xfacc15, 0.7);
        g.fillCircle(x + w - 24, y + h / 2, 6);
      }
      break;
    }
    case 'locker':
    case 'shelf':
    case 'cabinet':
    case 'deposit': {
      shadow();
      const col = f.kind === 'deposit' ? 0x9ca3af : f.kind === 'locker' ? 0x334155 : f.kind === 'cabinet' ? 0x6b7280 : 0x4a3424;
      g.fillStyle(shade(col, 0.6), 1);
      g.fillRect(x + 1, y + 1, w - 2, h - 2);
      g.fillStyle(col, 1);
      g.fillRect(x + 3, y + 3, w - 6, h - 6);
      if (f.kind === 'deposit' || f.kind === 'cabinet') {
        g.lineStyle(1, 0x1f2937, 0.9);
        for (let yy = y + 3; yy < y + h - 3; yy += 10) g.lineBetween(x + 3, yy, x + w - 3, yy);
        for (let xx = x + 3; xx < x + w - 3; xx += 10) g.lineBetween(xx, y + 3, xx, y + h - 3);
        g.fillStyle(0xfacc15, 0.6);
        for (let yy = y + 7; yy < y + h - 3; yy += 10) for (let xx = x + 7; xx < x + w - 3; xx += 10) g.fillRect(xx, yy, 1.5, 1.5);
      } else if (f.kind === 'shelf') {
        for (let xx = x + 5; xx < x + w - 6; xx += 7) {
          g.fillStyle([0x7f1d1d, 0x1e3a8a, 0x166534, 0x713f12][Math.floor(hash(xx, y) * 4)], 1);
          g.fillRect(xx, y + 6, 5, h - 12);
        }
      } else {
        g.lineStyle(1, 0x0f172a, 1);
        for (let yy = y + 3; yy < y + h; yy += TILE) g.strokeRect(x + 3, yy, w - 6, TILE - 3);
      }
      break;
    }
    case 'pedestal': {
      g.fillStyle(0x000000, 0.3);
      g.fillCircle(x + 18, y + 19, 15);
      g.fillStyle(0x52525b, 1);
      g.fillCircle(x + 16, y + 16, 14);
      g.fillStyle(0x71717a, 1);
      g.fillCircle(x + 16, y + 16, 11);
      g.lineStyle(1, 0xfacc15, 0.5);
      g.strokeCircle(x + 16, y + 16, 12.5);
      break;
    }
    case 'display': {
      g.fillStyle(0x000000, 0.3);
      g.fillRoundedRect(x + 4, y + 4, w, h, 4);
      g.fillStyle(0x3f2a1e, 1);
      g.fillRoundedRect(x, y, w, h, 4);
      g.fillStyle(0x93c5fd, 0.18);
      g.fillRoundedRect(x + 3, y + 3, w - 6, h - 6, 3);
      g.lineStyle(1, 0xffffff, 0.3);
      g.lineBetween(x + 6, y + 6, x + 18, y + h - 6);
      break;
    }
    case 'pillar': {
      g.fillStyle(0x000000, 0.4);
      g.fillCircle(x + 19, y + 20, 15);
      g.fillStyle(0x9ca3af, 1);
      g.fillCircle(x + 16, y + 16, 15);
      g.fillStyle(0xd1d5db, 1);
      g.fillCircle(x + 14, y + 14, 11);
      g.lineStyle(1, 0x6b7280, 1);
      g.strokeCircle(x + 16, y + 16, 15);
      break;
    }
    case 'plant': {
      g.fillStyle(0x000000, 0.35);
      g.fillCircle(x + 18, y + 19, 12);
      g.fillStyle(0x78350f, 1);
      g.fillCircle(x + 16, y + 16, 9);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + hash(x, y);
        g.fillStyle(i % 2 ? 0x15803d : 0x22c55e, 1);
        g.fillEllipse(x + 16 + Math.cos(a) * 7, y + 16 + Math.sin(a) * 7, 10, 6);
      }
      g.fillStyle(0x4ade80, 1);
      g.fillCircle(x + 16, y + 16, 4);
      break;
    }
    case 'sofa': {
      shadow();
      g.fillStyle(0x7f1d1d, 1);
      g.fillRoundedRect(x + 1, y + 2, w - 2, h - 4, 8);
      g.fillStyle(0x991b1b, 1);
      g.fillRoundedRect(x + 6, y + 7, w - 12, h - 14, 6);
      g.lineStyle(1, 0x450a0a, 1);
      if (w > h) g.lineBetween(x + w / 2, y + 7, x + w / 2, y + h - 7);
      else g.lineBetween(x + 6, y + h / 2, x + w - 6, y + h / 2);
      break;
    }
    case 'counter':
    case 'reception': {
      shadow();
      g.fillStyle(0x3b2a1a, 1);
      g.fillRoundedRect(x, y + 2, w, h - 4, 4);
      g.fillStyle(0xd6d3d1, 1);
      g.fillRoundedRect(x + 2, y + 4, w - 4, 10, 3);
      g.fillStyle(0x1f2937, 0.9);
      for (let xx = x + 12; xx < x + w - 12; xx += 40) g.fillRect(xx, y + 16, 18, 8);
      if (f.kind === 'reception') {
        g.fillStyle(0xfacc15, 0.8);
        g.fillRect(x + w / 2 - 20, y + 18, 40, 3);
      }
      break;
    }
    case 'crate': {
      shadow();
      g.fillStyle(0x6b4423, 1);
      g.fillRect(x + 1, y + 1, w - 2, h - 2);
      g.lineStyle(2, 0x3f2614, 1);
      for (let xx = x; xx < x + w; xx += TILE) for (let yy = y; yy < y + h; yy += TILE) {
        g.strokeRect(xx + 2, yy + 2, TILE - 4, TILE - 4);
        g.lineBetween(xx + 2, yy + 2, xx + TILE - 2, yy + TILE - 2);
      }
      break;
    }
    case 'pallet': {
      g.fillStyle(0x000000, 0.25);
      g.fillRect(x + 3, y + 4, w, h);
      g.fillStyle(0xa16207, 1);
      for (let yy = y + 2; yy < y + h - 2; yy += 8) g.fillRect(x + 2, yy, w - 4, 5);
      g.fillStyle(0x334155, 1);
      g.fillRoundedRect(x + 8, y + 6, w - 16, h - 12, 3);
      break;
    }
    case 'truck': {
      g.fillStyle(0x000000, 0.4);
      g.fillRoundedRect(x + 6, y + 8, w, h, 8);
      g.fillStyle(0xe5e7eb, 1);
      g.fillRoundedRect(x + 2, y + 2, w - 4, h - 42, 4);
      g.fillStyle(0x9ca3af, 1);
      for (let yy = y + 8; yy < y + h - 44; yy += 10) g.fillRect(x + 6, yy, w - 12, 2);
      g.fillStyle(0x1d4ed8, 1);
      g.fillRoundedRect(x + 6, y + h - 40, w - 12, 38, 8);
      g.fillStyle(0x93c5fd, 0.8);
      g.fillRoundedRect(x + 12, y + h - 22, w - 24, 12, 3);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(x + 14, y + h - 6, 3);
      g.fillCircle(x + w - 14, y + h - 6, 3);
      break;
    }
    case 'car': {
      const colors = [0xdc2626, 0x0ea5e9, 0x16a34a];
      const c = colors[(f.variant ?? 0) % colors.length];
      g.fillStyle(0x000000, 0.4);
      g.fillRoundedRect(x + 6, y + 8, w - 4, h - 4, 14);
      g.fillStyle(shade(c, 0.6), 1);
      g.fillRoundedRect(x + 3, y + 3, w - 6, h - 6, 14);
      g.fillStyle(c, 1);
      g.fillRoundedRect(x + 5, y + 5, w - 10, h - 10, 12);
      g.fillStyle(0x0f172a, 0.85);
      g.fillRoundedRect(x + 9, y + 18, w - 18, 16, 4);
      g.fillRoundedRect(x + 9, y + h - 32, w - 18, 12, 4);
      g.fillStyle(0xfef9c3, 0.9);
      g.fillRect(x + 9, y + 6, 8, 3);
      g.fillRect(x + w - 17, y + 6, 8, 3);
      break;
    }
  }
}

function inkFurniture(g: G, f: FurnitureDef) {
  const x = f.x1 * TILE;
  const y = f.y1 * TILE;
  const w = (f.x2 - f.x1 + 1) * TILE;
  const h = (f.y2 - f.y1 + 1) * TILE;
  g.lineStyle(2.5, INK, 1);
  if (f.kind === 'pillar' || f.kind === 'pedestal') g.strokeCircle(x + 16, y + 16, f.kind === 'pillar' ? 15.5 : 14.5);
  else if (f.kind === 'plant') g.strokeCircle(x + 16, y + 16, 13);
  else g.strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, f.kind === 'car' ? 14 : f.kind === 'reactor' ? 18 : f.kind === 'tank' || f.kind === 'sofa' ? 9 : 4);
}

export function renderFacility(scene: Phaser.Scene, bank: BankDef, comic: boolean): Phaser.GameObjects.RenderTexture {
  const { grid, theme, rooms } = bank;
  // Bake at a multiple of the world size, then show it scaled back down.
  const m = detail.map;
  const rt = scene.add.renderTexture(0, 0, WORLD_W * m, WORLD_H * m).setOrigin(0, 0).setDepth(0).setScale(1 / m);
  const g = scene.make.graphics({ x: 0, y: 0 }, false).setScale(m);

  // Void background
  g.fillStyle(0x05070c, 1);
  g.fillRect(0, 0, WORLD_W, WORLD_H);

  // Floors
  for (const r of rooms) for (let ty = r.y1; ty <= r.y2; ty++) for (let tx = r.x1; tx <= r.x2; tx++) drawFloorTile(g, r.floor, tx, ty, theme);
  // Doorway floors (tiles that are floor but not in a room)
  for (let ty = 0; ty < MAP_H; ty++)
    for (let tx = 0; tx < MAP_W; tx++) {
      const i = ty * MAP_W + tx;
      if (grid.tiles[i] === Tile.Wall) continue;
      const inRoom = rooms.some((r) => tx >= r.x1 && tx <= r.x2 && ty >= r.y1 && ty <= r.y2);
      if (!inRoom) {
        g.fillStyle(shade(theme.wall, 1.3), 1);
        g.fillRect(tx * TILE, ty * TILE, TILE, TILE);
        g.fillStyle(theme.accent, 0.16);
        g.fillRect(tx * TILE, ty * TILE + 14, TILE, 4);
      }
    }
  themeDecals(g, bank);

  // Wall drop shadows onto the floor
  const isWall = (tx: number, ty: number) => tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H || grid.tiles[ty * MAP_W + tx] === Tile.Wall;
  for (let ty = 0; ty < MAP_H; ty++)
    for (let tx = 0; tx < MAP_W; tx++) {
      if (isWall(tx, ty)) continue;
      if (isWall(tx, ty - 1)) {
        g.fillStyle(0x000000, 0.45);
        g.fillRect(tx * TILE, ty * TILE, TILE, 7);
        g.fillStyle(0x000000, 0.2);
        g.fillRect(tx * TILE, ty * TILE + 7, TILE, 6);
      }
      if (isWall(tx - 1, ty)) {
        g.fillStyle(0x000000, 0.3);
        g.fillRect(tx * TILE, ty * TILE, 6, TILE);
      }
    }

  if (comic) {
    // Lay the halftone shadows down before furniture and walls go on top.
    rt.draw(g);
    g.clear();
    halftoneTile(scene, 'halftone', TILE * m);
    const dots = scene.make.image({ x: 0, y: 0, key: 'halftone', add: false }).setOrigin(0.5).setAlpha(0.55);
    rt.beginDraw();
    for (let ty = 0; ty < MAP_H; ty++)
      for (let tx = 0; tx < MAP_W; tx++) {
        if (isWall(tx, ty)) continue;
        if (isWall(tx, ty - 1)) rt.batchDraw(dots.setRotation(0), (tx + 0.5) * TILE * m, (ty + 0.5) * TILE * m);
        if (isWall(tx - 1, ty)) rt.batchDraw(dots.setRotation(-Math.PI / 2), (tx + 0.5) * TILE * m, (ty + 0.5) * TILE * m);
      }
    rt.endDraw();
    dots.destroy();
  }

  // Furniture
  for (const f of bank.furniture) {
    drawFurniture(g, f, theme);
    if (comic) inkFurniture(g, f);
  }

  // Walls (with lit top edge and bevel)
  for (let ty = 0; ty < MAP_H; ty++)
    for (let tx = 0; tx < MAP_W; tx++) {
      if (!isWall(tx, ty)) continue;
      const x = tx * TILE;
      const y = ty * TILE;
      g.fillStyle(shade(theme.wall, 0.55), 1);
      g.fillRect(x, y, TILE, TILE);
      g.fillStyle(theme.wall, 1);
      g.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
      // Faces adjoining floor get a highlight.
      if (!isWall(tx, ty + 1)) {
        g.fillStyle(theme.wallFace, 1);
        g.fillRect(x, y + TILE - 6, TILE, 6);
        g.fillStyle(shade(theme.wallFace, 1.4), 1);
        g.fillRect(x, y + TILE - 6, TILE, 1);
      }
      if (!isWall(tx, ty - 1)) {
        g.fillStyle(theme.wallEdge, 0.8);
        g.fillRect(x, y, TILE, 2);
      }
      if (!isWall(tx - 1, ty)) {
        g.fillStyle(theme.wallEdge, 0.6);
        g.fillRect(x, y, 2, TILE);
      }
      if (!isWall(tx + 1, ty)) {
        g.fillStyle(shade(theme.wall, 0.4), 1);
        g.fillRect(x + TILE - 2, y, 2, TILE);
      }
    }

  // Heavy ink line wherever wall meets floor
  if (comic) {
    g.fillStyle(INK, 1);
    for (let ty = 0; ty < MAP_H; ty++)
      for (let tx = 0; tx < MAP_W; tx++) {
        if (!isWall(tx, ty)) continue;
        const x = tx * TILE;
        const y = ty * TILE;
        if (!isWall(tx, ty + 1)) g.fillRect(x - 1, y + TILE - 1, TILE + 2, 3);
        if (!isWall(tx, ty - 1)) g.fillRect(x - 1, y - 2, TILE + 2, 3);
        if (!isWall(tx + 1, ty)) g.fillRect(x + TILE - 1, y - 1, 3, TILE + 2);
        if (!isWall(tx - 1, ty)) g.fillRect(x - 2, y - 1, 3, TILE + 2);
      }
  }

  // Main entrance glass doors (decorative, locked)
  const doorX = bank.frontDoor.x1 * TILE;
  const doorW = (bank.frontDoor.x2 - bank.frontDoor.x1 + 1) * TILE;
  g.fillStyle(theme.secondary, 0.35);
  g.fillRect(doorX, 43 * TILE, doorW, 10);
  g.lineStyle(2, theme.secondary, 0.8);
  g.strokeRect(doorX, 43 * TILE, doorW, 10);
  g.lineBetween(doorX + doorW / 2, 43 * TILE, doorX + doorW / 2, 43 * TILE + 10);

  // Extraction signage on the outer walls
  for (const e of bank.extractions) {
    const r = extractionRect(e);
    g.fillStyle(0x16a34a, 0.9);
    // Paint the sign on whichever outer wall the exit touches.
    if (e.y2 === MAP_H - 2) g.fillRect(r.x + 8, r.y + r.h - 4, r.w - 16, 8);
    else if (e.x2 === MAP_W - 2) g.fillRect(r.x + r.w - 4, r.y + 8, 8, r.h - 16);
    else g.fillRect(r.x - 4, r.y + 8, 8, r.h - 16);
  }

  // Security console marker
  g.lineStyle(2, 0x22e39a, 0.5);
  g.strokeRoundedRect(bank.console.x - 40, bank.console.y - 20, 80, 30, 6);

  rt.draw(g);
  g.destroy();

  // Room labels, painted on the floor.
  for (const r of rooms) {
    if (!r.label) continue;
    const cx = ((r.x1 + r.x2 + 1) / 2) * TILE;
    const vertical = r.label === 'vertical';
    const repeat = r.label === 'repeat';
    const cy = vertical ? (r.y1 + 3) * TILE : repeat ? (r.y1 + 1.5) * TILE : (r.y2 + 0.55) * TILE;
    const t = scene.make.text({
      x: 0,
      y: 0,
      text: r.name.toUpperCase(),
      style: { fontFamily: 'Chakra Petch, sans-serif', fontSize: '15px', color: '#cbd5e1', fontStyle: '700', resolution: m },
      add: false,
    });
    t.setAlpha(0.22).setOrigin(0.5).setScale(m);
    if (vertical) t.setRotation(-Math.PI / 2);
    if (repeat) {
      const width = (r.x2 - r.x1 + 1) * TILE;
      rt.draw(t, (r.x1 * TILE + width * 0.13) * m, cy * m);
      rt.draw(t, (r.x1 * TILE + width * 0.65) * m, cy * m);
    } else {
      rt.draw(t, cx * m, cy * m);
    }
    t.destroy();
  }
  return rt;
}

/** Soft pools of coloured light over everything in the bank that should shine. */
export function addLights(scene: Phaser.Scene, bank: BankDef) {
  const { accent, secondary } = bank.theme;
  const light = (x: number, y: number, color: number, radius: number, alpha: number, pulse = false) => {
    const img = scene.add.image(x, y, 'glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(51).setAlpha(alpha);
    img.setDisplaySize(radius * 2, radius * 2);
    if (pulse) scene.tweens.add({ targets: img, alpha: alpha * 0.55, yoyo: true, repeat: -1, duration: 1300 + Math.random() * 700, ease: 'Sine.easeInOut' });
  };
  const middle = (f: { x1: number; x2: number; y1: number; y2: number }) => ({ x: ((f.x1 + f.x2 + 1) / 2) * TILE, y: ((f.y1 + f.y2 + 1) / 2) * TILE });
  for (const f of bank.furniture) {
    const { x, y } = middle(f);
    if (f.kind === 'reactor') light(x, y, accent, 170, 0.55, true);
    else if (f.kind === 'tank') light(x, y, accent, 62, 0.22, true);
    else if (f.kind === 'rack') light(x, y, secondary, 48, 0.13);
    else if (f.kind === 'console') light(x, y, 0x22e39a, 120, 0.22);
    else if (f.kind === 'display' || f.kind === 'pedestal') light(x, y, 0xfff1c9, 56, 0.2);
  }
  for (const e of bank.extractions) light(middle(e).x, middle(e).y, 0x22e39a, 120, 0.2, true);
  const vault = bank.rooms.find((r) => r.id === 'vault');
  if (vault) light(middle(vault).x, middle(vault).y, accent, 210, 0.2);
  for (const d of bank.doors) light(d.ax, d.ay, d.kind === 'vault' ? accent : secondary, 60, 0.16);
}
