import Phaser from 'phaser';
import { TILE, type DoorDef } from '@heist/shared';

/** Sliding security door / heavy vault door. */
export class DoorView {
  private left: Phaser.GameObjects.Graphics;
  private right: Phaser.GameObjects.Graphics;
  private wheel: Phaser.GameObjects.Graphics | null = null;
  private led: Phaser.GameObjects.Graphics;
  open = false;
  readonly w: number;
  readonly x: number;
  readonly y: number;

  constructor(
    private scene: Phaser.Scene,
    readonly def: DoorDef,
  ) {
    this.x = def.x1 * TILE;
    this.y = def.y1 * TILE;
    this.w = (def.x2 - def.x1 + 1) * TILE;
    const half = this.w / 2;
    const vault = def.kind === 'vault';
    const mk = (flip: boolean) => {
      const g = scene.add.graphics();
      const o = flip ? -half : 0; // right half is anchored at its outer (right) edge
      g.fillStyle(vault ? 0x4b5563 : 0x1f2937, 1);
      g.fillRect(o, 2, half, TILE - 4);
      g.fillStyle(vault ? 0x9ca3af : 0x374151, 1);
      g.fillRect(o + 2, 4, half - 4, TILE - 8);
      if (vault) {
        g.fillStyle(0x6b7280, 1);
        for (let i = 6; i < half - 4; i += 12) g.fillRect(o + i, 6, 6, TILE - 12);
      } else {
        g.fillStyle(0xf59e0b, 0.9);
        for (let i = 0; i < half - 6; i += 10) g.fillTriangle(o + 4 + i, TILE - 10, o + 9 + i, TILE - 10, o + 9 + i, 10);
      }
      g.lineStyle(1, 0x000000, 0.6);
      g.strokeRect(flip ? -half : half - 1, 2, 1, TILE - 4);
      g.setPosition(flip ? this.x + this.w : this.x, this.y).setDepth(12);
      return g;
    };
    this.left = mk(false);
    this.right = mk(true);
    if (vault) {
      this.wheel = scene.add.graphics().setDepth(13);
      this.wheel.fillStyle(0x1f2937, 1);
      this.wheel.fillCircle(0, 0, 22);
      this.wheel.fillStyle(0xd1d5db, 1);
      this.wheel.fillCircle(0, 0, 18);
      this.wheel.lineStyle(4, 0x374151, 1);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI;
        this.wheel.lineBetween(Math.cos(a) * -16, Math.sin(a) * -16, Math.cos(a) * 16, Math.sin(a) * 16);
      }
      this.wheel.fillStyle(0xfacc15, 1);
      this.wheel.fillCircle(0, 0, 5);
      this.wheel.setPosition(this.x + half, this.y + TILE / 2);
    }
    this.led = scene.add.graphics().setDepth(13);
    this.drawLed();
  }

  private drawLed() {
    this.led.clear();
    this.led.fillStyle(this.open ? 0x22e39a : 0xff3b5c, 1);
    this.led.fillCircle(this.x - 6, this.y + TILE / 2, 3.5);
    this.led.fillCircle(this.x + this.w + 6, this.y + TILE / 2, 3.5);
  }

  setOpen(open: boolean, animate = true) {
    if (open === this.open) return;
    this.open = open;
    const dur = animate ? (this.def.kind === 'vault' ? 900 : 380) : 0;
    this.scene.tweens.add({ targets: [this.left, this.right], scaleX: open ? 0.1 : 1, duration: dur, ease: 'Cubic.easeInOut' });
    if (this.wheel) {
      this.scene.tweens.add({ targets: this.wheel, rotation: this.wheel.rotation + (open ? Math.PI * 2 : -Math.PI * 2), alpha: open ? 0 : 1, duration: dur, ease: 'Cubic.easeInOut' });
    }
    this.drawLed();
  }
}
