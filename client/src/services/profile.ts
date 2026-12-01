import { AVATAR_COLORS, AVATAR_EMOJIS, type Avatar } from '@heist/shared';

export interface StoredProfile {
  profileId: string;
  name: string;
  avatar: Avatar;
  named: boolean; // has the player confirmed a name yet?
}

const PROFILE_KEY = 'hm.profile.v1';
const SESSION_KEY = 'hm.session.v1';

const ADJ = ['Silent', 'Velvet', 'Midnight', 'Neon', 'Shadow', 'Golden', 'Crimson', 'Swift', 'Sly', 'Phantom', 'Iron', 'Lucky'];
const NOUN = ['Fox', 'Raccoon', 'Viper', 'Owl', 'Cat', 'Wolf', 'Magpie', 'Jackal', 'Ferret', 'Lynx', 'Shark', 'Moth'];

export function randomName(): string {
  const a = ADJ[Math.floor(Math.random() * ADJ.length)];
  const n = NOUN[Math.floor(Math.random() * NOUN.length)];
  return `${a} ${n}`.slice(0, 16);
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'x'.repeat(32).replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
}

function safeGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function safeSet(storage: Storage | undefined, key: string, v: string) {
  try {
    storage?.setItem(key, v);
  } catch {
    /* storage unavailable (private mode) – fall back to in-memory */
  }
}

let memoryProfile: StoredProfile | null = null;
let memorySession: string | null = null;

export function loadProfile(): StoredProfile {
  if (memoryProfile) return memoryProfile;
  const raw = safeGet(globalThis.localStorage, PROFILE_KEY);
  if (raw) {
    try {
      const p = JSON.parse(raw) as StoredProfile;
      if (p.profileId && p.name) {
        memoryProfile = p;
        return p;
      }
    } catch {
      /* ignore */
    }
  }
  memoryProfile = {
    profileId: uuid(),
    name: randomName(),
    avatar: { emoji: Math.floor(Math.random() * AVATAR_EMOJIS.length), color: Math.floor(Math.random() * AVATAR_COLORS.length) },
    named: false,
  };
  saveProfile(memoryProfile);
  return memoryProfile;
}

export function saveProfile(p: StoredProfile) {
  memoryProfile = p;
  safeSet(globalThis.localStorage, PROFILE_KEY, JSON.stringify(p));
}

/** Per-tab session id: survives refreshes (for reconnection) but differs between tabs. */
export function getSessionId(): string {
  if (memorySession) return memorySession;
  memorySession = safeGet(globalThis.sessionStorage, SESSION_KEY) ?? uuid();
  safeSet(globalThis.sessionStorage, SESSION_KEY, memorySession);
  return memorySession;
}

export function resetSessionId(): string {
  memorySession = uuid();
  safeSet(globalThis.sessionStorage, SESSION_KEY, memorySession);
  return memorySession;
}
