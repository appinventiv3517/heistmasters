import type { BankDef, BankId } from '../map';
import { CLOCKWORK } from './clockwork';
import { DEEPWATER } from './deepwater';
import { MERIDIAN } from './meridian';
import { STARFALL } from './starfall';

export const BANKS: Record<BankId, BankDef> = { meridian: MERIDIAN, deepwater: DEEPWATER, starfall: STARFALL, clockwork: CLOCKWORK };
export const BANK_IDS: BankId[] = ['meridian', 'deepwater', 'starfall', 'clockwork'];
export const DEFAULT_BANK: BankId = 'meridian';

export function isBankId(v: unknown): v is BankId {
  return typeof v === 'string' && (BANK_IDS as string[]).includes(v);
}
