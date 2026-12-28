import Phaser from 'phaser';
import {
  alarmLevel,
  ALARM_LEVEL_NAMES,
  CAMERA_FOV,
  CAMERA_RANGE,
  BLINK_DISTANCE,
  CLASSES,
  DOWNPOUR_RADIUS,
  FOG_RADIUS,
  MELTDOWN_RADIUS,
  GRAVITY_COLLECT_MULT,
  SNARE_RADIUS,
  extractionRect,
  formatMoney,
  GADGETS,
  GUARD,
  inExtraction,
  INTERACT_RANGE,
  LOOT,
  moveCircle,
  PLAYER_RADIUS,
  raycast,
  WORLD_H,
  WORLD_W,
  type BankDef,
  type ClassId,
  type GameEvent,
  type InteractTarget,
  type LootItemNet,
  type PlayerNet,
} from '@heist/shared';
import { audio } from '../../services/audio';
import { useApp } from '../../store/appStore';
import { inputState, useHud, type HudPrompt, type HudRow } from '../../store/hudStore';
import { loadComicFont } from '../effects/comic';
import { Fx } from '../effects/fx';
import { DoorView } from '../entities/DoorView';
import { GuardView } from '../entities/GuardView';
import { PlayerView } from '../entities/PlayerView';
import { addLights, renderFacility } from '../maps/renderMap';
import type { GameClient } from '../net/GameClient';
import { detail, setDetail, worldZoom } from '../quality';
import { generateTextures } from '../textures';

interface LootView {
  item: LootItemNet;
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image | null;
}

interface Candidate {
  target: InteractTarget;
  d: number;
  prompt: HudPrompt;
}

/** Radius of the ring drawn when an ability fires. */
const ABILITY_RING: Record<ClassId, number> = {
  kilnheart: MELTDOWN_RADIUS,
  monsoon: DOWNPOUR_RADIUS,
  tiltstrike: 40,
  quiltguard: 60,
  clockburst: 50,
  rosebriar: SNARE_RADIUS,
  paperwing: 120,
  gravitide: 90,
  fogbreaker: FOG_RADIUS,
};
/** Sound-effect word for each ability in the comic style. */
const ABILITY_WORD: Record<ClassId, string> = {
  kilnheart: 'SIZZLE!',
  monsoon: 'WHOOSH!',
  tiltstrike: 'PING!',
  quiltguard: 'FLOOMP!',
  clockburst: 'TICK!',
  rosebriar: 'SNAG!',
  paperwing: 'FLUTTER!',
  gravitide: 'WOMP!',
  fogbreaker: 'HOOONK!',
};
const CAMERA_INTERACT = 78;
const DOOR_INTERACT = 64;

export class HeistScene extends Phaser.Scene {
  private client!: GameClient;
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
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private hudTimer = 0;
  private lastFrameAt = 0;
  /** Camera-only override used by automated visual tests (?debug=1). */
  private debug: { focus: { x: number; y: number } | null } = { focus: null };
  private target: Candidate | null = null;
  private lastPhase = '';
  private lastAlarmLevel = 0;
  private lastTick = -1;
  private unsub: (() => void)[] = [];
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

    // Input
    const kb = this.input.keyboard!;
    kb.addCapture('TAB,SPACE,UP,DOWN,LEFT,RIGHT');
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,E,Q,SPACE,TAB,ESC,R,ONE,TWO,THREE,SHIFT') as Record<string, Phaser.Input.Keyboard.Key>;
    this.keys.E.on('down', () => this.queue('interact'));
    this.keys.Q.on('down', () => this.queue('ability'));
    this.keys.SPACE.on('down', () => this.queue('gadget'));
    this.keys.R.on('down', () => this.queue('cycle'));
    this.keys.ONE.on('down', () => useHud.getState().set({ gadgetSlot: 0 }));
    this.keys.TWO.on('down', () => useHud.getState().set({ gadgetSlot: 1 }));
    this.keys.THREE.on('down', () => useHud.getState().set({ gadgetSlot: 2 }));
    this.keys.TAB.on('down', () => useHud.getState().set({ scoreboard: true }));
    this.keys.TAB.on('up', () => useHud.getState().set({ scoreboard: false }));
    this.keys.ESC.on('down', () => useHud.getState().set({ paused: !useHud.getState().paused }));
    this.game.events.on(Phaser.Core.Events.BLUR, () => useHud.getState().set({ scoreboard: false }));

    this.unsub.push(this.client.onGameEvents((e) => this.handleEvents(e)));
    this.unsub.push(this.client.onResync(() => this.onResync()));
    this.unsub.push(
      this.client.onDeny((r) => {
        audio.play('deny');
        useHud.getState().pushFeed(r, 'warn');
      }),
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsub.forEach((f) => f()));
    // Opt-in automation hook for end-to-end tests (?debug=1). Exposes nothing the server trusts.
    if (new URLSearchParams(window.location.search).has('debug')) {
      (window as unknown as { __HEIST__: unknown }).__HEIST__ = { client: this.client, me: this.me, input: inputState, debug: this.debug };
    }
    this.lastPhase = this.client.latest.phase;
    this.lastAlarmLevel = alarmLevel(this.client.latest.alarm);
    if (this.lastPhase === 'prep') useHud.getState().showBanner(this.bank.name.toUpperCase(), 'Get into position – the heist begins when the countdown ends', 'info', 3500);
  }

  private fitZoom() {
    const res = this.registry.get('resolution') as number;
    const cam = this.cameras.main;
    cam.setZoom(worldZoom(this.scale.width / res, this.scale.height / res) * res);
    // Scroll is measured in canvas pixels, so re-centre whenever the canvas changes size.
    cam.centerOn(this.me.x, this.me.y);
  }

  private queue(a: (typeof inputState.queued)[number]) {
    if (useHud.getState().paused) return;
    inputState.queued.push(a);
  }

  private onResync() {
    this.rebuildLoot();
    const self = this.client.self;
    this.me.x = self.x;
    this.me.y = self.y;
    this.me.tp = self.tp;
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

  private removeLoot(id: number, collectorId: string) {
    const v = this.lootViews.get(id);
    if (!v) return;
    this.lootViews.delete(id);
    const def = LOOT[v.item.type];
    this.fx.burst(v.item.x, v.item.y, def.color, def.value >= 5000 ? 36 : 16, def.value >= 5000 ? 200 : 130);
    if (def.value >= 5000) this.fx.pow(v.item.x, v.item.y - 44, 'KA-CHING!', 0xffc21a, 26);
    this.fx.floatText(v.item.x, v.item.y - 10, `+${formatMoney(def.value)}`, collectorId === this.client.you ? '#5effc1' : '#cbd5e1');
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
  }

  // ── Events ────────────────────────────────────────────────
  private name(id: string) {
    return id === this.client.you ? 'You' : (this.client.players.get(id)?.name ?? 'Someone');
  }

  private handleEvents(evts: GameEvent[]) {
    const hud = useHud.getState();
    const you = this.client.you;
    for (const e of evts) {
      switch (e.type) {
        case 'loot_taken': {
          this.removeLoot(e.lootId, e.by);
          if (e.by === you) {
            audio.play(e.value >= 5000 ? 'bigCollect' : 'collect');
            hud.pushFeed(`Bagged ${LOOT[e.lootType].name} (${formatMoney(e.value)})`, 'loot');
          } else if (e.value >= 5000) {
            hud.pushFeed(`${this.name(e.by)} grabbed a ${LOOT[e.lootType].name}!`, 'info');
          }
          break;
        }
        case 'loot_spawned':
          e.items.forEach((l) => this.addLoot(l, true));
          if (e.reason === 'escalation') hud.pushFeed('New high-value targets appeared in the most secure rooms.', 'loot');
          break;
        case 'alarm_level': {
          const up = e.level > this.lastAlarmLevel;
          this.lastAlarmLevel = e.level;
          if (up) {
            audio.play('alarm', 1500);
            this.fx.shake(0.006, 300);
            hud.showBanner(`ALARM: ${ALARM_LEVEL_NAMES[e.level].toUpperCase()}`, e.level >= 3 ? 'Lockdown – reinforcements inbound' : 'Guards are more alert', e.level >= 2 ? 'danger' : 'warn');
          }
          break;
        }
        case 'detected': {
          const v = this.views.get(e.playerId);
          if (v) this.fx.floatText(v.x, v.y - 40, '!', '#ff3b5c', 26);
          if (e.playerId === you) {
            audio.play('detected', 600);
            hud.set({ flash: Date.now() });
            hud.pushFeed(e.source === 'camera' ? 'A camera spotted you!' : e.source === 'laser' ? 'You tripped a laser!' : 'A guard spotted you – RUN!', 'danger');
          }
          break;
        }
        case 'arrested': {
          this.fx.flash(e.x, e.y, 0xff3b5c, 70);
          this.fx.ring(e.x, e.y, 0x3b82f6, 60, 700);
          if (!this.fx.pow(e.x, e.y - 40, 'BUSTED!', 0xff3b5c, 34)) this.fx.floatText(e.x, e.y - 30, 'BUSTED', '#ff3b5c', 20);
          if (e.playerId === you) {
            audio.play('caught');
            this.fx.shake(0.01, 350);
            hud.showBanner('BUSTED!', e.lostValue > 0 ? `You dropped ${formatMoney(e.lostValue)} of loot` : 'Detained – you will be released shortly', 'danger', 3500);
          } else hud.pushFeed(`${this.name(e.playerId)} got busted by security`, 'warn');
          break;
        }
        case 'released':
          if (e.playerId === you) hud.pushFeed('Released at the main entrance. Stay out of sight!', 'info');
          break;
        case 'stunned': {
          this.fx.lightning(e.fromX, e.fromY, e.x, e.y);
          this.fx.burst(e.x, e.y, 0xfde047, 20, 160);
          this.fx.pow(e.x, e.y - 40, 'ZAP!', 0xffd60a, 34);
          audio.play('stun');
          if (e.playerId === you) {
            this.fx.shake(0.008, 250);
            hud.showBanner('STUNNED', `${this.name(e.by)} zapped you${e.lostValue ? ` – dropped ${formatMoney(e.lostValue)}` : ''}`, 'warn', 2500);
          } else if (e.by === you) hud.pushFeed(`You stunned ${this.name(e.playerId)}${e.lostValue ? ` – they dropped ${formatMoney(e.lostValue)}` : ''}`, 'loot');
          else hud.pushFeed(`${this.name(e.by)} stunned ${this.name(e.playerId)}`, 'info');
          break;
        }
        case 'gadget': {
          const def = GADGETS[e.gadget];
          if (e.gadget === 'emp') {
            this.fx.ring(e.x, e.y, 0x38bdf8, def.radius, 700, 5);
            this.fx.pow(e.x, e.y - 44, 'KRZZT!', 0x38bdf8, 30);
            audio.play('emp');
          } else if (e.gadget === 'smoke') {
            this.fx.pow(e.x, e.y - 44, 'FWOOSH!', 0x9aa8c2, 28);
            audio.play('gadget');
          } else if (e.gadget === 'decoy') {
            this.fx.ring(e.x, e.y, 0xffb020, 120, 800);
            audio.play('gadget');
          }
          if (e.playerId === you && e.gadget !== 'stun') hud.pushFeed(`${def.name} deployed`, 'info');
          break;
        }
        case 'ability': {
          const c = CLASSES[e.classId].color;
          this.fx.ring(e.x, e.y, c, ABILITY_RING[e.classId], 700, 5);
          this.fx.pow(e.x, e.y - 48, ABILITY_WORD[e.classId], c, 28);
          if (e.classId === 'monsoon' || e.classId === 'kilnheart' || e.classId === 'paperwing' || e.classId === 'rosebriar') this.fx.burst(e.x, e.y, c, 30, 120);
          if (e.path) this.fx.pinball(e.path, c);
          if (e.classId === 'clockburst') {
            // Sparks where they left; the next snapshot shows where they landed.
            this.fx.burst(e.x, e.y, c, 22, 140);
            if (e.playerId === you) {
              this.time.delayedCall(90, () => {
                this.fx.ring(this.me.x, this.me.y, c, BLINK_DISTANCE / 4, 350, 4);
                this.fx.speedLines(e.x, e.y, this.me.x, this.me.y, c);
              });
            }
          }
          if (e.playerId === you) {
            audio.play('ability');
            hud.pushFeed(`${CLASSES[e.classId].ability.name} activated`, 'info');
          }
          break;
        }
        case 'extracted': {
          const v = this.views.get(e.playerId);
          if (v) this.fx.beam(v.x, v.y);
          if (e.playerId === you) {
            audio.play('extract');
            hud.showBanner('ESCAPED!', `${formatMoney(e.value)} banked via ${e.zone}`, 'success', 4000);
          } else hud.pushFeed(`${this.name(e.playerId)} escaped via ${e.zone} with ${formatMoney(e.value)}`, 'loot');
          break;
        }
        case 'door': {
          const dv = this.doorViews[e.doorId];
          dv?.setOpen(e.open);
          if (dv) {
            const d = this.bank.doors[e.doorId];
            if (e.open) {
              this.fx.burst(d.ax, d.ay, 0x94a3b8, 12, 90);
              if (Phaser.Math.Distance.Between(this.me.x, this.me.y, d.ax, d.ay) < 500) audio.play('door');
              if (d.kind === 'vault') {
                this.fx.shake(0.006, 400);
                this.fx.pow(d.ax, d.ay - 10, e.forced ? 'KA-BOOM!' : 'CLUNK!', 0xff8a1f, 38);
                hud.pushFeed(e.by ? `${this.name(e.by)} ${e.forced ? 'forced' : 'cracked'} the VAULT open!` : 'The vault is open!', 'loot');
              } else if (e.by && e.forced) {
                this.fx.pow(d.ax, d.ay - 10, 'KRAK!', 0xff8a1f, 32);
                hud.pushFeed(`${this.name(e.by)} forced the ${d.name}`, 'warn');
              }
            } else if (Phaser.Math.Distance.Between(this.me.x, this.me.y, d.ax, d.ay) < 500) audio.play('door');
          }
          break;
        }
        case 'phase':
          this.onPhase(e.phase);
          break;
        case 'hack_fail':
          this.fx.burst(e.x, e.y, 0xff3b5c, 14, 100);
          if (e.playerId === you) {
            audio.play('deny');
            hud.pushFeed('Hack failed – the alarm went up. Try again or bring Monsoon.', 'danger');
          } else hud.pushFeed(`${this.name(e.playerId)} botched a hack`, 'info');
          break;
        case 'cameras_disabled':
          e.cameraIds.forEach((id) => this.fx.burst(this.bank.cameras[id].x, this.bank.cameras[id].y, 0x38bdf8, 8, 80));
          if (e.by === you) hud.pushFeed(e.cameraIds.length > 5 ? 'All cameras offline!' : `Camera${e.cameraIds.length > 1 ? 's' : ''} disabled`, 'info');
          break;
        case 'crate':
          if (e.playerId === you) {
            audio.play('click');
            hud.pushFeed(`Picked up: ${GADGETS[e.gadget].name}`, 'info');
          }
          break;
        case 'laser_trip':
          this.fx.flash(e.x, e.y, 0xff3b5c, 50);
          this.fx.pow(e.x, e.y - 40, 'BZAP!', 0xff3b5c, 28);
          audio.play('laser', 300);
          if (e.playerId !== you) hud.pushFeed(`${this.name(e.playerId)} tripped a laser`, 'warn');
          break;
        case 'reinforcements':
          hud.showBanner('REINFORCEMENTS', 'Additional guards have entered the building', 'danger');
          break;
        case 'player_left':
          hud.pushFeed(`${this.client.players.get(e.playerId)?.name ?? 'A player'} left the heist`, 'info');
          break;
        case 'player_connection':
          if (e.playerId !== you) hud.pushFeed(`${this.client.players.get(e.playerId)?.name ?? 'A player'} ${e.connected ? 'reconnected' : 'lost connection'}`, 'info');
          break;
      }
    }
  }

  private onPhase(phase: string) {
    const hud = useHud.getState();
    this.lastPhase = phase;
    if (phase === 'heist') {
      audio.play('go');
      hud.showBanner('THE HEIST IS ON', 'Grab the loot. Avoid security. Escape.', 'success');
    } else if (phase === 'escalation') {
      audio.play('alarm', 1500);
      this.fx.shake(0.005, 400);
      hud.showBanner('SECURITY ESCALATION', 'Doors relocked · new lasers armed · reinforcements', 'danger', 3500);
    } else if (phase === 'final') {
      audio.play('alarm', 1500);
      hud.showBanner('FINAL ESCAPE', '45 seconds – get to an exit or lose everything you carry!', 'danger', 3500);
    }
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
    const hud = useHud.getState();

    // Server corrections / teleports
    if (self.tp !== this.me.tp) {
      this.me.x = self.x;
      this.me.y = self.y;
      this.me.tp = self.tp;
    }
    if (self.status === 'detained' || self.status === 'stunned') {
      // Server is authoritative while we can't move.
      this.me.x = Phaser.Math.Linear(this.me.x, self.x, 0.3);
      this.me.y = Phaser.Math.Linear(this.me.y, self.y, 0.3);
    }

    // Movement prediction
    const playing = snap.phase === 'heist' || snap.phase === 'escalation' || snap.phase === 'final';
    const canMove = playing && self.status === 'active' && !hud.paused;
    let vx = 0;
    let vy = 0;
    if (canMove) {
      const k = this.keys;
      if (k.A.isDown || k.LEFT.isDown) vx -= 1;
      if (k.D.isDown || k.RIGHT.isDown) vx += 1;
      if (k.W.isDown || k.UP.isDown) vy -= 1;
      if (k.S.isDown || k.DOWN.isDown) vy += 1;
      if (inputState.touchActive) {
        vx += inputState.touchX;
        vy += inputState.touchY;
      }
    }
    const len = Math.hypot(vx, vy);
    if (len > 0.1) {
      const nx = vx / Math.max(1, len);
      const ny = vy / Math.max(1, len);
      const m = moveCircle(this.me.x, this.me.y, nx * self.speed * dt, ny * self.speed * dt, PLAYER_RADIUS, this.client.doorState);
      const movedFar = Math.hypot(m.x - this.me.x, m.y - this.me.y) > 0.01;
      this.me.x = m.x;
      this.me.y = m.y;
      this.me.dir = Math.atan2(ny, nx);
      this.me.moving = movedFar;
      this.client.sendMove(this.me.x, this.me.y, this.me.dir, true);
    } else if (this.me.moving) {
      this.me.moving = false;
      this.client.sendMove(this.me.x, this.me.y, this.me.dir, false, true);
    }

    // Actions from keyboard / touch
    while (inputState.queued.length) {
      const a = inputState.queued.shift()!;
      if (!playing) continue;
      if (a === 'interact') {
        if (self.action) this.client.cancel();
        else if (this.target) {
          if (this.target.prompt.ok) this.client.interact(this.target.target);
          else {
            audio.play('deny');
            hud.pushFeed(this.target.prompt.sub ?? this.target.prompt.text, 'warn');
          }
        }
      } else if (a === 'ability') {
        if (self.status !== 'active') continue;
        if (this.client.serverNow() < self.abilityReadyAt) {
          audio.play('deny');
          hud.pushFeed(`${CLASSES[this.client.players.get(this.client.you)!.classId].ability.name} recharging`, 'warn');
        } else this.client.ability();
      } else if (a === 'gadget') {
        if (self.gadgets.length === 0) {
          audio.play('deny');
          hud.pushFeed('No gadgets – grab one from a blue gadget crate.', 'warn');
        } else this.client.gadget(Math.min(hud.gadgetSlot, self.gadgets.length - 1));
      } else if (a === 'cycle') {
        if (self.gadgets.length > 0) hud.set({ gadgetSlot: (hud.gadgetSlot + 1) % self.gadgets.length });
      }
    }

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

    // Interaction target
    this.target = canMove || (playing && self.status === 'active') ? this.findTarget() : null;

    // HUD sync (~12 Hz)
    this.hudTimer += delta;
    if (this.hudTimer > 80) {
      this.hudTimer = 0;
      this.syncHud();
    }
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

  // ── Interaction targeting ─────────────────────────────────
  private findTarget(): Candidate | null {
    const self = this.client.self;
    const snap = this.client.latest;
    const info = this.client.players.get(this.client.you)!;
    const cls = CLASSES[info.classId];
    const x = this.me.x;
    const y = this.me.y;
    const now = this.client.serverNow();
    const out: Candidate[] = [];
    const D = (ax: number, ay: number) => Math.hypot(ax - x, ay - y);

    for (const l of this.client.loot.values()) {
      const d = D(l.x, l.y);
      if (d > INTERACT_RANGE) continue;
      const def = LOOT[l.type];
      const secs = def.collectSeconds / (info.classId === 'gravitide' && self.abilityActiveUntil > now ? GRAVITY_COLLECT_MULT : 1);
      const fits = self.weight + def.weight <= self.capacity;
      out.push({
        target: { kind: 'loot', id: l.id },
        d,
        prompt: {
          key: `loot${l.id}`,
          text: `Steal ${def.name} · ${formatMoney(def.value)}`,
          sub: fits ? `${Number(secs.toFixed(1))}s · weight ${def.weight} · ${def.rarity}` : `Bag full – needs ${def.weight} space (${self.weight}/${self.capacity}). Escape to bank loot.`,
          ok: fits,
        },
      });
    }
    this.bank.gadgetCrates.forEach((c, i) => {
      const d = D(c.x, c.y);
      if (d > INTERACT_RANGE || !snap.crates[i]) return;
      const full = self.gadgets.length >= 3;
      out.push({ target: { kind: 'crate', id: i }, d, prompt: { key: `crate${i}`, text: 'Open gadget crate', sub: full ? 'Gadget slots full (3/3)' : 'Random gadget', ok: !full } });
    });
    for (const dd of this.bank.doors) {
      if (snap.doors[dd.id]) continue;
      const d = D(dd.ax, dd.ay);
      if (d > DOOR_INTERACT + (dd.kind === 'vault' ? 16 : 0)) continue;
      const vault = dd.kind === 'vault';
      let verb = 'Hack';
      let secs = vault ? 8 : 3.5;
      let sub = '';
      if (info.classId === 'monsoon') {
        secs /= cls.hackSpeed;
        sub = vault ? 'Quiet hack – small alarm bump' : 'Quiet hack – never fails';
      } else if (info.classId === 'kilnheart' || vault) {
        verb = 'Force';
        secs = (vault ? 7 : 4) / cls.forceSpeed;
        sub = 'Loud – raises the alarm and draws guards';
      } else sub = '30% chance to fail and trip the alarm';
      out.push({ target: { kind: 'door', id: dd.id }, d: d - 10, prompt: { key: `door${dd.id}`, text: `${verb} ${dd.name} · ${secs.toFixed(1)}s`, sub, ok: true } });
    }
    snap.cameras.forEach((c) => {
      const def = this.bank.cameras[c.id];
      const d = D(def.x, def.y);
      if (d > CAMERA_INTERACT || c.disabled) return;
      const expert = info.classId === 'monsoon';
      out.push({
        target: { kind: 'camera', id: c.id },
        d: d + 15,
        prompt: { key: `cam${c.id}`, text: 'Disable camera · 1s', sub: expert ? 'Offline for 20s' : 'Only Monsoon can disable cameras directly', ok: expert },
      });
    });
    {
      const d = D(this.bank.console.x, this.bank.console.y);
      if (d <= 64)
        out.push({
          target: { kind: 'console' },
          d,
          prompt: {
            key: 'console',
            text: `Hack security console · ${info.classId === 'monsoon' ? 2 : 4}s`,
            sub: info.classId === 'monsoon' ? 'All cameras offline for 25s' : 'All cameras offline for 25s · 30% fail chance',
            ok: true,
          },
        });
    }
    const zone = this.bank.extractions.find((e) => inExtraction(e, x, y));
    if (zone) {
      out.push({
        target: { kind: 'extract', id: zone.id },
        d: 1000, // lowest priority so loot inside a zone is still grabbable
        prompt: {
          key: `exit${zone.id}`,
          text: `Escape via ${zone.name} · 3s`,
          sub: self.carriedValue > 0 ? `Banks ${formatMoney(self.carriedValue)} – you cannot return` : 'You carry nothing – escaping now ends your heist',
          ok: true,
        },
      });
    }
    if (out.length === 0) return null;
    out.sort((a, b) => a.d - b.d);
    return out[0];
  }

  private syncHud() {
    const c = this.client;
    const snap = c.latest;
    const now = c.serverNow();
    const remaining = snap.phase === 'prep' ? (c.init.prepEndsAt - now) / 1000 : (c.init.endsAt - now) / 1000;
    const rows: HudRow[] = snap.players.map((p) => {
      const info = c.players.get(p.id)!;
      return { id: p.id, name: info.name, color: info.color, classId: info.classId, secured: p.secured, carried: p.carried, status: p.status, connected: p.connected, isYou: p.id === c.you };
    });
    rows.sort((a, b) => b.secured - a.secured || b.carried - a.carried);
    const active = snap.players.filter((p) => p.status !== 'extracted' && p.status !== 'left').length;
    // Countdown ticks
    const sec = Math.ceil(remaining);
    if (sec !== this.lastTick) {
      this.lastTick = sec;
      if (snap.phase === 'prep' && sec <= 5 && sec > 0) audio.play('beep');
      if (snap.phase === 'final' && sec <= 10 && sec > 0) audio.play('tick');
    }
    const self = c.self;
    let prompt = this.target?.prompt ?? null;
    if (self.action) prompt = { key: 'action', text: self.action.label, sub: 'Press E to cancel · stay close', ok: true };
    useHud.getState().set({
      phase: snap.phase,
      remaining: Math.max(0, remaining),
      alarm: snap.alarm,
      active,
      total: snap.players.length,
      self,
      rows,
      prompt,
      serverOffset: now - Date.now(),
    });
  }
}
