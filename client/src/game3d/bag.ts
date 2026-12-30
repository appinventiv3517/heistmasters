// Builds one mesh out of many small coloured shapes, so a whole hero limb or an
// entire bank costs only a draw call or two.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const steps = new THREE.DataTexture(new Uint8Array([70, 140, 205, 255]), 4, 1, THREE.RedFormat);
steps.needsUpdate = true;

export const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
/** Ignores lighting; bright enough to trigger the bloom pass. */
export const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
glow.color.setScalar(1.7);

const ink = new THREE.MeshBasicMaterial({ color: 0x07060d, side: THREE.BackSide });
ink.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * 0.02;');
};

const cache = new Map<string, THREE.BufferGeometry>();
const shape = (key: string, make: () => THREE.BufferGeometry) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    cache.set(key, g);
  }
  return g;
};
export const box = () => shape('box', () => new THREE.BoxGeometry(1, 1, 1));
export const ball = () => shape('ball', () => new THREE.SphereGeometry(0.5, 14, 10));
export const tube = (top = 1, sides = 14) => shape(`tube${top}/${sides}`, () => new THREE.CylinderGeometry(0.5 * top, 0.5, 1, sides));
export const pill = () => shape('pill', () => new THREE.CapsuleGeometry(0.5, 1, 4, 10));
export const ringGeo = (thick = 0.12) => shape(`ring${thick}`, () => new THREE.TorusGeometry(0.5, thick, 8, 26));
export const gem = () => shape('gem', () => new THREE.OctahedronGeometry(0.5));

type V3 = [number, number, number];
export interface Place {
  at: V3;
  size?: V3 | number;
  rot?: V3;
  glow?: boolean;
}

export class Bag {
  private solid: THREE.BufferGeometry[] = [];
  private lit: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: number, { at, size = 1, rot = [0, 0, 0], glow: isLit = false }: Place) {
    const g = geo.clone();
    const s = typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s));
    const c = new THREE.Color(color);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (isLit ? this.lit : this.solid).push(g);
    return this;
  }

  build(outline = true, castShadow = true): THREE.Group {
    const group = new THREE.Group();
    const merge = (list: THREE.BufferGeometry[], mat: THREE.Material) => {
      if (!list.length) return;
      const geo = mergeGeometries(list)!;
      list.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(geo, mat);
      if (mat === toon) {
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        if (outline) mesh.add(new THREE.Mesh(geo, ink));
      }
      group.add(mesh);
    };
    merge(this.solid, toon);
    merge(this.lit, glow);
    return group;
  }
}

/** Free GPU memory held by everything under an object. Shared materials are kept. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (mat === toon || mat === glow || mat === ink) continue;
      (mat as THREE.MeshBasicMaterial).map?.dispose();
      mat.dispose();
    }
  });
}
