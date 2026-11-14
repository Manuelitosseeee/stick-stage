/** Drama SFX (The List): the Clarity chime (cheerful, two notes) and the cliffhanger sting (a hit, then nothing). */
import { env, filter, mix, noise, osc, perc, type Sig } from "./synth";

const bell = (hz: number, len: number): Sig => mix(len, [env(osc(len, () => hz), perc(0.002, 5))], [env(osc(len, () => hz * 2.01), perc(0.002, 9)), 0.25]);

export const DRAMA_SOUNDS = [
  { id: "clarity-chime", gain: 0.6, tags: ["notification", "app", "chime", "drama"], make: (): Sig => mix(0.9, [bell(1318.5, 0.7), 0.8, 0], [bell(1975.5, 0.75), 0.8, 0.13]) },
  {
    id: "sting",
    gain: 0.9,
    tags: ["cliffhanger", "hit", "drama", "end"],
    make: (): Sig =>
      mix(
        2.2,
        [env(osc(1.6, (t) => 42 + 90 * Math.exp(-t * 22)), perc(0.002, 2.4)), 1],
        [env(filter(noise(0.6, 7), "lp", () => 1800, 0.8), perc(0.001, 9)), 0.5],
        [env(osc(2, () => 98, "saw"), perc(0.01, 1.6)), 0.25],
      ),
  },
];
