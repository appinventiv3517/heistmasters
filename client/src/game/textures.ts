// Procedurally generated art – every sprite is drawn at boot so the game ships
// with zero binary assets while still looking like a cohesive illustrated style.
import Phaser from 'phaser';
import { detail, setLogicalSize } from './quality';
import { inkOutline } from './effects/comic';
import { CLASSES, LOOT, type ClassId, type LootType } from '@heist/shared';

type G = Phaser.GameObjects.Graphics;

function drawFeet(g: G, frame: number, color: number) {
  const off = frame === 1 ? 5 : frame === 2 ? -5 : 0;
  g.fillStyle(color, 1);
  g.fillEllipse(24 + off, 17, 10, 6);
  g.fillEllipse(24 - off, 31, 10, 6);
}

/** Cape streaming out behind the hero; it sways with the walk cycle. */
function drawCape(g: G, frame: number, color: number, lining: number) {
  const f = frame === 1 ? 3 : frame === 2 ? -3 : 0;
  g.fillStyle(color, 1);
  g.fillPoints([[25, 11], [10, 8 + f], [2, 14 + f], [5, 20 + f], [1, 25 + f], [5, 30 + f], [2, 36 + f], [10, 41 + f], [25, 37]].map(([x, y]) => ({ x, y })), true);
  g.lineStyle(2, lining, 1);
  g.lineBetween(22, 17, 7, 17 + f);
  g.lineBetween(22, 31, 7, 33 + f);
}

/** Broad heroic shoulders with gauntlets. */
function drawShoulders(g: G, suit: number, trim: number, glove: number, width = 17) {
  g.fillStyle(suit, 1);
  g.fillRoundedRect(16, 24 - width, 15, width * 2, 8);
  g.fillStyle(trim, 1);
  g.fillCircle(23, 25 - width, 5.5);
  g.fillCircle(23, 23 + width, 5.5);
  g.fillStyle(glove, 1);
  g.fillCircle(32, 27 - width, 4.5);
  g.fillCircle(32, 21 + width, 4.5);
}

/** Top-down heroes facing east (+x). 48×48 canvas, centred at 24,24. */
function drawHero(g: G, cls: ClassId, frame: number) {
  const c = CLASSES[cls].color;
  const poly = (pts: [number, number][]) => g.fillPoints(pts.map(([x, y]) => ({ x, y })), true);
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(24, 27, 34, 30);
  drawFeet(g, frame, 0x111318);
  switch (cls) {
    case 'kilnheart':
      // Clay body with fire showing through the cracks, chimney crown on top.
      drawShoulders(g, 0x9c4a2c, 0x2b6f8f, 0x6e3220, 18);
      g.lineStyle(2, 0xffc247, 1);
      g.lineBetween(18, 10, 25, 15);
      g.lineBetween(18, 38, 25, 33);
      g.fillStyle(0xb65a36, 1);
      g.fillCircle(25, 24, 10);
      g.fillStyle(0x4a2016, 1);
      g.fillCircle(24, 24, 7);
      g.fillStyle(c, 1);
      g.fillCircle(24, 24, 5.5);
      g.fillStyle(0xffe27a, 1);
      g.fillCircle(24, 24, frame ? 3.4 : 2.6);
      break;
    case 'monsoon': {
      // Ribbon sleeves whipping round, wide lime rain hat.
      const f = frame === 1 ? 4 : frame === 2 ? -4 : 0;
      g.lineStyle(4, 0x5eead4, 1);
      g.lineBetween(26, 9, 8, 5 + f);
      g.lineBetween(26, 39, 8, 43 + f);
      drawCape(g, frame, 0x3b2a8c, 0x6d5bd0);
      drawShoulders(g, 0x4c38b0, 0x3b2a8c, 0x5eead4, 15);
      g.fillStyle(c, 1);
      g.fillCircle(25, 24, 10.5);
      g.lineStyle(2, 0x5f8f12, 1);
      g.strokeCircle(25, 24, 6.5);
      g.lineBetween(25, 24, 25 + Math.cos(frame * 2) * 6, 24 + Math.sin(frame * 2) * 6);
      break;
    }
    case 'tiltstrike':
      // Chrome jacket, bumper gauntlets, glass dome with a pinball inside.
      drawShoulders(g, 0xaebccd, 0xff3ea5, 0xff3ea5, 16);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(32, 11, 2);
      g.fillCircle(32, 37, 2);
      g.fillStyle(0x3b1d63, 1);
      g.fillCircle(25, 24, 10);
      g.fillStyle(c, 1);
      g.fillCircle(25, 24, 8);
      g.fillStyle(0xf4f8ff, 1);
      g.fillCircle(27 - (frame === 1 ? 3 : 0), 24 + (frame === 2 ? 3 : 0), 3.5);
      break;
    case 'quiltguard': {
      // Big soft body of mismatched patches.
      const patch = [0xc4a1ff, 0xffd37a, 0x7fd8be, 0xff9eb5];
      drawShoulders(g, 0x8f6fd1, 0xffd37a, 0xff9eb5, 18);
      for (let i = 0; i < 4; i++) {
        g.fillStyle(patch[i], 1);
        g.fillRect(17, 8 + i * 8, 13, 8);
      }
      g.fillStyle(0xf3e3c8, 1);
      g.fillCircle(26, 24, 10);
      g.fillStyle(0xc4a1ff, 1);
      g.fillRect(17, 16, 8, 16);
      g.fillStyle(0x2b2140, 1);
      g.fillCircle(31, 20, 2.4);
      g.fillCircle(31, 28, 2.4);
      break;
    }
    case 'clockburst': {
      // Wind-up key, brass pauldrons, clock face for a mask.
      g.fillStyle(0x8a5522, 1);
      g.fillRoundedRect(3, 21, 12, 6, 2);
      g.fillCircle(4, 18, 4);
      g.fillCircle(4, 30, 4);
      drawShoulders(g, 0x1f6b66, c, 0x8a5522, 15);
      g.fillStyle(c, 1);
      g.fillCircle(26, 24, 10);
      g.fillStyle(0xfff6df, 1);
      g.fillCircle(26, 24, 7.5);
      g.lineStyle(2, 0x3a2418, 1);
      const a = frame * 1.4;
      g.lineBetween(26, 24, 26 + Math.cos(a) * 6, 24 + Math.sin(a) * 6);
      g.lineBetween(26, 24, 30, 24);
      break;
    }
    case 'rosebriar':
      drawCape(g, frame, 0x1f5c38, 0x57b36b);
      drawShoulders(g, 0x2f7d4a, 0x57b36b, 0x1f5c38, 14);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g.fillStyle(i % 2 ? c : 0xd94f8a, 1);
        g.fillCircle(26 + Math.cos(a) * 7, 24 + Math.sin(a) * 7, 5);
      }
      g.fillStyle(0x7d1f4c, 1);
      g.fillCircle(26, 24, 5);
      g.fillStyle(0xfff3b0, 1);
      g.fillRect(29, 20, 3, 2);
      g.fillRect(29, 26, 3, 2);
      break;
    case 'paperwing': {
      const f = frame === 0 ? 0 : frame === 1 ? 3 : -3;
      g.fillStyle(0xfff8ea, 1);
      poly([[31, 21], [16, 2 + f], [3, 8 + f], [9, 14 + f], [4, 18 + f], [16, 24]]);
      g.fillStyle(0xe6d8bf, 1);
      poly([[31, 27], [16, 46 - f], [3, 40 - f], [9, 34 - f], [4, 30 - f], [16, 24]]);
      g.fillStyle(c, 1);
      poly([[40, 24], [21, 14], [13, 24]]);
      g.fillStyle(0xc13a2b, 1);
      poly([[40, 24], [13, 24], [21, 34]]);
      g.fillStyle(0xffd37a, 1);
      poly([[44, 24], [36, 21.5], [36, 26.5]]);
      g.fillStyle(0x2b2140, 1);
      g.fillCircle(30, 21, 1.8);
      g.fillCircle(30, 27, 1.8);
      break;
    }
    case 'gravitide': {
      drawCape(g, frame, 0x17173f, 0xffc27a);
      drawShoulders(g, 0x2f3180, 0xffc27a, 0x17173f, 16);
      g.fillStyle(c, 1);
      g.fillCircle(26, 24, 9.5);
      g.fillStyle(0xb9c2ff, 1);
      g.fillRect(19, 20, 14, 2);
      g.fillRect(18, 26, 16, 2);
      g.lineStyle(2.5, 0xffc27a, 1);
      g.strokeEllipse(26, 24, 11, 32);
      g.fillStyle(0xfff4d6, 1);
      const a = -0.6 + frame * 0.6;
      g.fillCircle(26 + Math.cos(a) * 16, 24 + Math.sin(a) * 16, 4);
      break;
    }
    case 'fogbreaker':
      g.fillStyle(0x24343a, 1);
      g.fillRoundedRect(4, 12, 13, 10, 4);
      g.fillRoundedRect(4, 26, 13, 10, 4);
      drawShoulders(g, 0x1d5f66, 0xb5673a, 0x24343a, 18);
      g.fillStyle(0xb5673a, 1);
      g.fillCircle(26, 24, 11);
      g.fillStyle(0xe09a63, 1);
      g.fillCircle(25, 23, 8.5);
      g.fillStyle(0x0d2b30, 1);
      g.fillCircle(32, 24, 5.5);
      g.fillStyle(c, 1);
      g.fillCircle(33, 24, 3);
      break;
  }
}

function drawGuard(g: G, frame: number) {
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(24, 27, 30, 26);
  drawFeet(g, frame, 0x0a0c12);
  g.fillStyle(0x13213d, 1);
  g.fillRoundedRect(13, 10, 19, 28, 8);
  g.fillStyle(0x1f3866, 1);
  g.fillRoundedRect(15, 12, 15, 24, 6);
  // badge + radio
  g.fillStyle(0xffd166, 1);
  g.fillCircle(27, 30, 2);
  g.fillStyle(0x0a0c12, 1);
  g.fillRect(25, 14, 3, 5);
  // flashlight arm
  g.fillStyle(0x1f3866, 1);
  g.fillRoundedRect(28, 31, 10, 5, 2);
  g.fillStyle(0xfff3b0, 1);
  g.fillRect(37, 31, 3, 5);
  // head + cap
  g.fillStyle(0xd9a066, 1);
  g.fillCircle(24, 24, 7);
  g.fillStyle(0x0e1a33, 1);
  g.fillCircle(22, 24, 7.5);
  g.fillStyle(0x0e1a33, 1);
  g.fillRoundedRect(25, 19, 7, 10, 3);
  g.fillStyle(0xffd166, 1);
  g.fillRect(22, 23, 3, 2);
}

function drawLoot(g: G, type: LootType) {
  const col = LOOT[type].color;
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(18, 26, 26, 10);
  switch (type) {
    case 'cash':
      for (let i = 0; i < 3; i++) {
        g.fillStyle(0x14532d, 1);
        g.fillRoundedRect(6 + i, 10 + i * 4, 22, 12, 2);
        g.fillStyle(0x4ade80, 1);
        g.fillRoundedRect(7 + i, 11 + i * 4, 20, 10, 2);
        g.fillStyle(0xbbf7d0, 1);
        g.fillCircle(17 + i, 16 + i * 4, 3);
        g.fillStyle(0xf8fafc, 1);
        g.fillRect(14 + i, 11 + i * 4, 3, 10);
      }
      break;
    case 'jewellery':
      g.lineStyle(2.5, 0xfde68a, 1);
      g.strokeCircle(18, 16, 9);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillStyle(i % 2 ? 0xffffff : 0xf0abfc, 1);
        g.fillCircle(18 + Math.cos(a) * 9, 16 + Math.sin(a) * 9, 2.2);
      }
      g.fillStyle(col, 1);
      g.fillTriangle(18, 22, 13, 27, 23, 27);
      g.fillStyle(0xffffff, 0.7);
      g.fillCircle(17, 24, 1.2);
      break;
    case 'gold':
      g.fillStyle(0x92400e, 1);
      g.fillPoints([{ x: 5, y: 26 }, { x: 31, y: 26 }, { x: 27, y: 12 }, { x: 9, y: 12 }], true);
      g.fillStyle(0xfacc15, 1);
      g.fillPoints([{ x: 7, y: 24 }, { x: 29, y: 24 }, { x: 26, y: 13 }, { x: 10, y: 13 }], true);
      g.fillStyle(0xfef08a, 1);
      g.fillPoints([{ x: 10, y: 15 }, { x: 26, y: 15 }, { x: 25, y: 13 }, { x: 11, y: 13 }], true);
      g.fillStyle(0xca8a04, 1);
      g.fillRect(14, 18, 8, 2);
      break;
    case 'diamond':
      g.fillStyle(0x334155, 1);
      g.fillRoundedRect(4, 9, 28, 20, 3);
      g.fillStyle(0x94a3b8, 1);
      g.fillRoundedRect(5, 10, 26, 18, 3);
      g.fillStyle(0x0f172a, 1);
      g.fillRoundedRect(8, 13, 20, 12, 2);
      g.fillStyle(col, 1);
      g.fillPoints([{ x: 18, y: 14 }, { x: 24, y: 18 }, { x: 18, y: 24 }, { x: 12, y: 18 }], true);
      g.fillStyle(0xffffff, 0.9);
      g.fillTriangle(18, 14, 15, 18, 18, 18);
      g.fillStyle(0x475569, 1);
      g.fillRect(15, 7, 6, 3);
      break;
    case 'artifact':
      g.fillStyle(0x7c2d12, 1);
      g.fillEllipse(18, 26, 18, 6);
      g.fillStyle(0xfb923c, 1);
      g.fillEllipse(18, 18, 16, 18);
      g.fillStyle(0xfdba74, 1);
      g.fillRect(14, 6, 8, 6);
      g.fillStyle(0x7c2d12, 1);
      g.fillRect(11, 16, 14, 2);
      g.fillRect(12, 21, 12, 2);
      g.fillStyle(0x22d3ee, 1);
      g.fillCircle(18, 12, 2);
      g.fillStyle(0xffffff, 0.5);
      g.fillEllipse(14, 15, 3, 6);
      break;
    case 'secret':
      g.fillStyle(0x1e1b2e, 1);
      g.fillRoundedRect(5, 7, 26, 24, 4);
      g.lineStyle(2, col, 1);
      g.strokeRoundedRect(5, 7, 26, 24, 4);
      g.fillStyle(col, 0.35);
      g.fillCircle(18, 19, 9);
      g.fillStyle(col, 1);
      g.fillCircle(18, 19, 5);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(16.5, 17.5, 1.6);
      g.lineStyle(1.5, 0xfda4af, 0.8);
      g.lineBetween(5, 13, 31, 13);
      break;
  }
}

function gen(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.setScale(detail.art);
  g.generateTexture(key, w * detail.art, h * detail.art);
  setLogicalSize(scene, key, w, h);
  g.destroy();
}

function radial(scene: Phaser.Scene, key: string, size: number, stops: [number, string][]) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, size, size)!;
  const ctx = tex.getContext();
  const grd = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, c] of stops) grd.addColorStop(o, c);
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}

export function generateTextures(scene: Phaser.Scene, comic: boolean) {
  for (const cls of Object.keys(CLASSES) as ClassId[]) {
    for (let f = 0; f < 3; f++) gen(scene, `hero_${cls}_${f}`, 48, 48, (g) => drawHero(g, cls, f));
  }
  for (let f = 0; f < 3; f++) gen(scene, `guard_${f}`, 48, 48, (g) => drawGuard(g, f));
  for (const t of Object.keys(LOOT) as LootType[]) gen(scene, `loot_${t}`, 36, 36, (g) => drawLoot(g, t));

  gen(scene, 'crate', 34, 30, (g) => {
    g.fillStyle(0x000000, 0.35);
    g.fillEllipse(17, 25, 30, 8);
    g.fillStyle(0x0f2a3d, 1);
    g.fillRoundedRect(2, 4, 30, 22, 4);
    g.fillStyle(0x155e75, 1);
    g.fillRoundedRect(3, 5, 28, 20, 3);
    g.fillStyle(0x22d3ee, 1);
    g.fillRect(3, 13, 28, 3);
    g.fillStyle(0xfacc15, 1);
    g.fillRoundedRect(13, 10, 8, 9, 2);
    g.fillStyle(0x0f2a3d, 1);
    g.fillRect(16, 12, 2, 5);
  });
  gen(scene, 'camera', 28, 20, (g) => {
    g.fillStyle(0x1f2937, 1);
    g.fillRoundedRect(0, 4, 8, 12, 2);
    g.fillStyle(0xd1d5db, 1);
    g.fillRoundedRect(6, 3, 16, 14, 4);
    g.fillStyle(0x111827, 1);
    g.fillRect(20, 5, 6, 10);
    g.fillStyle(0x38bdf8, 1);
    g.fillCircle(24, 10, 2.5);
  });
  gen(scene, 'spark', 8, 8, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
  });
  gen(scene, 'star', 12, 12, (g) => {
    g.fillStyle(0xfde047, 1);
    g.fillPoints(
      Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? 2.4 : 6;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        return { x: 6 + Math.cos(a) * r, y: 6 + Math.sin(a) * r };
      }),
      true,
    );
  });
  radial(scene, 'light', 256, [
    [0, 'rgba(255,255,255,1)'],
    [0.55, 'rgba(255,255,255,0.9)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  radial(scene, 'glow', 64, [
    [0, 'rgba(255,255,255,0.9)'],
    [0.4, 'rgba(255,255,255,0.35)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  radial(scene, 'smokepuff', 96, [
    [0, 'rgba(200,208,220,0.95)'],
    [0.6, 'rgba(160,170,185,0.6)'],
    [1, 'rgba(140,150,165,0)'],
  ]);

  if (comic) {
    const outlined = scene.textures.getTextureKeys().filter((k) => /^(hero|guard|loot)_|^(crate|camera)$/.test(k));
    for (const key of outlined) inkOutline(scene, key, 1.8 * detail.art);
  }
}
