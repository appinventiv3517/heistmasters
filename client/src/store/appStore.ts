import { create } from 'zustand';
import type { Ack, BotSetup, MatchInit, MatchResults, ProfileStats, RoomSettings, RoomState, ClassId } from '@heist/shared';
import { audio } from '../services/audio';
import { getSessionId, loadProfile, resetSessionId, saveProfile, type StoredProfile } from '../services/profile';
import { loadSettings, saveSettings, type Settings } from '../services/settings';
import { emitAck, socket } from '../services/socket';

export type Screen = 'menu' | 'create' | 'solo' | 'join' | 'lobby' | 'game' | 'results' | 'howto' | 'leaderboard' | 'settings';
export type Tone = 'info' | 'success' | 'warn' | 'error';

export interface Toast {
  id: number;
  text: string;
  tone: Tone;
}

interface AppState {
  screen: Screen;
  connection: 'connecting' | 'connected' | 'reconnecting' | 'offline';
  online: number | null;
  profile: StoredProfile;
  stats: ProfileStats | null;
  settings: Settings;
  room: RoomState | null;
  matchInit: MatchInit | null;
  results: MatchResults | null;
  pendingJoin: string | null;
  replaced: boolean;
  profileOpen: boolean;
  busy: boolean;
  toasts: Toast[];

  go(screen: Screen): void;
  toast(text: string, tone?: Tone): void;
  dismissToast(id: number): void;
  setProfileOpen(open: boolean): void;
  updateProfile(name: string, avatar: StoredProfile['avatar']): Promise<string | null>;
  updateSettings(patch: Partial<Settings>): void;
  createRoom(settings: Partial<RoomSettings>): Promise<void>;
  playSolo(settings: Partial<RoomSettings>, classId: ClassId, bots: BotSetup[]): Promise<void>;
  addBot(bot: BotSetup): void;
  updateBot(playerId: string, patch: Partial<BotSetup>): void;
  joinRoom(code: string): Promise<string | null>;
  quickPlay(): Promise<void>;
  leaveRoom(): void;
  setReady(ready: boolean): void;
  setClass(classId: ClassId): void;
  changeSettings(s: Partial<RoomSettings>): void;
  kick(playerId: string): void;
  startHeist(): Promise<void>;
  voteRematch(vote: boolean): void;
  refreshStats(): void;
  takeOverSession(): void;
}

let toastId = 1;
const initialSettings = loadSettings();
audio.configure(initialSettings.volume, initialSettings.muted);


export const useApp = create<AppState>((set, get) => ({
  screen: 'menu',
  connection: 'connecting',
  online: null,
  profile: loadProfile(),
  stats: null,
  settings: initialSettings,
  room: null,
  matchInit: null,
  results: null,
  pendingJoin: null,
  replaced: false,
  profileOpen: false,
  busy: false,
  toasts: [],

  go(screen) {
    set({ screen });
  },
  toast(text, tone = 'info') {
    const id = toastId++;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, tone }] }));
    setTimeout(() => get().dismissToast(id), tone === 'error' ? 6000 : 4000);
  },
  dismissToast(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  setProfileOpen(open) {
    set({ profileOpen: open });
  },
  async updateProfile(name, avatar) {
    const prev = get().profile;
    if (socket.connected) {
      try {
        const r = await emitAck<Ack<{ name: string }>>((cb) => socket.emit('profile:update', { name, avatar }, cb));
        if (!r.ok) return r.error;
        name = r.data.name;
      } catch (e) {
        return (e as Error).message;
      }
    }
    const profile = { ...prev, name, avatar, named: true };
    saveProfile(profile);
    set({ profile });
    return null;
  },
  updateSettings(patch) {
    const settings = { ...get().settings, ...patch };
    saveSettings(settings);
    audio.configure(settings.volume, settings.muted);
    set({ settings });
  },
  async createRoom(settings) {
    if (!socket.connected) return get().toast('Not connected to the server yet.', 'error');
    set({ busy: true });
    try {
      const r = await emitAck<Ack<RoomState>>((cb) => socket.emit('room:create', { settings }, cb));
      if (!r.ok) return get().toast(r.error, 'error');
      set({ room: r.data, screen: 'lobby', results: null });
      audio.play('join');
    } catch (e) {
      get().toast((e as Error).message, 'error');
    } finally {
      set({ busy: false });
    }
  },
  async playSolo(settings, classId, bots) {
    if (!socket.connected) return get().toast('Not connected to the server yet.', 'error');
    set({ busy: true });
    try {
      const r = await emitAck<Ack<RoomState>>((cb) => socket.emit('room:solo', { settings, classId, bots }, cb));
      if (!r.ok) return get().toast(r.error, 'error');
      set({ room: r.data, screen: 'lobby', results: null });
      audio.play('join');
    } catch (e) {
      get().toast((e as Error).message, 'error');
    } finally {
      set({ busy: false });
    }
  },
  addBot(bot) {
    socket.emit('room:addBot', bot);
  },
  updateBot(playerId, patch) {
    socket.emit('room:updateBot', { playerId, ...patch });
  },
  async joinRoom(code) {
    if (!socket.connected) return 'Not connected to the server yet.';
    set({ busy: true });
    try {
      const r = await emitAck<Ack<RoomState>>((cb) => socket.emit('room:join', { code }, cb));
      if (!r.ok) return r.error;
      set({ room: r.data, screen: 'lobby', results: null, pendingJoin: null });
      audio.play('join');
      return null;
    } catch (e) {
      return (e as Error).message;
    } finally {
      set({ busy: false });
    }
  },
  async quickPlay() {
    if (!socket.connected) return get().toast('Not connected to the server yet.', 'error');
    set({ busy: true });
    try {
      const r = await emitAck<Ack<RoomState>>((cb) => socket.emit('room:quickplay', cb));
      if (!r.ok) return get().toast(r.error, 'error');
      set({ room: r.data, screen: 'lobby', results: null });
      audio.play('join');
    } catch (e) {
      get().toast((e as Error).message, 'error');
    } finally {
      set({ busy: false });
    }
  },
  leaveRoom() {
    socket.emit('room:leave');
    set({ room: null, matchInit: null, results: null, screen: 'menu' });
    clearRoomFromUrl();
  },
  setReady(ready) {
    socket.emit('room:ready', { ready });
  },
  setClass(classId) {
    socket.emit('room:class', { classId });
  },
  changeSettings(s) {
    socket.emit('room:settings', s);
  },
  kick(playerId) {
    socket.emit('room:kick', { playerId });
  },
  async startHeist() {
    try {
      const r = await emitAck<Ack>((cb) => socket.emit('room:start', cb));
      if (!r.ok) get().toast(r.error, 'warn');
    } catch (e) {
      get().toast((e as Error).message, 'error');
    }
  },
  voteRematch(vote) {
    socket.emit('room:rematch', { vote });
  },
  refreshStats() {
    if (!socket.connected) return;
    socket.emit('meta:stats', (r) => {
      if (r.ok) set({ stats: r.data });
    });
  },
  takeOverSession() {
    resetSessionId();
    set({ replaced: false, room: null, matchInit: null, screen: 'menu' });
    socket.connect();
  },
}));

export function clearRoomFromUrl() {
  const url = new URL(window.location.href);
  if (url.searchParams.has('room')) {
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  }
}

export function inviteUrl(code: string) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}

// ── Socket wiring ─────────────────────────────────────────────
let wired = false;
export function connectSocket() {
  if (wired) return;
  wired = true;
  const st = useApp;

  const fromUrl = new URLSearchParams(window.location.search).get('room');
  if (fromUrl) st.setState({ pendingJoin: fromUrl.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) });

  const hello = () => {
    const { profile } = st.getState();
    socket.emit('session:hello', { profileId: profile.profileId, sessionId: getSessionId(), name: profile.name, avatar: profile.avatar }, (r) => {
      if (!r.ok) {
        st.getState().toast(r.error, 'error');
        return;
      }
      st.setState({ connection: 'connected', online: r.data.online, stats: r.data.stats });
      const resumed = r.data.resumed;
      if (resumed) {
        const wasIn = st.getState().room;
        st.setState({ room: resumed });
        const meInMatch = resumed.players.find((p) => p.id === resumed.you)?.inMatch ?? false;
        if (resumed.status !== 'playing' || !meInMatch) {
          if (st.getState().screen !== 'results') st.setState({ screen: 'lobby' });
        }
        if (!wasIn) st.getState().toast('Reconnected to your room.', 'success');
      } else if (st.getState().room) {
        // The server no longer has us in a room (grace period expired or server restarted).
        st.setState({ room: null, matchInit: null });
        if (['lobby', 'game'].includes(st.getState().screen)) {
          st.setState({ screen: 'menu' });
          st.getState().toast('Your previous room is no longer available.', 'warn');
        }
      }
    });
  };

  socket.on('connect', () => {
    hello();
  });
  socket.on('disconnect', (reason) => {
    st.setState({ connection: reason === 'io client disconnect' ? 'offline' : 'reconnecting' });
  });
  socket.io.on('reconnect_attempt', () => st.setState({ connection: 'reconnecting' }));
  socket.on('connect_error', () => {
    if (st.getState().connection !== 'connected') st.setState({ connection: 'reconnecting' });
  });

  socket.on('meta:online', ({ count }) => st.setState({ online: count }));
  socket.on('session:replaced', () => {
    st.setState({ replaced: true, room: null, matchInit: null });
  });

  socket.on('room:state', (room) => {
    const s = st.getState();
    st.setState({ room });
    if (['menu', 'create', 'solo', 'join', 'howto', 'leaderboard', 'settings'].includes(s.screen) && s.room === null) st.setState({ screen: 'lobby' });
    if (s.screen === 'game' && room.status !== 'playing' && !s.results) st.setState({ screen: 'lobby', matchInit: null });
  });
  socket.on('room:kicked', ({ reason }) => {
    st.setState({ room: null, matchInit: null, screen: 'menu' });
    clearRoomFromUrl();
    st.getState().toast(reason, 'error');
  });
  socket.on('room:notice', ({ text, tone }) => st.getState().toast(text, tone === 'error' ? 'error' : tone === 'warn' ? 'warn' : 'info'));

  socket.on('match:init', (init) => {
    st.setState({ matchInit: init, results: null, screen: 'game' });
  });
  socket.on('match:end', (results) => {
    const won = results.winnerId === st.getState().matchInit?.you;
    audio.play(won ? 'win' : 'matchEnd');
    st.setState({ results, screen: 'results' });
    st.getState().refreshStats();
  });

  socket.connect();
}
