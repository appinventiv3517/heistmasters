import { create } from 'zustand';
import type { ClassId, Phase, PlayerStatus, SelfState } from '@heist/shared';

export interface HudPrompt {
  key: string;
  text: string;
  sub?: string;
  ok: boolean;
}

export interface HudRow {
  id: string;
  name: string;
  color: number;
  classId: ClassId;
  secured: number;
  carried: number;
  status: PlayerStatus;
  connected: boolean;
  isYou: boolean;
}

export interface FeedItem {
  id: number;
  text: string;
  tone: 'info' | 'loot' | 'warn' | 'danger';
  at: number;
}

export interface Banner {
  id: number;
  title: string;
  sub?: string;
  tone: 'info' | 'warn' | 'danger' | 'success';
}

interface HudState {
  phase: Phase;
  remaining: number;
  alarm: number;
  active: number;
  total: number;
  self: SelfState | null;
  prompt: HudPrompt | null;
  rows: HudRow[];
  feed: FeedItem[];
  banner: Banner | null;
  scoreboard: boolean;
  paused: boolean;
  gadgetSlot: number;
  cine: boolean; // letterboxed moment: opening shot or jail
  surge: 'double' | 'blackout' | null;
  flash: number; // timestamp of last "you were detected" flash
  serverOffset: number;
  set(p: Partial<HudState>): void;
  pushFeed(text: string, tone?: FeedItem['tone']): void;
  showBanner(title: string, sub?: string, tone?: Banner['tone'], ms?: number): void;
  reset(): void;
}

let feedId = 1;
let bannerId = 1;

const initial = {
  phase: 'prep' as Phase,
  remaining: 0,
  alarm: 0,
  active: 0,
  total: 0,
  self: null,
  prompt: null,
  rows: [],
  feed: [],
  banner: null,
  scoreboard: false,
  paused: false,
  gadgetSlot: 0,
  cine: false,
  surge: null,
  flash: 0,
  serverOffset: 0,
};

export const useHud = create<HudState>((set, get) => ({
  ...initial,
  set: (p) => set(p),
  pushFeed(text, tone = 'info') {
    const item = { id: feedId++, text, tone, at: Date.now() };
    set((s) => ({ feed: [...s.feed.slice(-5), item] }));
    setTimeout(() => set((s) => ({ feed: s.feed.filter((f) => f.id !== item.id) })), 6000);
  },
  showBanner(title, sub, tone = 'info', ms = 2600) {
    const b = { id: bannerId++, title, sub, tone };
    set({ banner: b });
    setTimeout(() => {
      if (get().banner?.id === b.id) set({ banner: null });
    }, ms);
  },
  reset: () => set({ ...initial }),
}));

/** Shared input state written by keyboard and the on-screen touch controls. */
export const inputState = {
  touchX: 0,
  touchY: 0,
  touchActive: false,
  queued: [] as ('interact' | 'ability' | 'gadget' | 'cycle' | 'rewind' | 'dash')[],
};
