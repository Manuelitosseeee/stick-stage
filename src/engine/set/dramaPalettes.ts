import type { Palette } from "./palettes";

/**
 * Drama establishing shots (B-roll exteriors with no cast, `format: "series"`). Dark grounds, so
 * each carries a `rim` in case a cast member ever stands in one.
 */
export const DRAMA_PALETTES: Record<string, Palette> = {
  /** A city at dusk from above (`city-aerial`): far haze, glass, warm low sun, lit windows. */
  "city-dusk": {
    wallA: "#5a5f86",
    wallB: "#2f3658",
    floor: "#1f2440",
    accent: "#f0a070",
    shade: "#4a5482",
    sky: "#f3c2a0",
    detail: "#3a4475",
    glow: "#ffd68a",
    rim: "#f3e2d0",
  },
  /** The city on a clear morning (`city-aerial`): pale blue sky, light haze, glass catching the sun. */
  "city-morning": {
    wallA: "#9fb0cc",
    wallB: "#6f84a8",
    floor: "#6a7ba2",
    accent: "#ffe2b0",
    shade: "#7d93bd",
    sky: "#e6eef6",
    detail: "#7fa2d6",
    glow: "#fff2cf",
  },
  /** The same city late at night (`city-aerial` variant `night`): ink sky, cold haze, few lit windows. */
  "city-night": {
    wallA: "#2c3352",
    wallB: "#1c2238",
    floor: "#11152a",
    accent: "#8fa0d8",
    shade: "#2a3150",
    sky: "#3b4670",
    detail: "#1a2040",
    glow: "#ffd68a",
    rim: "#d9def0",
  },
};
