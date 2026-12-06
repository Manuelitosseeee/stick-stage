import type React from "react";
import { TITLE_VARIATION } from "./fonts";

/**
 * Look 2.0 (`lettering: "modern"`) text treatment shared by cards, lists and slams: no stroke and
 * no hard offset shadow. Contrast comes from the dark ground plus a soft blurred shadow.
 */
export const MODERN_INK = {
  cream: "#F4EEE1",
  amber: "#FFB000",
  mint: "#3DDC97",
  coral: "#FF5A5F",
  sky: "#6EC6FF",
  ink: "#071318",
} as const;

/** A soft, blurred drop shadow for text of `size` px (replaces the stroke + offset shadow). */
export const softShadow = (size: number): string =>
  `0 ${Math.max(1, Math.round(size * 0.04))}px ${Math.round(size * 0.3)}px rgba(0,0,0,0.6)`;

/** A Fraunces title at `size`: weight 620, soft/wonky axes, slightly tight. */
export const modernTitle = (size: number, color: string = MODERN_INK.cream): React.CSSProperties => ({
  color,
  fontWeight: 620,
  fontVariationSettings: TITLE_VARIATION,
  letterSpacing: "-0.01em",
  textShadow: softShadow(size),
});
