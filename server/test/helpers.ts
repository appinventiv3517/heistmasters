import { CLASSES, computeSpeed, moveCircle, PLAYER_RADIUS, type BankId, type Difficulty, type DoorState, type InteractTarget } from '@heist/shared';
import { Match, type MatchHooks } from '../src/game/Match';
import type { MatchPlayerSeed } from '../src/game/types';
import { findPath } from '../src/security/pathfinding';

export function seeds(n: number, classes: MatchPlayerSeed['classId'][] = ['monsoon', 'kilnheart', 'quiltguard', 'tiltstrike']): MatchPlayerSeed[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    profileId: `profile-${i}`,
    name: `Player${i}`,
    avatar: { emoji: 0, color: i },
    classId: classes[i % classes.length],
    color: 0xff0000 + i,
  }));
}

export function makeMatch(n = 2, opts: Partial<{ guards: boolean; duration: number; seed: number; bank: BankId; difficulty: Difficulty; classes: MatchPlayerSeed['classId'][] }> = {}) {
  let s = opts.seed ?? 42;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const log = { events: [] as any[], denied: [] as string[], results: null as any };
  const hooks: MatchHooks = {
    events: (e) => log.events.push(...e),
    snapshot: () => {},
    self: () => {},
    deny: (_p, r) => log.denied.push(r),
    end: (r) => (log.results = r),
  };
  let now = 1_000_000;
  const match = new Match(seeds(n, opts.classes), { bank: opts.bank, matchId: 'test', duration: opts.duration ?? 270, difficulty: opts.difficulty ?? 'normal', prepSeconds: 0, rand }, hooks, now);
  if (opts.guards === false) match.debugGuards().length = 0;
  const clock = {
    get now() {
      return now;
    },
    tick(ms = 50) {
      now += ms;
      match.update(now);
    },
  };
  clock.tick(0);
  return { match, log, clock };
}

/** Walk like an honest client: follow A* path at max speed, sending moves every 50ms. */
export function walkTo(ctx: ReturnType<typeof makeMatch>, pid: string, x: number, y: number, maxSeconds = 40): boolean {
  const { match, clock } = ctx;
  const p = match.players.get(pid)!;
  const doors = (match as any).doorState as DoorState;
  const path = findPath(p.x, p.y, x, y, doors);
  if (!path) return false;
  path.push({ x, y });
  let i = 0;
  for (let t = 0; t < maxSeconds * 20 && i < path.length; t++) {
    if (p.status !== 'active') {
      clock.tick();
      continue;
    }
    const target = path[i];
    const speed = computeSpeed(p.classId, p.weight, CLASSES[p.classId].capacity);
    let budget = speed * 0.05;
    let cx = p.x;
    let cy = p.y;
    while (budget > 0 && i < path.length) {
      const tx = path[i].x - cx;
      const ty = path[i].y - cy;
      const d = Math.hypot(tx, ty);
      if (d <= budget) {
        const m = moveCircle(cx, cy, tx, ty, PLAYER_RADIUS, doors);
        cx = m.x;
        cy = m.y;
        budget -= d;
        i++;
      } else {
        const m = moveCircle(cx, cy, (tx / d) * budget, (ty / d) * budget, PLAYER_RADIUS, doors);
        cx = m.x;
        cy = m.y;
        budget = 0;
      }
    }
    clock.tick();
    match.handleMove(pid, { x: cx, y: cy, dir: 0, moving: true, tp: p.tp }, clock.now);
    void target;
  }
  return Math.hypot(p.x - x, p.y - y) < 20;
}

export function interactAndWait(ctx: ReturnType<typeof makeMatch>, pid: string, target: InteractTarget, seconds: number) {
  ctx.match.handleInteract(pid, target, ctx.clock.now);
  for (let i = 0; i < seconds * 20 + 4; i++) ctx.clock.tick();
}
