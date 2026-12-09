// How long the battle result waits after the director's battle onDone. onDone already fires once the KO
// (boss collapse about 3.3 s, a duel or a hero defeat 2.0 s, shorter with reduced motion) and the victory pose
// have played, so this is only a short beat before the card.
export const RESULTS_DELAY_MS = 250;
