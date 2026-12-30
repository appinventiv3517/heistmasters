export type GraphicsQuality = 'auto' | 'performance' | 'ultra';

export interface Settings {
  muted: boolean;
  volume: number; // 0..1
  showControls: boolean;
  screenShake: boolean;
  comicStyle: boolean;
  view: '3d' | '2d';
  graphics: GraphicsQuality;
  hdr: boolean;
  touchControls: 'auto' | 'on' | 'off';
}

const KEY = 'hm.settings.v1';
const defaults: Settings = { muted: false, volume: 0.7, showControls: true, screenShake: true, comicStyle: true, view: '3d', graphics: 'auto', hdr: true, touchControls: 'auto' };

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return { ...defaults };
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

export function isTouchDevice() {
  return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches;
}
