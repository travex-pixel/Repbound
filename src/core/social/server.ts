// Entry point bundled for the Supabase edge functions (see supabase/README.md, "Bundle the shared core").
// Re-exports only what the server needs, so the bundle stays small and has no DOM or browser dependency.
export { resolveChallenge, type LedgerSide, type ResolvedChallenge } from './resolve';
export { cardFromLedger } from './card';
export { validateWorkout } from '../workouts';
export { RULES_VERSION } from '../progression';
export { SIM_VERSION } from '../types';
export { sanitizeHeroConfig, type HeroConfig } from './heroConfig';
