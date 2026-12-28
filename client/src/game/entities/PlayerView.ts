import Phaser from 'phaser';
import { detail } from '../quality';
import { hex, type ClassId, type MatchPlayerInfo, type PlayerNet } from '@heist/shared';

/** Visual representation of one thief: body, colour ring, name tag, status + progress indicators. */
export class PlayerView {
  container: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  name: Phaser.GameObjects.Text;
  status: Phaser.GameObjects.Text;
  progress: Phaser.GameObjects.Graphics;
  stars: Phaser.GameObjects.Image[] = [];
  private classId: ClassId;
  private frameTimer = 0;
  private frame = 0;
  private wasVisible = true;
  x = 0;
  y = 0;

  constructor(
    private scene: Phaser.Scene,
    info: MatchPlayerInfo,
    readonly isSelf: boolean,
  ) {
    this.classId = info.classId;
    this.ring = scene.add.graphics();
    this.ring.fillStyle(info.color, 0.22);
    this.ring.fillCircle(0, 0, 17);
    this.ring.lineStyle(2.5, info.color, 0.95);
    this.ring.strokeCircle(0, 0, 17);
    if (isSelf) {
      this.ring.lineStyle(1, 0xffffff, 0.6);
      this.ring.strokeCircle(0, 0, 21);
    }
    this.body = scene.add.image(0, 0, `hero_${info.classId}_0`);
    this.progress = scene.add.graphics();
    this.name = scene.add
      .text(0, -32, info.name, {
        resolution: detail.text, fontFamily: 'Inter, sans-serif',
        fontSize: '12px',
        fontStyle: '600',
        color: '#ffffff',
        stroke: '#05070c',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1);
    this.name.setColor(isSelf ? '#5effc1' : hex(info.color));
    this.status = scene.add
      .text(0, -46, '', { resolution: detail.text, fontFamily: 'Chakra Petch, sans-serif', fontSize: '13px', fontStyle: '700', color: '#ffd166', stroke: '#05070c', strokeThickness: 4 })
      .setOrigin(0.5, 1);
    for (let i = 0; i < 3; i++) this.stars.push(scene.add.image(0, 0, 'star').setVisible(false));
    this.container = scene.add.container(0, 0, [this.ring, this.body, this.progress, ...this.stars, this.name, this.status]);
    this.container.setDepth(isSelf ? 21 : 20);
  }

  update(p: PlayerNet, x: number, y: number, dir: number, moving: boolean, delta: number, time: number, label?: string) {
    this.x = x;
    this.y = y;
    this.container.setPosition(x, y);
    const visible = p.status !== 'extracted' && p.status !== 'left';
    if (visible !== this.wasVisible) {
      this.wasVisible = visible;
      if (!visible) {
        this.scene.tweens.add({ targets: this.container, alpha: 0, scale: 0.4, duration: 450, ease: 'Back.easeIn' });
      } else {
        this.container.setAlpha(1).setScale(1);
      }
    }
    if (!visible) return;

    // Walk cycle
    if (moving && p.status === 'active') {
      this.frameTimer += delta;
      if (this.frameTimer > 130) {
        this.frameTimer = 0;
        this.frame = this.frame === 1 ? 2 : 1;
      }
    } else {
      this.frame = 0;
    }
    this.body.setTexture(`hero_${this.classId}_${this.frame}`);
    this.body.setRotation(dir);
    const bob = moving ? 1 + Math.sin(time / 70) * 0.035 : 1 + Math.sin(time / 500) * 0.015;
    this.body.setScale(bob);

    this.body.setAlpha(p.connected ? 1 : 0.5);
    this.ring.setAlpha(1);

    // Status text
    let st = label ?? '';
    let color = '#ffd166';
    if (!p.connected) {
      st = '⚠ RECONNECTING';
      color = '#94a3b8';
    } else if (p.status === 'detained') {
      st = '🚨 BUSTED';
      color = '#ff3b5c';
      this.ring.setAlpha(Math.sin(time / 90) > 0 ? 1 : 0.3);
    } else if (p.status === 'stunned') {
      st = 'STUNNED';
      color = '#fde047';
    }
    if (this.status.text !== st) this.status.setText(st);
    this.status.setColor(color);

    // Stun stars
    const stunned = p.status === 'stunned';
    this.stars.forEach((s, i) => {
      s.setVisible(stunned);
      if (stunned) {
        const a = time / 220 + (i * Math.PI * 2) / 3;
        s.setPosition(Math.cos(a) * 16, Math.sin(a) * 8 - 18).setRotation(time / 150);
      }
    });

    // Action progress ring
    this.progress.clear();
    if (p.action) {
      const col = p.action.kind === 'extract' ? 0x22e39a : p.action.kind === 'force' ? 0xff8a3d : p.action.kind === 'collect' ? 0xfacc15 : 0x38bdf8;
      this.progress.lineStyle(4, 0x05070c, 0.7);
      this.progress.strokeCircle(0, 0, 25);
      this.progress.lineStyle(3, col, 1);
      this.progress.beginPath();
      this.progress.arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.action.progress, false);
      this.progress.strokePath();
    }
    // Pillow Fort: a ring of puffy patchwork cushions
    if (p.shielded) {
      const quilt = [0xc4a1ff, 0xffd37a, 0x7fd8be, 0xff9eb5];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + time / 1400;
        this.progress.fillStyle(0x07060d, 1);
        this.progress.fillCircle(Math.cos(a) * 25, Math.sin(a) * 25, 10.5);
        this.progress.fillStyle(quilt[i % 4], 1);
        this.progress.fillCircle(Math.cos(a) * 25, Math.sin(a) * 25, 8.5);
      }
    }
    // Bag indicator
    if (p.carried > 0) {
      this.progress.fillStyle(0x05070c, 0.8);
      this.progress.fillCircle(15, 14, 7);
      this.progress.fillStyle(0xfacc15, 1);
      this.progress.fillCircle(15, 14, 5);
    }
  }

  destroy() {
    this.container.destroy();
  }
}
