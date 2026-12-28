// Render resolution and colour. Game coordinates never change: only how many real
// pixels are spent on them.
import type Phaser from 'phaser';
import type { GraphicsQuality } from '../services/settings';
import { isTouchDevice } from '../services/settings';

const UHD_PIXELS = 3840 * 2160;

/** Detail multipliers for art baked at the start of a heist. */
export const detail = { art: 1, map: 1, text: 1 };

/** Real canvas pixels per CSS pixel. */
export function pickResolution(quality: GraphicsQuality, cssW: number, cssH: number): number {
  const dpr = window.devicePixelRatio || 1;
  if (quality === 'performance') return Math.min(1, dpr);
  const want =
    quality === 'ultra'
      ? Math.max(dpr, Math.min(3840 / cssW, 2160 / cssH)) // 4K, even when the screen has to scale it down
      : Math.min(dpr, isTouchDevice() ? 2 : 3);
  // Never draw more than a 4K frame's worth of pixels.
  return Math.max(Math.min(1, dpr), Math.min(want, Math.sqrt(UHD_PIXELS / (cssW * cssH))));
}

/** World zoom in CSS pixels: everyone sees about the same area, whatever the screen size. */
export function worldZoom(cssW: number, cssH: number) {
  const most = 1.45 * Math.max(1, Math.min(cssW / 1920, cssH / 1080));
  return Math.max(0.5, Math.min(most, cssW / 1100, cssH / 700));
}

/** Choose baked-art detail to match how large one world pixel will appear. */
export function setDetail(game: Phaser.Game, pixelsPerUnit: number, worldW: number) {
  const gl = (game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl as WebGLRenderingContext | undefined;
  const maxTexture = gl ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) : 4096;
  const need = Math.max(1, Math.ceil(pixelsPerUnit - 0.15));
  detail.art = Math.min(4, need);
  detail.text = Math.min(4, Math.max(1, pixelsPerUnit));
  detail.map = Math.max(1, Math.min(need, isTouchDevice() ? 2 : 3, Math.floor(maxTexture / worldW)));
}

/** Use the wide Display-P3 range on screens that have it, for deeper, brighter colours. */
export function enableWideColour(game: Phaser.Game) {
  const gl = (game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl as (WebGLRenderingContext & { drawingBufferColorSpace?: string }) | undefined;
  if (gl && 'drawingBufferColorSpace' in gl && window.matchMedia('(color-gamut: p3)').matches) gl.drawingBufferColorSpace = 'display-p3';
}

/** Tell Phaser a texture holds `detail.art`× the pixels but should be drawn at its logical size. */
export function setLogicalSize(scene: Phaser.Scene, key: string, w: number, h: number) {
  const f = scene.textures.getFrame(key);
  // UVs already cover the whole image; only the drawn size changes.
  f.cutWidth = w;
  f.cutHeight = h;
  f.width = w;
  f.height = h;
  f.halfWidth = w / 2;
  f.halfHeight = h / 2;
  f.centerX = w / 2;
  f.centerY = h / 2;
  const { data } = f as unknown as { data: { sourceSize: { w: number; h: number } } };
  data.sourceSize.w = w;
  data.sourceSize.h = h;
}
