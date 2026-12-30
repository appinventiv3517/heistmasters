// Comic effects in 3D space. Same calls as the 2D version; positions arrive in world pixels.
import * as THREE from 'three';
import { TILE } from '@heist/shared';
import { COMIC_FONT, reducedMotion } from '../game/effects/comic';
import type { HeistFx } from '../game/HeistController';

const K = 1 / TILE;
const MAX_BITS = 500;
const cssHex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Text (optionally on a spiky comic burst) as a sprite that always faces the camera. */
export function textSprite(text: string, o: { color?: string; px?: number; font?: string; burst?: number }): THREE.Sprite {
  const { color = '#ffffff', px = 64, font = '700 {px}px "Chakra Petch", sans-serif', burst } = o;
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const f = font.replace('{px}', String(px));
  g.font = f;
  const tw = g.measureText(text).width;
  const pad = burst === undefined ? px * 0.3 : px * 0.95;
  c.width = Math.ceil(tw + pad * 2);
  c.height = Math.ceil(px * 1.3 + pad * 1.6);
  const cx = c.width / 2;
  const cy = c.height / 2;
  if (burst !== undefined) {
    const spikes = 13;
    const path = new Path2D();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const k = i % 2 ? 0.7 : 0.9 + Math.random() * 0.1;
      path.lineTo(cx + Math.cos(a) * (cx - 6) * k, cy + Math.sin(a) * (cy - 6) * k);
    }
    path.closePath();
    g.fillStyle = cssHex(burst);
    g.fill(path);
    g.save();
    g.clip(path);
    g.fillStyle = 'rgba(7,6,13,.2)';
    for (let y = cy; y < c.height; y += px * 0.15) for (let x = 0; x < c.width; x += px * 0.18) {
      g.beginPath();
      g.arc(x, y, px * 0.055 * ((y - cy) / cy + 0.3), 0, 7);
      g.fill();
    }
    g.restore();
    g.lineWidth = px * 0.1;
    g.strokeStyle = '#07060d';
    g.lineJoin = 'round';
    g.stroke(path);
  }
  g.font = f;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = px * (burst === undefined ? 0.24 : 0.28);
  g.strokeStyle = '#07060d';
  g.strokeText(text, cx, cy);
  g.fillStyle = color;
  g.fillText(text, cx, cy);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false }));
  s.userData.aspect = c.width / c.height;
  s.userData.lines = c.height / px;
  s.renderOrder = 20;
  return s;
}
/** Scale a text sprite so its letters are `h` tiles tall. */
export function sizeSprite(s: THREE.Sprite, h: number) {
  const full = h * s.userData.lines;
  s.scale.set(full * s.userData.aspect, full, 1);
}

interface Bit {
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  max: number;
  size: number;
}
interface Anim {
  t: number;
  ms: number;
  step(k: number): void;
  end(): void;
}

export class Fx3D implements HeistFx {
  private bits: Bit[] = [];
  private mesh: THREE.InstancedMesh;
  private anims: Anim[] = [];
  private pows: Anim[] = [];
  /** Current camera shake offset strength. */
  shakeAmount = 0;

  constructor(
    private scene: THREE.Scene,
    private shakeOn: () => boolean,
    private comicOn: () => boolean,
  ) {
    const mat = new THREE.MeshBasicMaterial();
    mat.color.setScalar(1.6);
    this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.5), mat, MAX_BITS);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  private animate(ms: number, step: (k: number) => void, end: () => void): Anim {
    const a = { t: 0, ms, step, end };
    this.anims.push(a);
    step(0);
    return a;
  }

  private colors: THREE.Color[] = [];
  update(dt: number) {
    this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.4);
    for (const a of [...this.anims]) {
      a.t += dt * 1000;
      const k = Math.min(1, a.t / a.ms);
      a.step(k);
      if (k >= 1) {
        this.anims.splice(this.anims.indexOf(a), 1);
        a.end();
      }
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bits.splice(i, 1);
        this.colors.splice(i, 1);
        continue;
      }
      b.v.y -= 9 * dt;
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < 0.05) {
        b.p.y = 0.05;
        b.v.y *= -0.45;
        b.v.x *= 0.7;
        b.v.z *= 0.7;
      }
    }
    this.bits.forEach((b, i) => {
      q.setFromEuler(new THREE.Euler(b.life * 9, b.life * 7, 0));
      this.mesh.setMatrixAt(i, m.compose(b.p, q, s.setScalar(b.size * (b.life / b.max))));
      this.mesh.setColorAt(i, this.colors[i]);
    });
    this.mesh.count = this.bits.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  burst(x: number, y: number, color: number, count = 18, speed = 140) {
    const v = speed / 38;
    for (let i = 0; i < count && this.bits.length < MAX_BITS; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = v * (0.3 + Math.random() * 0.7);
      const max = 0.45 + Math.random() * 0.5;
      this.bits.push({ p: new THREE.Vector3(x * K, 0.5, y * K), v: new THREE.Vector3(Math.cos(a) * r, 1.5 + Math.random() * 3.2, Math.sin(a) * r), life: max, max, size: 0.12 + Math.random() * 0.12 });
      this.colors.push(new THREE.Color(color));
    }
  }

  private sprite(s: THREE.Sprite, h: number, x: number, z: number, y: number, rise: number, ms: number) {
    this.scene.add(s);
    const calm = reducedMotion();
    return this.animate(
      ms,
      (k) => {
        const pop = calm ? 1 : k < 0.16 ? 0.3 + (k / 0.16) * 0.85 : 1.15 - Math.min(1, (k - 0.16) / 0.08) * 0.15;
        sizeSprite(s, h * pop);
        s.position.set(x, y + easeOut(k) * rise, z);
        s.material.opacity = k > 0.78 ? (1 - k) / 0.22 : 1;
      },
      () => {
        s.removeFromParent();
        s.material.map?.dispose();
        s.material.dispose();
      },
    );
  }

  floatText(x: number, y: number, text: string, color = '#5effc1', size = 16) {
    this.sprite(textSprite(text, { color }), size / 36, x * K, y * K, 1.2, 1, 1300);
  }

  pow(x: number, y: number, word: string, color = 0xffd60a, size = 30): boolean {
    if (!this.comicOn()) return false;
    while (this.pows.length >= 6) {
      const old = this.pows.shift()!;
      if (this.anims.includes(old)) old.t = old.ms;
    }
    const s = textSprite(word, { font: `{px}px ${COMIC_FONT}`, burst: color });
    s.material.rotation = (Math.random() - 0.5) * 0.35;
    // Callers pass a point raised "up the screen"; in 3D the burst is raised for real instead.
    this.pows.push(this.sprite(s, size / 44, x * K, (y + 44) * K, 2, 0.35, 1400));
    return true;
  }

  ring(x: number, y: number, color: number, radius: number, duration = 600) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x * K, 0.08, y * K);
    this.scene.add(mesh);
    this.animate(
      duration,
      (k) => {
        mesh.scale.setScalar(0.1 + easeOut(k) * radius * K);
        mesh.material.opacity = 1 - k;
      },
      () => this.drop(mesh),
    );
  }

  private drop(mesh: THREE.Mesh) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }

  private rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 6), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.position.copy(a).lerp(b, 0.5);
    mesh.scale.y = a.distanceTo(b);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    this.scene.add(mesh);
    return mesh;
  }

  speedLines(x1: number, y1: number, x2: number, y2: number, color: number) {
    if (reducedMotion() || Math.hypot(x2 - x1, y2 - y1) < 12) return;
    for (let i = 0; i < 6; i++) {
      const off = () => (Math.random() - 0.5) * 0.5;
      const o = new THREE.Vector3(off(), 0.3 + Math.random() * 0.8, off());
      const rod = this.rod(new THREE.Vector3(x1 * K, 0, y1 * K).add(o), new THREE.Vector3(x2 * K, 0, y2 * K).add(o), 0.03, i % 2 ? 0xffffff : color);
      this.animate(380, (k) => ((rod.material as THREE.MeshBasicMaterial).opacity = 1 - k), () => this.drop(rod));
    }
  }

  lightning(x1: number, y1: number, x2: number, y2: number, color = 0xfde047) {
    const a = new THREE.Vector3(x1 * K, 0.75, y1 * K);
    const b = new THREE.Vector3(x2 * K, 0.75, y2 * K);
    let prev = a;
    for (let i = 1; i <= 7; i++) {
      const p = a.clone().lerp(b, i / 7);
      if (i < 7) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5));
      const rod = this.rod(prev, p, 0.05, color);
      this.animate(330, (k) => ((rod.material as THREE.MeshBasicMaterial).opacity = 1 - k), () => this.drop(rod));
      prev = p;
    }
  }

  beam(x: number, y: number, color = 0x22e39a) {
    const mesh = this.rod(new THREE.Vector3(x * K, 0, y * K), new THREE.Vector3(x * K, 9, y * K), 0.55, color);
    this.animate(
      1100,
      (k) => {
        mesh.scale.x = mesh.scale.z = 1 - k * 0.8;
        (mesh.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k);
      },
      () => this.drop(mesh),
    );
    this.burst(x, y, color, 40, 220);
  }

  flash(x: number, y: number, color: number, radius = 60) {
    const light = new THREE.Mesh(new THREE.SphereGeometry(radius * K, 16, 10), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    light.position.set(x * K, 0.5, y * K);
    this.scene.add(light);
    this.animate(
      420,
      (k) => {
        light.scale.setScalar(0.4 + k * 0.8);
        light.material.opacity = 0.55 * (1 - k);
      },
      () => this.drop(light),
    );
  }

  pinball(path: [number, number][], color: number) {
    if (path.length < 2) return;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.4, roughness: 0.15, emissive: 0x9fb4cc, emissiveIntensity: 0.5 }));
    this.scene.add(ball);
    const leg = (i: number) => {
      if (i >= path.length) {
        this.burst(...path[path.length - 1], color, 18, 170);
        return this.drop(ball);
      }
      const [x1, y1] = path[i - 1];
      const [x2, y2] = path[i];
      this.animate(
        Math.max(20, Math.hypot(x2 - x1, y2 - y1) * 1.1),
        (k) => ball.position.set((x1 + (x2 - x1) * k) * K, 0.35, (y1 + (y2 - y1) * k) * K),
        () => {
          const trail = this.rod(new THREE.Vector3(x1 * K, 0.35, y1 * K), new THREE.Vector3(x2 * K, 0.35, y2 * K), 0.05, color);
          this.animate(500, (k) => ((trail.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k)), () => this.drop(trail));
          if (i < path.length - 1) this.ring(x2, y2, color, 24, 260);
          leg(i + 1);
        },
      );
    };
    leg(1);
  }

  /** Time folding back: glass-like echoes along the path. */
  rewind(path: [number, number][]) {
    path.forEach(([x, y], i) => {
      const echo = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.6, 4, 10), new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      echo.position.set(x * K, 0.6, y * K);
      this.scene.add(echo);
      const from = (i / path.length) * 0.5;
      this.animate(900, (k) => (echo.material.opacity = k < from ? 0 : 0.6 * (1 - (k - from) / (1 - from))), () => this.drop(echo));
    });
    const [x, y] = path[path.length - 1];
    this.ring(x, y, 0x67e8f9, 70, 700);
  }

  shake(intensity = 0.004) {
    if (this.shakeOn()) this.shakeAmount = Math.min(0.6, this.shakeAmount + intensity * 45);
  }
}
