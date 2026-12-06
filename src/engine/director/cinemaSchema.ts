import { z } from "zod";
import { AnchorSchema } from "./anchor";

/** Drama cue fields (format plugins F2). Their compile and look tables are in `cinema.ts`. */
export const LIGHT_MOODS = ["neutral", "day", "fluorescent", "dusk", "night", "tense", "memory", "glow", "lowkey", "window", "blinds"] as const;
export type LightMood = (typeof LIGHT_MOODS)[number];

const at = AnchorSchema.optional();

/** Beat fields. Spread into `BeatSchema`. */
export const CinemaBeatFields = {
  /** A slow push-in from `at` over `durationMs` (default: to the beat's end). About `on`'s head, else the shot's center. Ends at the next cut. */
  push: z
    .strictObject({
      at,
      on: z.string().min(1).optional(),
      /** Zoom over the move: above 1 pushes in, below 1 pulls back (never wider than the full frame). */
      factor: z.number().min(0.4).max(2.5).default(1.15),
      durationMs: z.number().min(300).max(20000).optional(),
      /** Drift sideways while pushing (a dolly): fraction of the frame width, + is right. With `factor: 1`, a pure pan. */
      pan: z.number().min(-0.5).max(0.5).optional(),
      /** Drift up (+) or down (−) while pushing (a crane): fraction of the frame height. */
      rise: z.number().min(-0.5).max(0.5).optional(),
    })
    .optional(),
  /** Change the lighting mood from `at`, crossfading over `fadeMs`. Holds into later scenes until a scene sets its own. */
  light: z.strictObject({ mood: z.enum(LIGHT_MOODS), at, fadeMs: z.number().min(0).max(5000).default(600) }).optional(),
  /** Cut (or fade, `fadeMs`) to black from `at` to the beat's end (the scene's end on its last beat). Sound plays on; captions show over black. */
  black: z.union([z.literal(true), z.strictObject({ at, fadeMs: z.number().min(0).max(3000).default(0) })]).optional(),
  /** A music cue from `at`: a bed id from the manifest, or `"stop"`. Crossfades over `fadeMs`; ducks smoothly under dialog. */
  score: z
    .strictObject({ cue: z.string().min(1), at, fadeMs: z.number().min(0).max(8000).default(800), gain: z.number().min(0).max(1).optional(), ducked: z.number().min(0).max(1).optional() })
    .optional(),
};

/** Scene (and single-scene skit) field: the mood the scene opens in. */
export const SceneLightField = { light: z.enum(LIGHT_MOODS).optional() };

/** `overlay` fields: the subtitle spot and look, and the letterbox. */
export const FrameOverlayFields = {
  /** Subtitle spot: y (fraction of height) and px size, clamped to the safe area (`plain`: not clamped). Omitted: the style's. */
  captions: z
    .strictObject({
      y: z.number().min(0).max(1).optional(),
      fontSize: z.number().int().min(24).max(140).optional(),
      /** `plain`: film subtitles (white, medium weight, soft shadow, no word highlight or pop). Default `bold`. */
      look: z.enum(["bold", "plain"]).optional(),
    })
    .optional(),
  /** Black bars to this picture aspect (2.39 = scope). The camera keeps heads inside the picture band. */
  letterbox: z.number().min(1.5).max(3).optional(),
  /** A long lens: in face and over-the-shoulder shots the set behind the cast goes soft. */
  depthOfField: z.boolean().optional(),
};
