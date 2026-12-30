import Phaser from 'phaser';
import {
  alarmLevel,
  CAMERA_FOV,
  CAMERA_RANGE,
  extractionRect,
  GUARD,
  LOOT,
  raycast,
  WORLD_H,
  WORLD_W,
  type BankDef,
  type LootItemNet,
  type PlayerNet,
} from '@heist/shared';
import { useApp } from '../../store/appStore';
import { inputState } from '../../store/hudStore';
import { loadComicFont } from '../effects/comic';
import { Fx } from '../effects/fx';
import { DoorView } from '../entities/DoorView';
import { GuardView } from '../entities/GuardView';
import { PlayerView } from '../entities/PlayerView';
import { addLights, renderFacility } from '../maps/renderMap';
import { HeistController } from '../HeistController';
import type { GameClient } from '../net/GameClient';
import { detail, setDetail, worldZoom } from '../quality';
import { generateTextures } from '../textures';

interface LootView {
  item: LootItemNet;
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image | null;
}

export class HeistScene extends Phaser.Scene {
  private client!: GameClient;
  private ctl!: HeistController;
  private bank!: BankDef;
  private me = { x: 0, y: 0, dir: 0, tp: 0, moving: false };
  private views = new Map<string, PlayerView>();
  private guardViews = new Map<number, GuardView>();
  private lootViews = new Map<number, LootView>();
  private crateViews: Phaser.GameObjects.Image[] = [];
  private cameraViews: Phaser.GameObjects.Image[] = [];
  private doorViews: DoorView[] = [];
  private smokeViews = new Map<number, Phaser.GameObjects.Container>();
  private decoyViews = new Map<number, Phaser.GameObjects.Graphics>();
  private coneGfx!: Phaser.GameObjects.Graphics;
  private laserGfx!: Phaser.GameObjects.Graphics;
  private zoneGfx!: Phaser.GameObjects.Graphics;
  private darkness!: Phaser.GameObjects.RenderTexture;
  private lightImg!: Phaser.GameObjects.Image;
  private fx!: Fx;
  private lastFrameAt = 0;
  /** Camera-only override used by automated visual tests (?debug=1). */
  private debug: { focus: { x: number; y: number } | null } = { focus: null };
  private zoneLabels: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('heist');
  }

  create() {
    this.client = this.registry.get('client') as GameClient;
    this.bank = this.client.bank;
    const comic = useApp.getState().settings.comicStyle;
    loadComicFont();
    const res = this.registry.get('resolution') as number;
    setDetail(this.game, worldZoom(this.scale.width / res, this.scale.height / res) * res, WORLD_W);
    generateTextures(this, comic);
    renderFacility(this, this.bank, comic);
    if (useApp.getState().settings.hdr) addLights(this, this.bank);
    this.fx = new Fx(this, () => useApp.getState().settings.screenShake, () => useApp.getState().settings.comicStyle);

    const self = this.client.self;
    this.me = { x: self.x, y: self.y, dir: -Math.PI / 2, tp: self.tp, moving: false };

    this.zoneGfx = this.add.graphics().setDepth(1);
    for (const e of this.bank.extractions) {
      const r = extractionRect(e);
      this.zoneLabels.push(
        this.add
          .text(r.x + r.w / 2, r.y + r.h / 2, `EXIT\n${e.name.toUpperCase()}`, {
            fontFamily: 'Chakra Petch, sans-serif',
            fontSize: '12px',
            fontStyle: '700',
            resolution: detail.text,
            color: '#5effc1',
            align: 'center',
          })
          .setOrigin(0.5)
          .setAlpha(0.85)
          .setDepth(2),
      );
    }
    this.laserGfx = this.add.graphics().setDepth(6);
    this.coneGfx = this.add.graphics().setDepth(15).setBlendMode(Phaser.BlendModes.ADD);

    for (const d of this.bank.doors) this.doorViews.push(new DoorView(this, d));
    this.client.latest.doors.forEach((o, i) => this.doorViews[i]?.setOpen(o, false));

    this.bank.gadgetCrates.forEach((c) => this.crateViews.push(this.add.image(c.x, c.y, 'crate').setDepth(9)));
    this.bank.cameras.forEach((c) => this.cameraViews.push(this.add.image(c.x, c.y, 'camera').setDepth(25).setOrigin(0.3, 0.5)));

    // Security console glow
    const consoleGlow = this.add.image(this.bank.console.x, this.bank.console.y, 'glow').setTint(0x22e39a).setAlpha(0.5).setDepth(3).setScale(1.6);
    this.tweens.add({ targets: consoleGlow, alpha: 0.15, yoyo: true, repeat: -1, duration: 900 });

    this.rebuildLoot();
    this.client.players.forEach((info) => this.views.set(info.id, new PlayerView(this, info, info.id === this.client.you)));

    // Darkness / lighting overlay
    this.darkness = this.add.renderTexture(0, 0, WORLD_W, WORLD_H).setOrigin(0, 0).setDepth(50);
    this.lightImg = this.make.image({ x: 0, y: 0, key: 'light', add: false });

    // Camera
    const cam = this.cameras.main;
    cam.setBounds(-200, -200, WORLD_W + 400, WORLD_H + 400);
    cam.setBackgroundColor('#05070c');
    this.fitZoom();
    this.scale.on('resize', this.fitZoom, this);
    cam.centerOn(this.me.x, this.me.y);

    this.ctl = new HeistController(this.client, this.me, {
      fx: this.fx,
      addLoot: (l, pop) => this.addLoot(l, pop),
      removeLoot: (id, by) => this.removeLoot(id, by),
      setDoor: (id, open) => this.doorViews[id]?.setOpen(open),
      position: (id) => this.views.get(id) ?? null,
      resync: () => this.onResync(),
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.ctl.dispose());
    // Opt-in automation hook for end-to-end tests (?debug=1). Exposes nothing the server trusts.
    if (new URLSearchParams(window.location.search).has('debug')) {
      (window as unknown as { __HEIST__: unknown }).__HEIST__ = { client: this.client, me: this.me, input: inputState, debug: this.debug };
    }
  }

  private fitZoom() {
    const res = this.registry.get('resolution') as number;
    const cam = this.cameras.main;
    cam.setZoom(worldZoom(this.scale.width / res, this.scale.height / res) * res);
    // Scroll is measured in canvas pixels, so re-centre whenever the canvas changes size.
    cam.centerOn(this.me.x, this.me.y);
  }

  private onResync() {
    this.rebuildLoot();
    this.client.latest.doors.forEach((o, i) => this.doorViews[i]?.setOpen(o, false));
  }

  // ── Loot ──────────────────────────────────────────────────
  private rebuildLoot() {
    for (const v of this.lootViews.values()) {
      v.img.destroy();
      v.glow?.destroy();
    }
    this.lootViews.clear();
    for (const l of this.client.loot.values()) this.addLoot(l, false);
  }

  private addLoot(l: LootItemNet, pop: boolean) {
    const def = LOOT[l.type];
    const rare = def.value >= 5000;
    let glow: Phaser.GameObjects.Image | null = null;
    if (def.value >= 2500) {
      glow = this.add.image(l.x, l.y, 'glow').setTint(def.color).setBlendMode(Phaser.BlendModes.ADD).setDepth(9).setScale(rare ? 1.5 : 1);
      this.tweens.add({ targets: glow, alpha: { from: 0.9, to: 0.35 }, yoyo: true, repeat: -1, duration: 700 + Math.random() * 400 });
    }
    const img = this.add.image(l.x, l.y, `loot_${l.type}`).setDepth(10);
    this.tweens.add({ targets: img, y: l.y - 3, yoyo: true, repeat: -1, duration: 900 + Math.random() * 300, ease: 'Sine.easeInOut' });
    if (pop) {
      img.setScale(0);
      this.tweens.add({ targets: img, scale: 1, duration: 350, ease: 'Back.easeOut' });
    }
    this.lootViews.set(l.id, { item: l, img, glow });
  }

  private removeLoot(id: number, collectorId: string): LootItemNet | null {
    const v = this.lootViews.get(id);
    if (!v) return null;
    this.lootViews.delete(id);
    this.tweens.killTweensOf(v.img);
    const view = this.views.get(collectorId);
    this.tweens.add({
      targets: v.img,
      x: view?.x ?? v.item.x,
      y: view?.y ?? v.item.y,
      scale: 0.2,
      alpha: 0,
      duration: 260,
      onComplete: () => v.img.destroy(),
    });
    v.glow?.destroy();
    return v.item;
  }

  // ── Frame update ──────────────────────────────────────────
  update(time: number, delta: number) {
    if (!this.client || this.client.disposed) return;
    // Real elapsed time (Phaser smooths delta, which would slow movement on low-FPS devices).
    const nowMs = performance.now();
    const dt = this.lastFrameAt ? Math.min(0.25, (nowMs - this.lastFrameAt) / 1000) : Math.min(delta, 250) / 1000;
    this.lastFrameAt = nowMs;
    const snap = this.client.latest;
    const self = this.client.self;

    this.ctl.step(dt);

    const sample = this.client.sample();

    // Players
    for (const [id, view] of this.views) {
      const p = sample.players.get(id);
      if (!p) continue;
      if (id === this.client.you) {
        const mine: PlayerNet = { ...(snap.players.find((q) => q.id === id) ?? p), status: self.status };
        view.update(mine, this.me.x, this.me.y, this.me.dir, this.me.moving, delta, time);
      } else {
        view.update(p, p.x, p.y, p.dir, p.moving, delta, time);
      }
    }

    // Guards
    for (const g of sample.guards.values()) {
      let v = this.guardViews.get(g.id);
      if (!v) {
        v = new GuardView(this);
        this.guardViews.set(g.id, v);
      }
      v.update(g, delta, time);
    }

    this.drawWorldDynamics(time, sample.cameraAngles);
    this.drawDarkness(time);

    const cam = this.cameras.main;
    const focus = this.debug.focus ?? this.me;
    const tx = focus.x - cam.width / 2;
    const ty = focus.y - cam.height / 2;
    cam.scrollX = Phaser.Math.Linear(cam.scrollX, tx, Math.min(1, dt * 7));
    cam.scrollY = Phaser.Math.Linear(cam.scrollY, ty, Math.min(1, dt * 7));

    this.ctl.afterFrame(delta);
  }

  private drawWorldDynamics(time: number, angles: Map<number, number>) {
    const snap = this.client.latest;
    const now = this.client.serverNow();

    // Doors
    snap.doors.forEach((o, i) => this.doorViews[i]?.setOpen(o));

    // Crates
    snap.crates.forEach((ok, i) => {
      const img = this.crateViews[i];
      img.setAlpha(ok ? 1 : 0.25);
      img.setScale(ok ? 1 + Math.sin(time / 300 + i) * 0.04 : 0.9);
    });

    // Extraction zones
    const g = this.zoneGfx;
    g.clear();
    const pulse = 0.5 + Math.sin(time / 300) * 0.25;
    const finalPhase = snap.phase === 'final';
    for (const e of this.bank.extractions) {
      const r = extractionRect(e);
      g.fillStyle(0x22e39a, (finalPhase ? 0.18 : 0.1) + pulse * 0.06);
      g.fillRect(r.x, r.y, r.w, r.h);
      g.lineStyle(2, 0x22e39a, 0.5 + pulse * 0.4);
      g.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      g.lineStyle(2, 0x22e39a, 0.16);
      const off = (time / 40) % 16;
      for (let yy = r.y + off; yy < r.y + r.h - 4; yy += 16) {
        g.lineBetween(r.x + 8, yy, r.x + r.w / 2, yy + 6);
        g.lineBetween(r.x + r.w / 2, yy + 6, r.x + r.w - 8, yy);
      }
    }

    // Lasers
    const lg = this.laserGfx;
    lg.clear();
    this.bank.lasers.forEach((l, i) => {
      const on = snap.lasers[i];
      const flicker = 0.75 + Math.random() * 0.25;
      lg.fillStyle(on ? 0xff3b5c : 0x475569, 1);
      lg.fillCircle(l.x1, l.y1, 4);
      lg.fillCircle(l.x2, l.y2, 4);
      if (on) {
        lg.lineStyle(9, 0xff3b5c, 0.12 * flicker);
        lg.lineBetween(l.x1, l.y1, l.x2, l.y2);
        lg.lineStyle(4, 0xff3b5c, 0.35 * flicker);
        lg.lineBetween(l.x1, l.y1, l.x2, l.y2);
        lg.lineStyle(1.5, 0xffd1d9, 0.95);
        lg.lineBetween(l.x1, l.y1, l.x2, l.y2);
      } else if (!l.escalationOnly || snap.phase === 'escalation' || snap.phase === 'final') {
        lg.lineStyle(1, 0xff3b5c, 0.12);
        const steps = 24;
        for (let s = 0; s < steps; s += 2) {
          const a = s / steps;
          const b = (s + 1) / steps;
          lg.lineBetween(l.x1 + (l.x2 - l.x1) * a, l.y1 + (l.y2 - l.y1) * a, l.x1 + (l.x2 - l.x1) * b, l.y1 + (l.y2 - l.y1) * b);
        }
      }
    });

    // Vision cones
    const cg = this.coneGfx;
    cg.clear();
    const doors = this.client.doorState;
    const cone = (x: number, y: number, angle: number, fov: number, range: number, color: number, alpha: number) => {
      const rays = 18;
      cg.fillStyle(color, alpha);
      cg.beginPath();
      cg.moveTo(x, y);
      for (let i = 0; i <= rays; i++) {
        const a = angle - fov / 2 + (fov * i) / rays;
        const d = raycast(x, y, a, range, doors);
        cg.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      cg.closePath();
      cg.fillPath();
    };
    snap.cameras.forEach((c) => {
      const def = this.bank.cameras[c.id];
      const ang = angles.get(c.id) ?? c.angle;
      const view = this.cameraViews[c.id];
      view.setRotation(ang);
      view.setTint(c.disabled ? 0x555555 : 0xffffff);
      if (!c.disabled) cone(def.x, def.y, ang, CAMERA_FOV, CAMERA_RANGE, c.alert ? 0xff3b5c : 0xffb020, c.alert ? 0.2 : 0.09);
      else if (Math.sin(time / 120 + c.id) > 0.6) {
        cg.fillStyle(0x38bdf8, 0.5);
        cg.fillCircle(def.x, def.y, 3);
      }
    });
    const level = alarmLevel(snap.alarm);
    for (const gv of this.guardViews.values()) {
      const gx = gv.container.x;
      const gy = gv.container.y;
      const rot = gv.body.rotation;
      const chasing = gv.icon.text === '!';
      if (gv.held) continue; // held guards see nothing
      cone(gx, gy, rot, chasing ? Math.PI * 0.6 : GUARD.visionFov, GUARD.visionRange * (1 + 0.08 * level), chasing ? 0xff3b5c : 0xfff3b0, chasing ? 0.12 : 0.06);
    }

    // Smoke clouds
    const liveSmoke = new Set<number>();
    for (const s of snap.smokes) {
      liveSmoke.add(s.id);
      let c = this.smokeViews.get(s.id);
      if (!c) {
        const puffs: Phaser.GameObjects.Image[] = [];
        for (let i = 0; i < 14; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * s.r * 0.75;
          const img = this.add.image(Math.cos(a) * r, Math.sin(a) * r, 'smokepuff').setScale(0.2).setAlpha(0.85);
          this.tweens.add({ targets: img, scale: 0.9 + Math.random() * 0.6, duration: 500 + Math.random() * 300, ease: 'Cubic.easeOut' });
          this.tweens.add({ targets: img, angle: 360, duration: 8000 + Math.random() * 4000, repeat: -1 });
          puffs.push(img);
        }
        c = this.add.container(s.x, s.y, puffs).setDepth(40);
        this.smokeViews.set(s.id, c);
      }
      const left = (s.until - now) / 1000;
      c.setAlpha(Math.min(1, Math.max(0, left / 1.5)));
    }
    for (const [id, c] of this.smokeViews) {
      if (!liveSmoke.has(id)) {
        this.smokeViews.delete(id);
        this.tweens.add({ targets: c, alpha: 0, duration: 400, onComplete: () => c.destroy() });
      }
    }

    // Decoys
    const liveDecoy = new Set<number>();
    for (const d of snap.decoys) {
      liveDecoy.add(d.id);
      let gd = this.decoyViews.get(d.id);
      if (!gd) {
        gd = this.add.graphics().setDepth(30);
        this.decoyViews.set(d.id, gd);
      }
      gd.clear();
      const ph = (time % 900) / 900;
      gd.fillStyle(0xffb020, 1);
      gd.fillCircle(d.x, d.y, 6);
      gd.lineStyle(3, 0xffb020, 1 - ph);
      gd.strokeCircle(d.x, d.y, 10 + ph * 70);
      gd.lineStyle(2, 0xffb020, Math.max(0, 0.6 - ph));
      gd.strokeCircle(d.x, d.y, 10 + ((ph + 0.5) % 1) * 70);
    }
    for (const [id, gd] of this.decoyViews) {
      if (!liveDecoy.has(id)) {
        gd.destroy();
        this.decoyViews.delete(id);
      }
    }
  }

  private drawDarkness(time: number) {
    const self = this.client.self;
    const spectating = self.status === 'extracted' || self.status === 'left';
    const keenEyes = this.client.players.get(this.client.you)?.classId === 'tiltstrike';
    // Tiltstrike sees valuable loot through the dark.
    for (const v of this.lootViews.values()) {
      const highlight = keenEyes && LOOT[v.item.type].value >= 1000;
      v.img.setDepth(highlight ? 52 : 10);
      v.glow?.setDepth(highlight ? 51 : 9);
    }
    const rt = this.darkness;
    rt.clear();
    if (spectating) return;
    rt.fill(0x02040a, 0.62);
    const radius = (keenEyes ? 400 : 330) * (1 + Math.sin(time / 900) * 0.015);
    this.lightImg.setDisplaySize(radius * 2, radius * 2);
    rt.erase(this.lightImg, this.me.x, this.me.y);
  }
}
