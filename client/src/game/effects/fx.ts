import Phaser from 'phaser';

/** Small library of reusable juicy effects. */
export class Fx {
  constructor(
    private scene: Phaser.Scene,
    private shakeEnabled: () => boolean,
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
      .text(x, y, text, { fontFamily: 'Chakra Petch, sans-serif', fontSize: `${size}px`, fontStyle: '700', color, stroke: '#05070c', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(60)
      .setScale(0.6);
    this.scene.tweens.add({ targets: t, y: y - 46, scale: 1, duration: 300, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 400, onComplete: () => t.destroy() });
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
