import Phaser from 'phaser';
import type { GuardNet } from '@heist/shared';

export class GuardView {
  container: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  icon: Phaser.GameObjects.Text;
  bar: Phaser.GameObjects.Graphics;
  rooted = false;
  private frame = 0;
  private frameTimer = 0;
  private lastX = 0;
  private lastY = 0;

  constructor(scene: Phaser.Scene) {
    this.body = scene.add.image(0, 0, 'guard_0');
    this.icon = scene.add
      .text(0, -26, '', { fontFamily: 'Chakra Petch, sans-serif', fontSize: '20px', fontStyle: '700', color: '#ffb020', stroke: '#05070c', strokeThickness: 5 })
      .setOrigin(0.5, 1);
    this.bar = scene.add.graphics();
    this.container = scene.add.container(0, 0, [this.body, this.bar, this.icon]).setDepth(22);
  }

  update(g: GuardNet, delta: number, time: number) {
    const moving = Math.hypot(g.x - this.lastX, g.y - this.lastY) > 0.15;
    this.lastX = g.x;
    this.lastY = g.y;
    this.container.setPosition(g.x, g.y);
    if (moving) {
      this.frameTimer += delta * (g.state === 'chase' ? 1.8 : 1);
      if (this.frameTimer > 150) {
        this.frameTimer = 0;
        this.frame = this.frame === 1 ? 2 : 1;
      }
    } else this.frame = 0;
    this.body.setTexture(`guard_${this.frame}`).setRotation(g.dir);
    this.rooted = !!g.rooted;
    let icon = '';
    let color = '#ffb020';
    if (g.state === 'chase') {
      icon = '!';
      color = '#ff3b5c';
    } else if (g.state === 'investigate' || g.alert > 0.25) {
      icon = '?';
    }
    if (this.icon.text !== icon) this.icon.setText(icon);
    this.icon.setColor(color);
    this.icon.setScale(g.state === 'chase' ? 1 + Math.sin(time / 80) * 0.12 : 1);
    this.bar.clear();
    if (this.rooted) this.drawVines(time);
    else if (g.alert > 0.02 && g.state !== 'chase') {
      this.bar.fillStyle(0x05070c, 0.8);
      this.bar.fillRect(-14, -24, 28, 4);
      this.bar.fillStyle(g.alert > 0.6 ? 0xff3b5c : 0xffb020, 1);
      this.bar.fillRect(-14, -24, 28 * g.alert, 4);
    }
  }

  /** Thorny vines coiled round a guard caught by Bramble. */
  private drawVines(time: number) {
    for (let i = 0; i < 3; i++) {
      const r = 14 + i * 4;
      const start = i * 2.1 + Math.sin(time / 400 + i) * 0.15;
      this.bar.lineStyle(3, i % 2 ? 0x3f8f4f : 0x2f6f3f, 1);
      this.bar.beginPath();
      this.bar.arc(0, 0, r, start, start + 4.4, false);
      this.bar.strokePath();
      this.bar.fillStyle(0xf472a8, 1);
      this.bar.fillCircle(Math.cos(start) * r, Math.sin(start) * r, 3.5);
    }
  }

  setRevealed(on: boolean) {
    this.container.setDepth(on ? 52 : 22);
  }

  destroy() {
    this.container.destroy();
  }
}
