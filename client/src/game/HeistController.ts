// Everything about playing a heist that does not depend on how it is drawn: input,
// movement prediction, interaction targeting, sounds, messages and the HUD.
// The 2D and 3D views both run on this, so they always play the same.
import {
  alarmLevel,
  ALARM_LEVEL_NAMES,
  BLINK_DISTANCE,
  CLASSES,
  DASH_COOLDOWN,
  DASH_SECONDS,
  DASH_SPEED,
  dist,
  DOWNPOUR_RADIUS,
  FOG_RADIUS,
  formatMoney,
  GADGETS,
  GRAVITY_COLLECT_MULT,
  inExtraction,
  INTERACT_RANGE,
  lerp,
  LOOT,
  MELTDOWN_RADIUS,
  moveCircle,
  PLAYER_RADIUS,
  SNARE_RADIUS,
  type BankDef,
  type ClassId,
  type GameEvent,
  type InteractTarget,
  type LootItemNet,
} from '@heist/shared';
import { audio } from '../services/audio';
import { inputState, useHud, type HudPrompt, type HudRow } from '../store/hudStore';
import type { GameClient } from './net/GameClient';

/** Effects a view must provide. Coordinates are world pixels in both 2D and 3D. */
export interface HeistFx {
  burst(x: number, y: number, color: number, count?: number, speed?: number): void;
  floatText(x: number, y: number, text: string, color?: string, size?: number): void;
  pow(x: number, y: number, word: string, color?: number, size?: number): boolean;
  speedLines(x1: number, y1: number, x2: number, y2: number, color: number): void;
  pinball(path: [number, number][], color: number): void;
  rewind(path: [number, number][]): void;
  ring(x: number, y: number, color: number, radius: number, duration?: number, width?: number): void;
  lightning(x1: number, y1: number, x2: number, y2: number, color?: number): void;
  beam(x: number, y: number, color?: number): void;
  flash(x: number, y: number, color: number, radius?: number): void;
  shake(intensity?: number, duration?: number): void;
}

export interface HeistVisuals {
  fx: HeistFx;
  addLoot(l: LootItemNet, pop: boolean): void;
  /** Animate the pickup and return the item, or null if it was not on show. */
  removeLoot(id: number, collectorId: string): LootItemNet | null;
  setDoor(id: number, open: boolean): void;
  position(playerId: string): { x: number; y: number } | null;
  resync(): void;
}

/** The local player's predicted position. The view reads it; only the controller writes it. */
export interface LocalPlayer {
  x: number;
  y: number;
  dir: number;
  tp: number;
  moving: boolean;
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

const GAME_KEYS = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export class HeistController {
  private fx: HeistFx;
  private bank: BankDef;
  private held = new Set<string>();
  private hudTimer = 0;
  private dashUntil = 0;
  private dashReady = 0;
  private target: Candidate | null = null;
  private lastAlarmLevel: number;
  private lastTick = -1;
  private unsub: (() => void)[] = [];

  constructor(
    private client: GameClient,
    private me: LocalPlayer,
    private visuals: HeistVisuals,
  ) {
    this.fx = visuals.fx;
    this.bank = client.bank;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.unsub.push(
      client.onGameEvents((e) => this.handleEvents(e)),
      client.onResync(() => {
        const { self } = client;
        Object.assign(me, { x: self.x, y: self.y, tp: self.tp });
        visuals.resync();
      }),
      client.onDeny((r) => {
        audio.play('deny');
        useHud.getState().pushFeed(r, 'warn');
      }),
    );
    this.lastAlarmLevel = alarmLevel(client.latest.alarm);
    if (client.latest.phase === 'prep') useHud.getState().showBanner(this.bank.name.toUpperCase(), 'Get into position – the heist begins when the countdown ends', 'info', 3500);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.unsub.forEach((f) => f());
    audio.music(-1);
  }

  // ── Input ─────────────────────────────────────────────────
  private onKeyDown = (e: KeyboardEvent) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    this.held.add(e.code);
    if (e.repeat) return;
    const hud = useHud.getState();
    switch (e.code) {
      case 'KeyE':
        return this.queue('interact');
      case 'KeyQ':
        return this.queue('ability');
      case 'ShiftLeft':
      case 'ShiftRight':
        return this.queue('dash');
      case 'KeyF':
        return this.queue('rewind');
      case 'Space':
        return this.queue('gadget');
      case 'KeyR':
        return this.queue('cycle');
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
        return hud.set({ gadgetSlot: Number(e.code.slice(5)) - 1 });
      case 'Tab':
        return hud.set({ scoreboard: true });
      case 'Escape':
        return hud.set({ paused: !hud.paused });
    }
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
    if (e.code === 'Tab') useHud.getState().set({ scoreboard: false });
  };
  private onBlur = () => {
    this.held.clear();
    useHud.getState().set({ scoreboard: false });
  };
  private queue(a: (typeof inputState.queued)[number]) {
    if (!useHud.getState().paused) inputState.queued.push(a);
  }

  private takeLoot(id: number, by: string) {
    const item = this.visuals.removeLoot(id, by);
    if (!item) return;
    const def = LOOT[item.type];
    const big = def.value >= 5000;
    this.fx.burst(item.x, item.y, def.color, big ? 36 : 16, big ? 200 : 130);
    if (big) this.fx.pow(item.x, item.y - 44, 'KA-CHING!', 0xffc21a, 26);
    this.fx.floatText(item.x, item.y - 10, `+${formatMoney(def.value)}`, by === this.client.you ? '#5effc1' : '#cbd5e1');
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
          this.takeLoot(e.lootId, e.by);
          if (e.by === you) {
            audio.play(e.value >= 5000 ? 'bigCollect' : 'collect');
            hud.pushFeed(`Bagged ${LOOT[e.lootType].name} (${formatMoney(e.value)}${e.bonus ? ` + ${formatMoney(e.bonus)} bonus` : ''})`, 'loot');
            if (e.streak >= 2) {
              this.fx.pow(this.me.x, this.me.y - 70, `${e.streak}× STREAK!`, 0xff8a1f, 24 + Math.min(12, e.streak * 3));
              audio.streak(e.streak);
            }
          } else if (e.value >= 5000) {
            hud.pushFeed(`${this.name(e.by)} grabbed a ${LOOT[e.lootType].name}!`, 'info');
          }
          break;
        }
        case 'loot_spawned':
          e.items.forEach((l) => this.visuals.addLoot(l, true));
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
          const v = this.visuals.position(e.playerId);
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
            hud.showBanner('BUSTED!', e.lostValue > 0 ? `You dropped ${formatMoney(e.lostValue)} of loot` : 'Pick the lock to get out early!', 'danger', 3500);
          } else hud.pushFeed(`${this.name(e.playerId)} got busted by security`, 'warn');
          break;
        }
        case 'released':
          if (e.playerId === you) hud.pushFeed('You are out! Back at the main entrance.', 'info');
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
              window.setTimeout(() => {
                this.fx.ring(this.me.x, this.me.y, c, BLINK_DISTANCE / 4, 350, 4);
                this.fx.speedLines(e.x, e.y, this.me.x, this.me.y, c);
              }, 90);
            }
          }
          if (e.playerId === you) {
            audio.play('ability');
            hud.pushFeed(`${CLASSES[e.classId].ability.name} activated`, 'info');
          }
          break;
        }
        case 'dash': {
          const v = this.visuals.position(e.playerId) ?? e;
          this.fx.burst(v.x, v.y, 0xe2e8f0, 10, 70);
          this.fx.speedLines(v.x, v.y, v.x + Math.cos(e.dir) * 95, v.y + Math.sin(e.dir) * 95, CLASSES[this.client.players.get(e.playerId)!.classId].color);
          if (e.playerId === you) audio.play('dash');
          break;
        }
        case 'tackled': {
          this.fx.pow(e.x, e.y - 44, 'WHAM!', 0xff5d4a, 36);
          this.fx.burst(e.x, e.y, 0xfacc15, 26, 190);
          if (e.playerId === you || e.by === you) {
            audio.play('tackle');
            this.fx.shake(0.009, 250);
          }
          if (e.playerId === you) hud.showBanner('TACKLED!', `${this.name(e.by)} knocked ${formatMoney(e.lostValue)} out of your bag`, 'warn', 1800);
          else if (e.by === you) hud.pushFeed(`You knocked ${formatMoney(e.lostValue)} out of ${this.name(e.playerId)}'s bag – grab it!`, 'loot');
          break;
        }
        case 'pick':
          if (e.playerId === you) audio.play(e.ok ? 'pin' : 'deny');
          else if (e.hits >= 3) hud.pushFeed(`${this.name(e.playerId)} picked the lock and broke out!`, 'info');
          break;
        case 'surprise': {
          const [title, sub, tone] = {
            jackpot: ['JACKPOT!', `A rare artifact turned up in: ${e.place}`, 'success'],
            cashrain: ['CASH RAIN!', `Money is raining down in: ${e.place}`, 'success'],
            blackout: ['BLACKOUT!', 'Cameras and lasers are dead. Guards can barely see. GO!', 'info'],
            double: ['DOUBLE PAY!', 'Everything you grab right now pays twice', 'warn'],
          }[e.kind] as [string, string, 'success' | 'info' | 'warn'];
          hud.showBanner(title, sub, tone, 3400);
          audio.play('surprise');
          if (e.kind === 'jackpot' || e.kind === 'cashrain') this.fx.beam(e.x, e.y, 0xffc21a);
          break;
        }
        case 'rewind': {
          this.fx.rewind(e.path);
          const [x, y] = e.path[e.path.length - 1];
          this.fx.pow(x, y - 48, 'REWIND!', 0x67e8f9, 30);
          if (e.playerId === you) {
            audio.play('ability');
            hud.pushFeed('You slipped back a few seconds', 'info');
          } else hud.pushFeed(`${this.name(e.playerId)} rewound time`, 'info');
          break;
        }
        case 'extracted': {
          const v = this.visuals.position(e.playerId);
          if (v) this.fx.beam(v.x, v.y);
          if (e.playerId === you) {
            audio.play('extract');
            hud.showBanner('ESCAPED!', `${formatMoney(e.value)} banked via ${e.zone}`, 'success', 4000);
          } else hud.pushFeed(`${this.name(e.playerId)} escaped via ${e.zone} with ${formatMoney(e.value)}`, 'loot');
          break;
        }
        case 'door': {
          this.visuals.setDoor(e.doorId, e.open);
          const d = this.bank.doors[e.doorId];
          if (d) {
            if (e.open) {
              this.fx.burst(d.ax, d.ay, 0x94a3b8, 12, 90);
              if (dist(this.me.x, this.me.y, d.ax, d.ay) < 500) audio.play('door');
              if (d.kind === 'vault') {
                this.fx.shake(0.006, 400);
                this.fx.pow(d.ax, d.ay - 10, e.forced ? 'KA-BOOM!' : 'CLUNK!', 0xff8a1f, 38);
                hud.pushFeed(e.by ? `${this.name(e.by)} ${e.forced ? 'forced' : 'cracked'} the VAULT open!` : 'The vault is open!', 'loot');
              } else if (e.by && e.forced) {
                this.fx.pow(d.ax, d.ay - 10, 'KRAK!', 0xff8a1f, 32);
                hud.pushFeed(`${this.name(e.by)} forced the ${d.name}`, 'warn');
              }
            } else if (dist(this.me.x, this.me.y, d.ax, d.ay) < 500) audio.play('door');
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

  // ── Every frame ───────────────────────────────────────────
  /** Input and movement. Call before drawing, with real elapsed seconds. */
  step(dt: number) {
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
      this.me.x = lerp(this.me.x, self.x, 0.3);
      this.me.y = lerp(this.me.y, self.y, 0.3);
    }

    // Movement prediction
    const playing = snap.phase === 'heist' || snap.phase === 'escalation' || snap.phase === 'final';
    const canMove = playing && self.status === 'active' && !hud.paused;
    let vx = 0;
    let vy = 0;
    if (canMove) {
      const k = this.held;
      if (k.has('KeyA') || k.has('ArrowLeft')) vx -= 1;
      if (k.has('KeyD') || k.has('ArrowRight')) vx += 1;
      if (k.has('KeyW') || k.has('ArrowUp')) vy -= 1;
      if (k.has('KeyS') || k.has('ArrowDown')) vy += 1;
      if (inputState.touchActive) {
        vx += inputState.touchX;
        vy += inputState.touchY;
      }
    }
    const len = Math.hypot(vx, vy);
    if (len > 0.1) {
      const nx = vx / Math.max(1, len);
      const ny = vy / Math.max(1, len);
      const speed = self.speed * (performance.now() < this.dashUntil ? DASH_SPEED : 1);
      const m = moveCircle(this.me.x, this.me.y, nx * speed * dt, ny * speed * dt, PLAYER_RADIUS, this.client.doorState);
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
      if (self.status === 'detained') {
        if (a === 'interact') this.client.pick();
        continue;
      }
      if (a === 'dash') {
        const t = performance.now();
        if (self.status !== 'active' || t < this.dashReady || this.client.serverNow() < self.dashReadyAt) continue;
        this.dashReady = t + DASH_COOLDOWN * 1000;
        this.dashUntil = t + DASH_SECONDS * 1000;
        this.client.dash();
      } else if (a === 'interact') {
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
      } else if (a === 'rewind') {
        if (self.status !== 'active') continue;
        if (this.client.serverNow() < self.rewindReadyAt) {
          audio.play('deny');
          hud.pushFeed('Rewind recharging', 'warn');
        } else this.client.rewind();
      } else if (a === 'gadget') {
        if (self.gadgets.length === 0) {
          audio.play('deny');
          hud.pushFeed('No gadgets – grab one from a blue gadget crate.', 'warn');
        } else this.client.gadget(Math.min(hud.gadgetSlot, self.gadgets.length - 1));
      } else if (a === 'cycle') {
        if (self.gadgets.length > 0) hud.set({ gadgetSlot: (hud.gadgetSlot + 1) % self.gadgets.length });
      }
    }
  }

  /** Targeting and HUD. Call after drawing. */
  afterFrame(deltaMs: number) {
    const { phase } = this.client.latest;
    const playing = phase === 'heist' || phase === 'escalation' || phase === 'final';
    this.target = playing && this.client.self.status === 'active' ? this.findTarget() : null;
    this.hudTimer += deltaMs;
    if (this.hudTimer > 80) {
      this.hudTimer = 0;
      this.syncHud();
    }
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
    audio.music(snap.phase === 'prep' ? 0 : snap.phase === 'ended' ? -1 : snap.phase === 'final' ? 3 : Math.max(1, alarmLevel(snap.alarm)));
    const self = c.self;
    let prompt = this.target?.prompt ?? null;
    if (self.action) prompt = { key: 'action', text: self.action.label, sub: 'Press E to cancel · stay close', ok: true };
    useHud.getState().set({
      phase: snap.phase,
      remaining: Math.max(0, remaining),
      alarm: snap.alarm,
      surge: snap.double ? 'double' : snap.blackout ? 'blackout' : null,
      active,
      total: snap.players.length,
      self,
      rows,
      prompt,
      serverOffset: now - Date.now(),
    });
  }
}
