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

// The List's score (bible "Music and sound"): main theme, tension bed, warm motif, the tick.
const hz2 = hz;
const piano = (n: number, len = 2.2): Sig =>
  filter(mix(len, [env(osc(len, () => hz2(n)), perc(0.003, 1.8))], [env(osc(len, () => hz2(n) * 2), perc(0.003, 3.2)), 0.25], [env(osc(len, () => hz2(n) * 3), perc(0.002, 5)), 0.08]), "lp", () => 2600, 0.7);
const pulse = (n: number, len: number): Sig => filter(env(osc(len, () => hz2(n), "saw"), perc(0.004, 9)), "lp", () => 900, 1.2);

/** Main theme: a muted piano line over a pulsing synth, A minor, 90 bpm, four bars. */
export const theme = (): Sig => {
  const beat = 60 / 90;
  const bar = beat * 4;
  const parts: Part[] = [];
  const roots = [45, 41, 43, 40];
  roots.forEach((r, b) => {
    for (let e = 0; e < 8; e++) parts.push([pulse(r + (e % 4 === 2 ? 12 : 0), beat / 2), 0.22, b * bar + (e * beat) / 2]);
    parts.push([pad([r + 24, r + 27, r + 31], bar), 0.16, b * bar]);
  });
  [76, 72, 74, 71, 72, 69, 71, 68].forEach((n, i) => parts.push([piano(n), 0.32, i * beat * 2]));
  return mix(bar * 4, ...parts);
};

/** Tension bed: a low detuned drone and a heartbeat kick (lub-dub at 64 bpm), eight seconds. */
export const tension = (): Sig => {
  const T = 60 / 64 * 8;
  const drone = filter(mix(T, [osc(T, () => hz2(33) * 1.004, "saw"), 0.5], [osc(T, () => hz2(33) * 0.996, "saw"), 0.5], [osc(T, () => hz2(40), "tri"), 0.3]), "lp", (t) => 160 + 60 * Math.sin(t * 0.8), 0.9);
  const thump = (): Sig => env(osc(0.3, (t) => 48 + 70 * Math.exp(-t * 30)), perc(0.002, 11));
  const parts: Part[] = [[env(drone, (t) => Math.min(1, t / 1.5, (T - t) / 1.5 + 0.6)), 0.6, 0]];
  for (let k = 0; k < 8; k++) {
    parts.push([thump(), 0.9, k * (60 / 64)]);
    parts.push([thump(), 0.55, k * (60 / 64) + 0.22]);
  }
  return mix(T, ...parts);
};

/** Warm motif: a fingerpicked guitar figure in G (plucked, bright then soft), 84 bpm, four bars. */
export const warm = (): Sig => {
  const beat = 60 / 84;
  const bar = beat * 4;
  const guitar = (n: number, len = 1.4): Sig => filter(mix(len, [env(osc(len, () => hz2(n), "saw"), perc(0.002, 3.5)), 0.6], [env(osc(len, () => hz2(n) * 2, "tri"), perc(0.002, 5)), 0.3]), "lp", (t) => 2800 * Math.exp(-t * 2.5) + 700, 0.8);
  const shapes = [[43, 55, 59, 62, 67], [40, 52, 55, 59, 64], [36, 48, 55, 60, 64], [38, 50, 54, 57, 62]];
  const parts: Part[] = [];
  shapes.forEach((c, b) => [0, 2, 3, 4, 1, 3, 2, 4].forEach((k, e) => parts.push([guitar(c[k]!), e === 0 ? 0.32 : 0.22, b * bar + (e * beat) / 2])));
  return mix(bar * 4, ...parts);
};

/** The tick: a clock that slowly drifts out of time (each tick a little late, then catching up). */
export const tick = (): Sig => {
  const T = 12;
  const click = (): Sig => filter(env(osc(0.05, () => 3200, "square"), perc(0.0005, 140)), "bp", () => 2400, 2);
  const parts: Part[] = [];
  for (let k = 0; k < 12; k++) parts.push([click(), k % 2 ? 0.55 : 0.75, k + 0.06 * Math.sin(k * 1.3) + (k > 6 ? 0.04 * (k - 6) : 0)]);
  return mix(T, ...parts);
};
