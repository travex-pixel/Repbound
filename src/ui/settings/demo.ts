import { DEMO_PROFILE_IDS, generateDemoProfile, type DemoProfileId } from '../../core/demo/profiles';

export { DEMO_PROFILE_IDS };
const cache = new Map<string, { label: string; blurb: string }>();

/** Label and one-line blurb of a demo profile, taken from the profile itself so they never drift. */
export function demoInfo(id: string, nowIso: string): { label: string; blurb: string } {
  const hit = cache.get(id);
  if (hit) return hit;
  let info = { label: id, blurb: '' };
  try {
    const p = generateDemoProfile(id as DemoProfileId, nowIso);
    info = { label: p.label, blurb: p.blurb };
  } catch { /* unknown id: show the raw id */ }
  cache.set(id, info);
  return info;
}
