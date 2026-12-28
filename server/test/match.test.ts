import { describe, expect, it } from 'vitest';
import { BANK_IDS, BANKS, BLINK_DISTANCE, dist, extractionRect, LOOT, SNARE_RADIUS } from '@heist/shared';
import { interactAndWait, makeMatch, walkTo } from './helpers';

const { doors: DOORS, extractions: EXTRACTIONS, console: SECURITY_CONSOLE } = BANKS.meridian;

const nearestLoot = (ctx: ReturnType<typeof makeMatch>, pid: string, filter: (t: string) => boolean = () => true) => {
  const p = ctx.match.players.get(pid)!;
  return ctx.match
    .debugLoot()
    .filter((l) => filter(l.type))
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
};

describe('match simulation', () => {
  it('collects loot, extracts, and ranks by secured value', () => {
    const ctx = makeMatch(2, { guards: false });
    const { match } = ctx;
    // Player 0 grabs the nearest cash and escapes via the loading dock.
    const loot = nearestLoot(ctx, 'p0', (t) => t === 'cash');
    expect(walkTo(ctx, 'p0', loot.x, loot.y + 20)).toBe(true);
    interactAndWait(ctx, 'p0', { kind: 'loot', id: loot.id }, LOOT[loot.type].collectSeconds);
    const p0 = match.players.get('p0')!;
    expect(p0.inventory.map((i) => i.id)).toContain(loot.id);
    expect(match.debugLoot().find((l) => l.id === loot.id)).toBeUndefined();

    const dock = extractionRect(EXTRACTIONS[0]);
    expect(walkTo(ctx, 'p0', dock.x + dock.w / 2, dock.y + dock.h / 2, 60)).toBe(true);
    interactAndWait(ctx, 'p0', { kind: 'extract', id: 0 }, 3.2);
    expect(p0.status).toBe('extracted');
    expect(p0.secured).toBe(LOOT[loot.type].value);

    // Extracting twice is impossible.
    match.handleInteract('p0', { kind: 'extract', id: 0 }, ctx.clock.now);
    expect(p0.action).toBeNull();

    // Player 1 collects but never escapes – their loot must not count.
    const loot2 = nearestLoot(ctx, 'p1');
    walkTo(ctx, 'p1', loot2.x, loot2.y + 20);
    interactAndWait(ctx, 'p1', { kind: 'loot', id: loot2.id }, LOOT[loot2.type].collectSeconds);
    const p1 = match.players.get('p1')!;
    expect(p1.collected).toBeGreaterThan(0);

    // Run the clock out.
    while (!match.ended) ctx.clock.tick(1000);
    const r = ctx.log.results;
    expect(r.winnerId).toBe('p0');
    const r1 = r.rankings.find((x: any) => x.id === 'p1');
    expect(r1.secured).toBe(0);
    expect(r1.lost).toBe(r1.collected);
    expect(r.rankings[0].achievements).toContain('speed');
  });

  it('prevents two players from collecting the same item', () => {
    const ctx = makeMatch(2, { guards: false });
    const loot = nearestLoot(ctx, 'p0', (t) => t === 'cash');
    walkTo(ctx, 'p0', loot.x - 15, loot.y + 15);
    walkTo(ctx, 'p1', loot.x + 15, loot.y + 15);
    ctx.match.handleInteract('p0', { kind: 'loot', id: loot.id }, ctx.clock.now);
    ctx.match.handleInteract('p1', { kind: 'loot', id: loot.id }, ctx.clock.now);
    for (let i = 0; i < 40; i++) ctx.clock.tick();
    const got = [...ctx.match.players.values()].filter((p) => p.inventory.some((i) => i.id === loot.id));
    expect(got).toHaveLength(1);
    expect(ctx.log.events.filter((e) => e.type === 'loot_taken' && e.lootId === loot.id)).toHaveLength(1);
  });

  it('rejects speed hacks and wall clipping', () => {
    const ctx = makeMatch(2, { guards: false });
    const p = ctx.match.players.get('p0')!;
    const start = { x: p.x, y: p.y };
    ctx.clock.tick();
    ctx.match.handleMove('p0', { x: p.x + 400, y: p.y, dir: 0, moving: true, tp: p.tp }, ctx.clock.now);
    expect(p.x - start.x).toBeLessThan(80);
    // Try to step straight through the entrance's south wall.
    const tp = p.tp;
    ctx.clock.tick(1000);
    ctx.match.handleMove('p0', { x: p.x, y: p.y + 90, dir: 0, moving: true, tp }, ctx.clock.now);
    expect(p.y).toBeLessThan(44 * 32 - 32);
    expect(p.tp).toBeGreaterThan(1);
  });

  it('respects carrying capacity', () => {
    const ctx = makeMatch(2, { guards: false });
    const p = ctx.match.players.get('p0')!; // hacker, capacity 10
    p.weight = 9;
    const loot = nearestLoot(ctx, 'p0', (t) => t === 'gold' || t === 'diamond');
    p.x = loot.x;
    p.y = loot.y + 20;
    ctx.match.handleInteract('p0', { kind: 'loot', id: loot.id }, ctx.clock.now);
    expect(p.action).toBeNull();
    expect(ctx.log.denied.some((d) => d.includes('Bag full'))).toBe(true);
  });

  it('hacker opens a security door; stun makes a rival drop loot', () => {
    const ctx = makeMatch(2, { guards: false });
    const hacker = ctx.match.players.get('p0')!;
    const door = DOORS.find((d) => d.key === 'server')!;
    expect(walkTo(ctx, 'p0', door.ax, door.ay + 40, 60)).toBe(true);
    interactAndWait(ctx, 'p0', { kind: 'door', id: door.id }, 2);
    expect(ctx.log.events.some((e) => e.type === 'door' && e.doorId === door.id && e.open)).toBe(true);

    const muscle = ctx.match.players.get('p1')!;
    muscle.inventory = [{ id: 999, type: 'gold' }];
    muscle.weight = 3;
    muscle.x = hacker.x + 40;
    muscle.y = hacker.y;
    hacker.gadgets = ['stun'];
    ctx.match.handleGadget('p0', 0, ctx.clock.now);
    expect(muscle.status).toBe('stunned');
    expect(muscle.inventory).toHaveLength(0);
    expect(ctx.match.debugLoot().some((l) => l.dropped && l.type === 'gold')).toBe(true);
    expect(hacker.stunsLanded).toBe(1);
  });

  it('security console disables every camera for a hacker', () => {
    const ctx = makeMatch(2, { guards: false });
    expect(walkTo(ctx, 'p0', SECURITY_CONSOLE.x, SECURITY_CONSOLE.y + 40, 60)).toBe(true);
    interactAndWait(ctx, 'p0', { kind: 'console' }, 2.2);
    const disabled = ctx.log.events.find((e) => e.type === 'cameras_disabled');
    expect(disabled?.cameraIds.length).toBeGreaterThan(5);
  });

  it('guards detect, chase and arrest a careless thief, who then respawns', () => {
    const ctx = makeMatch(2, { guards: true });
    const p1 = ctx.match.players.get('p1')!;
    // Teleport (test only) into the north patrol corridor and stand still.
    p1.x = 40.5 * 32;
    p1.y = 14.5 * 32;
    p1.inventory = [{ id: 500, type: 'diamond' }];
    p1.weight = 3;
    for (let i = 0; i < 20 * 90 && p1.timesCaught === 0; i++) ctx.clock.tick();
    expect(p1.everDetected).toBe(true);
    expect(p1.timesCaught).toBe(1);
    expect(p1.status).toBe('detained');
    expect(p1.inventory).toHaveLength(0); // the only item was dropped
    for (let i = 0; i < 20 * 5; i++) ctx.clock.tick();
    expect(p1.status).toBe('active');
    expect(p1.y).toBeGreaterThan(38 * 32); // back at the entrance
  });

  it('ends early when everyone has extracted', () => {
    const ctx = makeMatch(2, { guards: false });
    const dock = extractionRect(EXTRACTIONS[0]);
    for (const id of ['p0', 'p1']) {
      walkTo(ctx, id, dock.x + dock.w / 2, dock.y + dock.h / 2, 60);
      ctx.match.handleInteract(id, { kind: 'extract', id: 0 }, ctx.clock.now);
    }
    for (let i = 0; i < 80; i++) ctx.clock.tick();
    expect(ctx.match.ended).toBe(true);
    expect(ctx.log.results.winnerId).toBeNull(); // nobody banked anything
  });
});

describe('hero abilities', () => {
  const arm = (classId: 'tock' | 'bramble' | 'paperwing' | 'orbit' | 'foghorn') => {
    const ctx = makeMatch(2, { guards: true, classes: [classId, 'scout'] });
    const p = ctx.match.players.get('p0')!;
    p.abilityReadyAt = 0;
    return { ctx, p, use: () => ctx.match.handleAbility('p0', ctx.clock.now) };
  };

  it('Tock jumps ahead but never through a wall', () => {
    const { ctx, p, use } = arm('tock');
    const x = p.x;
    const tp = p.tp;
    p.dir = 0;
    use();
    expect(p.x - x).toBeCloseTo(BLINK_DISTANCE, 0);
    expect(p.tp).toBe(tp + 1);
    p.dir = Math.PI / 2; // the outer south wall
    p.abilityReadyAt = 0;
    use();
    expect(p.y).toBeLessThan(43 * 32);
    ctx.clock.tick();
  });

  it('Bramble holds nearby guards still, then they recover', () => {
    const { ctx, p, use } = arm('bramble');
    const near = ctx.match.debugGuards()[0];
    p.x = near.x + SNARE_RADIUS - 20;
    p.y = near.y;
    use();
    const at = { x: near.x, y: near.y };
    for (let i = 0; i < 60; i++) ctx.clock.tick();
    expect(near.toNet().rooted).toBe(true);
    expect({ x: near.x, y: near.y }).toEqual(at);
    p.x = 32 * 32;
    p.y = 40 * 32;
    for (let i = 0; i < 120; i++) ctx.clock.tick();
    expect(near.toNet().rooted).toBeUndefined();
    expect(dist(near.x, near.y, at.x, at.y)).toBeGreaterThan(5);
  });

  it('Paperwing lures nearby guards with three decoys', () => {
    const { ctx, p, use } = arm('paperwing');
    const g = ctx.match.debugGuards()[0];
    p.x = g.x + 150;
    p.y = g.y;
    use();
    expect((ctx.match as any).decoys).toHaveLength(3);
    expect(g.state).toBe('investigate');
  });

  it('Orbit collects three times faster while Gravity Well is active', () => {
    const { ctx, p, use } = arm('orbit');
    const loot = nearestLoot(ctx, 'p0');
    p.x = loot.x;
    p.y = loot.y;
    ctx.match.handleInteract('p0', { kind: 'loot', id: loot.id }, ctx.clock.now);
    const normal = p.action!.duration;
    use();
    ctx.match.handleInteract('p0', { kind: 'loot', id: loot.id }, ctx.clock.now);
    expect(p.action!.duration).toBeCloseTo(normal / 3);
  });

  it('Foghorn hides everyone inside the fog', () => {
    const { ctx, p, use } = arm('foghorn');
    const other = ctx.match.players.get('p1')!;
    expect(ctx.match.isHidden(other, ctx.clock.now)).toBe(false);
    use();
    expect(ctx.match.isHidden(p, ctx.clock.now)).toBe(true);
    expect(ctx.match.isHidden(other, ctx.clock.now)).toBe(true);
  });
});

describe.each(BANK_IDS)('a full heist at %s', (bank) => {
  it('can be robbed: open the vault, grab a secret item, escape', () => {
    const ctx = makeMatch(2, { guards: false, bank, duration: 360 });
    const def = BANKS[bank];
    const vault = def.doors.find((d) => d.kind === 'vault')!;
    // Stand on whichever side of the vault door is outside the vault.
    const room = def.rooms.find((r) => r.id === 'vault')!;
    const outside = room.y1 > vault.y1 ? -36 : 36;
    expect(walkTo(ctx, 'p0', vault.ax, vault.ay + outside, 60)).toBe(true);
    interactAndWait(ctx, 'p0', { kind: 'door', id: vault.id }, 4.2);
    const secret = nearestLoot(ctx, 'p0', (t) => t === 'secret');
    expect(walkTo(ctx, 'p0', secret.x, secret.y, 60)).toBe(true);
    interactAndWait(ctx, 'p0', { kind: 'loot', id: secret.id }, LOOT.secret.collectSeconds);
    const exit = extractionRect(def.extractions[1]);
    expect(walkTo(ctx, 'p0', exit.x + exit.w / 2, exit.y + exit.h / 2, 90)).toBe(true);
    interactAndWait(ctx, 'p0', { kind: 'extract', id: 1 }, 3.2);
    expect(ctx.match.players.get('p0')!.secured).toBe(LOOT.secret.value);
  });

  it('leaves the starting area alone until someone makes trouble', () => {
    const ctx = makeMatch(8, { bank, difficulty: 'hard', duration: 360 });
    for (let i = 0; i < 20 * 90; i++) ctx.clock.tick();
    expect([...ctx.match.players.values()].filter((p) => p.everDetected).map((p) => p.id)).toEqual([]);
  });

  it('guards keep patrolling without getting stuck', () => {
    const ctx = makeMatch(2, { bank, duration: 360 });
    const guards = ctx.match.debugGuards();
    const seen = guards.map(() => new Set<string>());
    for (let i = 0; i < 20 * 60; i++) {
      ctx.clock.tick();
      guards.forEach((g, k) => seen[k]?.add(`${Math.floor(g.x / 64)},${Math.floor(g.y / 64)}`));
    }
    seen.forEach((s, k) => expect(s.size, `guard ${k}`).toBeGreaterThan(5));
  });
});
