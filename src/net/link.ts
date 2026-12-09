// Account linking decisions (pure). Directive: never silently overwrite connected data, never auto-merge ledgers,
// demo saves never become competitive data.
import { PLAYER_SLOT } from '../core/save/schema';

export interface ProgressSummary {
  /** Save slot the summary was taken from, or null for a remote account. 'player' is the real save; 'demo:*' is a demo hero. */
  slot: string | null;
  workouts: number;
  level: number;
  /** Total XP or the nearest equivalent; informational for the choice sheet. */
  xp?: number;
  /** ISO time of the newest workout, for the choice sheet. */
  lastWorkoutAt?: string;
}

export type LinkPlan =
  | { action: 'upload-local'; reason: string }
  | { action: 'use-remote'; reason: string }
  | { action: 'choose'; reason: string };

export const isDemoSlot = (slot: string | null | undefined): boolean => typeof slot === 'string' && slot.startsWith('demo:');

/** True only for the player's own real save. Demo slots, unknown slots and null can never be uploaded. */
export function canUploadSlot(slot: string | null | undefined): boolean {
  return slot === PLAYER_SLOT;
}

const isEmpty = (s: ProgressSummary) => s.workouts <= 0;

/**
 * Local save vs remote account.
 * - local empty or demo        -> use-remote (nothing of the player's own to lose; demo data is never uploaded)
 * - remote empty (and local real) -> upload-local
 * - both have progress          -> choose: the player picks one side; ledgers are never merged automatically.
 */
export function planLink(local: ProgressSummary, remote: ProgressSummary): LinkPlan {
  if (isDemoSlot(local.slot) || isEmpty(local)) return { action: 'use-remote', reason: isDemoSlot(local.slot) ? 'Demo heroes are never uploaded.' : 'This device has no progress yet.' };
  if (isEmpty(remote)) return { action: 'upload-local', reason: 'The account has no progress yet.' };
  return { action: 'choose', reason: 'Both this device and the account have progress. Pick which one to keep; they are not merged.' };
}

export class DemoUploadError extends Error {
  constructor() { super('Demo saves are never uploaded or used for competitive play.'); this.name = 'DemoUploadError'; }
}

export function assertUploadable(slot: string | null | undefined): void {
  if (!canUploadSlot(slot)) throw new DemoUploadError();
}
