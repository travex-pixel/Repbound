// An attack plan: the data a fighter executes through windup -> strike(s) -> recover.
export interface Plan {
  move: string; // event move id, e.g. 'light', 'ability.ember-cleave', 'boss.hammerfall'
  kind: 'light' | 'heavy' | 'ability' | 'signature' | 'counter' | 'boss';
  abilityId?: string;
  hits: number[]; // power of each hit
  windup: number; // seconds before the first hit
  hitWindupTicks: number; // ticks of windup before later hits
  recover: number; // seconds
  stamina: number;
  heavy: boolean;
  ignoreDef: number; // 0..1
  unblockable: boolean;
  noDodge: boolean;
  noCounter: boolean;
  /** Max distance to start the plan (arena units). */
  reach: number;
  /** Max distance at which a strike connects. */
  hitReach: number;
  /** Close to this gap during the windup (leap, dash, counter step). */
  lungeGap?: number;
  knock: number;
  /** Fixed windup in ticks (overrides seconds, not scaled by speed). */
  windupTicks?: number;
}
