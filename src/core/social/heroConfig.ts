// profiles.hero_config is cosmetic and player-written, so it is untrusted input to the edge functions.
// The database rejects a malformed shape (public.hero_config_valid, migration 0002); this is the second layer:
// both functions repair whatever they read with the same rules the client save uses, then clamp the loadout
// to the ledger (validateLoadout in cardFromLedger). Pure; bundled for the edge functions via ./server.
import type { HeroAppearance, Loadout } from '../types';
import { sanitizeAppearance } from '../character/appearance';
import { sanitizeLoadout } from '../save/sanitize';

export interface HeroConfig { appearance: HeroAppearance; loadout: Loadout }

/** Repair an untrusted hero_config. Never throws; unknown keys are dropped; absent parts take the defaults. */
export function sanitizeHeroConfig(raw: unknown): HeroConfig {
  const c = (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  return { appearance: sanitizeAppearance(c.appearance), loadout: sanitizeLoadout(c.loadout) };
}
