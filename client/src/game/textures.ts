// Procedurally generated art – every sprite is drawn at boot so the game ships
// with zero binary assets while still looking like a cohesive illustrated style.
import Phaser from 'phaser';
import { CLASSES, LOOT, type ClassId, type LootType } from '@heist/shared';

type G = Phaser.GameObjects.Graphics;

const SKIN = [0xf1c27d, 0xc68642, 0x8d5524, 0xe0ac69];

function drawFeet(g: G, frame: number, color: number) {
  const off = frame === 1 ? 5 : frame === 2 ? -5 : 0;
  g.fillStyle(color, 1);
  g.fillEllipse(24 + off, 17, 10, 6);
  g.fillEllipse(24 - off, 31, 10, 6);
}

/** Top-down character facing east (+x). 48×48 canvas, centred at 24,24. */
function drawThief(g: G, cls: ClassId, frame: number) {
  const c = CLASSES[cls].color;
  // shadow
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(24, 27, 30, 26);
  drawFeet(g, frame, 0x111318);
  const bodyDark = 0x1a1f2c;
  // torso / shoulders
  if (cls === 'muscle') {
    g.fillStyle(bodyDark, 1);
    g.fillRoundedRect(12, 9, 20, 30, 9);
    g.fillStyle(c, 1);
    g.fillRoundedRect(14, 11, 16, 26, 7);
    g.fillStyle(0x0d0f15, 0.5);
    g.fillRect(19, 12, 3, 24);
    // arms
    g.fillStyle(SKIN[1], 1);
    g.fillCircle(30, 10, 5);
    g.fillCircle(30, 38, 5);
  } else {
    g.fillStyle(bodyDark, 1);
    g.fillRoundedRect(14, 11, 17, 26, 8);
    g.fillStyle(cls === 'ghost' ? 0x2a2140 : 0x232a3b, 1);
    g.fillRoundedRect(15, 12, 15, 24, 7);
    g.fillStyle(c, 1);
    g.fillRect(15, 22, 15, 4); // belt / stripe
    g.fillStyle(0x10131b, 1);
    g.fillCircle(29, 13, 4);
    g.fillCircle(29, 35, 4);
  }
  // backpack (loot bag)
  g.fillStyle(0x3a2f22, 1);
  g.fillRoundedRect(8, 15, 9, 18, 4);
  g.fillStyle(0x5b4933, 1);
  g.fillRect(9, 19, 7, 2);
  // head
  if (cls === 'ghost') {
    g.fillStyle(0x1b1430, 1);
    g.fillCircle(25, 24, 9);
    g.fillStyle(c, 0.9);
    g.fillEllipse(30, 24, 5, 10); // glowing mask slit
    g.fillStyle(0xffffff, 0.8);
    g.fillRect(31, 21, 2, 2);
    g.fillRect(31, 26, 2, 2);
  } else {
    g.fillStyle(SKIN[cls === 'hacker' ? 0 : cls === 'scout' ? 3 : 2], 1);
    g.fillCircle(25, 24, 8);
    if (cls === 'hacker') {
      g.fillStyle(0x0d0f15, 1);
      g.fillCircle(23, 24, 8); // hood
      g.fillStyle(c, 1);
      g.fillRoundedRect(27, 19, 5, 10, 2); // visor
      g.fillStyle(0x0d0f15, 1);
      g.fillCircle(24, 15, 3); // headset
      g.fillCircle(24, 33, 3);
    } else if (cls === 'muscle') {
      g.fillStyle(0x0d0f15, 1);
      g.fillRect(25, 18, 7, 3); // balaclava band
      g.fillStyle(c, 1);
      g.fillRect(22, 16, 4, 16); // beanie stripe
    } else {
      // scout cap + goggles
      g.fillStyle(c, 1);
      g.fillCircle(23, 24, 7);
      g.fillRoundedRect(27, 18, 8, 12, 4); // brim
      g.fillStyle(0xe8f6ff, 1);
      g.fillCircle(29, 20, 2.2);
      g.fillCircle(29, 28, 2.2);
    }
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
  g.generateTexture(key, w, h);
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

export function generateTextures(scene: Phaser.Scene) {
  for (const cls of Object.keys(CLASSES) as ClassId[]) {
    for (let f = 0; f < 3; f++) gen(scene, `thief_${cls}_${f}`, 48, 48, (g) => drawThief(g, cls, f));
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
}
