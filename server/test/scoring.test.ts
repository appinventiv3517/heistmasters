import { describe, expect, it } from 'vitest';
import { computeResults } from '../src/game/scoring';

const base = (id: string, over: Record<string, unknown>) =>
  ({
    id, name: id, avatar: { emoji: 0, color: 0 }, classId: 'tiltstrike', color: 0, profileId: id,
    secured: 0, collected: 0, itemsCollected: 0, extractedAt: null, extractionZone: null, status: 'active',
    timesCaught: 0, timesDetected: 0, devicesDisabled: 0, stunsLanded: 0, everDetected: false,
    ...over,
  }) as any;

describe('scoring', () => {
  it('ranks by secured, then collected, then fastest extraction', () => {
    const r = computeResults('m', [
      base('a', { secured: 5000, collected: 5000, extractedAt: 100, status: 'extracted' }),
      base('b', { secured: 5000, collected: 8000, extractedAt: 200, status: 'extracted' }),
      base('c', { secured: 5000, collected: 8000, extractedAt: 150, status: 'extracted' }),
      base('d', { secured: 0, collected: 20000 }),
    ], 270, 0);
    expect(r.rankings.map((x) => x.id)).toEqual(['c', 'b', 'a', 'd']);
    expect(r.winnerId).toBe('c');
    expect(r.rankings.find((x) => x.id === 'd')!.lost).toBe(20000);
  });

  it('never counts unsecured loot and awards achievements', () => {
    const r = computeResults('m', [
      base('a', { secured: 1000, collected: 1000, extractedAt: 250, status: 'extracted', devicesDisabled: 4 }),
      base('b', { secured: 99999, collected: 99999, extractedAt: null }),
    ], 270, 0);
    expect(r.winnerId).toBe('a');
    const a = r.rankings[0];
    expect(a.achievements).toEqual(expect.arrayContaining(['ghost', 'speed', 'lastsecond', 'hacker']));
    expect(r.rankings[1].achievements).toContain('bigscore');
  });

  it('has no winner when nobody secured anything', () => {
    const r = computeResults('m', [base('a', {}), base('b', {})], 270, 0);
    expect(r.winnerId).toBeNull();
  });
});
