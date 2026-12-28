import { describe, expect, it } from 'vitest';
import { BANK_IDS, BANKS, circleCollides, DIFFICULTY_GUARDS, extractionRect, LOOT, PLAYER_RADIUS, TILE, tileSolid, type DoorState } from '@heist/shared';
import { findPath } from '../src/security/pathfinding';

describe.each(BANK_IDS)('bank: %s', (id) => {
  const bank = BANKS[id];
  const allOpen: DoorState = { grid: bank.grid, open: bank.doors.map(() => true) };
  const allClosed: DoorState = { grid: bank.grid, open: bank.doors.map(() => false) };
  const s = bank.playerSpawns[0];
  const allLoot = [...bank.loot, ...bank.escalationLoot];

  it('places every spawn, loot and crate on walkable floor', () => {
    for (const p of [...bank.playerSpawns, ...allLoot, ...bank.gadgetCrates]) {
      expect(circleCollides(p.x, p.y, 6, allOpen), `blocked at ${p.x / TILE},${p.y / TILE}`).toBe(false);
    }
    for (const p of bank.playerSpawns) expect(circleCollides(p.x, p.y, PLAYER_RADIUS, allClosed)).toBe(false);
  });

  it('every loot spawn and crate is reachable from the entrance once doors are open', () => {
    for (const l of [...allLoot, ...bank.gadgetCrates]) {
      expect(findPath(s.x, s.y, l.x, l.y, allOpen), `unreachable at ${l.x / TILE},${l.y / TILE}`).not.toBeNull();
    }
  });

  it('loot sits in the room it is labelled with', () => {
    for (const l of allLoot) {
      const r = bank.rooms.find((x) => x.id === l.room);
      const tx = Math.floor(l.x / TILE);
      const ty = Math.floor(l.y / TILE);
      expect(r && tx >= r.x1 && tx <= r.x2 && ty >= r.y1 && ty <= r.y2, `${l.room} ${tx},${ty}`).toBe(true);
    }
  });

  it('has three exits reachable with doors closed', () => {
    expect(bank.extractions).toHaveLength(3);
    for (const e of bank.extractions) {
      const r = extractionRect(e);
      expect(findPath(s.x, s.y, r.x + r.w / 2, r.y + r.h / 2, allClosed), e.name).not.toBeNull();
    }
  });

  it('guard routes are walkable and connected', () => {
    expect(bank.guardRoutes.length).toBeGreaterThanOrEqual(DIFFICULTY_GUARDS.hard);
    expect(bank.reinforcementRoutes).toHaveLength(2);
    for (const route of [...bank.guardRoutes, ...bank.reinforcementRoutes]) {
      const pts = route.points.map(([x, y]) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }));
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length];
        expect(circleCollides(a.x, a.y, 10, allClosed), `${route.name} wp ${i}`).toBe(false);
        expect(findPath(a.x, a.y, b.x, b.y, allClosed), `${route.name} leg ${i}`).not.toBeNull();
      });
    }
  });

  it('the vault is sealed until its door opens', () => {
    for (const l of allLoot.filter((x) => x.pool.includes('secret'))) expect(findPath(s.x, s.y, l.x, l.y, allClosed)).toBeNull();
  });

  it('doors are one tile tall and open onto floor on both sides', () => {
    for (const d of bank.doors) {
      expect(d.y1).toBe(d.y2);
      for (let x = d.x1; x <= d.x2; x++) for (const y of [d.y1 - 1, d.y1 + 1]) expect(tileSolid(x, y, allClosed), `${d.name} at ${x},${y}`).toBe(false);
    }
  });

  it('security console is within reach of walkable floor', () => {
    const c = bank.console;
    const path = findPath(s.x, s.y, c.x, c.y, allClosed)!;
    expect(path).not.toBeNull();
    const last = path[path.length - 1];
    expect(Math.hypot(last.x - c.x, last.y - c.y)).toBeLessThan(64);
  });

  it('is worth robbing', () => {
    const value = bank.loot.reduce((sum, l) => sum + l.chance * (l.pool.reduce((v, t) => v + LOOT[t].value, 0) / l.pool.length), 0);
    const reference = BANKS.meridian.loot.reduce((sum, l) => sum + l.chance * (l.pool.reduce((v, t) => v + LOOT[t].value, 0) / l.pool.length), 0);
    expect(value / reference).toBeGreaterThan(0.85);
    expect(value / reference).toBeLessThan(1.15);
  });
});
