import { expect, it } from 'vitest';
import { BANK_IDS, BOT_LEVELS, CLASS_IDS, type BotLevel } from '@heist/shared';
import { Match } from '../src/game/Match';

// All levels compete in the same matches, as they do for players. Single heists swing a lot
// (an arrest can cost everything), so this needs a decent number of them to mean anything.
it('harder computer players out-earn easier ones in the same heists', () => {
  const total: Record<BotLevel, number> = { easy: 0, medium: 0, hard: 0 };
  for (let g = 0; g < 20; g++) {
    let s = 700 + g * 13;
    const rand = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
    let now = 1_000_000;
    const bank = BANK_IDS[g % 4];
    const seeds = BOT_LEVELS.map((bot, i) => ({ id: bot, profileId: bot, name: bot, avatar: { emoji: 0, color: 0 }, classId: CLASS_IDS[(g * 2 + i) % CLASS_IDS.length], color: 0, bot }));
    const match = new Match(
      seeds,
      { matchId: 't', duration: 270, difficulty: 'normal', bank, prepSeconds: 0, rand },
      {
        events: () => {},
        snapshot: () => {},
        self: () => {},
        deny: () => {},
        end: (r) => r.rankings.forEach((x) => (total[x.bot!] += x.secured)),
      },
      now,
    );
    while (!match.ended) match.update((now += 50));
  }
  expect(total.medium).toBeGreaterThan(total.easy * 1.3);
  expect(total.hard).toBeGreaterThan(total.medium * 1.15);
}, 60_000);
