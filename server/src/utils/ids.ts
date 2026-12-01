import { randomBytes, randomUUID } from 'node:crypto';
import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '@heist/shared';

export function roomCode(): string {
  const bytes = randomBytes(ROOM_CODE_LENGTH);
  let s = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) s += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  return s;
}

export function shortId(): string {
  return randomBytes(6).toString('base64url');
}

export function uuid(): string {
  return randomUUID();
}

export function isUuidLike(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v);
}
