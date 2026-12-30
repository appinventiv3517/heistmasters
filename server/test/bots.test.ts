import { describe, expect, it } from 'vitest';
import { BANK_IDS, circleCollides, CLASS_IDS, CLASSES, computeSpeed, DASH_SPEED, type BankId, type BotLevel, type ClassId } from '@heist/shared';
import { Match } from '../src/game/Match';

function play(opts: { bank: BankId; levels: BotLevel[]; classes?: ClassId[]; seed: number; duration?: number; onTick?: (m: Match, now: number) => void }) {
  let s = opts.seed;
  const rand = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  let results: any = null;
  let now = 1_000_000;
  const events: any[] = [];
  const match = new Match(
    opts.levels.map((bot, i) => ({ id: `b${i}`, profileId: `b${i}`, name: `CPU ${i}`, avatar: { emoji: 0, color: 0 }, classId: opts.classes?.[i] ?? CLASS_IDS[(i + opts.seed) % CLASS_IDS.length], color: 0, bot })),
    { matchId: 't', duration: opts.duration ?? 270, difficulty: 'normal', bank: opts.bank, prepSeconds: 0, rand },
    { events: (e) => events.push(...e), snapshot: () => {}, self: () => {}, deny: () => {}, end: (r) => (results = r) },
    now,
  );
  while (!match.ended) {
    now += 50;
    match.update(now);
    opts.onTick?.(match, now);
  }
  return { results, events, match };
}

describe.each(BANK_IDS)('computer players at %s', (bank) => {
  it('finish heists: they steal, escape and never break movement rules', { timeout: 20_000 }, () => {
    // A single heist can go wrong for everyone, so allow a few; the rules must hold in all of them.
    let banked = false;
    for (let round = 0; round < 3 && !banked; round++) {
      const last = new Map<string, { x: number; y: number; tp: number }>();
      const { results } = play({
        bank,
        levels: ['easy', 'medium', 'hard', 'hard'],
        seed: 11 + round,
        onTick: (m, now) => {
          for (const p of m.players.values()) {
            const prev = last.get(p.id);
            // tp changes only on blink, release or a server correction.
            if (prev && prev.tp === p.tp) expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThanOrEqual(computeSpeed(p.classId, 0, 1) * 0.05 * 1.2 * (now < p.dashUntil + 60 ? DASH_SPEED : 1));
            if (p.status === 'active') expect(circleCollides(p.x, p.y, 8, m.doorState)).toBe(false);
            expect(p.weight).toBeLessThanOrEqual(CLASSES[p.classId].capacity);
            last.set(p.id, { x: p.x, y: p.y, tp: p.tp });
          }
        },
      });
      expect(results.rankings.filter((r: any) => r.extracted).length).toBeGreaterThanOrEqual(3);
      banked ||= results.rankings.some((r: any) => r.secured > 0);
      expect(results.rankings.every((r: any) => r.bot)).toBe(true);
    }
    expect(banked).toBe(true);
  });
});

it('every hero can be played by the computer', () => {
  for (const cls of CLASS_IDS) {
    let secured = 0;
    for (let g = 0; g < 4 && secured === 0; g++) secured = play({ bank: BANK_IDS[g], levels: ['hard', 'hard'], classes: [cls, cls], seed: 5 + g }).results.rankings[0].secured;
    expect(secured, cls).toBeGreaterThan(0);
  }
}, 20_000);

it('computer players head for the exit once every human is out', () => {
  let now = 1_000_000;
  let results: any = null;
  const seed = (id: string, bot?: BotLevel) => ({ id, profileId: id, name: id, avatar: { emoji: 0, color: 0 }, classId: 'tiltstrike' as ClassId, color: 0, bot });
  const match = new Match([seed('me'), seed('cpu', 'hard')], { matchId: 't', duration: 360, difficulty: 'easy', prepSeconds: 0 }, { events: () => {}, snapshot: () => {}, self: () => {}, deny: () => {}, end: (r) => (results = r) }, now);
  match.update(now);
  match.removePlayer('me');
  while (!match.ended) match.update((now += 50));
  expect(results.rankings.find((r: any) => r.id === 'cpu').extractedAt).toBeLessThan(120);
});
