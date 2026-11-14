/**
 * Drama beds (CC0, synthesized). `calm`: an unhurried establishing bed for B-roll (exteriors,
 * empty rooms) before a scene turns: warm major-seventh pads, a soft low root and a slow
 * plucked arpeggio. 72 bpm, four bars, loops seamlessly.
 */
import { env, filter, mix, osc, perc, type Sig } from "./synth";

const BEAT = 60 / 72;
const BAR = BEAT * 4;
const T = BAR * 4;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
type Part = [Sig, number, number];

/** A long, soft pad: detuned sines and a triangle, slow swell and release inside the bar. */
const pad = (notes: number[], len: number): Sig =>
  env(
    mix(len, ...notes.flatMap((n): Part[] => [[osc(len, () => hz(n) * 1.002), 0.45, 0], [osc(len, () => hz(n) * 0.998, "tri"), 0.25, 0]])),
    (t) => Math.min(1, t / 1.2) * Math.min(1, (len - t) / 0.9),
  );
const pluck = (n: number, len = 1.6): Sig => filter(mix(len, [env(osc(len, () => hz(n)), perc(0.004, 2.6))], [env(osc(len, () => hz(n) * 2), perc(0.004, 5)), 0.2]), "lp", () => 2400, 0.7);
const low = (n: number, len: number): Sig => env(osc(len, () => hz(n)), (t) => Math.min(1, t / 0.3) * Math.min(1, (len - t) / 0.6));

/** Imaj7 – vi7 – IVmaj7 – V(sus) in D: hopeful, a little wistful. */
const CHORDS = [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 62, 64, 69]];
const ROOTS = [38, 35, 31, 33];

export const calm = (): Sig => {
  const parts: Part[] = [];
  CHORDS.forEach((c, b) => {
    parts.push([pad(c, BAR), 0.3, b * BAR]);
    parts.push([low(ROOTS[b]!, BAR), 0.35, b * BAR]);
    // Up the chord on the off-beats, one octave above the pad.
    c.forEach((n, k) => parts.push([pluck(n + 12), 0.12, b * BAR + BEAT * (0.5 + k)]));
  });
  return mix(T, ...parts);
};
