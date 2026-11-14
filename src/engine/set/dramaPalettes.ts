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
};
