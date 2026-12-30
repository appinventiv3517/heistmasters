// Guard NPC brain: patrol → investigate → chase → return.
// Deliberately readable and predictable so players can learn and outsmart it.
import {
  angleDiff,
  CLASSES,
  dist,
  GUARD,
  GUARD_RADIUS,
  inCone,
  lerpAngle,
  lineOfSight,
  moveCircle,
  pathBlocked,
  TILE,
  type DoorState,
  type GuardHold,
  type GuardNet,
  type GuardState,
  type Vec,
} from '@heist/shared';
import { findPath } from './pathfinding';
import type { SPlayer } from '../game/types';

export interface GuardContext {
  now: number;
  doors: DoorState;
  alarmLevel: number;
  speedMult: number;
  sightMult: number;
  players: SPlayer[];
  isHidden(p: SPlayer): boolean;
  onSpotted(g: Guard, p: SPlayer): void;
  onCatch(g: Guard, p: SPlayer): void;
}

let nextGuardId = 0;

export class Guard {
  readonly id: number;
  x: number;
  y: number;
  dir = 0;
  state: GuardState = 'patrol';
  alert = 0;
  route: Vec[];
  private wp = 0;
  private path: Vec[] = [];
  private pathAt = 0;
  private targetId: string | null = null;
  private lastSeen: Vec | null = null;
  private lostFor = 0;
  private lookTimer = 0;
  private lookBase = 0;
  private waitTimer = 0;
  private investigatePoint: Vec | null = null;
  private stuckTimer = 0;
  private lastProgress: Vec;
  private heldUntil = 0;
  private held: GuardHold | null = null;

  constructor(route: [number, number][], startIndex = 0, private police = false) {
    this.id = nextGuardId++;
    this.route = route.map(([tx, ty]) => ({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE }));
    const start = this.route[startIndex % this.route.length];
    this.x = start.x;
    this.y = start.y;
    this.wp = (startIndex + 1) % this.route.length;
    this.lastProgress = { x: this.x, y: this.y };
  }

  get chasingId() {
    return this.state === 'chase' ? this.targetId : null;
  }

  isHeld(now: number) {
    return this.held !== null && now < this.heldUntil;
  }

  toNet(): GuardNet {
    return {
      id: this.id,
      x: Math.round(this.x * 10) / 10,
      y: Math.round(this.y * 10) / 10,
      dir: Math.round(this.dir * 100) / 100,
      state: this.state,
      alert: Math.round(this.alert * 100) / 100,
      police: this.police || undefined,
      held: this.held ?? undefined,
    };
  }

  /** Send the guard to look at something (decoy, camera alert, noise). Ignored while chasing. */
  investigate(p: Vec, force = false) {
    if (this.state === 'chase' && !force) return;
    this.state = 'investigate';
    this.investigatePoint = { x: p.x, y: p.y };
    this.path = [];
    this.pathAt = 0;
    this.lookTimer = 0;
    this.targetId = null;
  }

  /** Hold the guard in place: no movement, sight or arrests until the given time. */
  hold(until: number, how: GuardHold) {
    this.heldUntil = Math.max(this.heldUntil, until);
    this.held = how;
    this.loseTarget();
  }

  /** Shove the guard away from a point, sliding along walls, and break off any chase. */
  pushFrom(x: number, y: number, distance: number, doors: DoorState) {
    const a = Math.atan2(this.y - y, this.x - x);
    const m = moveCircle(this.x, this.y, Math.cos(a) * distance, Math.sin(a) * distance, GUARD_RADIUS, doors);
    this.x = m.x;
    this.y = m.y;
    this.path = [];
    this.alert = 0;
    this.loseTarget();
  }

  loseTarget() {
    if (this.state !== 'chase') return;
    this.investigate(this.lastSeen ?? { x: this.x, y: this.y }, true);
  }

  private visionRange(ctx: GuardContext) {
    return GUARD.visionRange * (1 + 0.08 * ctx.alarmLevel) * ctx.sightMult;
  }

  private canSee(p: SPlayer, ctx: GuardContext, chasing: boolean): boolean {
    if (p.status !== 'active' || ctx.isHidden(p)) return false;
    const d = dist(this.x, this.y, p.x, p.y);
    const range = this.visionRange(ctx) * (chasing ? 1.35 : 1);
    if (d > range) return false;
    const noise = CLASSES[p.classId].noiseRadius * (p.moving ? 1 : 0.6);
    const fov = chasing ? Math.PI * 1.4 : GUARD.visionFov;
    if (d > noise && !inCone(this.x, this.y, this.dir, fov, range, p.x, p.y)) return false;
    return lineOfSight(this.x, this.y, p.x, p.y, ctx.doors);
  }

  update(dt: number, ctx: GuardContext) {
    if (ctx.now >= this.heldUntil) this.held = null;
    if (this.held) return;
    const level = ctx.alarmLevel;
    if (this.state === 'chase') {
      this.updateChase(dt, ctx);
      return;
    }

    // Look for players.
    let best: SPlayer | null = null;
    let bestD = Infinity;
    for (const p of ctx.players) {
      if (!this.canSee(p, ctx, false)) continue;
      const d = dist(this.x, this.y, p.x, p.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      const range = this.visionRange(ctx);
      const proximity = 1 + (1 - Math.min(1, bestD / range)) * 1.6;
      const rate = (0.95 + 0.35 * level) * CLASSES[best.classId].detectionMult * proximity;
      this.alert = Math.min(1, this.alert + rate * dt);
      this.dir = lerpAngle(this.dir, Math.atan2(best.y - this.y, best.x - this.x), Math.min(1, dt * 6));
      this.lastSeen = { x: best.x, y: best.y };
      if (this.alert >= GUARD.suspicionToChase || bestD < GUARD.catchRadius * 1.6) {
        this.startChase(best, ctx);
        return;
      }
      if (this.alert > 0.3 && this.state !== 'investigate') {
        this.investigatePoint = { x: best.x, y: best.y };
        this.state = 'investigate';
        this.path = [];
        this.lookTimer = 0;
      }
      if (this.state === 'investigate') this.investigatePoint = { x: best.x, y: best.y };
      // While actively watching someone, guards stand still and stare.
      if (this.alert > 0.15) return;
    } else {
      this.alert = Math.max(0, this.alert - dt * 0.3);
    }

    if (this.state === 'patrol') this.updatePatrol(dt, ctx);
    else if (this.state === 'investigate') this.updateInvestigate(dt, ctx);
    else if (this.state === 'return') this.updateReturn(dt, ctx);
  }

  private startChase(p: SPlayer, ctx: GuardContext) {
    const wasChasing = this.state === 'chase';
    this.state = 'chase';
    this.targetId = p.id;
    this.alert = 1;
    this.lostFor = 0;
    this.lastSeen = { x: p.x, y: p.y };
    this.path = [];
    this.pathAt = 0;
    if (!wasChasing) ctx.onSpotted(this, p);
  }

  private updateChase(dt: number, ctx: GuardContext) {
    const target = ctx.players.find((p) => p.id === this.targetId);
    if (!target || target.status === 'extracted' || target.status === 'left' || target.status === 'detained') {
      this.investigate(this.lastSeen ?? { x: this.x, y: this.y }, true);
      return;
    }
    const visible = this.canSee(target, ctx, true);
    if (visible) {
      this.lastSeen = { x: target.x, y: target.y };
      this.lostFor = 0;
    } else {
      this.lostFor += dt;
      if (this.lostFor > GUARD.loseSightSeconds || (ctx.isHidden(target) && this.lostFor > 0.5)) {
        this.investigate(this.lastSeen ?? { x: target.x, y: target.y }, true);
        return;
      }
    }
    const goal = this.lastSeen!;
    const speed = GUARD.chaseSpeed * ctx.speedMult * (1 + 0.07 * ctx.alarmLevel);
    this.moveToward(goal, speed, dt, ctx, 0.35);

    if (visible && target.status === 'active' && dist(this.x, this.y, target.x, target.y) < GUARD.catchRadius) {
      ctx.onCatch(this, target);
      this.investigate({ x: this.x, y: this.y }, true);
      this.lookTimer = 0;
      this.alert = 0.4;
    } else if (!visible && dist(this.x, this.y, goal.x, goal.y) < 10) {
      this.investigate(goal, true);
    }
  }

  private updatePatrol(dt: number, ctx: GuardContext) {
    if (this.waitTimer > 0) {
      this.waitTimer -= dt;
      this.dir = this.lookBase + Math.sin(this.waitTimer * 2.2) * 0.9;
      return;
    }
    const target = this.route[this.wp];
    const arrived = this.moveToward(target, GUARD.patrolSpeed * ctx.speedMult * (1 + 0.06 * ctx.alarmLevel), dt, ctx, 3);
    if (arrived) {
      this.wp = (this.wp + 1) % this.route.length;
      this.waitTimer = 1.2;
      this.lookBase = this.dir;
      this.path = [];
    }
  }

  private updateInvestigate(dt: number, ctx: GuardContext) {
    const pt = this.investigatePoint ?? { x: this.x, y: this.y };
    if (this.lookTimer > 0) {
      this.lookTimer -= dt;
      this.dir = this.lookBase + Math.sin((GUARD.lookAroundSeconds - this.lookTimer) * 2.4) * 1.3;
      if (this.lookTimer <= 0) {
        this.state = 'return';
        this.path = [];
        this.alert = Math.min(this.alert, 0.2);
      }
      return;
    }
    const arrived = this.moveToward(pt, GUARD.investigateSpeed * ctx.speedMult * (1 + 0.07 * ctx.alarmLevel), dt, ctx, 1.5);
    if (arrived) {
      this.lookTimer = GUARD.lookAroundSeconds;
      this.lookBase = this.dir;
    }
  }

  private updateReturn(dt: number, ctx: GuardContext) {
    // Head to the nearest waypoint of the patrol route.
    let bi = 0;
    let bd = Infinity;
    this.route.forEach((p, i) => {
      const d = dist(this.x, this.y, p.x, p.y);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    const arrived = this.moveToward(this.route[bi], GUARD.patrolSpeed * ctx.speedMult, dt, ctx, 3);
    if (arrived) {
      this.state = 'patrol';
      this.wp = (bi + 1) % this.route.length;
      this.path = [];
    }
  }

  /** Path-following movement. Returns true on arrival. */
  private moveToward(goal: Vec, speed: number, dt: number, ctx: GuardContext, repathSeconds: number): boolean {
    const d = dist(this.x, this.y, goal.x, goal.y);
    if (d < 6) return true;
    const direct = !pathBlocked(this.x, this.y, goal.x, goal.y, GUARD_RADIUS - 1, ctx.doors);
    let next: Vec;
    if (direct) {
      next = goal;
      this.path = [];
    } else {
      if (this.path.length === 0 || ctx.now - this.pathAt > repathSeconds * 1000) {
        this.path = findPath(this.x, this.y, goal.x, goal.y, ctx.doors) ?? [];
        this.pathAt = ctx.now;
        if (this.path.length === 0) {
          // Unreachable (e.g. door closed) – give up on this goal.
          if (this.state === 'chase' || this.state === 'investigate') {
            this.state = 'return';
          } else {
            this.wp = (this.wp + 1) % this.route.length;
          }
          return false;
        }
      }
      while (this.path.length > 1 && dist(this.x, this.y, this.path[0].x, this.path[0].y) < 8) this.path.shift();
      // Skip ahead when a later waypoint is directly reachable (smooths tile zig-zags).
      if (this.path.length > 1 && !pathBlocked(this.x, this.y, this.path[1].x, this.path[1].y, GUARD_RADIUS - 1, ctx.doors)) {
        this.path.shift();
      }
      next = this.path[0];
    }
    const nd = dist(this.x, this.y, next.x, next.y);
    const step = Math.min(nd, speed * dt);
    if (nd > 0.01) {
      const ang = Math.atan2(next.y - this.y, next.x - this.x);
      const m = moveCircle(this.x, this.y, Math.cos(ang) * step, Math.sin(ang) * step, GUARD_RADIUS, ctx.doors);
      this.x = m.x;
      this.y = m.y;
      if (Math.abs(angleDiff(this.dir, ang)) > 0.01) this.dir = lerpAngle(this.dir, ang, Math.min(1, dt * 8));
    }
    // Stuck detection.
    if (dist(this.x, this.y, this.lastProgress.x, this.lastProgress.y) > 12) {
      this.lastProgress = { x: this.x, y: this.y };
      this.stuckTimer = 0;
    } else {
      this.stuckTimer += dt;
      if (this.stuckTimer > 2) {
        this.stuckTimer = 0;
        this.path = [];
        this.pathAt = 0;
        if (this.state === 'patrol') this.wp = (this.wp + 1) % this.route.length;
        else if (this.state !== 'chase') this.state = 'return';
      }
    }
    return dist(this.x, this.y, goal.x, goal.y) < 8;
  }
}
