import { z } from "zod";

/** Where an overlay sits in its beat: `atMs` after the beat starts, for `durationMs` (default: to the beat's end). */
const timing = {
  beat: z.string().min(1),
  atMs: z.number().min(0).max(20000).default(0),
  durationMs: z.number().min(300).max(20000).optional(),
};

/** A full-frame cutaway to a device screen: an app header, a heading, up to six rows, a notification. */
export const InsertSchema = z.strictObject({
  ...timing,
  device: z.enum(["laptop", "phone", "monitor", "tv"]).default("laptop"),
  /** Monospace text (a terminal, a log). */
  mono: z.boolean().default(false),
  /** The app's name in the header bar (fictional). */
  app: z.string().min(1).max(24),
  heading: z.string().min(1).max(60).optional(),
  /** A message under the heading (an email, a chat): plain text, blank lines split paragraphs. */
  body: z.string().min(1).max(360).optional(),
  /** The body being written: each step (ms after the insert is up) backspaces to the shared start and types the new text. */
  typing: z.array(z.strictObject({ atMs: z.number().min(0).max(20000), text: z.string().max(360) })).max(8).optional(),
  rows: z
    .array(z.strictObject({ label: z.string().min(1).max(28), value: z.string().max(16).default(""), flag: z.boolean().default(false) }))
    .max(6)
    .default([]),
  /** A notification sliding in from the top after `toastMs`. */
  toast: z.string().min(1).max(60).optional(),
  toastMs: z.number().min(0).max(20000).default(600),
  /** Rows reveal one by one this far apart (0: all at once). */
  staggerMs: z.number().min(0).max(2000).default(180),
});
export type Insert = z.infer<typeof InsertSchema>;

/** The episode's ticking clock: a big value and a label ("6" / "WEEKS LEFT"). */
export const CountdownSchema = z.strictObject({
  ...timing,
  durationMs: z.number().min(600).max(10000).default(2400),
  value: z.string().min(1).max(12),
  label: z.string().min(1).max(30),
  /** `corner`: low right over the picture. `card`: the show's signature, centred on black. */
  style: z.enum(["corner", "card"]).default("corner"),
});

/** Plain words on black ("TWELVE HOURS EARLIER"): a time jump or a place, never dialogue. */
export const TitleCardSchema = z.strictObject({
  ...timing,
  durationMs: z.number().min(800).max(8000).default(2600),
  text: z.string().min(1).max(40),
});

/** Ceiling light panels in the dark that click on one by one (someone walking closer). */
export const PanelsSchema = z.strictObject({
  ...timing,
  /** When each panel comes on, ms after `atMs`, far to near. */
  onMs: z.array(z.number().min(0).max(20000)).min(1).max(6),
  /** Each panel's x, fraction of the frame, far to near. Default: from the right edge inwards. */
  xs: z.array(z.number().min(0).max(1)).max(6).optional(),
});

/** Who someone is, the first time they're on screen: "REED" / "Lead developer". */
export const NameCardSchema = z.strictObject({
  ...timing,
  durationMs: z.number().min(1200).max(6000).default(2800),
  name: z.string().min(1).max(24),
  role: z.string().min(1).max(40).optional(),
});

export const SeriesSchema = z.strictObject({
  show: z.string().min(1).max(40),
  season: z.number().int().min(1).max(20),
  episode: z.number().int().min(1).max(99),
  /** The episode title, shown under the show name after the recap. */
  title: z.string().min(1).max(60).optional(),
  /** The scene the show title opens over (an establishing shot after a flash-forward). Default: the first scene after the recap. */
  titleScene: z.string().min(1).optional(),
  /** Recap scenes at the head of the episode: banner, memory grade. They must come first. */
  previously: z.strictObject({ scenes: z.array(z.string().min(1)).min(1).max(6), label: z.string().min(1).max(40).optional() }).optional(),
  countdown: CountdownSchema.optional(),
  inserts: z.array(InsertSchema).max(12).default([]),
  titles: z.array(TitleCardSchema).max(6).default([]),
  panels: z.array(PanelsSchema).max(4).default([]),
  /** Name and role cards, low left, one per character's first appearance. */
  names: z.array(NameCardSchema).max(8).default([]),
});
export type Series = z.infer<typeof SeriesSchema>;
