/**
 * A message being written, as a pure function of time: from `start`, each step (at `atMs` after
 * the insert comes up) backspaces to what it shares with the text on screen, then types the rest.
 * Deleting is quicker than typing, like a person who changed their mind.
 */
export type TypingStep = { atMs: number; text: string };

export const TYPE_MS = 95;
export const DELETE_MS = 45;

const common = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

/** The text on screen at `ms`, and whether the writer is mid-edit (the cursor holds steady then). */
export const typedAt = (start: string, steps: readonly TypingStep[], ms: number): { text: string; busy: boolean } => {
  let text = start;
  for (const s of steps) {
    if (ms < s.atMs) break;
    const keep = common(text, s.text);
    const del = text.length - keep;
    const t = ms - s.atMs;
    if (t < del * DELETE_MS) return { text: text.slice(0, text.length - Math.floor(t / DELETE_MS)), busy: true };
    const typed = Math.floor((t - del * DELETE_MS) / TYPE_MS);
    const add = s.text.length - keep;
    if (typed < add) return { text: s.text.slice(0, keep + typed), busy: true };
    text = s.text;
  }
  return { text, busy: false };
};
