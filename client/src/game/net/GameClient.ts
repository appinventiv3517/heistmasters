// Bridges the Socket.IO match stream to the Phaser scene and the React HUD.
import {
  angleDiff,
  BANKS,
  type BankDef,
  type DoorState,
  type GameEvent,
  type GuardNet,
  type InteractTarget,
  type LootItemNet,
  type MatchInit,
  type MatchPlayerInfo,
  type PlayerNet,
  type SelfState,
  type Snapshot,
} from '@heist/shared';
import { socket } from '../../services/socket';

export const INTERP_DELAY_MS = 110;

type Listener<T> = (v: T) => void;

export class GameClient {
  init: MatchInit;
  you: string;
  players = new Map<string, MatchPlayerInfo>();
  loot = new Map<number, LootItemNet>();
  snapshots: Snapshot[] = [];
  latest: Snapshot;
  self: SelfState;
  private offset = 0; // serverTime - localTime
  private offsetSamples: number[] = [];
  private eventListeners = new Set<Listener<GameEvent[]>>();
  private resyncListeners = new Set<() => void>();
  private denyListeners = new Set<Listener<string>>();
  private lastMoveSent = 0;
  private lastSent = { x: 0, y: 0, moving: false };
  disposed = false;

  constructor(init: MatchInit) {
    this.init = init;
    this.you = init.you;
    this.latest = init.snapshot;
    this.self = init.self;
    this.applyInit(init);
    socket.on('match:snapshot', this.onSnapshot);
    socket.on('match:self', this.onSelf);
    socket.on('match:events', this.onEvents);
    socket.on('match:denied', this.onDenied);
  }

  applyInit(init: MatchInit) {
    this.init = init;
    this.players.clear();
    init.players.forEach((p) => this.players.set(p.id, p));
    this.loot.clear();
    init.loot.forEach((l) => this.loot.set(l.id, l));
    this.snapshots = [init.snapshot];
    this.latest = init.snapshot;
    this.self = init.self;
    this.offsetSamples = [];
    this.sampleOffset(init.serverNow);
    this.resyncListeners.forEach((f) => f());
  }

  dispose() {
    this.disposed = true;
    socket.off('match:snapshot', this.onSnapshot);
    socket.off('match:self', this.onSelf);
    socket.off('match:events', this.onEvents);
    socket.off('match:denied', this.onDenied);
    this.eventListeners.clear();
    this.resyncListeners.clear();
    this.denyListeners.clear();
  }

  private sampleOffset(serverT: number) {
    const sample = serverT - Date.now();
    this.offsetSamples.push(sample);
    if (this.offsetSamples.length > 30) this.offsetSamples.shift();
    // The largest sample is the one with the least network delay.
    this.offset = Math.max(...this.offsetSamples);
  }

  get bank(): BankDef {
    return BANKS[this.init.bank];
  }

  /** Collision state for the shared movement and sight helpers. */
  get doorState(): DoorState {
    return { grid: this.bank.grid, open: this.latest.doors };
  }

  serverNow() {
    return Date.now() + this.offset;
  }

  private onSnapshot = (s: Snapshot) => {
    this.sampleOffset(s.t);
    this.snapshots.push(s);
    while (this.snapshots.length > 40) this.snapshots.shift();
    this.latest = s;
  };
  private onSelf = (s: SelfState) => {
    this.self = s;
  };
  private onEvents = (evts: GameEvent[]) => {
    for (const e of evts) {
      if (e.type === 'loot_taken') this.loot.delete(e.lootId);
      if (e.type === 'loot_spawned') e.items.forEach((l) => this.loot.set(l.id, l));
    }
    this.eventListeners.forEach((f) => f(evts));
  };
  private onDenied = ({ reason }: { reason: string }) => {
    this.denyListeners.forEach((f) => f(reason));
  };

  onGameEvents(f: Listener<GameEvent[]>) {
    this.eventListeners.add(f);
    return () => this.eventListeners.delete(f);
  }
  onResync(f: () => void) {
    this.resyncListeners.add(f);
    return () => this.resyncListeners.delete(f);
  }
  onDeny(f: Listener<string>) {
    this.denyListeners.add(f);
    return () => this.denyListeners.delete(f);
  }

  /** Interpolated remote entity states at (server now − delay). */
  sample(): { players: Map<string, PlayerNet>; guards: Map<number, GuardNet>; cameraAngles: Map<number, number> } {
    const rt = this.serverNow() - INTERP_DELAY_MS;
    const snaps = this.snapshots;
    let a = snaps[0];
    let b = snaps[snaps.length - 1];
    for (let i = snaps.length - 1; i > 0; i--) {
      if (snaps[i - 1].t <= rt) {
        a = snaps[i - 1];
        b = snaps[i];
        break;
      }
    }
    const span = b.t - a.t;
    const k = span > 0 ? Math.max(0, Math.min(1, (rt - a.t) / span)) : 1;
    const players = new Map<string, PlayerNet>();
    for (const pb of b.players) {
      const pa = a.players.find((p) => p.id === pb.id);
      if (!pa || Math.hypot(pb.x - pa.x, pb.y - pa.y) > 120) {
        players.set(pb.id, pb);
        continue;
      }
      players.set(pb.id, { ...pb, x: pa.x + (pb.x - pa.x) * k, y: pa.y + (pb.y - pa.y) * k, dir: pa.dir + angleDiff(pa.dir, pb.dir) * k });
    }
    const guards = new Map<number, GuardNet>();
    for (const gb of b.guards) {
      const ga = a.guards.find((g) => g.id === gb.id);
      if (!ga) {
        guards.set(gb.id, gb);
        continue;
      }
      guards.set(gb.id, { ...gb, x: ga.x + (gb.x - ga.x) * k, y: ga.y + (gb.y - ga.y) * k, dir: ga.dir + angleDiff(ga.dir, gb.dir) * k });
    }
    const cameraAngles = new Map<number, number>();
    for (const cb of b.cameras) {
      const ca = a.cameras.find((c) => c.id === cb.id);
      cameraAngles.set(cb.id, ca ? ca.angle + angleDiff(ca.angle, cb.angle) * k : cb.angle);
    }
    return { players, guards, cameraAngles };
  }

  // ── Outgoing ─────────────────────────────────────────────
  sendMove(x: number, y: number, dir: number, moving: boolean, force = false) {
    const now = performance.now();
    const changed = Math.abs(x - this.lastSent.x) > 0.05 || Math.abs(y - this.lastSent.y) > 0.05 || moving !== this.lastSent.moving;
    if (!changed && !force) return;
    if (!force && now - this.lastMoveSent < 50 && moving === this.lastSent.moving) return;
    this.lastMoveSent = now;
    this.lastSent = { x, y, moving };
    socket.volatile.emit('game:move', { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, dir: Math.round(dir * 100) / 100, moving, tp: this.self.tp });
  }
  interact(t: InteractTarget) {
    socket.emit('game:interact', t);
  }
  cancel() {
    socket.emit('game:cancel');
  }
  ability() {
    socket.emit('game:ability');
  }
  dash() {
    socket.emit('game:dash');
  }
  /** Try the jail lock at the moment currently on screen. */
  pick() {
    socket.emit('game:pick', { t: this.serverNow() });
  }
  rewind() {
    socket.emit('game:rewind');
  }
  gadget(slot: number) {
    socket.emit('game:gadget', { slot });
  }
  requestSync() {
    socket.emit('game:sync');
  }
}
