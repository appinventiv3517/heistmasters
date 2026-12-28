import { compareResults, FINAL_ESCAPE_SECONDS, type AchievementId, type MatchResults, type PlayerResult } from '@heist/shared';
import type { SPlayer } from './types';

/** Server-side final scoring. Only banked (extracted) loot counts as secured. */
export function computeResults(matchId: string, players: SPlayer[], duration: number, now: number): MatchResults {
  const rows: PlayerResult[] = players.map((p) => {
    const extracted = p.extractedAt !== null;
    const secured = extracted ? p.secured : 0;
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      classId: p.classId,
      color: p.color,
      rank: 0,
      secured,
      collected: p.collected,
      lost: Math.max(0, p.collected - secured),
      extracted,
      extractedAt: p.extractedAt !== null ? Math.round(p.extractedAt * 10) / 10 : null,
      extractionZone: p.extractionZone,
      timesCaught: p.timesCaught,
      timesDetected: p.timesDetected,
      devicesDisabled: p.devicesDisabled,
      stunsLanded: p.stunsLanded,
      itemsCollected: p.itemsCollected,
      achievements: [],
      left: p.status === 'left',
      bot: p.bot,
    };
  });

  const award = (id: AchievementId, pick: (r: PlayerResult) => number, eligible: (r: PlayerResult) => boolean) => {
    const pool = rows.filter(eligible);
    if (pool.length === 0) return;
    const best = Math.max(...pool.map(pick));
    for (const r of pool) if (pick(r) === best) r.achievements.push(id);
  };
  const escaped = (r: PlayerResult) => r.extracted && r.secured > 0;

  for (const r of rows) {
    if (escaped(r) && r.timesDetected === 0) r.achievements.push('ghost');
    if (escaped(r) && r.timesCaught === 0 && r.timesDetected > 0) r.achievements.push('clean');
    if (escaped(r) && r.extractedAt !== null && r.extractedAt >= duration - FINAL_ESCAPE_SECONDS) r.achievements.push('lastsecond');
  }
  award('speed', (r) => -(r.extractedAt ?? Infinity), escaped);
  award('bigscore', (r) => r.collected, (r) => r.collected > 0);
  award('hacker', (r) => r.devicesDisabled, (r) => r.devicesDisabled > 0);
  award('saboteur', (r) => r.stunsLanded, (r) => r.stunsLanded > 0);

  rows.sort(compareResults);
  rows.forEach((r, i) => (r.rank = i + 1));
  const winner = rows[0] && rows[0].secured > 0 ? rows[0].id : null;
  return { matchId, endedAt: now, duration, winnerId: winner, rankings: rows };
}
