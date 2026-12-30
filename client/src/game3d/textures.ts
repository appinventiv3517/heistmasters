// Surface textures painted at load time.
import * as THREE from 'three';

const rgb = (c: number, k = 1) => `rgb(${Math.min(255, ((c >> 16) & 255) * k)},${Math.min(255, ((c >> 8) & 255) * k)},${Math.min(255, (c & 255) * k)})`;

function pair(size: number, paint: (color: CanvasRenderingContext2D, bump: CanvasRenderingContext2D) => void) {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const a = make();
  const b = make();
  paint(a.getContext('2d')!, b.getContext('2d')!);
  const wrap = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: wrap(a, true), bump: wrap(b, false) };
}

export function brickTexture(brick: number, mortar: number, rows = 6) {
  return pair(512, (c, b) => {
    c.fillStyle = rgb(mortar);
    c.fillRect(0, 0, 512, 512);
    b.fillStyle = '#000';
    b.fillRect(0, 0, 512, 512);
    const h = 512 / rows;
    const w = h * 2;
    for (let y = 0; y < rows; y++)
      for (let x = -1; x * w < 512; x++) {
        const px = x * w + (y % 2 ? w / 2 : 0);
        const k = 0.78 + Math.random() * 0.4;
        c.fillStyle = rgb(brick, k);
        c.fillRect(px + 4, y * h + 4, w - 8, h - 8);
        c.fillStyle = 'rgba(255,255,255,.1)';
        c.fillRect(px + 4, y * h + 4, w - 8, 5);
        c.fillStyle = 'rgba(0,0,0,.25)';
        c.fillRect(px + 4, y * h + h - 12, w - 8, 8);
        for (let i = 0; i < 26; i++) {
          c.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.07)';
          c.fillRect(px + 6 + Math.random() * (w - 16), y * h + 6 + Math.random() * (h - 16), 2 + Math.random() * 7, 2 + Math.random() * 4);
        }
        const v = 150 + Math.random() * 90;
        b.fillStyle = `rgb(${v},${v},${v})`;
        b.fillRect(px + 5, y * h + 5, w - 10, h - 10);
      }
  });
}

/** One tile-wide wall panel: skirting, framed panel, trim line and coping. */
export function wallTexture(face: number, accent: number, motif: string) {
  return pair(512, (c, b) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, rgb(face, 1.7));
    g.addColorStop(0.55, rgb(face, 1.2));
    g.addColorStop(1, rgb(face, 0.55));
    c.fillStyle = g;
    c.fillRect(0, 0, 512, 512);
    b.fillStyle = '#888';
    b.fillRect(0, 0, 512, 512);
    const frame = (x: number, y: number, w: number, h: number) => {
      c.fillStyle = 'rgba(0,0,0,.3)';
      c.fillRect(x, y, w, h);
      c.strokeStyle = rgb(accent, 0.85);
      c.lineWidth = 5;
      c.strokeRect(x, y, w, h);
      c.strokeStyle = 'rgba(255,255,255,.22)';
      c.lineWidth = 3;
      c.strokeRect(x + 11, y + 11, w - 22, h - 22);
      b.fillStyle = '#333';
      b.fillRect(x, y, w, h);
      b.fillStyle = '#777';
      b.fillRect(x + 14, y + 14, w - 28, h - 28);
    };
    if (motif === 'bubbles' || motif === 'stars') {
      frame(28, 90, 456, 250);
      for (let i = 0; i < 6; i++) {
        c.fillStyle = 'rgba(0,0,0,.35)';
        c.fillRect(60 + i * 68, 250, 36, 60);
      }
      for (const [x, y] of [[14, 70], [498, 70], [14, 360], [498, 360]]) {
        c.fillStyle = 'rgba(255,255,255,.5)';
        c.beginPath();
        c.arc(x, y, 7, 0, 7);
        c.fill();
      }
    } else {
      frame(28, 90, 210, 260);
      frame(274, 90, 210, 260);
    }
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.fillRect(0, 420, 512, 92);
    c.fillStyle = rgb(accent, 0.7);
    c.fillRect(0, 412, 512, 8);
    b.fillStyle = '#fff';
    b.fillRect(0, 412, 512, 100);
  });
}

/** Soft round glow used for light pools, sparkles and dust. */
export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,.4)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
