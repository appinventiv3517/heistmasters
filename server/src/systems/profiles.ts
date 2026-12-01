// Lightweight profile statistics + global leaderboard.
// Persisted to a JSON file so no database or paid service is needed.
import fs from 'node:fs';
import path from 'node:path';
import type { Avatar, LeaderboardEntry, MatchResults, ProfileStats } from '@heist/shared';
import { log } from '../utils/logger';

interface ProfileRecord extends ProfileStats {
  name: string;
  avatar: Avatar;
  updatedAt: number;
}

const empty = (): ProfileStats => ({ gamesPlayed: 0, wins: 0, totalSecured: 0, bestHeist: 0 });

export class ProfileStore {
  private profiles = new Map<string, ProfileRecord>();
  private saveTimer: NodeJS.Timeout | null = null;
  private file: string | null;

  constructor(dataDir: string | null) {
    this.file = dataDir ? path.join(dataDir, 'profiles.json') : null;
    if (this.file && fs.existsSync(this.file)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Record<string, ProfileRecord>;
        for (const [k, v] of Object.entries(raw)) this.profiles.set(k, v);
        log.info(`Loaded ${this.profiles.size} profiles`);
      } catch (e) {
        log.warn('Could not read profile store, starting fresh', e);
      }
    }
  }

  touch(profileId: string, name: string, avatar: Avatar) {
    const p = this.profiles.get(profileId);
    if (p) {
      p.name = name;
      p.avatar = avatar;
    } else {
      this.profiles.set(profileId, { ...empty(), name, avatar, updatedAt: Date.now() });
    }
  }

  stats(profileId: string): ProfileStats {
    const p = this.profiles.get(profileId);
    if (!p) return empty();
    return { gamesPlayed: p.gamesPlayed, wins: p.wins, totalSecured: p.totalSecured, bestHeist: p.bestHeist };
  }

  record(results: MatchResults, profileOf: (playerId: string) => string | undefined) {
    for (const r of results.rankings) {
      const pid = profileOf(r.id);
      if (!pid) continue;
      let p = this.profiles.get(pid);
      if (!p) {
        p = { ...empty(), name: r.name, avatar: r.avatar, updatedAt: Date.now() };
        this.profiles.set(pid, p);
      }
      p.gamesPlayed++;
      if (results.winnerId === r.id) p.wins++;
      p.totalSecured += r.secured;
      p.bestHeist = Math.max(p.bestHeist, r.secured);
      p.updatedAt = Date.now();
    }
    this.scheduleSave();
  }

  leaderboard(limit = 25): LeaderboardEntry[] {
    return [...this.profiles.values()]
      .filter((p) => p.gamesPlayed > 0)
      .sort((a, b) => b.wins - a.wins || b.totalSecured - a.totalSecured || b.bestHeist - a.bestHeist)
      .slice(0, limit)
      .map((p, i) => ({
        rank: i + 1,
        name: p.name,
        avatar: p.avatar,
        gamesPlayed: p.gamesPlayed,
        wins: p.wins,
        totalSecured: p.totalSecured,
        bestHeist: p.bestHeist,
      }));
  }

  private scheduleSave() {
    if (!this.file || this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        fs.mkdirSync(path.dirname(this.file!), { recursive: true });
        fs.writeFileSync(this.file!, JSON.stringify(Object.fromEntries(this.profiles)), 'utf8');
      } catch (e) {
        log.warn('Failed to persist profiles', e);
      }
    }, 1500);
    this.saveTimer.unref?.();
  }
}
