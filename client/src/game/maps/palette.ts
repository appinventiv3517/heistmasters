import type { FloorStyle } from '@heist/shared';

/** Lighten or darken a colour. */
export const shade = (c: number, f: number) => {
  const r = Math.min(255, Math.max(0, ((c >> 16) & 255) * f));
  const g = Math.min(255, Math.max(0, ((c >> 8) & 255) * f));
  const b = Math.min(255, Math.max(0, (c & 255) * f));
  return (r << 16) | (g << 8) | b;
};

/** Default floor colours; bank themes may override them. */
export const FLOOR_BASE: Record<FloorStyle, number> = {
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
