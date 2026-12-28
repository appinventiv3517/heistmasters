// Comic-book look: ink outlines and halftone dots, all generated at boot.
import Phaser from 'phaser';

export const INK = 0x07060d;
export const COMIC_FONT = 'Bangers, Impact, "Arial Black", sans-serif';

/** Phaser draws text to a canvas, so the web font has to be loaded before first use. */
export function loadComicFont() {
  void document.fonts?.load('32px Bangers').catch(() => undefined);
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Draw a solid ink line around everything opaque in a generated texture. Soft shadows are left alone. */
export function inkOutline(scene: Phaser.Scene, key: string, width = 1.8) {
  const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  const src = tex.getSourceImage() as HTMLCanvasElement;
  const ctx = src.getContext?.('2d');
  if (!ctx) return;
  const { width: w, height: h } = src;
  const copy = document.createElement('canvas');
  copy.width = w;
  copy.height = h;
  copy.getContext('2d')!.drawImage(src, 0, 0);

  const ink = document.createElement('canvas');
  ink.width = w;
  ink.height = h;
  const ictx = ink.getContext('2d')!;
  const px = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < px.data.length; i += 4) {
    const solid = px.data[i + 3] > 140;
    px.data[i] = (INK >> 16) & 255;
    px.data[i + 1] = (INK >> 8) & 255;
    px.data[i + 2] = INK & 255;
    px.data[i + 3] = solid ? 255 : 0;
  }
  ictx.putImageData(px, 0, 0);

  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.drawImage(ink, Math.cos(a) * width, Math.sin(a) * width);
  }
  ctx.drawImage(copy, 0, 0);
  tex.refresh();
}

/** One tile of halftone shadow: big dots at the top edge, fading to nothing. */
export function halftoneTile(scene: Phaser.Scene, key: string, size: number) {
  if (scene.textures.exists(key)) return;
  // Drawn at the map's pixel detail, so no logical size is needed.
  const tex = scene.textures.createCanvas(key, size, size)!;
  const ctx = tex.getContext();
  ctx.fillStyle = '#04040a';
  const step = size / 4;
  for (let row = 0; row < 8; row++) {
    const r = step * 0.42 * (1 - row / 7);
    if (r < 0.4) continue;
    for (let col = -1; col < 5; col++) {
      ctx.beginPath();
      ctx.arc((col + (row % 2 ? 1 : 0.5)) * step, (row * step) / 2, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  tex.refresh();
}
