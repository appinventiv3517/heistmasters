// ─────────────────────────────────────────────────────────────
//  Authoritative heist simulation. One instance per running match.
//  The match owns no timers – the Room drives update(now) at 20 Hz,
//  which keeps it deterministic and easy to unit-test.
// ─────────────────────────────────────────────────────────────
import {
  ALARM,
  BANKS,
  BLACKOUT_SIGHT,
  BOT_DETENTION_SECONDS,
  DASH_COOLDOWN,
  DASH_SECONDS,
  DASH_SPEED,
  JAIL_PINS,
  JAIL_ZONE,
  jailNeedle,
  jailZone,
  STREAK_MAX,
  STREAK_SECONDS,
  STREAK_STEP,
  SURPRISE_SECONDS,
  TACKLE_RADIUS,
  BLINK_DISTANCE,
  DOWNPOUR_PUSH,
  DOWNPOUR_PUSH_RADIUS,
  DOWNPOUR_RADIUS,
  DEFAULT_BANK,
  FLOCK_DISTANCE,
  FLOCK_LURE_RADIUS,
  FOG_RADIUS,
  GRAVITY_COLLECT_MULT,
  MELTDOWN_RADIUS,
  PINBALL_BOUNCES,
  PINBALL_RANGE,
  REWIND_COOLDOWN,
  REWIND_SECONDS,
  SNARE_RADIUS,
  alarmLevel,
  CAMERA_DISABLE_SECONDS,
  CAMERA_FOV,
  CAMERA_HACK_SECONDS,
  CAMERA_RANGE,
  CLASSES,
  circleCollides,
  computeSpeed,
  CONSOLE_DISABLE_SECONDS,
  CONSOLE_HACK_SECONDS,
  DETENTION_SECONDS,
  dist,
  DOOR_FORCE_SECONDS,
  DOOR_HACK_SECONDS,
  EXTRACT_SECONDS,
  findFreeSpot,
  FINAL_ESCAPE_SECONDS,
  GADGET_CRATE_RESPAWN,
  GADGET_TYPES,
  GADGET_USE_COOLDOWN,
  GADGETS,
  GUARD_RADIUS,
  DIFFICULTY_GUARDS,
  inCone,
  inExtraction,
  INTERACT_RANGE,
  laserActiveAt,
  lineOfSight,
  LOOT,
  MAX_GADGETS,
  moveCircle,
  HACK_FAIL_CHANCE,
  pathBlocked,
  PLAYER_RADIUS,
  pointSegmentDistance,
  PREP_SECONDS,
  STUN_COOLDOWN,
  STUN_IMMUNITY,
  STUN_DROP_FRACTION,
  TILE,
  ARREST_DROP_FRACTION,
  VAULT_FORCE_SECONDS,
  VAULT_HACK_SECONDS,
  type BankDef,
  type BankId,
  type CameraNet,
  type DoorDef,
  type DoorState,
  type Difficulty,
  type GameEvent,
  type InteractTarget,
  type LootItemNet,
  type LootSpawnDef,
  type MatchInit,
  type MatchResults,
  type MovePayload,
  type Phase,
  type PlayerNet,
  type SelfState,
  type SurpriseKind,
  type Snapshot,
} from '@heist/shared';
import { Bot, type BotWorld } from '../bots/Bot';
import { Guard, type GuardContext } from '../security/guards';
import { computeResults } from './scoring';
import type { MatchPlayerSeed, PlayerAction, SLoot, SPlayer } from './types';

export interface MatchOptions {
  duration: number; // seconds of heist time
  difficulty: Difficulty;
  bank?: BankId;
  prepSeconds?: number;
  rand?: () => number;
  matchId: string;
  /** Mid-heist surprise events; on unless a test turns them off. */
  surprises?: boolean;
}

export interface MatchHooks {
  events(events: GameEvent[]): void;
  snapshot(s: Snapshot): void;
  self(playerId: string, s: SelfState): void;
  deny(playerId: string, reason: string): void;
  end(results: MatchResults): void;
}

interface SCamera {
  id: number;
  angle: number;
  phase: number;
  disabledUntil: number;
  alert: boolean;
}

interface Smoke {
  id: number;
  x: number;
  y: number;
  r: number;
  until: number;
}
interface Decoy {
  id: number;
  x: number;
  y: number;
  until: number;
}
interface Crate {
  id: number;
  x: number;
  y: number;
  availableAt: number;
}

const DIFFICULTY_SPEED: Record<Difficulty, number> = { easy: 0.88, normal: 1, hard: 1.1 };
const CAMERA_INTERACT_RANGE = 78;
const DOOR_INTERACT_RANGE = 64;
const CONSOLE_RANGE = 64;

export class Match implements BotWorld {
  readonly id: string;
  readonly startedAt: number;
  readonly heistStart: number;
  readonly endsAt: number;
  readonly duration: number;
  readonly difficulty: Difficulty;
  readonly bank: BankDef;
  phase: Phase = 'prep';
  alarm = 0;
  ended = false;

  readonly players = new Map<string, SPlayer>();
  private loot = new Map<number, SLoot>();
  private nextLootId = 1;
  private guards: Guard[] = [];
  private bots: Bot[] = [];
  private surprises: { at: number; kind: SurpriseKind }[] = [];
  private blackoutUntil = 0;
  private doubleUntil = 0;
  private cameras: SCamera[];
  private laserDisabledUntil: number[] = [];
  private doorOpen: boolean[] = [];
  private doorTempUntil: number[] = [];
  private doorEffective: boolean[] = [];
  /** Live view of the open doors for the shared collision helpers. */
  readonly doorState: DoorState;
  private smokes: Smoke[] = [];
  private decoys: Decoy[] = [];
  private crates: Crate[];
  private nextFxId = 1;
  private pending: GameEvent[] = [];
  private lastUpdate: number;
  private lastAlarmLevel = 0;
  private lockdownReinforced = false;
  private escalated = false;
  private rand: () => number;
  private results: MatchResults | null = null;

  constructor(
    seeds: MatchPlayerSeed[],
    opts: MatchOptions,
    private hooks: MatchHooks,
    now: number,
  ) {
    this.id = opts.matchId;
    this.rand = opts.rand ?? Math.random;
    this.duration = opts.duration;
    this.difficulty = opts.difficulty;
    this.bank = BANKS[opts.bank ?? DEFAULT_BANK];
    this.laserDisabledUntil = this.bank.lasers.map(() => 0);
    this.doorOpen = this.bank.doors.map(() => false);
    this.doorTempUntil = this.bank.doors.map(() => 0);
    this.doorEffective = this.bank.doors.map(() => false);
    this.doorState = { grid: this.bank.grid, open: this.doorEffective };
    this.startedAt = now;
    this.heistStart = now + (opts.prepSeconds ?? PREP_SECONDS) * 1000;
    this.endsAt = this.heistStart + this.duration * 1000;
    this.lastUpdate = now;

    seeds.forEach((s, i) => {
      const sp = this.bank.playerSpawns[i % this.bank.playerSpawns.length];
      const cls = CLASSES[s.classId];
      this.players.set(s.id, {
        ...s,
        x: sp.x,
        y: sp.y,
        dir: -Math.PI / 2,
        moving: false,
        tp: 1,
        moveBudget: 0,
        lastMoveAt: now,
        status: 'active',
        statusUntil: 0,
        connected: true,
        disconnectedAt: 0,
        inventory: [],
        weight: 0,
        secured: 0,
        collected: 0,
        itemsCollected: 0,
        extractedAt: null,
        extractionZone: null,
        gadgets: ['smoke'],
        gadgetReadyAt: 0,
        stunReadyAt: 0,
        stunImmuneUntil: 0,
        abilityReadyAt: this.heistStart + cls.ability.cooldown * 300,
        abilityActiveUntil: 0,
        rewindReadyAt: this.heistStart + 5000,
        trail: [],
        dashReadyAt: 0,
        dashUntil: 0,
        tackled: false,
        bonus: 0,
        streak: 0,
        streakUntil: 0,
        jail: null,
        action: null,
        exposure: 0,
        cameraCooldownUntil: 0,
        laserCooldownUntil: 0,
        everDetected: false,
        timesDetected: 0,
        timesCaught: 0,
        devicesDisabled: 0,
        stunsLanded: 0,
      });
    });

    if (opts.surprises !== false) {
      const kinds = (['jackpot', 'blackout', 'cashrain', 'double'] as SurpriseKind[]).map((kind) => ({ kind, r: this.rand() })).sort((a, b) => a.r - b.r);
      const gap = (this.duration * 1000) / (kinds.length + 1);
      this.surprises = kinds.map(({ kind }, i) => ({ kind, at: this.heistStart + gap * (i + 0.55 + this.rand() * 0.4) }));
    }
    for (const p of this.players.values()) if (p.bot) this.bots.push(new Bot(p, p.bot, this, this.rand));

    for (const spawn of this.bank.loot) this.spawnFrom(spawn);
    const guardCount = DIFFICULTY_GUARDS[this.difficulty];
    this.bank.guardRoutes.slice(0, guardCount).forEach((route, i) => {
      this.guards.push(new Guard(route.points, i % 2));
    });
    this.cameras = this.bank.cameras.map((c) => ({ id: c.id, angle: c.base, phase: this.rand() * Math.PI * 2, disabledUntil: 0, alert: false }));
    this.crates = this.bank.gadgetCrates.map((c, id) => ({ id, x: c.x, y: c.y, availableAt: 0 }));
  }

  // ── Helpers ───────────────────────────────────────────────
  private emit(e: GameEvent) {
    this.pending.push(e);
  }

  private spawnFrom(spawn: LootSpawnDef): SLoot | null {
    if (this.rand() > spawn.chance) return null;
    const type = spawn.pool[Math.floor(this.rand() * spawn.pool.length)];
    const item: SLoot = { id: this.nextLootId++, type, x: spawn.x, y: spawn.y, dropped: false };
    this.loot.set(item.id, item);
    return item;
  }

  private lootNet(l: SLoot): LootItemNet {
    return { id: l.id, type: l.type, x: Math.round(l.x), y: Math.round(l.y), dropped: l.dropped || undefined };
  }

  private elapsed(now: number) {
    return Math.max(0, (now - this.heistStart) / 1000);
  }

  private remaining(now: number) {
    return Math.max(0, (this.endsAt - now) / 1000);
  }

  private isPlaying() {
    return this.phase === 'heist' || this.phase === 'escalation' || this.phase === 'final';
  }

  private addAlarm(amount: number) {
    this.alarm = Math.min(ALARM.max, this.alarm + amount);
  }

  private smokeAt(x: number, y: number, now: number) {
    return this.smokes.some((s) => s.until > now && dist(s.x, s.y, x, y) < s.r);
  }

  isHidden(p: SPlayer, now: number) {
    return this.smokeAt(p.x, p.y, now);
  }

  private shielded(p: SPlayer, now: number) {
    return p.classId === 'quiltguard' && p.abilityActiveUntil > now;
  }

  private maxSpeed(p: SPlayer) {
    return computeSpeed(p.classId, p.weight, CLASSES[p.classId].capacity);
  }

  private nearestGuards(x: number, y: number, count: number, maxDist: number) {
    return this.guards
      .filter((g) => g.state !== 'chase')
      .map((g) => ({ g, d: dist(g.x, g.y, x, y) }))
      .filter((o) => o.d <= maxDist)
      .sort((a, b) => a.d - b.d)
      .slice(0, count)
      .map((o) => o.g);
  }

  private markDetected(p: SPlayer, source: 'camera' | 'guard' | 'laser') {
    p.everDetected = true;
    p.timesDetected++;
    this.emit({ type: 'detected', playerId: p.id, source, x: Math.round(p.x), y: Math.round(p.y) });
  }

  private updateDoors(now: number) {
    for (const d of this.bank.doors) {
      const want = this.doorOpen[d.id] || this.doorTempUntil[d.id] > now;
      const cur = this.doorEffective[d.id];
      if (want === cur) continue;
      if (!want && this.doorOccupied(d.id)) continue; // never crush anyone
      this.doorEffective[d.id] = want;
      this.emit({ type: 'door', doorId: d.id, open: want, by: null, forced: false });
    }
  }

  private doorOccupied(doorId: number) {
    const d = this.bank.doors[doorId];
    const x1 = d.x1 * TILE;
    const y1 = d.y1 * TILE;
    const x2 = (d.x2 + 1) * TILE;
    const y2 = (d.y2 + 1) * TILE;
    const overlaps = (x: number, y: number, r: number) => x + r > x1 && x - r < x2 && y + r > y1 && y - r < y2;
    for (const p of this.players.values()) if (p.status !== 'extracted' && p.status !== 'left' && overlaps(p.x, p.y, PLAYER_RADIUS)) return true;
    for (const g of this.guards) if (overlaps(g.x, g.y, GUARD_RADIUS)) return true;
    return false;
  }

  private dropLoot(p: SPlayer, fraction: number): { value: number; items: LootItemNet[] } {
    if (p.inventory.length === 0) return { value: 0, items: [] };
    const total = p.inventory.reduce((s, i) => s + LOOT[i.type].value, 0);
    const target = total * fraction;
    const pool = [...p.inventory].sort(() => this.rand() - 0.5);
    const dropped: typeof pool = [];
    let value = 0;
    while (pool.length > 0 && (value < target || dropped.length === 0)) {
      const it = pool.pop()!;
      dropped.push(it);
      value += LOOT[it.type].value;
    }
    // Bonus cash is loose change: it goes in proportion to what was dropped.
    p.bonus = Math.round(p.bonus * (1 - value / total));
    const droppedIds = new Set(dropped.map((d) => d.id));
    p.inventory = p.inventory.filter((i) => !droppedIds.has(i.id));
    p.weight = p.inventory.reduce((s, i) => s + LOOT[i.type].weight, 0);
    const items: LootItemNet[] = [];
    for (const it of dropped) {
      const spot = findFreeSpot(p.x, p.y, 8, this.doorState, this.rand);
      const l: SLoot = { id: this.nextLootId++, type: it.type, x: spot.x, y: spot.y, dropped: true };
      this.loot.set(l.id, l);
      items.push(this.lootNet(l));
    }
    if (items.length) this.emit({ type: 'loot_spawned', items, reason: 'drop' });
    return { value, items };
  }

  // ── What computer players can observe ─────────────────────
  lootItems() {
    return this.loot.values();
  }
  guardList(): readonly Guard[] {
    return this.guards;
  }
  crateReady(id: number, now: number) {
    return this.crates[id].availableAt <= now;
  }
  laserOn(id: number, at: number) {
    return this.laserActive(id, at);
  }
  cameraOff(id: number, now: number) {
    return this.cameras[id].disabledUntil > now;
  }
  secondsLeft(now: number) {
    return this.remaining(now);
  }
  humansStillIn() {
    let humans = 0;
    for (const p of this.players.values()) {
      if (p.bot) continue;
      if (p.status !== 'extracted' && p.status !== 'left') return true;
      humans++;
    }
    return humans === 0; // a bots-only match simply plays out
  }

  // ── Player input ──────────────────────────────────────────
  handleMove(pid: string, m: MovePayload, now: number) {
    const p = this.players.get(pid);
    if (!p || this.ended) return;
    if (![m.x, m.y, m.dir].every(Number.isFinite) || typeof m.tp !== 'number') return;
    if (m.tp !== p.tp) return; // stale – client has not yet seen our last correction
    p.dir = m.dir;
    if (!this.isPlaying() || p.status !== 'active') {
      p.moving = false;
      return;
    }
    const dashing = now < p.dashUntil + 300; // slack for moves still in flight
    const speed = this.maxSpeed(p) * (now < p.dashUntil ? DASH_SPEED : 1);
    const elapsed = Math.min(0.5, Math.max(0, (now - p.lastMoveAt) / 1000));
    p.lastMoveAt = now;
    p.moveBudget = Math.min(p.moveBudget + speed * elapsed * 1.15, Math.max(speed * 0.4 + 12, dashing ? p.moveBudget : 0));
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const d = Math.hypot(dx, dy);
    let nx = m.x;
    let ny = m.y;
    let corrected = false;
    if (d > p.moveBudget) {
      // Too fast – clamp to what was legitimately possible.
      const k = p.moveBudget / d;
      nx = p.x + dx * k;
      ny = p.y + dy * k;
      corrected = true;
    }
    if (d > 0 && (pathBlocked(p.x, p.y, nx, ny, PLAYER_RADIUS * 0.6, this.doorState) || circleCollides(nx, ny, PLAYER_RADIUS - 1.5, this.doorState))) {
      nx = p.x;
      ny = p.y;
      corrected = true;
    }
    p.moveBudget = Math.max(0, p.moveBudget - Math.hypot(nx - p.x, ny - p.y));
    p.moving = !!m.moving && Math.hypot(nx - p.x, ny - p.y) > 0.01;
    p.x = nx;
    p.y = ny;
    if (corrected) p.tp++;
  }

  handleCancel(pid: string) {
    const p = this.players.get(pid);
    if (p) p.action = null;
  }

  handleInteract(pid: string, t: InteractTarget, now: number) {
    const p = this.players.get(pid);
    if (!p || this.ended) return;
    if (!this.isPlaying() || p.status !== 'active') return;
    if (!t || typeof t !== 'object') return;
    const cls = CLASSES[p.classId];
    const deny = (r: string) => this.hooks.deny(pid, r);
    let action: Omit<PlayerAction, 'startedAt'> | null = null;

    switch (t.kind) {
      case 'loot': {
        const l = this.loot.get(Number(t.id));
        if (!l) return deny('That loot is gone.');
        if (dist(p.x, p.y, l.x, l.y) > INTERACT_RANGE + 8) return deny('Too far away.');
        const def = LOOT[l.type];
        if (p.weight + def.weight > cls.capacity) return deny(`Bag full – ${def.name} needs ${def.weight} space. Extract to bank your loot.`);
        action = { kind: 'collect', target: t, label: def.name, duration: (def.collectSeconds * 1000) / (p.classId === 'gravitide' && p.abilityActiveUntil > now ? GRAVITY_COLLECT_MULT : 1), ax: l.x, ay: l.y, range: INTERACT_RANGE + 12, willFail: false };
        break;
      }
      case 'door': {
        const d = this.bank.doors[Number(t.id)];
        if (!d) return;
        if (this.doorEffective[d.id]) return deny('Already open.');
        if (dist(p.x, p.y, d.ax, d.ay) > DOOR_INTERACT_RANGE + (d.kind === 'vault' ? 16 : 0)) return deny('Too far away.');
        const vault = d.kind === 'vault';
        let kind: 'hack' | 'force';
        let secs: number;
        let willFail = false;
        if (p.classId === 'monsoon') {
          kind = 'hack';
          secs = (vault ? VAULT_HACK_SECONDS : DOOR_HACK_SECONDS) / cls.hackSpeed;
        } else if (p.classId === 'kilnheart' || vault) {
          kind = 'force';
          secs = (vault ? VAULT_FORCE_SECONDS : DOOR_FORCE_SECONDS) / cls.forceSpeed;
        } else {
          kind = 'hack';
          secs = DOOR_HACK_SECONDS;
          willFail = this.rand() < HACK_FAIL_CHANCE;
        }
        action = { kind, target: t, label: `${kind === 'hack' ? 'Hacking' : 'Forcing'} ${d.name}`, duration: secs * 1000, ax: d.ax, ay: d.ay, range: DOOR_INTERACT_RANGE + 24, willFail };
        break;
      }
      case 'camera': {
        const c = this.cameras[Number(t.id)];
        if (!c) return;
        if (p.classId !== 'monsoon') return deny('Only Monsoon can disable cameras directly. Try an EMP or the security console.');
        if (c.disabledUntil > now) return deny('Camera already offline.');
        const def = this.bank.cameras[c.id];
        if (dist(p.x, p.y, def.x, def.y) > CAMERA_INTERACT_RANGE) return deny('Too far away.');
        action = { kind: 'camera', target: t, label: 'Disabling camera', duration: CAMERA_HACK_SECONDS * 1000, ax: def.x, ay: def.y, range: CAMERA_INTERACT_RANGE + 12, willFail: false };
        break;
      }
      case 'console': {
        if (dist(p.x, p.y, this.bank.console.x, this.bank.console.y) > CONSOLE_RANGE) return deny('Too far away.');
        const expert = p.classId === 'monsoon';
        action = {
          kind: 'console',
          target: t,
          label: 'Hacking security console',
          duration: (expert ? CONSOLE_HACK_SECONDS / 2 : CONSOLE_HACK_SECONDS) * 1000,
          ax: this.bank.console.x,
          ay: this.bank.console.y,
          range: CONSOLE_RANGE + 16,
          willFail: !expert && this.rand() < HACK_FAIL_CHANCE,
        };
        break;
      }
      case 'crate': {
        const c = this.crates[Number(t.id)];
        if (!c) return;
        if (c.availableAt > now) return deny('Crate is empty – restocking.');
        if (p.gadgets.length >= MAX_GADGETS) return deny(`You can only carry ${MAX_GADGETS} gadgets.`);
        if (dist(p.x, p.y, c.x, c.y) > INTERACT_RANGE + 8) return deny('Too far away.');
        action = { kind: 'crate', target: t, label: 'Opening gadget crate', duration: 500, ax: c.x, ay: c.y, range: INTERACT_RANGE + 12, willFail: false };
        break;
      }
      case 'extract': {
        const z = this.bank.extractions[Number(t.id)];
        if (!z) return;
        if (!inExtraction(z, p.x, p.y)) return deny('Step inside the extraction zone.');
        action = { kind: 'extract', target: t, label: `Escaping via ${z.name}`, duration: EXTRACT_SECONDS * 1000, ax: p.x, ay: p.y, range: 9999, willFail: false };
        break;
      }
      default:
        return;
    }
    p.action = { ...action, startedAt: now };
  }

  handleAbility(pid: string, now: number) {
    const p = this.players.get(pid);
    if (!p || !this.isPlaying() || p.status !== 'active') return;
    if (now < p.abilityReadyAt) return this.hooks.deny(pid, 'Ability recharging.');
    const cls = CLASSES[p.classId];
    const meltTarget = p.classId === 'kilnheart' ? this.nearestLockedDoor(p.x, p.y, MELTDOWN_RADIUS) : null;
    if (p.classId === 'kilnheart' && !meltTarget) return this.hooks.deny(pid, 'No closed security door in range.');
    const path = p.classId === 'tiltstrike' ? this.firePinball(p, now + cls.ability.duration * 1000) : undefined;
    p.abilityActiveUntil = now + cls.ability.duration * 1000;
    p.abilityReadyAt = now + cls.ability.cooldown * 1000;
    this.emit({ type: 'ability', playerId: p.id, classId: p.classId, x: Math.round(p.x), y: Math.round(p.y), path });
    if (meltTarget) {
      this.openDoor(p, meltTarget, true);
    } else if (p.classId === 'monsoon') {
      p.devicesDisabled += this.disableElectronics(p.x, p.y, DOWNPOUR_RADIUS, p.abilityActiveUntil, p);
      for (const g of this.guards) if (dist(g.x, g.y, p.x, p.y) <= DOWNPOUR_PUSH_RADIUS) g.pushFrom(p.x, p.y, DOWNPOUR_PUSH, this.doorState);
    } else if (p.classId === 'clockburst') {
      this.blink(p);
    } else if (p.classId === 'rosebriar') {
      for (const g of this.guards) if (dist(g.x, g.y, p.x, p.y) <= SNARE_RADIUS) g.hold(p.abilityActiveUntil, 'briar');
    } else if (p.classId === 'paperwing') {
      // Fan out ahead and to both sides, never straight back at the player.
      for (const spread of [0, -2, 2]) {
        const a = p.dir + spread;
        const m = moveCircle(p.x, p.y, Math.cos(a) * FLOCK_DISTANCE, Math.sin(a) * FLOCK_DISTANCE, 6, this.doorState);
        this.placeDecoy(m.x, m.y, p.abilityActiveUntil, FLOCK_LURE_RADIUS);
      }
    } else if (p.classId === 'fogbreaker') {
      this.placeSmoke(p.x, p.y, FOG_RADIUS, p.abilityActiveUntil, now);
    }
  }

  /** Burst of speed. The first loaded rival bumped into drops something. */
  handleDash(pid: string, now: number) {
    const p = this.players.get(pid);
    if (!p || !this.isPlaying() || p.status !== 'active' || now < p.dashReadyAt) return;
    p.dashReadyAt = now + DASH_COOLDOWN * 1000;
    p.dashUntil = now + DASH_SECONDS * 1000;
    p.tackled = false;
    p.action = null;
    p.moveBudget = Math.max(p.moveBudget, this.maxSpeed(p) * DASH_SPEED * DASH_SECONDS * 1.15);
    this.emit({ type: 'dash', playerId: p.id, x: Math.round(p.x), y: Math.round(p.y), dir: p.dir });
  }

  private tackle(p: SPlayer, now: number) {
    if (p.tackled || now > p.dashUntil + 120) return;
    for (const o of this.players.values()) {
      if (o.id === p.id || o.status !== 'active' || o.stunImmuneUntil > now || this.shielded(o, now)) continue;
      if (dist(p.x, p.y, o.x, o.y) > TACKLE_RADIUS || !o.inventory.length) continue;
      p.tackled = true;
      p.stunsLanded++;
      o.status = 'stunned';
      o.statusUntil = now + 800;
      o.stunImmuneUntil = now + STUN_IMMUNITY * 1000;
      o.action = null;
      o.moving = false;
      const lost = this.dropLoot(o, 0.01); // always at least one item
      this.emit({ type: 'tackled', playerId: o.id, by: p.id, x: Math.round(o.x), y: Math.round(o.y), lostValue: lost.value });
      return;
    }
  }

  /** One try at the jail lock. Judged at the moment the player saw, within reason. */
  handlePick(pid: string, t: number, now: number) {
    const p = this.players.get(pid);
    const lock = p?.jail;
    if (!p || !lock || p.status !== 'detained' || !Number.isFinite(t)) return;
    const at = Math.min(now, Math.max(t, now - 400));
    if (at < lock.readyAt) return;
    const ok = Math.abs(jailNeedle(lock, at) - jailZone(lock)) <= JAIL_ZONE + 0.02;
    if (ok) lock.hits++;
    lock.readyAt = now + (ok ? 250 : 700);
    this.emit({ type: 'pick', playerId: p.id, ok, hits: lock.hits });
    if (lock.hits >= JAIL_PINS) p.statusUntil = now;
  }

  private surprise(kind: SurpriseKind, now: number) {
    const bank = this.bank;
    const sealed = new Set(
      bank.rooms.filter((r) => bank.doors.some((d) => d.x1 >= r.x1 && d.x2 <= r.x2 && (d.y1 === r.y1 - 1 || d.y1 === r.y2 + 1))).map((r) => r.id),
    );
    const open = bank.loot.filter((l) => !sealed.has(l.room) && l.room !== 'lobby');
    const spot = open[Math.floor(this.rand() * open.length)] ?? bank.loot[0];
    const items: LootItemNet[] = [];
    const place = (type: 'cash' | 'artifact', x: number, y: number) => {
      const item: SLoot = { id: this.nextLootId++, type, x, y, dropped: true };
      this.loot.set(item.id, item);
      items.push(this.lootNet(item));
    };
    if (kind === 'jackpot') place('artifact', spot.x, spot.y);
    else if (kind === 'cashrain')
      for (let i = 0; i < 9; i++) {
        const a = this.rand() * Math.PI * 2;
        const r = 20 + this.rand() * 90;
        const at = moveCircle(spot.x, spot.y, Math.cos(a) * r, Math.sin(a) * r, 8, this.doorState);
        place('cash', at.x, at.y);
      }
    else if (kind === 'blackout') {
      this.blackoutUntil = now + SURPRISE_SECONDS.blackout * 1000;
      for (const c of this.cameras) c.disabledUntil = Math.max(c.disabledUntil, this.blackoutUntil);
      this.laserDisabledUntil = this.laserDisabledUntil.map((u) => Math.max(u, this.blackoutUntil));
    } else this.doubleUntil = now + SURPRISE_SECONDS.double * 1000;
    if (items.length) this.emit({ type: 'loot_spawned', items, reason: 'surprise' });
    this.emit({ type: 'surprise', kind, x: Math.round(spot.x), y: Math.round(spot.y), place: bank.rooms.find((r) => r.id === spot.room)?.name ?? '' });
  }

  /** Step back to where this player stood a few seconds ago; anyone chasing loses them. */
  handleRewind(pid: string, now: number) {
    const p = this.players.get(pid);
    if (!p || !this.isPlaying() || p.status !== 'active') return;
    if (now < p.rewindReadyAt) return this.hooks.deny(pid, 'Rewind recharging.');
    // A door may have closed over an old position: use the oldest one that is still clear.
    const start = p.trail.findIndex((t) => !circleCollides(t.x, t.y, PLAYER_RADIUS - 1.5, this.doorState));
    const to = p.trail[start];
    if (!to || dist(to.x, to.y, p.x, p.y) < 24) return this.hooks.deny(pid, 'Nothing to rewind – you have barely moved.');
    const path = p.trail.slice(start).filter((_, i) => i % 4 === 0).map<[number, number]>((t) => [Math.round(t.x), Math.round(t.y)]).reverse();
    p.x = to.x;
    p.y = to.y;
    p.tp++;
    p.moveBudget = 0;
    p.action = null;
    p.trail = [];
    p.rewindReadyAt = now + REWIND_COOLDOWN * 1000;
    for (const g of this.guards) if (g.chasingId === p.id) g.loseTarget();
    this.emit({ type: 'rewind', playerId: p.id, path });
  }

  private nearestLockedDoor(x: number, y: number, radius: number): DoorDef | null {
    return (
      this.bank.doors
        .filter((d) => d.kind === 'security' && !this.doorEffective[d.id] && dist(d.ax, d.ay, x, y) <= radius)
        .sort((a, b) => dist(a.ax, a.ay, x, y) - dist(b.ax, b.ay, x, y))[0] ?? null
    );
  }

  /** Trace a ball that reflects off walls until it hits a guard. Returns its route for the clients to animate. */
  private firePinball(p: SPlayer, stunUntil: number): [number, number][] {
    const step = 5;
    const radius = 5;
    let { x, y } = p;
    let vx = Math.cos(p.dir) * step;
    let vy = Math.sin(p.dir) * step;
    let bounces = 0;
    const path: [number, number][] = [[Math.round(x), Math.round(y)]];
    for (let travelled = 0; travelled < PINBALL_RANGE; travelled += step) {
      const hitX = circleCollides(x + vx, y, radius, this.doorState);
      const hitY = circleCollides(x, y + vy, radius, this.doorState);
      if (hitX || hitY || circleCollides(x + vx, y + vy, radius, this.doorState)) {
        path.push([Math.round(x), Math.round(y)]);
        if (++bounces > PINBALL_BOUNCES) return path;
        // An outside corner blocks neither axis alone: send the ball straight back.
        if (hitX || !hitY) vx = -vx;
        if (hitY || !hitX) vy = -vy;
        continue;
      }
      x += vx;
      y += vy;
      const guard = this.guards.find((g) => dist(g.x, g.y, x, y) < GUARD_RADIUS + radius + 4);
      if (guard) {
        guard.hold(stunUntil, 'stun');
        break;
      }
    }
    path.push([Math.round(x), Math.round(y)]);
    return path;
  }

  /** Open a door for good (until security relocks it), with the noise that goes with it. */
  private openDoor(p: SPlayer, d: DoorDef, forced: boolean) {
    this.doorOpen[d.id] = true;
    this.doorEffective[d.id] = true;
    if (d.kind === 'vault') this.addAlarm(forced ? ALARM.vaultForced : ALARM.vaultHacked);
    else if (forced) this.addAlarm(ALARM.doorForced);
    else p.devicesDisabled++;
    if (forced) for (const g of this.nearestGuards(d.ax, d.ay, d.kind === 'vault' ? 2 : 1, 900)) g.investigate({ x: d.ax, y: d.ay + 40 });
    this.emit({ type: 'door', doorId: d.id, open: true, by: p.id, forced });
  }

  /** Short-range jump. Sweeps like normal movement so it can never pass through walls or doors. */
  private blink(p: SPlayer) {
    const m = moveCircle(p.x, p.y, Math.cos(p.dir) * BLINK_DISTANCE, Math.sin(p.dir) * BLINK_DISTANCE, PLAYER_RADIUS, this.doorState);
    p.x = m.x;
    p.y = m.y;
    p.tp++;
    p.moveBudget = 0;
  }

  private placeSmoke(x: number, y: number, r: number, until: number, now: number) {
    this.smokes.push({ id: this.nextFxId++, x, y, r, until });
    for (const g of this.guards) {
      const target = g.chasingId ? this.players.get(g.chasingId) : null;
      if (target && this.smokeAt(target.x, target.y, now)) g.loseTarget();
    }
  }

  private placeDecoy(x: number, y: number, until: number, lureRadius: number) {
    this.decoys.push({ id: this.nextFxId++, x, y, until });
    for (const g of this.guards) if (g.state !== 'chase' && dist(g.x, g.y, x, y) < lureRadius) g.investigate({ x, y });
  }

  handleGadget(pid: string, slot: number, now: number) {
    const p = this.players.get(pid);
    if (!p || !this.isPlaying() || p.status !== 'active') return;
    if (!Number.isInteger(slot) || slot < 0 || slot >= p.gadgets.length) return;
    if (now < p.gadgetReadyAt) return;
    const type = p.gadgets[slot];
    const def = GADGETS[type];
    const until = now + def.duration * 1000;
    let ex = p.x;
    let ey = p.y;
    if (type === 'stun') {
      if (now < p.stunReadyAt) return this.hooks.deny(pid, `Stun gadget recharging (${Math.ceil((p.stunReadyAt - now) / 1000)}s).`);
      let target: SPlayer | null = null;
      let bd = Infinity;
      for (const o of this.players.values()) {
        if (o.id === p.id || o.status !== 'active') continue;
        const d = dist(p.x, p.y, o.x, o.y);
        if (d <= def.radius && d < bd && lineOfSight(p.x, p.y, o.x, o.y, this.doorState)) {
          bd = d;
          target = o;
        }
      }
      if (!target) return this.hooks.deny(pid, 'No rival in stun range.');
      if (target.stunImmuneUntil > now || this.shielded(target, now)) return this.hooks.deny(pid, `${target.name} is immune right now.`);
      p.stunReadyAt = now + STUN_COOLDOWN * 1000;
      p.stunsLanded++;
      target.status = 'stunned';
      target.statusUntil = until;
      target.stunImmuneUntil = until + STUN_IMMUNITY * 1000;
      target.action = null;
      target.moving = false;
      const lost = this.dropLoot(target, STUN_DROP_FRACTION);
      this.emit({ type: 'stunned', playerId: target.id, by: p.id, x: Math.round(target.x), y: Math.round(target.y), fromX: Math.round(p.x), fromY: Math.round(p.y), lostValue: lost.value });
      ex = target.x;
      ey = target.y;
    } else if (type === 'smoke') {
      this.placeSmoke(p.x, p.y, def.radius, until, now);
    } else if (type === 'decoy') {
      const m = moveCircle(p.x, p.y, Math.cos(p.dir) * 90, Math.sin(p.dir) * 90, 6, this.doorState);
      ex = m.x;
      ey = m.y;
      this.placeDecoy(ex, ey, until, def.radius);
    } else if (type === 'emp') {
      p.devicesDisabled += this.disableElectronics(p.x, p.y, def.radius, until, p);
    }
    p.gadgets.splice(slot, 1);
    p.gadgetReadyAt = now + GADGET_USE_COOLDOWN * 1000;
    this.emit({ type: 'gadget', playerId: p.id, gadget: type, x: Math.round(ex), y: Math.round(ey) });
  }

  /** Cameras, lasers and electronic doors within radius go offline until `until`. Returns device count. */
  private disableElectronics(x: number, y: number, radius: number, until: number, by: SPlayer): number {
    let n = 0;
    const cams: number[] = [];
    for (const c of this.cameras) {
      const def = this.bank.cameras[c.id];
      if (dist(def.x, def.y, x, y) <= radius) {
        if (c.disabledUntil < until) {
          c.disabledUntil = until;
          n++;
          cams.push(c.id);
        }
      }
    }
    if (cams.length) this.emit({ type: 'cameras_disabled', cameraIds: cams, by: by.id });
    this.bank.lasers.forEach((l, i) => {
      if (pointSegmentDistance(x, y, l.x1, l.y1, l.x2, l.y2) <= radius && this.laserDisabledUntil[i] < until) {
        this.laserDisabledUntil[i] = until;
        n++;
      }
    });
    for (const d of this.bank.doors) {
      if (d.kind !== 'security') continue;
      if (dist(d.ax, d.ay, x, y) <= radius && !this.doorOpen[d.id] && this.doorTempUntil[d.id] < until) {
        this.doorTempUntil[d.id] = until;
        n++;
      }
    }
    return n;
  }

  setConnected(pid: string, connected: boolean, now: number) {
    const p = this.players.get(pid);
    if (!p || p.status === 'left') return;
    if (p.connected === connected) return;
    p.connected = connected;
    p.disconnectedAt = connected ? 0 : now;
    if (!connected) {
      p.action = null;
      p.moving = false;
    }
    this.emit({ type: 'player_connection', playerId: pid, connected });
  }

  removePlayer(pid: string) {
    const p = this.players.get(pid);
    if (!p || p.status === 'left') return;
    if (p.status !== 'extracted') this.dropLoot(p, 1);
    p.status = 'left';
    p.action = null;
    p.connected = false;
    this.emit({ type: 'player_left', playerId: pid });
  }

  // ── Simulation ────────────────────────────────────────────
  update(now: number) {
    if (this.ended) return;
    const dt = Math.min(0.25, Math.max(0, (now - this.lastUpdate) / 1000));
    this.lastUpdate = now;

    this.updatePhase(now);
    if (this.ended) return;
    if (this.isPlaying()) {
      while (this.surprises.length && now >= this.surprises[0].at) this.surprise(this.surprises.shift()!.kind, now);
      for (const b of this.bots) b.update(now);
      for (const p of this.players.values()) if (p.status === 'active') this.tackle(p, now);
      this.updatePlayers(now);
      this.updateDoors(now);
      this.updateCameras(dt, now);
      this.updateLasers(now);
      this.updateGuards(dt, now);
      this.updateWorld(now);
      this.updateAlarm(dt);
      this.checkEnd(now);
    }
    this.flush(now);
  }

  private updatePhase(now: number) {
    let phase: Phase;
    const rem = this.remaining(now);
    if (now < this.heistStart) phase = 'prep';
    else if (rem <= 0) phase = 'ended';
    else if (rem <= FINAL_ESCAPE_SECONDS) phase = 'final';
    else if (rem <= this.duration / 2) phase = 'escalation';
    else phase = 'heist';
    if (phase === this.phase) return;
    // Escalation is applied once even if we jump straight to the final phase.
    if ((phase === 'escalation' || phase === 'final') && !this.escalated) this.escalate();
    this.phase = phase;
    this.emit({ type: 'phase', phase });
    if (phase === 'ended') this.finish(now);
  }

  private escalate() {
    this.escalated = true;
    this.alarm = Math.max(this.alarm, ALARM.escalationFloor);
    // Security relocks every door – high-value rooms become harder to reach.
    this.bank.doors.forEach((d) => {
      this.doorOpen[d.id] = false;
    });
    const items: LootItemNet[] = [];
    for (const s of this.bank.escalationLoot) {
      const l = this.spawnFrom(s);
      if (l) items.push(this.lootNet(l));
    }
    if (items.length) this.emit({ type: 'loot_spawned', items, reason: 'escalation' });
    this.reinforce(1);
  }

  private reinforce(index: number) {
    const route = this.bank.reinforcementRoutes[index];
    if (!route) return;
    const g = new Guard(route.points, 0, true);
    this.guards.push(g);
    this.emit({ type: 'reinforcements', count: 1 });
  }

  private updatePlayers(now: number) {
    for (const p of this.players.values()) {
      // Being caught wipes the trail, so rewinding can never undo an arrest.
      if (p.status !== 'active') p.trail = [];
      else {
        p.trail.push({ x: p.x, y: p.y, at: now });
        while (p.trail[0].at < now - REWIND_SECONDS * 1000) p.trail.shift();
      }
      // Status timers.
      if (p.status === 'stunned' && now >= p.statusUntil) p.status = 'active';
      if (p.status === 'detained' && now >= p.statusUntil) {
        const sp = this.bank.playerSpawns[Math.floor(this.rand() * this.bank.playerSpawns.length)];
        p.x = sp.x;
        p.y = sp.y;
        p.tp++;
        p.status = 'active';
        p.jail = null;
        p.stunImmuneUntil = now + 3000;
        this.emit({ type: 'released', playerId: p.id });
      }
      if (p.status === 'active' && !p.connected && now - p.lastMoveAt > 400) p.moving = false;
      if (p.status === 'active' && now - p.lastMoveAt > 300) p.moving = false;

      const a = p.action;
      if (!a) continue;
      if (p.status !== 'active') {
        p.action = null;
        continue;
      }
      if (a.kind !== 'extract' && dist(p.x, p.y, a.ax, a.ay) > a.range) {
        p.action = null;
        continue;
      }
      if (!this.actionStillValid(p, a, now)) {
        p.action = null;
        continue;
      }
      if (now - a.startedAt >= a.duration) {
        p.action = null;
        this.completeAction(p, a, now);
      }
    }
  }

  private actionStillValid(p: SPlayer, a: PlayerAction, now: number): boolean {
    const t = a.target;
    switch (t.kind) {
      case 'loot': {
        const l = this.loot.get(t.id);
        return !!l && p.weight + LOOT[l.type].weight <= CLASSES[p.classId].capacity;
      }
      case 'door':
        return !this.doorEffective[t.id];
      case 'camera':
        return this.cameras[t.id].disabledUntil <= now;
      case 'crate':
        return this.crates[t.id].availableAt <= now && p.gadgets.length < MAX_GADGETS;
      case 'extract':
        return inExtraction(this.bank.extractions[t.id], p.x, p.y);
      default:
        return true;
    }
  }

  private completeAction(p: SPlayer, a: PlayerAction, now: number) {
    const t = a.target;
    switch (t.kind) {
      case 'loot': {
        const l = this.loot.get(t.id)!;
        this.loot.delete(l.id);
        p.inventory.push({ id: l.id, type: l.type });
        p.weight += LOOT[l.type].weight;
        const worth = LOOT[l.type].value;
        p.streak = now < p.streakUntil ? p.streak + 1 : 1;
        p.streakUntil = now + STREAK_SECONDS * 1000;
        const bonus = Math.round(worth * (Math.min(STREAK_MAX, (p.streak - 1) * STREAK_STEP) + (this.doubleUntil > now ? 1 : 0)));
        p.bonus += bonus;
        p.collected += worth + bonus;
        p.itemsCollected++;
        this.emit({ type: 'loot_taken', lootId: l.id, by: p.id, lootType: l.type, value: worth, bonus, streak: p.streak });
        break;
      }
      case 'door': {
        const d = this.bank.doors[t.id];
        if (a.willFail) {
          this.addAlarm(ALARM.hackFail);
          this.emit({ type: 'hack_fail', playerId: p.id, x: Math.round(d.ax), y: Math.round(d.ay) });
          for (const g of this.nearestGuards(d.ax, d.ay, 1, 700)) g.investigate({ x: p.x, y: p.y });
          return;
        }
        this.openDoor(p, d, a.kind === 'force');
        break;
      }
      case 'camera': {
        this.cameras[t.id].disabledUntil = now + CAMERA_DISABLE_SECONDS * 1000;
        p.devicesDisabled++;
        this.emit({ type: 'cameras_disabled', cameraIds: [t.id], by: p.id });
        break;
      }
      case 'console': {
        if (a.willFail) {
          this.addAlarm(ALARM.consoleFail);
          this.emit({ type: 'hack_fail', playerId: p.id, x: Math.round(a.ax), y: Math.round(a.ay) });
          for (const g of this.nearestGuards(a.ax, a.ay, 2, 900)) g.investigate({ x: p.x, y: p.y });
          return;
        }
        const until = now + CONSOLE_DISABLE_SECONDS * 1000;
        for (const c of this.cameras) c.disabledUntil = Math.max(c.disabledUntil, until);
        p.devicesDisabled += 3;
        this.emit({ type: 'cameras_disabled', cameraIds: this.cameras.map((c) => c.id), by: p.id });
        break;
      }
      case 'crate': {
        const c = this.crates[t.id];
        c.availableAt = now + GADGET_CRATE_RESPAWN * 1000;
        const gadget = GADGET_TYPES[Math.floor(this.rand() * GADGET_TYPES.length)];
        p.gadgets.push(gadget);
        this.emit({ type: 'crate', crateId: c.id, playerId: p.id, gadget });
        break;
      }
      case 'extract': {
        const z = this.bank.extractions[t.id];
        const value = p.inventory.reduce((s, i) => s + LOOT[i.type].value, 0) + p.bonus;
        p.bonus = 0;
        p.secured += value;
        p.inventory = [];
        p.weight = 0;
        p.status = 'extracted';
        p.extractedAt = this.elapsed(now);
        p.extractionZone = z.name;
        p.moving = false;
        for (const g of this.guards) if (g.chasingId === p.id) g.loseTarget();
        this.emit({ type: 'extracted', playerId: p.id, value, zone: z.name });
        break;
      }
    }
  }

  private updateCameras(dt: number, now: number) {
    const level = alarmLevel(this.alarm);
    const sweepMult = 1 + 0.15 * level + (this.escalated ? 0.2 : 0);
    const seenBy = new Map<string, number>();
    for (const c of this.cameras) {
      const def = this.bank.cameras[c.id];
      c.alert = false;
      if (c.disabledUntil > now) continue;
      c.phase += dt * def.speed * sweepMult * 2;
      c.angle = def.base + Math.sin(c.phase) * def.sweep;
      for (const p of this.players.values()) {
        if (p.status !== 'active' || this.isHidden(p, now)) continue;
        if (!inCone(def.x, def.y, c.angle, CAMERA_FOV, CAMERA_RANGE, p.x, p.y)) continue;
        if (!lineOfSight(def.x, def.y, p.x, p.y, this.doorState)) continue;
        c.alert = true;
        if (!seenBy.has(p.id)) seenBy.set(p.id, c.id);
      }
    }
    for (const p of this.players.values()) {
      if (p.status !== 'active') {
        p.exposure = 0;
        continue;
      }
      if (seenBy.has(p.id) && now >= p.cameraCooldownUntil) {
        const rate = (0.95 + 0.3 * level) * CLASSES[p.classId].detectionMult;
        p.exposure += rate * dt;
        if (p.exposure >= 1) {
          p.exposure = 0;
          p.cameraCooldownUntil = now + 3500;
          this.addAlarm(ALARM.cameraDetect);
          this.markDetected(p, 'camera');
          for (const g of this.nearestGuards(p.x, p.y, 2, 800)) g.investigate({ x: p.x, y: p.y });
        }
      } else {
        p.exposure = Math.max(0, p.exposure - dt * 0.5);
      }
    }
  }

  private laserActive(i: number, now: number) {
    return this.laserDisabledUntil[i] <= now && laserActiveAt(this.bank.lasers[i], this.elapsed(now), this.escalated);
  }

  private updateLasers(now: number) {
    this.bank.lasers.forEach((l, i) => {
      if (!this.laserActive(i, now)) return;
      for (const p of this.players.values()) {
        if (p.status !== 'active' || now < p.laserCooldownUntil) continue;
        if (pointSegmentDistance(p.x, p.y, l.x1, l.y1, l.x2, l.y2) > PLAYER_RADIUS) continue;
        p.laserCooldownUntil = now + 2500;
        this.addAlarm(ALARM.laserTrip);
        this.markDetected(p, 'laser');
        this.emit({ type: 'laser_trip', playerId: p.id, laserId: l.id, x: Math.round(p.x), y: Math.round(p.y) });
        for (const g of this.nearestGuards(p.x, p.y, 2, 1200)) g.investigate({ x: p.x, y: p.y });
      }
    });
  }

  private updateGuards(dt: number, now: number) {
    const players = [...this.players.values()];
    const ctx: GuardContext = {
      now,
      doors: this.doorState,
      alarmLevel: alarmLevel(this.alarm),
      speedMult: DIFFICULTY_SPEED[this.difficulty],
      sightMult: this.blackoutUntil > now ? BLACKOUT_SIGHT : 1,
      players,
      isHidden: (p) => this.isHidden(p, now),
      onSpotted: (_g, p) => {
        this.addAlarm(ALARM.guardSpotted);
        this.markDetected(p, 'guard');
      },
      onCatch: (_g, p) => this.arrest(p, now),
    };
    for (const g of this.guards) g.update(dt, ctx);
  }

  private arrest(p: SPlayer, now: number) {
    if (p.status !== 'active' || this.shielded(p, now)) return;
    p.status = 'detained';
    p.statusUntil = now + (p.bot ? BOT_DETENTION_SECONDS : DETENTION_SECONDS) * 1000;
    p.jail = p.bot ? null : { since: now, hits: 0, readyAt: now + 700 };
    p.streak = 0;
    p.streakUntil = 0;
    p.action = null;
    p.moving = false;
    p.timesCaught++;
    this.addAlarm(ALARM.arrest);
    const lost = this.dropLoot(p, ARREST_DROP_FRACTION);
    this.emit({ type: 'arrested', playerId: p.id, x: Math.round(p.x), y: Math.round(p.y), lostValue: lost.value });
    for (const g of this.guards) if (g.chasingId === p.id) g.loseTarget();
  }

  private updateWorld(now: number) {
    this.smokes = this.smokes.filter((s) => s.until > now);
    this.decoys = this.decoys.filter((d) => d.until > now);
  }

  private updateAlarm(dt: number) {
    const floor = this.escalated ? ALARM.escalationFloor : 0;
    this.alarm = Math.max(floor, this.alarm - ALARM.decayPerSecond * dt);
    const level = alarmLevel(this.alarm);
    if (level !== this.lastAlarmLevel) {
      this.emit({ type: 'alarm_level', level, alarm: Math.round(this.alarm) });
      if (level === 3 && !this.lockdownReinforced) {
        this.lockdownReinforced = true;
        this.reinforce(0);
      }
      this.lastAlarmLevel = level;
    }
  }

  private checkEnd(now: number) {
    // Disconnected players still count until their reconnection grace period expires (status 'left').
    const stillIn = [...this.players.values()].some((p) => p.status !== 'extracted' && p.status !== 'left');
    if (!stillIn) this.finish(now);
  }

  private finish(now: number) {
    if (this.ended) return;
    this.ended = true;
    this.phase = 'ended';
    this.flush(now);
    this.results = computeResults(this.id, [...this.players.values()], this.duration, now);
    this.hooks.end(this.results);
  }

  getResults() {
    return this.results;
  }

  // ── Networking ────────────────────────────────────────────
  private snapshot(now: number): Snapshot {
    const players: PlayerNet[] = [...this.players.values()].map((p) => ({
      id: p.id,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      dir: Math.round(p.dir * 100) / 100,
      moving: p.moving,
      status: p.status,
      dashing: p.dashUntil > now,
      shielded: this.shielded(p, now),
      connected: p.connected,
      action: p.action ? { kind: p.action.kind, progress: Math.min(1, (now - p.action.startedAt) / p.action.duration) } : null,
      carried: p.inventory.length,
      secured: p.secured,
    }));
    const cameras: CameraNet[] = this.cameras.map((c) => ({
      id: c.id,
      angle: Math.round(c.angle * 100) / 100,
      disabled: c.disabledUntil > now,
      alert: c.alert,
    }));
    return {
      t: now,
      phase: this.phase,
      remaining: this.phase === 'prep' ? Math.max(0, (this.heistStart - now) / 1000) : this.remaining(now),
      alarm: Math.round(this.alarm * 10) / 10,
      players,
      guards: this.guards.map((g) => g.toNet()),
      cameras,
      lasers: this.bank.lasers.map((_, i) => this.isPlaying() && this.laserActive(i, now)),
      doors: [...this.doorEffective],
      crates: this.crates.map((c) => c.availableAt <= now),
      smokes: this.smokes.map((s) => ({ id: s.id, x: Math.round(s.x), y: Math.round(s.y), r: s.r, until: s.until })),
      decoys: this.decoys.map((d) => ({ id: d.id, x: Math.round(d.x), y: Math.round(d.y), until: d.until })),
      blackout: this.blackoutUntil > now,
      double: this.doubleUntil > now,
    };
  }

  selfState(p: SPlayer, now: number): SelfState {
    const cls = CLASSES[p.classId];
    return {
      tp: p.tp,
      x: p.x,
      y: p.y,
      status: p.status,
      inventory: p.inventory,
      weight: p.weight,
      capacity: cls.capacity,
      carriedValue: p.inventory.reduce((s, i) => s + LOOT[i.type].value, 0) + p.bonus,
      secured: p.secured,
      gadgets: p.gadgets,
      abilityReadyAt: p.abilityReadyAt,
      abilityActiveUntil: p.abilityActiveUntil,
      rewindReadyAt: p.rewindReadyAt,
      stunReadyAt: p.stunReadyAt,
      gadgetReadyAt: p.gadgetReadyAt,
      statusUntil: p.statusUntil,
      action: p.action
        ? { kind: p.action.kind, label: p.action.label, progress: Math.min(1, (now - p.action.startedAt) / p.action.duration), total: p.action.duration / 1000 }
        : null,
      speed: this.maxSpeed(p),
      dashReadyAt: p.dashReadyAt,
      bonus: p.bonus,
      streak: p.streakUntil > now ? p.streak : 0,
      streakUntil: p.streakUntil,
      jail: p.jail,
      everDetected: p.everDetected,
    };
  }

  private flush(now: number) {
    if (this.pending.length) {
      const evts = this.pending;
      this.pending = [];
      this.hooks.events(evts);
    }
    this.hooks.snapshot(this.snapshot(now));
    for (const p of this.players.values()) if (p.connected && !p.bot && p.status !== 'left') this.hooks.self(p.id, this.selfState(p, now));
  }

  getInit(pid: string, now: number): MatchInit | null {
    const p = this.players.get(pid);
    if (!p) return null;
    return {
      matchId: this.id,
      bank: this.bank.id,
      you: pid,
      serverNow: now,
      prepEndsAt: this.heistStart,
      endsAt: this.endsAt,
      duration: this.duration,
      difficulty: this.difficulty,
      players: [...this.players.values()].map((o) => ({ id: o.id, name: o.name, avatar: o.avatar, classId: o.classId, color: o.color })),
      loot: [...this.loot.values()].map((l) => this.lootNet(l)),
      snapshot: this.snapshot(now),
      self: this.selfState(p, now),
    };
  }

  /** Test/diagnostic helpers. */
  debugLoot() {
    return [...this.loot.values()];
  }
  debugGuards() {
    return this.guards;
  }
  debugSetDoor(id: number, open: boolean) {
    this.doorOpen[id] = open;
    this.doorEffective[id] = open;
  }
}
