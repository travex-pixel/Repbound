// Keep lines short enough for a single compact speech bubble.
// Variants change at session boundaries. Dialogue Off silences speech.
export const lines = {
  Supportive: ['Ready when you are.', 'We did it together.', 'That was a good one.'],
  Dry: ['Brought my good socks.', 'I counted twice.', 'Great. Now snacks.'],
  Hype: ['Let’s go!', 'That’s our set!', 'We nailed it!'],
};
export type Voice = keyof typeof lines;
export function voiceOf(s: string | null): Voice {
  return s === 'Dry' || s === 'Hype' ? s : 'Supportive';
}
