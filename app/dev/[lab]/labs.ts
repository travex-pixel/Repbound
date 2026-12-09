// Development labs: art and engine test benches, unlinked from the game (rig lab, environment lab).
export const LAB_IDS = ['riglab', 'envlab'] as const;
export type LabId = (typeof LAB_IDS)[number];
