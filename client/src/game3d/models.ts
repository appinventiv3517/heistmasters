// Loot and equipment, modelled in code to match the painted artwork.
// Everything stands on y = 0 and one unit is one floor tile.
import * as THREE from 'three';
import type { LootType } from '@heist/shared';
import { Bag, ball, box, gem, ringGeo, tube } from './bag';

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
