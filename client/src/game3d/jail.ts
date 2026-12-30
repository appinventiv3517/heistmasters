// The holding cell you see after being caught.
import * as THREE from 'three';
import type { ClassId } from '@heist/shared';
import { Bag, box, tube } from './bag';
import { makeFigure, type Figure } from './figure';
import { brickTexture } from './textures';

export class Jail {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  private fig: Figure;
  private lamp: THREE.PointLight;
  private door = new THREE.Group();
  private bulb: THREE.Object3D;
  private t = 0;
  private rattle = 0;
  private opened = 0;
  /** Set when the last pin gives way. */
  open = false;

  constructor(hero: ClassId, env: THREE.Texture | null) {
    const { scene } = this;
    scene.background = new THREE.Color(0x05060a);
    scene.fog = new THREE.Fog(0x05060a, 6, 16);
    scene.environment = env;
    scene.environmentIntensity = 0.18;
    const brick = brickTexture(0x6b6f7c, 0x2a2d36, 7);
    const wall = (w: number, h: number, x: number, y: number, z: number, ry: number, rx = 0, tint = 0xffffff) => {
      const map = brick.map.clone();
      map.repeat.set(w / 2.2, h / 2.2);
      const bump = brick.bump.clone();
      bump.repeat.copy(map.repeat);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 5, roughness: 0.82, color: tint }));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      m.receiveShadow = true;
      scene.add(m);
    };
    wall(6, 3.6, 0, 1.8, -2.4, 0);
    wall(5, 3.6, -3, 1.8, 0, Math.PI / 2);
    wall(5, 3.6, 3, 1.8, 0, -Math.PI / 2);
    wall(6, 5, 0, 0, 0, 0, -Math.PI / 2, 0x8a8f9c);

    const props = new Bag()
      .add(box(), 0x4a5160, { at: [-2.1, 0.55, -1.2], size: [1.5, 0.12, 2] })
      .add(box(), 0x8f2f2f, { at: [-2.1, 0.68, -1.2], size: [1.42, 0.16, 1.9] })
      .add(box(), 0xd9d3c3, { at: [-2.1, 0.8, -1.95], size: [1, 0.16, 0.4] })
      .add(tube(), 0xc9ced8, { at: [2.3, 0.35, -1.8], size: [0.55, 0.7, 0.55] })
      .add(tube(1.2), 0xe5e9f0, { at: [2.3, 0.74, -1.8], size: [0.55, 0.12, 0.55] });
    for (const z of [-2.05, -0.35]) for (const x of [-2.75, -1.45]) props.add(tube(), 0x2b303a, { at: [x, 0.25, z], size: [0.08, 0.5, 0.08] });
    // Tally marks scratched by earlier guests.
    for (let i = 0; i < 14; i++) props.add(box(), 0xc8ccd6, { at: [0.9 + (i % 7) * 0.13, 2 - (i > 6 ? 0.4 : 0), -2.37], size: [0.025, 0.24, 0.02], rot: [0, 0, i % 7 === 4 ? 1.1 : (i % 3) * 0.05] });
    scene.add(props.build());
    // Barred window with the night sky behind it.
    const win = new Bag().add(box(), 0x9db8ff, { at: [-0.7, 2.75, -2.38], size: [1.1, 0.75, 0.02], glow: true }).add(box(), 0x3a3f4b, { at: [-0.7, 2.33, -2.32], size: [1.3, 0.1, 0.16] });
    for (let i = 0; i < 5; i++) win.add(tube(), 0x15171d, { at: [-1.14 + i * 0.22, 2.75, -2.32], size: [0.06, 0.8, 0.06] });
    scene.add(win.build());

    const bars = (from: number, to: number) => {
      const b = new Bag();
      for (let x = from; x <= to + 0.01; x += 0.31) b.add(tube(1, 10), 0x99a1b0, { at: [x, 1.7, 0], size: [0.085, 3.4, 0.085] });
      for (const y of [0.25, 1.55, 3.05]) b.add(box(), 0x7c8494, { at: [(from + to) / 2, y, 0], size: [to - from + 0.12, 0.1, 0.1] });
      return b;
    };
    const fixed = bars(-3, -0.78).build();
    const fixed2 = bars(0.8, 3).build();
    fixed.position.z = fixed2.position.z = 1.55;
    scene.add(fixed, fixed2);
    const gate = bars(0, 1.42).add(box(), 0xd9a03c, { at: [1.3, 1.45, 0.02], size: [0.3, 0.42, 0.2] }).add(tube(), 0x14151b, { at: [1.3, 1.5, 0.13], size: [0.08, 0.04, 0.08], rot: [Math.PI / 2, 0, 0] });
    this.door.add(gate.build());
    this.door.position.set(-0.68, 0, 1.55);
    scene.add(this.door);

    this.fig = makeFigure(hero);
    const you = new THREE.Group();
    you.add(this.fig.root, this.fig.bust);
    you.position.set(0.35, 0, -0.5);
    you.scale.setScalar(1.15);
    scene.add(you);

    this.bulb = new THREE.Group();
    this.bulb.add(new Bag().add(tube(0.3), 0x22252d, { at: [0, 0.12, 0], size: [0.5, 0.22, 0.5] }).add(tube(), 0xffe6b0, { at: [0, 0, 0], size: [0.2, 0.06, 0.2], glow: true }).add(tube(), 0x14151b, { at: [0, 0.9, 0], size: [0.03, 1.4, 0.03] }).build());
    this.bulb.position.set(0.4, 2.7, 0.2);
    scene.add(this.bulb);
    this.lamp = new THREE.PointLight(0xffd79a, 9, 9, 1.4);
    this.lamp.castShadow = true;
    this.lamp.shadow.mapSize.setScalar(1024);
    this.lamp.shadow.radius = 5;
    scene.add(this.lamp);
    const moon = new THREE.SpotLight(0x8fb0ff, 60, 9, 0.42, 0.7, 1.2);
    moon.position.set(-1.6, 3.6, -4);
    moon.target.position.set(0.6, 0, 1.2);
    scene.add(moon, moon.target, new THREE.HemisphereLight(0x9fb4e8, 0x20222c, 0.45));
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.1, 3.9, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x7f9fff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    shaft.position.set(-0.1, 1.35, -1);
    shaft.rotation.set(-0.72, 0, 0.24);
    scene.add(shaft);
  }

  shake() {
    this.rattle = 1;
  }

  update(dt: number, aspect: number) {
    this.t += dt;
    const t = this.t;
    this.rattle = Math.max(0, this.rattle - dt * 3.5);
    this.opened = Math.min(1, this.opened + (this.open ? dt * 2.6 : 0));
    this.door.rotation.y = -this.opened * 1.5 + Math.sin(t * 60) * 0.018 * this.rattle;
    const swing = Math.sin(t * 1.3) * 0.1;
    this.bulb.rotation.z = swing;
    this.lamp.position.set(0.4 - swing * 1.4, 2.55, 0.3);
    this.lamp.intensity = Math.sin(t * 23) > 0.96 ? 3 : 9 + Math.sin(t * 9) * 0.8;
    this.fig.pose(0, 0, t * 1000, Math.PI / 2 - Math.sin(t * 0.8) * 0.9);
    // Slow push-in through the bars.
    const k = Math.min(1, t / 7);
    const wide = Math.max(1, 1.25 / aspect);
    this.camera.aspect = aspect;
    this.camera.position.set(-0.9 + k * 0.75 + Math.sin(t * 0.5) * 0.05, 1.75 - k * 0.2, (5.6 - k * 0.9) * wide);
    // Aim low so the prisoner stands clear above the lock panel.
    this.camera.lookAt(0.3, 0.72, -0.4);
    this.camera.updateProjectionMatrix();
  }
}
