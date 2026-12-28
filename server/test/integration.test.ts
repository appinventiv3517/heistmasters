import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { io as ioc, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, MatchInit, RoomState, ServerToClientEvents, Snapshot } from '@heist/shared';
import { createGameServer } from '../src/app';

type C = Socket<ServerToClientEvents, ClientToServerEvents>;
let url = '';
let srv: ReturnType<typeof createGameServer>;
const clients: C[] = [];

beforeAll(async () => {
  srv = createGameServer({ prepSeconds: 0.5, dataDir: null, serveClient: false });
  await new Promise<void>((r) => srv.server.listen(0, '127.0.0.1', () => r()));
  url = `http://127.0.0.1:${(srv.server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  clients.forEach((c) => c.disconnect());
  srv.io.close();
  await new Promise((r) => srv.server.close(r));
});

let n = 0;
async function client(name = `Tester${++n}`, sessionId = `session-${Math.random().toString(36).slice(2, 12)}`): Promise<C> {
  const c: C = ioc(url, { transports: ['websocket'], forceNew: true });
  clients.push(c);
  await new Promise<void>((r) => c.on('connect', () => r()));
  const res = await c.emitWithAck('session:hello', { profileId: `prof-${sessionId}`, sessionId, name, avatar: { emoji: 1, color: 2 } });
  expect(res.ok).toBe(true);
  return c;
}
const wait = <T = any>(c: C, ev: keyof ServerToClientEvents, pred: (x: T) => boolean = () => true, ms = 5000) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${ev}`)), ms);
    const h = (x: any) => {
      if (pred(x)) {
        clearTimeout(t);
        c.off(ev, h as any);
        resolve(x);
      }
    };
    c.on(ev, h as any);
  });

describe('multiplayer server', () => {
  it('creates a room, lets a friend join by code, and starts a match', async () => {
    const host = await client('Host');
    const guest = await client('Guest');
    const created = await host.emitWithAck('room:create', { settings: { maxPlayers: 4, difficulty: 'easy' } });
    if (!created.ok) throw new Error(created.error);
    const code = created.data.code;
    expect(code).toMatch(/^[A-Z0-9]{6}$/);

    const joined = await guest.emitWithAck('room:join', { code: code.toLowerCase() });
    expect(joined.ok).toBe(true);
    if (joined.ok) expect(joined.data.players.map((p) => p.name)).toEqual(['Host', 'Guest']);

    // Starting without a ready guest fails.
    const early = await host.emitWithAck('room:start');
    expect(early.ok).toBe(false);

    guest.emit('room:class', { classId: 'quiltguard' });
    guest.emit('room:ready', { ready: true });
    await wait<RoomState>(host, 'room:state', (s) => s.players.some((p) => p.name === 'Guest' && p.ready && p.classId === 'quiltguard'));

    const initP = Promise.all([wait<MatchInit>(host, 'match:init', () => true, 8000), wait<MatchInit>(guest, 'match:init', () => true, 8000)]);
    const start = await host.emitWithAck('room:start');
    expect(start.ok).toBe(true);
    const [hi, gi] = await initP;
    expect(hi.matchId).toBe(gi.matchId);
    expect(hi.players).toHaveLength(2);
    expect(hi.loot.length).toBeGreaterThan(20);
    expect(hi.you).not.toBe(gi.you);

    // Both clients receive live snapshots containing both players.
    const snap = await wait<Snapshot>(guest, 'match:snapshot', (s) => s.phase === 'heist', 4000);
    expect(snap.players).toHaveLength(2);

    // Guest moves; host sees the new position.
    const me = snap.players.find((p) => p.id === gi.you)!;
    const self = gi.self;
    guest.emit('game:move', { x: me.x + 3, y: me.y - 5, dir: 0, moving: true, tp: self.tp });
    const moved = await wait<Snapshot>(host, 'match:snapshot', (s) => s.players.some((p) => p.id === gi.you && Math.abs(p.y - (me.y - 5)) < 0.5));
    expect(moved).toBeTruthy();

    // Joining a running heist is refused with a helpful message.
    const late = await client('Late');
    const lateRes = await late.emitWithAck('room:join', { code });
    expect(lateRes.ok).toBe(false);
    if (!lateRes.ok) expect(lateRes.code).toBe('IN_PROGRESS');
  });

  it('plays a solo heist against computer players without touching the leaderboard', async () => {
    const me = await client('Solo');
    const none = await me.emitWithAck('room:solo', { settings: {}, classId: 'monsoon', bots: [] });
    expect(none.ok).toBe(false);
    const initP = wait<MatchInit>(me, 'match:init', () => true, 8000);
    const res = await me.emitWithAck('room:solo', { settings: { bank: 'starfall' }, classId: 'gravitide', bots: [{ classId: 'monsoon', level: 'hard' }, { classId: 'kilnheart', level: 'easy' }] });
    if (!res.ok) throw new Error(res.error);
    expect(res.data.players.map((p) => p.bot)).toEqual([undefined, 'hard', 'easy']);
    const init = await initP;
    expect(init.bank).toBe('starfall');
    expect(init.players.find((p) => p.id === init.you)!.classId).toBe('gravitide');
    // The computer players start moving on their own.
    const start = new Map(init.snapshot.players.map((p) => [p.id, p]));
    await wait<Snapshot>(me, 'match:snapshot', (s) => s.players.filter((p) => p.id !== init.you && Math.hypot(p.x - start.get(p.id)!.x, p.y - start.get(p.id)!.y) > 60).length === 2, 6000);
    // Leaving closes the room: computer players never keep one alive.
    const code = res.data.code;
    me.emit('room:leave');
    await new Promise((r) => setTimeout(r, 200));
    expect(srv.rooms.rooms.has(code)).toBe(false);
    expect(srv.profiles.leaderboard()).toEqual([]);
  });

  it('lets only the host add, change and remove computer players', async () => {
    const host = await client('BotHost');
    const guest = await client('BotGuest');
    const made = await host.emitWithAck('room:create', { settings: { maxPlayers: 3 } });
    if (!made.ok) throw new Error(made.error);
    await guest.emitWithAck('room:join', { code: made.data.code });
    guest.emit('room:addBot', { classId: 'monsoon', level: 'easy' });
    host.emit('room:addBot', { classId: 'monsoon', level: 'nonsense' as any });
    host.emit('room:addBot', { classId: 'monsoon', level: 'easy' });
    host.emit('room:addBot', { classId: 'monsoon', level: 'easy' }); // room is full by now
    const s = await wait<RoomState>(host, 'room:state', (r) => r.players.some((p) => p.bot));
    await new Promise((r) => setTimeout(r, 150));
    expect(srv.rooms.rooms.get(made.data.code)!.members.size).toBe(3);
    const bot = s.players.find((p) => p.bot)!;
    host.emit('room:updateBot', { playerId: bot.id, level: 'hard', classId: 'paperwing' });
    await wait<RoomState>(host, 'room:state', (r) => r.players.some((p) => p.bot === 'hard' && p.classId === 'paperwing'));
    host.emit('room:kick', { playerId: bot.id });
    await wait<RoomState>(host, 'room:state', (r) => !r.players.some((p) => p.bot));
    // The host role passes to a person, never a computer player.
    host.emit('room:addBot', { classId: 'monsoon', level: 'easy' });
    await wait<RoomState>(guest, 'room:state', (r) => r.players.some((p) => p.bot));
    host.emit('room:leave');
    const after = await wait<RoomState>(guest, 'room:state', (r) => r.players.length === 2);
    expect(after.hostId).toBe(after.you);
  });

  it('gives clear errors for unknown and full rooms, and supports kicking', async () => {
    const a = await client('Alpha');
    const bad = await a.emitWithAck('room:join', { code: 'ZZZZZZ' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.code).toBe('NOT_FOUND');

    const created = await a.emitWithAck('room:create', { settings: { maxPlayers: 2 } });
    if (!created.ok) throw new Error();
    const b = await client('Bravo');
    const c = await client('Charlie');
    const bJoin = await b.emitWithAck('room:join', { code: created.data.code });
    expect(bJoin.ok).toBe(true);
    const full = await c.emitWithAck('room:join', { code: created.data.code });
    expect(full.ok).toBe(false);
    if (!full.ok) expect(full.code).toBe('FULL');

    if (!bJoin.ok) throw new Error();
    const bId = bJoin.data.players.find((p) => p.name === 'Bravo')!.id;
    const kicked = wait(b, 'room:kicked');
    a.emit('room:kick', { playerId: bId });
    await kicked;
    const again = await b.emitWithAck('room:join', { code: created.data.code });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.code).toBe('KICKED');
  });

  it('does not duplicate a session that joins repeatedly and resumes after reconnect', async () => {
    const sid = 'session-dup-test-1';
    const a = await client('Dup', sid);
    const created = await a.emitWithAck('room:create', { settings: {} });
    if (!created.ok) throw new Error();
    const again = await a.emitWithAck('room:join', { code: created.data.code });
    expect(again.ok && again.data.players.length).toBe(1);

    // Simulate a page refresh: new socket, same session.
    a.disconnect();
    const b = await client('Dup', sid);
    const st = await b.emitWithAck('meta:stats');
    expect(st.ok).toBe(true);
    const room = srv.rooms.rooms.get(created.data.code)!;
    expect(room.members.size).toBe(1);
    expect([...room.members.values()][0].connected).toBe(true);
  });

  it('runs 8 players in one room and keeps rooms isolated', async () => {
    const host = await client('H8');
    const created = await host.emitWithAck('room:create', { settings: { maxPlayers: 8 } });
    if (!created.ok) throw new Error();
    const others: C[] = [];
    const sevenReady = wait<RoomState>(host, 'room:state', (s) => s.players.filter((p) => p.ready).length === 7, 8000);
    for (let i = 0; i < 7; i++) {
      const c = await client(`P8-${i}`);
      const r = await c.emitWithAck('room:join', { code: created.data.code });
      expect(r.ok).toBe(true);
      c.emit('room:ready', { ready: true });
      others.push(c);
    }
    // A second, independent room.
    const h2 = await client('Other');
    const r2 = await h2.emitWithAck('room:create', { settings: {} });
    if (!r2.ok) throw new Error();
    const g2 = await client('Other2');
    await g2.emitWithAck('room:join', { code: r2.data.code });
    g2.emit('room:ready', { ready: true });

    await sevenReady;
    const inits = [host, ...others].map((c) => wait<MatchInit>(c, 'match:init', () => true, 8000));
    const init2 = wait<MatchInit>(h2, 'match:init', () => true, 8000);
    expect((await host.emitWithAck('room:start')).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 300));
    expect((await h2.emitWithAck('room:start')).ok).toBe(true);
    const all = await Promise.all(inits);
    const other = await init2;
    expect(all.every((i) => i.players.length === 8)).toBe(true);
    expect(other.players).toHaveLength(2);
    expect(other.matchId).not.toBe(all[0].matchId);

    // Snapshots from room 2 never reach room 1 clients.
    let leaked = false;
    host.on('match:snapshot', (s) => {
      if (s.players.length !== 8) leaked = true;
    });
    await new Promise((r) => setTimeout(r, 500));
    expect(leaked).toBe(false);
  });
});
