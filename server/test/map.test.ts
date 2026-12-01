import { describe, expect, it } from 'vitest';
import {
  circleCollides,
  DOORS,
  ESCALATION_LOOT,
  EXTRACTIONS,
  extractionRect,
  GADGET_CRATES,
  GUARD_ROUTES,
  LOOT_SPAWNS,
  PLAYER_RADIUS,
  PLAYER_SPAWNS,
  REINFORCEMENT_ROUTES,
  TILE,
} from '@heist/shared';
import { findPath } from '../src/security/pathfinding';

const allOpen = DOORS.map(() => true);
const allClosed = DOORS.map(() => false);

describe('facility map', () => {
  it('places every spawn, loot and crate on walkable floor', () => {
    for (const p of [...PLAYER_SPAWNS, ...LOOT_SPAWNS, ...ESCALATION_LOOT, ...GADGET_CRATES]) {
      expect(circleCollides(p.x, p.y, 6, allOpen), `blocked at ${p.x / TILE},${p.y / TILE}`).toBe(false);
    }
    for (const p of PLAYER_SPAWNS) expect(circleCollides(p.x, p.y, PLAYER_RADIUS, allClosed)).toBe(false);
  });

  it('every loot spawn is reachable from the entrance once doors are open', () => {
    const s = PLAYER_SPAWNS[0];
    for (const l of [...LOOT_SPAWNS, ...ESCALATION_LOOT]) {
      expect(findPath(s.x, s.y, l.x, l.y, allOpen), `unreachable loot in ${l.room}`).not.toBeNull();
    }
  });

  it('every extraction zone is reachable with doors closed', () => {
    const s = PLAYER_SPAWNS[0];
    for (const e of EXTRACTIONS) {
      const r = extractionRect(e);
      expect(findPath(s.x, s.y, r.x + r.w / 2, r.y + r.h / 2, allClosed)).not.toBeNull();
    }
  });

  it('guard routes are walkable and connected', () => {
    for (const route of [...GUARD_ROUTES, ...REINFORCEMENT_ROUTES]) {
      const pts = route.points.map(([x, y]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }));
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        expect(circleCollides(a.x, a.y, 10, allClosed), `${route.name} wp ${i}`).toBe(false);
        expect(findPath(a.x, a.y, b.x, b.y, allClosed), `${route.name} leg ${i}`).not.toBeNull();
      }
    }
  });

  it('closed doors seal off their rooms', () => {
    const s = PLAYER_SPAWNS[0];
    // Secret items sit inside the vault.
    const secret = LOOT_SPAWNS.find((l) => l.pool.includes('secret'))!;
    expect(findPath(s.x, s.y, secret.x, secret.y, allClosed)).toBeNull();
  });
});
