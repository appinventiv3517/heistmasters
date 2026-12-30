// Characters made from the painted artwork: each cut-out is inflated with its depth map
// into a solid, rounded bust that stands on animated legs.
import * as THREE from 'three';
import type { ClassId } from '@heist/shared';
import { Bag, box, pill, tube } from './bag';

const GRID = 72;
const DEPTH = 0.3;

interface Sculpt {
  geo: THREE.BufferGeometry;
  mat: THREE.MeshStandardMaterial;
}
const loading = new Map<string, Promise<Sculpt>>();

const image = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => fail(new Error(`Missing artwork ${src}`));
    i.src = src;
  });

async function sculpt(name: string): Promise<Sculpt> {
  const [paint, depth] = await Promise.all([image(`/art/fig-${name}.webp`), image(`/art/fig-${name}-depth.png`)]);
  const c = document.createElement('canvas');
  c.width = c.height = GRID + 1;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const read = (img: HTMLImageElement) => {
    g.clearRect(0, 0, GRID + 1, GRID + 1);
    g.drawImage(img, 0, 0, GRID + 1, GRID + 1);
    return g.getImageData(0, 0, GRID + 1, GRID + 1).data;
  };
  const h = read(depth);
  const a = read(paint);
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const n = GRID + 1;
  // Front sheet, then a shallower back sheet; both reach zero depth at the outline.
  for (const side of [1, -0.7])
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const k = (y * n + x) * 4;
        pos.push(x / GRID - 0.5, 1 - y / GRID, (h[k] / 255) * DEPTH * side);
        uv.push(x / GRID, 1 - y / GRID);
      }
  for (const back of [0, n * n])
    for (let y = 0; y < GRID; y++)
      for (let x = 0; x < GRID; x++) {
        const i = y * n + x;
        const cells = [i, i + 1, i + n, i + n + 1];
        if (!cells.some((q) => a[q * 4 + 3] > 20)) continue;
        const [p, q, r, s] = cells.map((v) => v + back);
        if (back) index.push(p, q, r, q, s, r);
        else index.push(p, r, q, q, r, s);
      }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const map = new THREE.Texture(paint);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;
  // Part of the painting is self-lit so its own shading survives dark rooms.
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, color: 0x8f8f96, emissive: 0xffffff, emissiveIntensity: 0.34, roughness: 0.85, metalness: 0, alphaTest: 0.5, envMapIntensity: 0.25 });
  return { geo, mat };
}
const load = (name: string) => {
  let p = loading.get(name);
  if (!p) loading.set(name, (p = sculpt(name)));
  return p;
};
/** Shared between figures, so scene clean-up must leave them alone. */
export const isShared = (o: THREE.Object3D) => !!o.userData.sharedArt;

export interface Figure {
  /** Turns with the direction of travel: legs only. */
  root: THREE.Group;
  /** Faces the viewer, leaning towards the direction of travel. */
  bust: THREE.Group;
  pose(stride: number, effort: number, time: number, dir: number): void;
}

interface Legs {
  leg: number;
  boot: number;
  size?: number;
}
const LEGS: Record<ClassId | 'police' | 'guard', Legs> = {
  kilnheart: { leg: 0xa83e22, boot: 0x5e2414, size: 1.12 },
  monsoon: { leg: 0x2b2370, boot: 0x14103a },
  tiltstrike: { leg: 0x4a2470, boot: 0xb9c6d8 },
  quiltguard: { leg: 0x9a78d4, boot: 0xe07fae, size: 1.12 },
  clockburst: { leg: 0x14555a, boot: 0xb9822e },
  rosebriar: { leg: 0x3f7a2c, boot: 0x2b4a1c },
  paperwing: { leg: 0xc42c26, boot: 0xe9a62c },
  gravitide: { leg: 0x2a1a5e, boot: 0xc9963a },
  fogbreaker: { leg: 0x5b4c38, boot: 0x2f2118, size: 1.12 },
  police: { leg: 0x16214a, boot: 0x0d0e14, size: 1.06 },
  guard: { leg: 0x3a3f4c, boot: 0x0d0e14, size: 1.02 },
};

const BUST = 1.62;
const HIP = 0.46;

export function makeFigure(name: ClassId | 'police' | 'guard'): Figure {
  const { leg, boot, size = 1 } = LEGS[name];
  const root = new THREE.Group();
  const bust = new THREE.Group();
  const holder = new THREE.Group();
  bust.add(holder);
  const pivots = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, HIP, s * 0.15 * size);
    pivot.add(new Bag().add(pill(), leg, { at: [0, -0.16, 0], size: [0.21 * size, 0.17, 0.21 * size] }).add(box(), boot, { at: [0.06, -0.38, 0], size: [0.36 * size, 0.16, 0.22 * size] }).build());
    root.add(pivot);
    return pivot;
  });
  root.add(new Bag().add(tube(1.15), leg, { at: [0, HIP + 0.05, 0], size: [0.42 * size, 0.2, 0.52 * size] }).build());

  void load(name).then(({ geo, mat }) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.sharedArt = true;
    mesh.castShadow = true;
    mesh.scale.setScalar(BUST * size);
    holder.add(mesh);
  });
  return {
    root,
    bust,
    pose(stride, effort, time, dir) {
      const s = Math.sin(stride);
      pivots[0].rotation.z = s * 0.95 * effort;
      pivots[1].rotation.z = -s * 0.95 * effort;
      const side = Math.cos(dir);
      const away = -Math.sin(dir);
      // Look towards the way we are heading, but never turn the painting's back to the viewer.
      holder.rotation.y += (side * 0.62 * (0.45 + effort * 0.55) - holder.rotation.y) * 0.16;
      holder.rotation.z = -side * 0.13 * effort + Math.sin(stride) * 0.05 * effort;
      // Tilt back to meet the high camera; pitch forward or back with movement.
      holder.rotation.x = -0.5 - away * 0.14 * effort;
      const breathe = Math.sin(time / 520) * 0.012;
      holder.position.y = HIP - 0.1 + Math.abs(Math.cos(stride)) * 0.09 * effort + breathe;
      holder.scale.set(1 - breathe * 0.6, 1 + breathe + Math.abs(Math.cos(stride)) * 0.03 * effort, 1);
    },
  };
}
/** Fetch the artwork early so nobody pops in without a body. */
export const preloadFigures = (names: (ClassId | 'police' | 'guard')[]) => Promise.all(names.map(load)).then(() => undefined);
