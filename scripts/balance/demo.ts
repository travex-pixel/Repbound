// Demo profiles must land where the design says (src/core/demo/profiles.ts).
import { generateDemoProfile, DEMO_PROFILE_IDS } from '../../src/core/demo';
import { computeProgress } from '../../src/core/progression';
import { Tolerances } from './report';

const WANT: Record<string, { stage: number; archetype: string }> = {
  day1: { stage: 0, archetype: 'iron' },
  'iron-week2': { stage: 1, archetype: 'iron' },
  'gale-developed': { stage: 2, archetype: 'gale' },
  'flow-developed': { stage: 2, archetype: 'flow' },
  'hybrid-advanced': { stage: 3, archetype: 'gale+iron' },
};
const STAGES = ['Novice', 'Trained', 'Forged', 'Ascendant'];

export interface DemoRow { id: string; level: number; stage: string; archetype: string; sessions: number; share: Record<string, number> }

export function runDemo(T: Tolerances): DemoRow[] {
  const rows: DemoRow[] = [];
  for (const id of DEMO_PROFILE_IDS) {
    const p = generateDemoProfile(id, '2026-12-09T07:30:00+10:00');
    const pr = computeProgress(p.workouts);
    rows.push({ id, level: pr.level, stage: STAGES[pr.stage], archetype: pr.archetype.id, sessions: p.workouts.length, share: pr.familyShare });
    const w = WANT[id];
    T.check('Demo', `demo-${id}-stage`, `${id} stage is ${STAGES[w.stage]} (1 = yes)`, pr.stage === w.stage ? 1 : 0, 1, 1);
    if (id !== 'day1') T.check('Demo', `demo-${id}-arch`, `${id} archetype is ${w.archetype} (1 = yes)`, pr.archetype.id === w.archetype ? 1 : 0, 1, 1);
  }
  return rows;
}
