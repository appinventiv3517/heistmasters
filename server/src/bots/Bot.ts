// Computer-controlled hero. It only acts through the same handle* calls a human
// client uses, so speed, collision, range and capacity rules apply to it too.
import {
  DASH_SPEED,
  CAMERA_FOV,
  CAMERA_RANGE,
  CLASSES,
  clamp,
  computeSpeed,
  dist,
  extractionRect,
  GADGETS,
  GUARD,
  inCone,
  inExtraction,
  lineOfSight,
  LOOT,
  MAP_H,
  MAP_W,
  MAX_GADGETS,
  moveCircle,
  PLAYER_RADIUS,
  pointSegmentDistance,
  SNARE_RADIUS,
  TILE,
  type BankDef,
  type BotLevel,
  type DoorDef,
  type DoorState,
  type InteractTarget,
  type MovePayload,
  type Vec,
} from '@heist/shared';
import type { SLoot, SPlayer } from '../game/types';
import type { Guard } from '../security/guards';
import { findPath } from '../security/pathfinding';

/** The slice of the match a bot can observe and act on. */
export interface BotWorld {
  readonly bank: BankDef;
  readonly players: ReadonlyMap<string, SPlayer>;
  readonly doorState: DoorState;
  lootItems(): Iterable<SLoot>;
  guardList(): readonly Guard[];
  crateReady(id: number, now: number): boolean;
  laserOn(id: number, at: number): boolean;
  cameraOff(id: number, now: number): boolean;
  isHidden(p: SPlayer, now: number): boolean;
  secondsLeft(now: number): number;
  /** False once every human has escaped or left: bots then wrap things up. */
  humansStillIn(): boolean;
  handleMove(id: string, m: MovePayload, now: number): void;
  handleInteract(id: string, t: InteractTarget, now: number): void;
  handleCancel(id: string): void;
  handleAbility(id: string, now: number): void;
  handleRewind(id: string, now: number): void;
  handleDash(id: string, now: number): void;
  handleGadget(id: string, slot: number, now: number): void;
}

interface Skill {
  thinkMs: number;
  pace: number; // fraction of the hero's top speed
  bagTarget: number; // leaves once the bag is this full
  exitMargin: number; // spare seconds kept for the escape
  securityDoors: boolean;
  vault: boolean;
  guardSense: number; // px at which an unaware guard is worth avoiding
  nerve: number; // chance per thought to use a power or gadget when it would help
  stunRivals: number; // chance per thought to zap a loaded rival in range
  dodgesLasers: boolean;
  shrewd: boolean; // leaves loot a rival will reach first, and turns a chase into an escape
  valuesLoot: boolean; // weighs value against time and bag space instead of grabbing what is close
}

const SKILL: Record<BotLevel, Skill> = {
  easy: { thinkMs: 800, pace: 0.8, bagTarget: 0.45, exitMargin: 40, securityDoors: false, vault: false, guardSense: 0, nerve: 0.15, stunRivals: 0, dodgesLasers: false, shrewd: false, valuesLoot: false },
  medium: { thinkMs: 650, pace: 0.82, bagTarget: 0.6, exitMargin: 40, securityDoors: true, vault: false, guardSense: 105, nerve: 0.25, stunRivals: 0.12, dodgesLasers: true, shrewd: false, valuesLoot: true },
  hard: { thinkMs: 180, pace: 1, bagTarget: 0.55, exitMargin: 45, securityDoors: true, vault: true, guardSense: 235, nerve: 0.95, stunRivals: 0.5, dodgesLasers: true, shrewd: true, valuesLoot: true },
};

const SIGHT = 330; // same radius a human player can see in the dark
const AWARE = 460; // guards this close are on a human player's screen
const WATCHED = 10; // extra path cost of a tile a guard is looking at
const REACH = 34; // stand this close before interacting

type Goal =
  | { kind: 'loot'; id: number; x: number; y: number }
  | { kind: 'crate'; id: number; x: number; y: number }
  | { kind: 'exit'; id: number; x: number; y: number }
  | { kind: 'flee'; until: number; x: number; y: number };

export class Bot {
  private skill: Skill;
  private goal: Goal | null = null;
  private path: Vec[] = [];
  private nextThink = 0;
  private lastUpdate = 0;
  private avoid = new Map<string, number>(); // goal key → time it may be tried again
  private progress = { x: 0, y: 0, at: 0 };
  private lastTp = 0;
  /** Extra path cost per tile: high where guards are looking or standing. */
  private danger = new Float32Array(MAP_W * MAP_H);
  private nextReplan = 0;
  private waitingSince = 0;
  private lying = false;

  constructor(
    private me: SPlayer,
    level: BotLevel,
    private world: BotWorld,
    private rand: () => number,
  ) {
    this.skill = SKILL[level];
  }

  update(now: number) {
    const me = this.me;
    const dt = clamp((now - this.lastUpdate) / 1000, 0, 0.1);
    this.lastUpdate = now;
    if (me.status !== 'active') {
      // Do not run straight back to the spot where we were caught.
      if (me.status === 'detained' && this.goal?.kind === 'loot') this.avoid.set(`loot${this.goal.id}`, now + 25_000);
      this.reset(now);
      return;
    }
    if (me.tp !== this.lastTp) {
      // We were moved (released, blinked or corrected): the old route no longer fits.
      this.lastTp = me.tp;
      this.path = [];
    }
    if (now >= this.nextThink) {
      this.nextThink = now + this.skill.thinkMs * (0.8 + this.rand() * 0.4);
      this.think(now);
    }
    if (!me.action) this.walk(dt, now);
  }

  private reset(now: number) {
    this.goal = null;
    this.path = [];
    this.progress = { x: this.me.x, y: this.me.y, at: now };
  }

  // ── Decisions ─────────────────────────────────────────────
  private think(now: number) {
    const { me, world, skill } = this;
    if (skill.guardSense > 0) {
      this.mapDanger(now);
      this.mapCameras(now);
    }
    const threat = this.findThreat(now);
    if (threat) {
      const d = dist(me.x, me.y, threat.x, threat.y);
      const chased = threat.chasingId === me.id;
      if (this.rand() < skill.nerve) this.defend(threat, d, now);
      // Nearly out of the door? Finish the escape rather than running from it.
      const escaping = me.action?.kind === 'extract' && (!chased || d > 150);
      if (!escaping && me.status === 'active' && (this.goal?.kind !== 'flee' || now >= this.goal.until - 1900)) {
        if (me.action) world.handleCancel(me.id);
        this.flee(threat, now);
      }
      if (!escaping) return;
    }
    // Hidden in smoke or fog with a guard close by: keep still until it wanders off.
    this.lying = skill.guardSense > 0 && world.isHidden(me, now) && world.guardList().some((g) => !g.isHeld(now) && dist(g.x, g.y, me.x, me.y) < 200);
    if (this.lying) {
      this.goal = null;
      this.path = [];
      return;
    }
    if (this.goal?.kind === 'flee' && now >= this.goal.until) this.goal = null;
    if (this.rand() < skill.stunRivals) this.zapRival(now);
    if (this.rand() < skill.stunRivals * 0.4) this.lunge(now);
    if (me.action || this.goal?.kind === 'flee') return;

    if (this.shouldLeave(now)) {
      if (this.goal?.kind !== 'exit') this.headForExit(now);
    } else if (!this.goal || !this.goalStillValid(now)) {
      this.pickTarget(now);
      if (!this.goal) this.headForExit(now);
    }
    const far = this.goal && dist(me.x, me.y, this.goal.x, this.goal.y) > REACH;
    // Commit to a route unless a guard steps into the stretch just ahead: constant re-planning
    // makes a bot dither between the two ways round a loop.
    if (far && (this.path.length === 0 || (now >= this.nextReplan && this.path.slice(0, 7).some((p) => this.dangerAt(p) >= WATCHED)))) this.plan(now);
    this.tryInteract(now);
  }

  private mapDanger(now: number) {
    const { me, world, skill, danger } = this;
    danger.fill(0);
    const reach = GUARD.visionRange + 24;
    const r = Math.ceil(reach / TILE);
    for (const g of world.guardList()) {
      if (g.isHeld(now) || dist(me.x, me.y, g.x, g.y) > AWARE) continue;
      const gx = Math.floor(g.x / TILE);
      const gy = Math.floor(g.y / TILE);
      for (let ty = Math.max(0, gy - r); ty <= Math.min(MAP_H - 1, gy + r); ty++)
        for (let tx = Math.max(0, gx - r); tx <= Math.min(MAP_W - 1, gx + r); tx++) {
          const x = (tx + 0.5) * TILE;
          const y = (ty + 0.5) * TILE;
          const d = dist(g.x, g.y, x, y);
          if (d > reach) continue;
          const near = d < skill.guardSense * 0.6 ? 4 : 0;
          const seen = d < 60 || inCone(g.x, g.y, g.dir, GUARD.visionFov + 0.3, reach, x, y);
          if (!near && !seen) continue;
          if (!lineOfSight(g.x, g.y, x, y, world.doorState)) continue;
          danger[ty * MAP_W + tx] += near + (seen ? WATCHED : 0);
        }
    }
  }

  /** Camera sweeps are worth a detour: being filmed brings two guards running. */
  private mapCameras(now: number) {
    const { me, world, danger } = this;
    const r = Math.ceil(CAMERA_RANGE / TILE);
    for (const c of world.bank.cameras) {
      if (world.cameraOff(c.id, now) || dist(me.x, me.y, c.x, c.y) > AWARE) continue;
      const cx = Math.floor(c.x / TILE);
      const cy = Math.floor(c.y / TILE);
      for (let ty = Math.max(0, cy - r); ty <= Math.min(MAP_H - 1, cy + r); ty++)
        for (let tx = Math.max(0, cx - r); tx <= Math.min(MAP_W - 1, cx + r); tx++) {
          const x = (tx + 0.5) * TILE;
          const y = (ty + 0.5) * TILE;
          if (!inCone(c.x, c.y, c.base, CAMERA_FOV + c.sweep * 1.4, CAMERA_RANGE, x, y)) continue;
          if (lineOfSight(c.x, c.y, x, y, world.doorState)) danger[ty * MAP_W + tx] += 2.5;
        }
    }
  }

  private dangerAt(p: Vec) {
    return this.danger[Math.floor(p.y / TILE) * MAP_W + Math.floor(p.x / TILE)];
  }

  /** A guard this bot can see that is after it, or about to notice it. */
  private findThreat(now: number): Guard | null {
    const { me, world, skill } = this;
    if (world.isHidden(me, now)) return null;
    let best: Guard | null = null;
    let bestD = SIGHT;
    for (const g of world.guardList()) {
      if (g.isHeld(now)) continue;
      const d = dist(me.x, me.y, g.x, g.y);
      if (d >= bestD) continue;
      const mine = g.chasingId === me.id;
      const noticing = d < skill.guardSense * 0.8 && inCone(g.x, g.y, g.dir, 2, skill.guardSense, me.x, me.y);
      if (!mine && !noticing) continue;
      if (!lineOfSight(me.x, me.y, g.x, g.y, world.doorState)) continue;
      best = g;
      bestD = d;
    }
    return best;
  }

  private defend(guard: Guard, d: number, now: number) {
    const { me, world } = this;
    const chased = guard.chasingId === me.id;
    if (now >= me.abilityReadyAt && (chased || d < 110)) {
      switch (me.classId) {
        case 'monsoon':
          if (d < 170) return world.handleAbility(me.id, now);
          break;
        case 'rosebriar':
          if (d < SNARE_RADIUS - 10) return world.handleAbility(me.id, now);
          break;
        case 'tiltstrike':
          this.face(Math.atan2(guard.y - me.y, guard.x - me.x), now);
          return world.handleAbility(me.id, now);
        case 'paperwing':
          return world.handleAbility(me.id, now);
        case 'fogbreaker':
          return world.handleAbility(me.id, now);
        case 'quiltguard':
          if (chased && d < 90) return world.handleAbility(me.id, now);
          break;
        case 'clockburst':
          if (chased) {
            const away = this.path[0] ?? { x: me.x * 2 - guard.x, y: me.y * 2 - guard.y };
            this.face(Math.atan2(away.y - me.y, away.x - me.x), now);
            return world.handleAbility(me.id, now);
          }
          break;
      }
    }
    if (chased && d < 90 && now >= me.rewindReadyAt) return world.handleRewind(me.id, now);
    if (now < me.gadgetReadyAt) return;
    const slot = me.gadgets.indexOf('smoke');
    if (slot >= 0 && chased) return world.handleGadget(me.id, slot, now);
    const decoy = me.gadgets.indexOf('decoy');
    if (decoy >= 0 && !chased) world.handleGadget(me.id, decoy, now);
  }

  /** Dash into a nearby rival with a full bag. */
  private lunge(now: number) {
    const { me, world } = this;
    if (now < me.dashReadyAt || me.action || this.goal?.kind === 'flee') return;
    for (const o of world.players.values()) {
      if (o.id === me.id || o.status !== 'active' || o.stunImmuneUntil > now) continue;
      if (this.distanceTo(o) > 95 || o.inventory.reduce((s, i) => s + LOOT[i.type].value, 0) < 2000) continue;
      if (!lineOfSight(me.x, me.y, o.x, o.y, world.doorState)) continue;
      this.goal = { kind: 'flee', until: now + 380, x: o.x, y: o.y };
      this.path = [{ x: o.x, y: o.y }];
      world.handleDash(me.id, now);
      return;
    }
  }

  private zapRival(now: number) {
    const { me, world } = this;
    const slot = me.gadgets.indexOf('stun');
    if (slot < 0 || now < me.stunReadyAt || now < me.gadgetReadyAt) return;
    // The gadget hits the nearest rival in range, so only fire when that one is worth it.
    let target: SPlayer | null = null;
    let bd = GADGETS.stun.radius;
    for (const o of world.players.values()) {
      if (o.id === me.id || o.status !== 'active') continue;
      const d = dist(me.x, me.y, o.x, o.y);
      if (d < bd && lineOfSight(me.x, me.y, o.x, o.y, world.doorState)) {
        bd = d;
        target = o;
      }
    }
    if (!target || target.stunImmuneUntil > now) return;
    if (target.inventory.reduce((s, i) => s + LOOT[i.type].value, 0) >= 2000) world.handleGadget(me.id, slot, now);
  }

  /**
   * Pick an escape route by racing it against the guard: never run somewhere it gets to
   * first, and prefer routes that put a wall between us quickly.
   */
  private flee(from: Guard, now: number) {
    const { me, world } = this;
    const mine = computeSpeed(me.classId, me.weight, CLASSES[me.classId].capacity) * Math.max(this.skill.pace, 0.95);
    const spots: (Vec & { exit?: number })[] = [
      ...world.bank.rooms.map((r) => ({ x: ((r.x1 + r.x2 + 1) / 2) * TILE, y: ((r.y1 + r.y2 + 1) / 2) * TILE })),
      ...world.bank.extractions.map((e) => ({ ...this.exitPoint(e.id), exit: e.id })),
    ];
    const worthBanking = this.skill.shrewd && me.weight >= CLASSES[me.classId].capacity * 0.3;
    let best: { score: number; path: Vec[]; spot: Vec & { exit?: number } } | null = null;
    for (const spot of spots) {
        if (this.distanceTo(spot) < 150 && !(worthBanking && spot.exit !== undefined)) continue;
      const path = findPath(me.x, me.y, spot.x, spot.y, world.doorState, this.danger);
      if (!path) continue;
      let score = 0;
      path.slice(0, 24).forEach((p, i) => {
        const lead = dist(from.x, from.y, p.x, p.y) / GUARD.chaseSpeed - ((i + 1) * TILE) / mine;
        if (lead < 0.15) score -= 6 / (1 + i * 0.15);
        else score += lineOfSight(from.x, from.y, p.x, p.y, world.doorState) ? 0.2 : 1;
        if (world.guardList().some((g) => g !== from && !g.isHeld(now) && dist(g.x, g.y, p.x, p.y) < 110)) score -= 2;
      });
      // Stick with the current hideout unless another is clearly better: dithering gets you caught.
      if (this.goal?.kind === 'flee' && dist(this.goal.x, this.goal.y, spot.x, spot.y) < 1) score += 5;
      if (worthBanking && spot.exit !== undefined) score += 7;
      if (!best || score > best.score) best = { score, path, spot };
    }
    if (!best) return;
    const { x, y, exit } = best.spot;
    this.goal = worthBanking && exit !== undefined && best.score > 0 ? { kind: 'exit', id: exit, x, y } : { kind: 'flee', until: now + 2600, x, y };
    this.path = best.path;
  }

  private get speed() {
    return computeSpeed(this.me.classId, this.me.weight, CLASSES[this.me.classId].capacity) * (this.goal?.kind === 'flee' ? Math.max(this.skill.pace, 0.95) : this.skill.pace);
  }

  private shouldLeave(now: number): boolean {
    const { me, world, skill } = this;
    if (!world.humansStillIn()) return true;
    // Every arrest makes it bank a little sooner.
    const target = Math.max(0.3, skill.bagTarget - me.timesCaught * 0.12);
    if (me.weight >= CLASSES[me.classId].capacity * target) return true;
    const nearest = Math.min(...world.bank.extractions.map((e) => this.distanceTo(this.exitPoint(e.id))));
    // Corridors make the real walk longer than the straight line.
    return world.secondsLeft(now) < (nearest * 1.7) / this.speed + skill.exitMargin;
  }

  private distanceTo(p: Vec) {
    return dist(this.me.x, this.me.y, p.x, p.y);
  }

  private exitPoint(id: number): Vec {
    const r = extractionRect(this.world.bank.extractions[id]);
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  }

  private headForExit(now: number) {
    const { me, world } = this;
    let best: { id: number; path: Vec[]; p: Vec } | null = null;
    for (const e of world.bank.extractions) {
      if ((this.avoid.get(`exit${e.id}`) ?? 0) > now) continue;
      const p = this.exitPoint(e.id);
      const path = findPath(me.x, me.y, p.x, p.y, world.doorState, this.danger);
      if (path && (!best || path.length < best.path.length)) best = { id: e.id, path, p };
    }
    if (!best) {
      this.avoid.clear();
      return;
    }
    this.goal = { kind: 'exit', id: best.id, ...best.p };
    this.path = best.path;
  }

  private goalStillValid(now: number): boolean {
    const g = this.goal!;
    if (g.kind === 'loot') return [...this.world.lootItems()].some((l) => l.id === g.id) && this.fits(g.id);
    if (g.kind === 'crate') return this.world.crateReady(g.id, now) && this.me.gadgets.length < MAX_GADGETS;
    return true;
  }

  private fits(lootId: number) {
    for (const l of this.world.lootItems()) if (l.id === lootId) return this.me.weight + LOOT[l.type].weight <= CLASSES[this.me.classId].capacity;
    return false;
  }

  private pickTarget(now: number) {
    const { me, world, skill } = this;
    this.goal = null;
    this.path = [];
    const space = CLASSES[me.classId].capacity - me.weight;
    const options: { goal: Goal; score: number }[] = [];
    for (const l of world.lootItems()) {
      const def = LOOT[l.type];
      if (def.weight > space || (this.avoid.get(`loot${l.id}`) ?? 0) > now) continue;
      const locked = skill.valuesLoot ? this.lockedRoom(l) : null;
      // After an arrest the vault stops looking like a good idea.
      if (locked === 'vault' && me.timesCaught >= 1) continue;
      if (skill.shrewd && this.rivalGetsThereFirst(l)) continue;
      const caution = skill.valuesLoot ? 1.3 + me.timesCaught * 0.5 : 1.3;
      const seconds = (this.distanceTo(l) * caution) / this.speed + def.collectSeconds + 1 + (locked === 'vault' ? 25 : locked ? 5 : 0);
      const worth = skill.valuesLoot ? Math.pow(def.value, 0.7) * (0.6 + def.value / def.weight / 2500) : 60;
      options.push({ goal: { kind: 'loot', id: l.id, x: l.x, y: l.y }, score: (worth / seconds) * (0.75 + this.rand() * 0.5) });
    }
    if (skill.nerve > 0.3 && me.gadgets.length < MAX_GADGETS) {
      world.bank.gadgetCrates.forEach((c, id) => {
        if (!world.crateReady(id, now) || this.distanceTo(c) > 200 || (this.avoid.get(`crate${id}`) ?? 0) > now) return;
        options.push({ goal: { kind: 'crate', id, x: c.x, y: c.y }, score: 150 / (this.distanceTo(c) / this.speed + 1) });
      });
    }
    options.sort((a, b) => b.score - a.score);
    for (const o of options.slice(0, 6)) {
      this.goal = o.goal;
      if (this.plan(now)) return;
    }
    this.goal = null;
  }

  private rivalGetsThereFirst(l: Vec): boolean {
    const mine = this.distanceTo(l);
    for (const o of this.world.players.values()) {
      if (o.id !== this.me.id && o.status === 'active' && dist(o.x, o.y, l.x, l.y) < Math.min(260, mine * 0.7)) return true;
    }
    return false;
  }

  /** Kind of closed door between this loot and the rest of the bank, judged by the room it lies in. */
  private lockedRoom(l: Vec): DoorDef['kind'] | null {
    const { bank, doorState } = this.world;
    const tx = Math.floor(l.x / TILE);
    const ty = Math.floor(l.y / TILE);
    const room = bank.rooms.find((q) => tx >= q.x1 && tx <= q.x2 && ty >= q.y1 && ty <= q.y2);
    const door = room && bank.doors.find((d) => d.x1 >= room.x1 && d.x2 <= room.x2 && (d.y1 === room.y1 - 1 || d.y1 === room.y2 + 1) && !doorState.open[d.id]);
    return door?.kind === 'vault' && room!.id !== 'vault' ? null : (door?.kind ?? null);
  }

  /** Doors this bot is prepared to open count as passable when planning. */
  private plan(now: number): boolean {
    const g = this.goal;
    if (!g) return false;
    const { me, world, skill } = this;
    const open = world.bank.doors.map((d) => world.doorState.open[d.id] || (d.kind === 'vault' ? skill.vault : skill.securityDoors));
    const path = findPath(me.x, me.y, g.x, g.y, { grid: world.doorState.grid, open }, this.danger);
    this.nextReplan = now + 1500;
    if (!path) {
      this.giveUp(now);
      return false;
    }
    this.path = path;
    return true;
  }

  private giveUp(now: number) {
    const g = this.goal;
    if (g && g.kind !== 'flee') this.avoid.set(`${g.kind}${g.id}`, now + 15_000);
    this.goal = null;
    this.path = [];
  }

  private tryInteract(now: number) {
    const { me, world } = this;
    const door = this.blockingDoor();
    if (door) {
      const melt = me.classId === 'kilnheart' && door.kind === 'security' && now >= me.abilityReadyAt;
      if (melt && this.rand() < this.skill.nerve) world.handleAbility(me.id, now);
      else world.handleInteract(me.id, { kind: 'door', id: door.id }, now);
      return;
    }
    const g = this.goal;
    if (!g || g.kind === 'flee') return;
    if (g.kind === 'exit') {
      if (inExtraction(world.bank.extractions[g.id], me.x, me.y)) world.handleInteract(me.id, { kind: 'extract', id: g.id }, now);
      return;
    }
    if (this.distanceTo(g) > REACH) return;
    if (me.classId === 'gravitide' && g.kind === 'loot' && now >= me.abilityReadyAt && this.rand() < this.skill.nerve) world.handleAbility(me.id, now);
    world.handleInteract(me.id, { kind: g.kind, id: g.id }, now);
  }

  // ── Movement ──────────────────────────────────────────────
  /** The closed door directly in front of us on the planned route, if any. */
  private blockingDoor(): DoorDef | null {
    const next = this.path[0];
    if (!next) return null;
    const { grid, open } = this.world.doorState;
    const d = grid.doors[Math.floor(next.y / TILE) * MAP_W + Math.floor(next.x / TILE)];
    if (!d || open[d - 1]) return null;
    return this.distanceTo(next) < TILE * 1.6 ? this.world.bank.doors[d - 1] : null;
  }

  private laserAhead(from: Vec, to: Vec, now: number): boolean {
    if (!this.skill.dodgesLasers) return false;
    return this.world.bank.lasers.some((l) => {
      const here = pointSegmentDistance(from.x, from.y, l.x1, l.y1, l.x2, l.y2);
      const there = pointSegmentDistance(to.x, to.y, l.x1, l.y1, l.x2, l.y2);
      // Only hesitate on the way in; once inside the beam's reach, keep going.
      return here > PLAYER_RADIUS + 2 && there < here && here < 30 && (this.world.laserOn(l.id, now) || this.world.laserOn(l.id, now + 350));
    });
  }

  private walk(dt: number, now: number) {
    const { me, world } = this;
    while (this.path.length && this.distanceTo(this.path[0]) < 5) this.path.shift();
    const next = this.path[0];
    if (!next || dt <= 0) {
      if (me.moving) this.face(me.dir, now);
      if (this.goal?.kind === 'flee') this.goal = null;
      return;
    }
    if (this.blockingDoor()) {
      this.progress.at = now;
      if (this.goal?.kind === 'flee') this.reset(now);
      return;
    }
    const dir = Math.atan2(next.y - me.y, next.x - me.x);
    if (this.goal?.kind === 'flee' && this.skill.nerve > 0.2 && now >= me.dashReadyAt && this.path.length > 4) world.handleDash(me.id, now);
    const step = Math.min(this.speed * (now < me.dashUntil ? DASH_SPEED : 1) * dt, this.distanceTo(next));
    const ahead = { x: me.x + Math.cos(dir) * 20, y: me.y + Math.sin(dir) * 20 };
    if (this.laserAhead(me, ahead, now)) {
      this.progress.at = now;
      return;
    }
    // Hold back at the edge of a guard's view until it moves on, but not forever.
    if (this.goal?.kind !== 'flee' && this.skill.guardSense > 0 && this.dangerAt(me) < WATCHED && this.path.slice(0, 3).some((p) => this.dangerAt(p) >= WATCHED)) {
      if (!this.waitingSince) this.waitingSince = now;
      if (now - this.waitingSince < 3500) {
        if (me.moving) this.face(dir, now);
        this.progress.at = now;
        return;
      }
      if (now - this.waitingSince > 6000) this.waitingSince = 0;
    } else this.waitingSince = 0;
    const m = moveCircle(me.x, me.y, Math.cos(dir) * step, Math.sin(dir) * step, PLAYER_RADIUS, world.doorState);
    world.handleMove(me.id, { x: m.x, y: m.y, dir, moving: true, tp: me.tp }, now);

    if (dist(me.x, me.y, this.progress.x, this.progress.y) > 12) this.progress = { x: me.x, y: me.y, at: now };
    else if (now - this.progress.at > 1500) {
      this.giveUp(now);
      this.progress.at = now;
    }
  }

  private face(dir: number, now: number) {
    const { me } = this;
    this.world.handleMove(me.id, { x: me.x, y: me.y, dir, moving: false, tp: me.tp }, now);
  }
}
