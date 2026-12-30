import Phaser from 'phaser';
import { detail } from '../quality';
import { COMIC_FONT, INK, reducedMotion } from './comic';

const MAX_POWS = 6;

/** Small library of reusable juicy effects. */
export class Fx {
  private pows: Phaser.GameObjects.Container[] = [];

  constructor(
    private scene: Phaser.Scene,
    private shakeEnabled: () => boolean,
    private comicEnabled: () => boolean,
  ) {}

  burst(x: number, y: number, color: number, count = 18, speed = 140, depth = 55) {
    const p = this.scene.add.particles(x, y, 'spark', {
      speed: { min: speed * 0.3, max: speed },
      angle: { min: 0, max: 360 },
      lifespan: { min: 300, max: 700 },
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: color,
      blendMode: 'ADD',
      emitting: false,
    });
    p.setDepth(depth);
    p.explode(count);
    this.scene.time.delayedCall(900, () => p.destroy());
  }

  floatText(x: number, y: number, text: string, color = '#5effc1', size = 16) {
    const t = this.scene.add
      .text(x, y, text, { resolution: detail.text, fontFamily: 'Chakra Petch, sans-serif', fontSize: `${size}px`, fontStyle: '700', color, stroke: '#05070c', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(60)
      .setScale(0.6);
    this.scene.tweens.add({ targets: t, y: y - 46, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 400, onComplete: () => t.destroy() });
  }

  /** Spiky comic burst with a word in it. Returns false when the comic style is switched off. */
  pow(x: number, y: number, word: string, color = 0xffd60a, size = 30): boolean {
    if (!this.comicEnabled()) return false;
    while (this.pows.length >= MAX_POWS) this.pows.shift()!.destroy();
    const text = this.scene.add
      .text(0, 0, word, { resolution: detail.text, fontFamily: COMIC_FONT, fontSize: `${size}px`, color: '#ffffff', stroke: '#07060d', strokeThickness: Math.max(5, size * 0.24), padding: { x: 8, y: 4 } })
      .setOrigin(0.5);
    const rx = text.width / 2 + size * 0.55;
    const ry = text.height / 2 + size * 0.5;
    const spikes = 13;
    const pts = Array.from({ length: spikes * 2 }, (_, i) => {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const k = i % 2 ? 0.76 : 1 + Math.random() * 0.28;
      return { x: Math.cos(a) * rx * k, y: Math.sin(a) * ry * k };
    });
    const g = this.scene.add.graphics();
    g.fillStyle(INK, 0.55);
    g.fillPoints(pts.map((p) => ({ x: p.x + 5, y: p.y + 6 })), true);
    g.fillStyle(color, 1);
    g.fillPoints(pts, true);
    // Halftone: dots grow towards the bottom of the burst.
    g.fillStyle(INK, 0.22);
    const step = 7;
    for (let row = 0, yy = -ry * 0.1; yy < ry; row++, yy += step * 0.8)
      for (let xx = -rx + (row % 2 ? step / 2 : 0); xx < rx; xx += step) {
        if ((xx / rx) ** 2 + (yy / ry) ** 2 < 0.5) g.fillCircle(xx, yy, 1 + 2 * Math.max(0, yy / ry));
      }
    g.lineStyle(3.5, INK, 1);
    g.strokePoints(pts, true, true);

    const c = this.scene.add.container(x, y, [g, text]).setDepth(62);
    this.pows.push(c);
    c.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.pows = this.pows.filter((p) => p !== c);
      this.scene?.tweens?.killTweensOf(c);
    });
    const tilt = (Math.random() - 0.5) * 0.35;
    c.setRotation(tilt);
    if (!reducedMotion()) {
      c.setScale(0.2).setRotation(tilt - 0.4);
      this.scene.tweens.add({ targets: c, scale: 1, rotation: tilt, duration: 220, ease: 'Back.easeOut' });
    }
    this.scene.tweens.add({ targets: c, alpha: 0, delay: 1100, duration: 300, onComplete: () => c.destroy() });
    return true;
  }

  /** Chrome ball that races along a bouncing route. */
  pinball(path: [number, number][], color: number) {
    if (path.length < 2) return;
    const ball = this.scene.add.graphics().setDepth(58);
    ball.fillStyle(INK, 1);
    ball.fillCircle(0, 0, 8);
    ball.fillStyle(0xe5edf7, 1);
    ball.fillCircle(0, 0, 6);
    ball.fillStyle(0xffffff, 1);
    ball.fillCircle(-2, -2, 2);
    ball.setPosition(...path[0]);
    const trail = this.scene.add.graphics().setDepth(53);
    const next = (i: number) => {
      if (i >= path.length) {
        this.burst(ball.x, ball.y, color, 18, 170);
        ball.destroy();
        this.scene.tweens.add({ targets: trail, alpha: 0, duration: 300, onComplete: () => trail.destroy() });
        return;
      }
      const [x1, y1] = path[i - 1];
      const [x2, y2] = path[i];
      this.scene.tweens.add({
        targets: ball,
        x: x2,
        y: y2,
        duration: Math.max(20, Math.hypot(x2 - x1, y2 - y1) * 1.1),
        onComplete: () => {
          trail.lineStyle(4, color, 0.55);
          trail.lineBetween(x1, y1, x2, y2);
          if (i < path.length - 1) this.ring(x2, y2, color, 22, 260, 3);
          next(i + 1);
        },
      });
    };
    next(1);
  }

  /** Ghostly trail showing the way back through time. */
  rewind(path: [number, number][]) {
    path.forEach(([x, y], i) => this.scene.time.delayedCall(i * 25, () => this.ring(x, y, 0x67e8f9, 20, 420, 3)));
  }

  /** Ink streaks showing which way something shot off. */
  speedLines(x1: number, y1: number, x2: number, y2: number, color: number) {
    if (!this.comicEnabled() || reducedMotion()) return;
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 12) return;
    const g = this.scene.add.graphics().setDepth(53).setPosition(x1, y1).setRotation(Math.atan2(y2 - y1, x2 - x1));
    for (let i = -3; i <= 3; i++) {
      const from = Math.random() * len * 0.35;
      const to = len * (0.7 + Math.random() * 0.25);
      g.lineStyle(5, INK, 0.9);
      g.lineBetween(from, i * 5, to, i * 5);
      g.lineStyle(2, i % 2 ? 0xffffff : color, 1);
      g.lineBetween(from + 2, i * 5, to - 2, i * 5);
    }
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 380, onComplete: () => g.destroy() });
  }

  ring(x: number, y: number, color: number, radius: number, duration = 600, width = 4, depth = 54) {
    const g = this.scene.add.graphics().setDepth(depth).setPosition(x, y);
    const state = { r: 6, a: 1 };
    this.scene.tweens.add({
      targets: state,
      r: radius,
      a: 0,
      duration,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        g.clear();
        g.lineStyle(width, color, state.a);
        g.strokeCircle(0, 0, state.r);
        g.fillStyle(color, state.a * 0.12);
        g.fillCircle(0, 0, state.r);
      },
      onComplete: () => g.destroy(),
    });
  }

  lightning(x1: number, y1: number, x2: number, y2: number, color = 0xfde047) {
    const g = this.scene.add.graphics().setDepth(56);
    const draw = () => {
      g.clear();
      g.lineStyle(3, color, 1);
      g.beginPath();
      g.moveTo(x1, y1);
      const steps = 7;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        g.lineTo(x1 + (x2 - x1) * t + (Math.random() - 0.5) * 18, y1 + (y2 - y1) * t + (Math.random() - 0.5) * 18);
      }
      g.lineTo(x2, y2);
      g.strokePath();
    };
    draw();
    const ev = this.scene.time.addEvent({ delay: 50, repeat: 5, callback: draw });
    this.scene.time.delayedCall(330, () => {
      ev.remove();
      g.destroy();
    });
  }

  beam(x: number, y: number, color = 0x22e39a) {
    const g = this.scene.add.graphics().setDepth(57).setPosition(x, y);
    const st = { h: 0, a: 1 };
    this.scene.tweens.add({
      targets: st,
      h: 260,
      duration: 500,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        g.clear();
        g.fillStyle(color, 0.25 * st.a);
        g.fillRect(-22, -st.h, 44, st.h + 10);
        g.fillStyle(0xffffff, 0.6 * st.a);
        g.fillRect(-6, -st.h, 12, st.h + 10);
      },
    });
    this.scene.tweens.add({ targets: st, a: 0, delay: 500, duration: 600, onComplete: () => g.destroy() });
    this.burst(x, y, color, 40, 220);
  }

  flash(x: number, y: number, color: number, radius = 60) {
    const img = this.scene.add.image(x, y, 'glow').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(55);
    img.setDisplaySize(radius * 2, radius * 2);
    this.scene.tweens.add({ targets: img, alpha: 0, scale: img.scale * 1.6, duration: 500, onComplete: () => img.destroy() });
  }

  shake(intensity = 0.004, duration = 200) {
    if (this.shakeEnabled()) this.scene.cameras.main.shake(duration, intensity);
  }
}
