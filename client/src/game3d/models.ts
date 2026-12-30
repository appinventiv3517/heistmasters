// Heroes, security and loot, modelled in code to match the painted artwork.
// Everything stands on y = 0, faces +x, and one unit is one floor tile.
import * as THREE from 'three';
import type { ClassId, LootType } from '@heist/shared';
import { Bag, ball, box, gem, pill, ringGeo, tube } from './bag';

export interface Figure {
  root: THREE.Group;
  /** Swing the limbs. `stride` is a phase in radians; `effort` 0 = standing, 1 = running. */
  pose(stride: number, effort: number, time: number): void;
}

interface Build {
  suit: number;
  limb: number;
  boot: number;
  glove: number;
  bulk?: number;
  tall?: number;
}

/** Shared skeleton: two legs, two arms, a torso and a head, each free to move. */
function figure(b: Build, dress: (p: { torso: Bag; head: Bag; arm: Bag; back: Bag; hand: Bag }) => void): Figure {
  const w = b.bulk ?? 1;
  const torso = new Bag().add(pill(), b.suit, { at: [0, 0.66, 0], size: [0.32 * w, 0.27, 0.42 * w] });
  const head = new Bag();
  const arm = new Bag()
    .add(pill(), b.limb, { at: [0, -0.15, 0], size: [0.13 * w, 0.16, 0.13 * w] })
    .add(ball(), b.glove, { at: [0.02, -0.34, 0], size: 0.17 * w });
  const back = new Bag();
  const hand = new Bag(); // carried in the right hand only
  dress({ torso, head, arm, back, hand });

  const root = new THREE.Group();
  const upper = new THREE.Group();
  root.add(upper);
  upper.add(torso.build());
  const headG = head.build();
  headG.position.y = 1.02;
  const backG = back.build();
  backG.position.set(-0.13 * w, 0.88, 0);
  upper.add(headG, backG);
  const leg = () => new Bag().add(pill(), b.limb, { at: [0, -0.15, 0], size: [0.15 * w, 0.14, 0.15 * w] }).add(box(), b.boot, { at: [0.04, -0.36, 0], size: [0.24, 0.12, 0.16 * w] });
  const armMesh = arm.build();
  const limb = (g: THREE.Group, y: number, z: number, parent: THREE.Object3D) => {
    const pivot = new THREE.Group();
    pivot.add(g);
    pivot.position.set(0, y, z);
    parent.add(pivot);
    return pivot;
  };
  const armL = limb(armMesh, 0.86, -0.27 * w, upper);
  const armR = limb(armMesh.clone(), 0.86, 0.27 * w, upper);
  armR.add(hand.build());
  const legL = limb(leg().build(), 0.42, -0.11 * w, root);
  const legR = limb(leg().build(), 0.42, 0.11 * w, root);
  armL.rotation.x = 0.18;
  armR.rotation.x = -0.18;
  // A little larger than their collision circle, so faces and costumes read from above.
  root.scale.setScalar(1.22 * (b.tall ?? 1));

  return {
    root,
    pose(stride, effort, time) {
      const s = Math.sin(stride) * effort;
      legL.rotation.z = s * 0.95;
      legR.rotation.z = -s * 0.95;
      armL.rotation.z = -s * 0.8;
      armR.rotation.z = s * 0.8;
      upper.rotation.z = -0.16 * effort;
      upper.position.y = Math.abs(Math.cos(stride)) * 0.05 * effort + Math.sin(time / 480) * 0.012;
      backG.rotation.z = -0.22 - effort * 0.55 - Math.sin(time / 150) * 0.07 * (0.3 + effort);
      headG.rotation.y = effort < 0.1 ? Math.sin(time / 1300) * 0.3 : 0;
    },
  };
}

const cape = (back: Bag, color: number, trim?: number) => {
  back.add(box(), color, { at: [-0.05, -0.32, 0], size: [0.05, 0.68, 0.56] });
  if (trim !== undefined) for (const z of [-0.27, 0.27]) back.add(box(), trim, { at: [-0.05, -0.32, z], size: [0.07, 0.68, 0.05] });
};
const eyes = (head: Bag, color: number, x: number, y: number, gap = 0.08, size: [number, number, number] = [0.04, 0.05, 0.08]) => {
  for (const s of [-1, 1]) head.add(box(), color, { at: [x, y, s * gap], size, rot: [s * 0.35, 0, 0], glow: true });
};
const around = (n: number, f: (a: number, i: number) => void) => {
  for (let i = 0; i < n; i++) f((i / n) * Math.PI * 2, i);
};

const HEROES: Record<ClassId, () => Figure> = {
  kilnheart: () =>
    figure({ suit: 0xb8472a, limb: 0xb8472a, boot: 0x7a2c1a, glove: 0xd4552f, bulk: 1.28 }, ({ torso, head, arm }) => {
      torso.add(ball(), 0xd4552f, { at: [0.12, 0.76, 0], size: [0.3, 0.32, 0.5] });
      for (const z of [-0.33, 0.33]) torso.add(ball(), 0x1f7a68, { at: [0, 0.9, z], size: [0.38, 0.26, 0.34] });
      for (const [y, z, r] of [[0.82, 0.06, 0.6], [0.68, -0.1, -0.7], [0.58, 0.09, 0.4]]) torso.add(box(), 0xffa51f, { at: [0.25, y, z], size: [0.05, 0.035, 0.24], rot: [r, 0, 0], glow: true });
      arm.add(box(), 0xffa51f, { at: [0.08, -0.16, 0], size: [0.04, 0.16, 0.03], glow: true });
      head.add(tube(0.86), 0xc24e2c, { at: [0, 0.16, 0], size: [0.32, 0.38, 0.32] }).add(ringGeo(0.14), 0x8d3520, { at: [0, 0.34, 0], size: 0.29, rot: [Math.PI / 2, 0, 0] });
      eyes(head, 0xffd34d, 0.15, 0.17);
      around(5, (a, i) => head.add(gem(), i % 2 ? 0xffc02e : 0xff6a1a, { at: [Math.cos(a) * 0.07, 0.46 + (i % 2) * 0.06, Math.sin(a) * 0.07], size: [0.13, 0.32, 0.13], glow: true }));
    }),
  monsoon: () =>
    figure({ suit: 0x342a86, limb: 0x2b2370, boot: 0x1a1648, glove: 0x342a86 }, ({ torso, head, arm, back }) => {
      torso.add(tube(0.62), 0x3a2f96, { at: [0, 0.5, 0], size: [0.46, 0.36, 0.5] }).add(ringGeo(0.1), 0xa3d92b, { at: [0, 0.6, 0], size: [0.38, 0.42, 0.5], rot: [Math.PI / 2, 0, 0] });
      torso.add(gem(), 0x4fe3ff, { at: [0.18, 0.8, 0], size: [0.07, 0.13, 0.07], glow: true });
      arm.add(box(), 0x35d6d0, { at: [-0.07, -0.26, 0], size: [0.3, 0.05, 0.05], rot: [0, 0, 0.7] });
      head.add(ball(), 0xc98d6b, { at: [0.02, 0.1, 0], size: 0.27 }).add(ball(), 0x342a86, { at: [0.03, 0.04, 0], size: [0.29, 0.2, 0.3] }).add(ball(), 0x171432, { at: [-0.05, 0.1, 0], size: 0.29 });
      head.add(tube(0.06, 22), 0xa3d92b, { at: [0, 0.27, 0], size: [0.92, 0.26, 0.92] }).add(ringGeo(0.03), 0x5f8f12, { at: [0, 0.15, 0], size: 0.9, rot: [Math.PI / 2, 0, 0] });
      eyes(head, 0xf2ffd8, 0.14, 0.12, 0.06, [0.03, 0.025, 0.06]);
      for (const z of [-0.18, 0.18]) back.add(box(), 0x35d6d0, { at: [-0.12, -0.3, z], size: [0.04, 0.74, 0.1], rot: [z, 0, -0.35] });
    }),
  tiltstrike: () =>
    figure({ suit: 0xb9c6d8, limb: 0x4a2470, boot: 0x2a1546, glove: 0xff2f8e }, ({ torso, head, arm, back }) => {
      torso.add(box(), 0xff2f8e, { at: [0.15, 0.72, 0], size: [0.05, 0.05, 0.32], rot: [0.5, 0, 0] }).add(ball(), 0xffffff, { at: [0.17, 0.82, 0], size: 0.08 });
      torso.add(tube(1.2), 0xd8e2f0, { at: [-0.02, 0.95, 0], size: [0.24, 0.12, 0.28] });
      arm.add(tube(), 0xff2f8e, { at: [0.02, -0.33, 0], size: [0.27, 0.15, 0.27] }).add(tube(), 0xfff3b0, { at: [0.02, -0.33, 0], size: [0.15, 0.18, 0.15], glow: true });
      head.add(ball(), 0xd9a07c, { at: [0.03, 0.05, 0], size: 0.25 }).add(ball(), 0x4a2470, { at: [-0.02, 0.13, 0], size: 0.35 });
      head.add(box(), 0x35e6f5, { at: [0.13, 0.1, 0], size: [0.12, 0.09, 0.25], glow: true }).add(ball(), 0xf2f7ff, { at: [0.04, 0.32, 0], size: 0.13 });
      for (const z of [-0.18, 0.18]) head.add(tube(), 0xff2f8e, { at: [-0.02, 0.1, z], size: [0.13, 0.05, 0.13], rot: [Math.PI / 2, 0, 0] });
      back.add(pill(), 0x9c1f3f, { at: [-0.12, 0.02, 0], size: [0.14, 0.2, 0.16], rot: [0, 0, -0.5] });
    }),
  quiltguard: () =>
    figure({ suit: 0x9a78d4, limb: 0x9a78d4, boot: 0x7fc9b0, glove: 0xf07fb0, bulk: 1.34 }, ({ torso, head, arm }) => {
      const patch = [0x7fc9b0, 0xf07fb0, 0xf4c84a, 0xb99be8];
      torso.add(ball(), 0x9a78d4, { at: [0.02, 0.64, 0], size: [0.56, 0.6, 0.66] });
      patch.forEach((c, i) => torso.add(box(), c, { at: [0.25, 0.57 + (i >> 1) * 0.17, i % 2 ? 0.12 : -0.12], size: [0.07, 0.16, 0.22], rot: [0, i % 2 ? -0.35 : 0.35, 0] }));
      for (const z of [-0.34, 0.34]) torso.add(ball(), z < 0 ? 0x7fc9b0 : 0xf4c84a, { at: [0, 0.86, z], size: 0.32 });
      arm.add(ball(), 0xf07fb0, { at: [0, -0.2, 0], size: [0.24, 0.26, 0.24] });
      head.add(ball(), 0xa98ae0, { at: [0, 0.13, 0], size: [0.42, 0.42, 0.44] }).add(ball(), 0x7fc9b0, { at: [-0.05, 0.19, 0.06], size: [0.42, 0.36, 0.38] });
      for (const z of [-0.09, 0.09]) head.add(tube(), 0x5b351c, { at: [0.2, 0.17, z], size: [0.1, 0.04, 0.1], rot: [0, 0, Math.PI / 2] });
      head.add(box(), 0x2b2140, { at: [0.21, 0.04, 0], size: [0.02, 0.02, 0.17] });
    }),
  clockburst: () =>
    figure({ suit: 0x14655f, limb: 0x14655f, boot: 0xb9822e, glove: 0xd9a03c }, ({ torso, head, arm, back }) => {
      torso.add(ringGeo(0.16), 0xd9a03c, { at: [0.17, 0.72, 0], size: 0.2, rot: [0, Math.PI / 2, 0] }).add(ringGeo(0.1), 0xb9822e, { at: [0, 0.5, 0], size: [0.36, 0.42, 0.5], rot: [Math.PI / 2, 0, 0] });
      arm.add(ball(), 0xd9a03c, { at: [0, 0.02, 0], size: 0.2 }).add(tube(1.1), 0xd9a03c, { at: [0.01, -0.24, 0], size: [0.18, 0.13, 0.18] });
      head.add(tube(1, 24), 0xd9a03c, { at: [0, 0.2, 0], size: [0.54, 0.16, 0.54], rot: [0, 0, Math.PI / 2] }).add(tube(1, 24), 0xfff2cf, { at: [0.05, 0.2, 0], size: [0.42, 0.1, 0.42], rot: [0, 0, Math.PI / 2] });
      around(12, (a) => head.add(box(), 0xb9822e, { at: [0, 0.2 + Math.cos(a) * 0.29, Math.sin(a) * 0.29], size: [0.13, 0.09, 0.08], rot: [a, 0, 0] }));
      head.add(box(), 0x2a1a10, { at: [0.11, 0.26, 0.04], size: [0.02, 0.17, 0.03], rot: [0.6, 0, 0] }).add(box(), 0x2a1a10, { at: [0.11, 0.24, -0.04], size: [0.02, 0.12, 0.035], rot: [-1, 0, 0] });
      back.add(tube(), 0xb9822e, { at: [-0.12, -0.12, 0], size: [0.06, 0.2, 0.06], rot: [0, 0, Math.PI / 2] }).add(ringGeo(0.16), 0xd9a03c, { at: [-0.26, -0.12, -0.09], size: 0.18 }).add(ringGeo(0.16), 0xd9a03c, { at: [-0.26, -0.12, 0.09], size: 0.18 });
    }),
  rosebriar: () =>
    figure({ suit: 0x3f7a2c, limb: 0xd9a07c, boot: 0x2b5a22, glove: 0xd9a07c }, ({ torso, head, arm, back }) => {
      around(8, (a, i) => torso.add(gem(), i % 2 ? 0x4f9434 : 0x3a7328, { at: [Math.cos(a) * 0.2, 0.86, Math.sin(a) * 0.3], size: [0.26, 0.09, 0.22], rot: [0, -a, -0.45] }));
      torso.add(ball(), 0xe0246a, { at: [0.19, 0.88, 0], size: 0.13 });
      arm.add(ringGeo(0.1), 0x3f7a2c, { at: [0, -0.12, 0], size: 0.2, rot: [1.2, 0, 0] }).add(ringGeo(0.1), 0x3f7a2c, { at: [0, -0.23, 0], size: 0.19, rot: [1.9, 0, 0] });
      head.add(ball(), 0x9c1f3f, { at: [-0.05, 0.06, 0], size: [0.32, 0.38, 0.36] }).add(ball(), 0xd9a07c, { at: [0.04, 0.09, 0], size: 0.27 }).add(box(), 0xb3154f, { at: [0.15, 0.13, 0], size: [0.06, 0.07, 0.22] });
      around(8, (a, i) => head.add(ball(), i % 2 ? 0xe0246a : 0xc4185a, { at: [-0.06 + Math.sin(a) * 0.05, 0.24 + Math.cos(a) * 0.17, Math.sin(a) * 0.24], size: [0.2, 0.26, 0.26] }));
      head.add(ball(), 0xf0457f, { at: [-0.02, 0.38, 0], size: [0.24, 0.2, 0.24] });
      eyes(head, 0xb9ffb0, 0.18, 0.13, 0.055, [0.03, 0.025, 0.05]);
      cape(back, 0x2f6a24, 0x4f9434);
    }),
  paperwing: () =>
    figure({ suit: 0xd4302a, limb: 0xd4302a, boot: 0xe9a62c, glove: 0xf2e3c2 }, ({ torso, head, back }) => {
      torso.add(gem(), 0xf2e3c2, { at: [0.1, 0.7, 0], size: [0.32, 0.5, 0.34] });
      for (const z of [-0.24, 0.24]) torso.add(gem(), 0xe8463c, { at: [0, 0.9, z], size: [0.34, 0.2, 0.32] });
      head.add(gem(), 0xd4302a, { at: [0, 0.14, 0], size: [0.4, 0.42, 0.32] }).add(gem(), 0xf2e3c2, { at: [0.06, 0, 0], size: [0.26, 0.26, 0.24] });
      head.add(tube(0.02, 4), 0xe9a62c, { at: [0.26, 0.1, 0], size: [0.15, 0.24, 0.13], rot: [0, 0, -Math.PI / 2 - 0.25] }).add(gem(), 0xe8463c, { at: [-0.14, 0.32, 0], size: [0.34, 0.16, 0.07], rot: [0, 0, -0.6] });
      eyes(head, 0xffe9a8, 0.13, 0.18, 0.09, [0.05, 0.04, 0.03]);
      for (const s of [-1, 1])
        [0.72, 0.6, 0.46].forEach((l, i) => back.add(gem(), i % 2 ? 0xf2e3c2 : 0xd4302a, { at: [-0.06, 0.14 - i * 0.15, s * (0.3 + l * 0.18)], size: [0.05, 0.24, l], rot: [s * (-0.75 + i * 0.35), 0, 0] }));
    }),
  gravitide: () =>
    figure({ suit: 0x2a1a5e, limb: 0x2a1a5e, boot: 0xc9963a, glove: 0x4a34a0, bulk: 1.06 }, ({ torso, head, back }) => {
      torso.add(tube(1.7), 0x221a55, { at: [-0.06, 0.98, 0], size: [0.26, 0.2, 0.34] }).add(ball(), 0x9d6bff, { at: [0.19, 0.74, 0], size: 0.1, glow: true });
      for (const z of [-0.2, 0.2]) torso.add(ball(), 0xe0ad45, { at: [0.1, 0.9, z], size: 0.12 });
      head.add(ball(), 0x5a45d0, { at: [0, 0.22, 0], size: 0.46 }).add(tube(), 0x7a68ea, { at: [0, 0.27, 0], size: [0.455, 0.05, 0.455] }).add(tube(), 0x3f2fa0, { at: [0, 0.14, 0], size: [0.44, 0.05, 0.44] });
      head.add(ringGeo(0.05), 0xe3c3f0, { at: [0, 0.2, 0], size: [0.92, 0.92, 0.25], rot: [Math.PI / 2 - 0.22, 0.12, 0] }).add(ball(), 0xe8e0f0, { at: [0.1, 0.5, 0.4], size: 0.12 });
      eyes(head, 0xffffff, 0.2, 0.25, 0.09);
      cape(back, 0x1d1650, 0xe0ad45);
    }),
  fogbreaker: () =>
    figure({ suit: 0xa3532c, limb: 0x6b5a44, boot: 0x3d2a1e, glove: 0x4a3828, bulk: 1.24 }, ({ torso, head, arm, back }) => {
      torso.add(ball(), 0xb8622f, { at: [0.06, 0.7, 0], size: [0.48, 0.52, 0.6] }).add(ringGeo(0.14), 0x8c4a26, { at: [0, 0.94, 0], size: [0.42, 0.46, 0.5], rot: [Math.PI / 2, 0, 0] });
      torso.add(box(), 0xd9b04a, { at: [0.31, 0.7, 0], size: [0.03, 0.24, 0.04] }).add(box(), 0xd9b04a, { at: [0.31, 0.78, 0], size: [0.03, 0.04, 0.16] }).add(ringGeo(0.12), 0xd9b04a, { at: [0.3, 0.64, 0], size: [0.18, 0.12, 0.1], rot: [0, Math.PI / 2, 0] });
      arm.add(ball(), 0x5e4c38, { at: [0, 0, 0], size: 0.26 });
      head.add(ball(), 0xb8622f, { at: [0, 0.16, 0], size: 0.46 }).add(tube(), 0x2fe0b8, { at: [0.2, 0.17, 0], size: [0.27, 0.08, 0.27], rot: [0, 0, Math.PI / 2], glow: true }).add(ringGeo(0.12), 0xd98b45, { at: [0.22, 0.17, 0], size: 0.3, rot: [0, Math.PI / 2, 0] });
      for (const r of [0, Math.PI / 2]) head.add(box(), 0x8c4a26, { at: [0.25, 0.17, 0], size: [0.03, 0.28, 0.03], rot: [r, 0, 0] });
      for (const z of [-0.22, 0.22]) head.add(tube(), 0x2fe0b8, { at: [0.02, 0.17, z], size: [0.15, 0.05, 0.15], rot: [Math.PI / 2, 0, 0], glow: true });
      head.add(tube(), 0x8c4a26, { at: [0, 0.41, 0], size: [0.17, 0.07, 0.17] });
      for (const z of [-0.13, 0.13]) back.add(pill(), 0x3d4a48, { at: [-0.1, -0.2, z], size: [0.18, 0.24, 0.18] });
    }),
};
export const makeHero = (id: ClassId) => HEROES[id]();

/** Night guard with a flashlight, or an armoured police officer. */
export function makeGuard(police: boolean): Figure {
  const suit = police ? 0x1c2a5e : 0x474d5c;
  return figure({ suit, limb: police ? 0x16214a : 0x3a3f4c, boot: 0x121319, glove: police ? 0x121319 : 0xc98d6b, bulk: police ? 1.14 : 1.05, tall: 1.05 }, ({ torso, head, hand }) => {
    if (police) {
      torso.add(box(), 0x111a3c, { at: [0.03, 0.7, 0], size: [0.38, 0.36, 0.44] }).add(gem(), 0xd8dee8, { at: [0.23, 0.78, 0.1], size: [0.04, 0.13, 0.11] });
      for (const z of [-0.26, 0.26]) torso.add(ball(), z < 0 ? 0xff2f4a : 0x2f6bff, { at: [0, 0.93, z], size: 0.1, glow: true });
    } else torso.add(box(), 0x5a6172, { at: [0.15, 0.78, -0.09], size: [0.05, 0.1, 0.12] }).add(box(), 0x5a6172, { at: [0.15, 0.78, 0.09], size: [0.05, 0.1, 0.12] });
    torso.add(tube(), 0x14151b, { at: [0, 0.5, 0], size: [0.38, 0.06, 0.48] });
    head.add(ball(), 0xc98d6b, { at: [0.01, 0.07, 0], size: [0.29, 0.32, 0.29] }).add(tube(police ? 1.25 : 0.86), suit, { at: [0, 0.24, 0], size: [0.32, 0.13, 0.32] }).add(tube(), 0x14151b, { at: [0.13, 0.18, 0], size: [0.28, 0.03, 0.26] });
    hand.add(tube(1.4), 0x17181f, { at: [0.15, -0.35, 0], size: [0.09, 0.26, 0.09], rot: [0, 0, -Math.PI / 2] }).add(tube(), 0xfff6cf, { at: [0.285, -0.35, 0], size: [0.12, 0.02, 0.12], rot: [0, 0, -Math.PI / 2], glow: true });
  });
}

export function makeLoot(type: LootType): THREE.Group {
  const b = new Bag();
  switch (type) {
    case 'cash':
      for (let i = 0; i < 4; i++) b.add(box(), i % 2 ? 0x3f9a2f : 0x57b83e, { at: [0, 0.05 + i * 0.06, 0], size: [0.5, 0.055, 0.26], rot: [0, i * 0.03, 0] });
      b.add(box(), 0xf0ddb0, { at: [0, 0.14, 0], size: [0.12, 0.26, 0.28] });
      break;
    case 'jewellery':
      for (let i = 0; i < 14; i++) b.add(ball(), 0xfbf1dc, { at: [Math.cos((i / 14) * 6.283) * 0.2, 0.07 + Math.sin((i / 14) * 6.283) * 0.02, Math.sin((i / 14) * 6.283) * 0.2], size: 0.1 });
      b.add(ringGeo(0.12), 0xe0ad45, { at: [0, 0.16, 0], size: 0.2 }).add(gem(), 0xff2347, { at: [0, 0.3, 0], size: 0.15, glow: true });
      break;
    case 'gold':
      b.add(tube(0.72, 4), 0xffc21a, { at: [0, 0.12, 0], size: [0.72, 0.2, 0.4], rot: [0, 0, 0] }).add(box(), 0xffe27a, { at: [0, 0.225, 0], size: [0.3, 0.015, 0.1], glow: true });
      break;
    case 'diamond':
      b.add(box(), 0x8d98aa, { at: [0, 0.1, 0], size: [0.52, 0.18, 0.4] }).add(box(), 0x15235c, { at: [0, 0.195, 0], size: [0.44, 0.02, 0.32] }).add(box(), 0x8d98aa, { at: [-0.25, 0.33, 0], size: [0.07, 0.34, 0.4], rot: [0, 0, 0.25] });
      b.add(gem(), 0x9feaff, { at: [0.02, 0.34, 0], size: [0.27, 0.27, 0.27], glow: true });
      break;
    case 'artifact':
      b.add(tube(1.3), 0xd99a24, { at: [0, 0.05, 0], size: [0.18, 0.08, 0.18] }).add(ball(), 0xf0b02e, { at: [0, 0.3, 0], size: [0.38, 0.44, 0.38] }).add(tube(1.45), 0xf0b02e, { at: [0, 0.55, 0], size: [0.17, 0.12, 0.17] });
      b.add(ringGeo(0.06), 0x19b5a5, { at: [0, 0.31, 0], size: 0.37, rot: [Math.PI / 2, 0, 0], glow: true });
      for (const z of [-0.2, 0.2]) b.add(ringGeo(0.12), 0xd99a24, { at: [0, 0.44, z], size: [0.2, 0.26, 0.2], rot: [0, Math.PI / 2, 0] });
      break;
    case 'secret':
      b.add(box(), 0x1b1a22, { at: [0, 0.17, 0], size: [0.5, 0.3, 0.42] }).add(box(), 0x26252f, { at: [0, 0.4, 0], size: [0.52, 0.12, 0.44] }).add(box(), 0xff1f3d, { at: [0, 0.33, 0], size: [0.51, 0.035, 0.43], glow: true });
      b.add(box(), 0x7a7480, { at: [0.26, 0.28, 0], size: [0.05, 0.16, 0.13] }).add(ball(), 0xff1f3d, { at: [0.29, 0.27, 0], size: 0.05, glow: true });
  }
  return b.build();
}

export function makeCrate(): THREE.Group {
  return new Bag()
    .add(box(), 0x155e75, { at: [0, 0.18, 0], size: [0.7, 0.36, 0.48] })
    .add(box(), 0x0f3a4d, { at: [0, 0.4, 0], size: [0.74, 0.1, 0.52] })
    .add(box(), 0x22d3ee, { at: [0, 0.3, 0], size: [0.72, 0.04, 0.5], glow: true })
    .add(box(), 0xfacc15, { at: [0, 0.3, 0.26], size: [0.14, 0.15, 0.04] })
    .build();
}

export function makeCamera(): THREE.Group {
  return new Bag()
    .add(box(), 0xd1d5db, { at: [0.08, 0, 0], size: [0.34, 0.18, 0.18] })
    .add(box(), 0x1f2937, { at: [0.28, 0, 0], size: [0.08, 0.14, 0.14] })
    .add(tube(), 0x374151, { at: [-0.05, 0.14, 0], size: [0.07, 0.22, 0.07] })
    .build();
}
