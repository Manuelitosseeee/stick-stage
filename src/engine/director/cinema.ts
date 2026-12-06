import type { MusicManifest } from "../audio/music";
import { easeInOutSine } from "../lib/easing";
import { clamp } from "../lib/math";
import type { Library } from "../rig/actorState";
import type { SetDef } from "../set/schema";
import { clampCamera, headInStage } from "../shots/framing";
import type { Camera } from "../shots/Stage";
import type { LightMood } from "./cinemaSchema";
import { unknownId, type Diagnostic } from "./diagnostics";
import { anchorFrame, msToFrame, type LaidBeat } from "./layout";
import { stageActorsAt } from "./placement";
import type { CastTrack, ProgramScene, ShotKey } from "./timeline";

/**
 * Drama camera, light and score cues (format plugins F2). Every field is optional: a skit that
 * names none compiles to the same timeline as before. Close-ups are the existing
 * `shot: { framing: "close", on }`.
 */

export { CinemaBeatFields, LIGHT_MOODS, SceneLightField, type LightMood } from "./cinemaSchema";

/** A colour grade over the stage: multiply tint, CSS filter, vignette. Captions and cards are not graded. */
export type LightLook = {
  tint: [number, number, number];
  tintAlpha: number;
  saturate: number;
  brightness: number;
  contrast: number;
  vignette: number;
  /** A soft pool of key light on screen (fractions of the frame) lifting that side; the rest falls off. */
  key?: { x: number; y: number; alpha: number };
  /** Venetian-blind shadows across the frame: band darkness, tilt in degrees, band period (fraction of H). */
  stripes?: { alpha: number; angle: number; period: number };
};

export const LIGHT_LOOKS: Record<LightMood, LightLook> = {
  neutral: { tint: [255, 255, 255], tintAlpha: 0, saturate: 1, brightness: 1, contrast: 1, vignette: 0 },
  day: { tint: [255, 244, 220], tintAlpha: 0.1, saturate: 1.05, brightness: 1.03, contrast: 1, vignette: 0.1 },
  fluorescent: { tint: [205, 238, 218], tintAlpha: 0.18, saturate: 0.85, brightness: 1.02, contrast: 1.05, vignette: 0.18 },
  dusk: { tint: [255, 170, 110], tintAlpha: 0.24, saturate: 1, brightness: 0.92, contrast: 1, vignette: 0.3 },
  night: { tint: [70, 90, 160], tintAlpha: 0.4, saturate: 0.7, brightness: 0.72, contrast: 1.05, vignette: 0.5 },
  tense: { tint: [200, 62, 55], tintAlpha: 0.2, saturate: 0.5, brightness: 0.8, contrast: 1.22, vignette: 0.74 },
  memory: { tint: [240, 215, 170], tintAlpha: 0.26, saturate: 0.35, brightness: 1.02, contrast: 0.9, vignette: 0.45 },
  glow: { tint: [90, 140, 220], tintAlpha: 0.36, saturate: 0.6, brightness: 0.66, contrast: 1.1, vignette: 0.65 },
  /** Hard drama: a warm practical key from frame left, deep falloff, crushed corners. */
  lowkey: { tint: [255, 186, 124], tintAlpha: 0.28, saturate: 0.7, brightness: 0.68, contrast: 1.3, vignette: 0.85, key: { x: 0.3, y: 0.32, alpha: 0.48 } },
  /** Grey daylight through a window on frame right: cool, contrasty, faces half lit. */
  /** Afternoon through venetian blinds (a glass office): warm, striped, faces cut by shadow. */
  blinds: { tint: [255, 226, 180], tintAlpha: 0.16, saturate: 0.85, brightness: 0.88, contrast: 1.18, vignette: 0.55, key: { x: 0.78, y: 0.3, alpha: 0.3 }, stripes: { alpha: 0.13, angle: -14, period: 0.05 } },
  window: { tint: [150, 184, 240], tintAlpha: 0.32, saturate: 0.6, brightness: 0.8, contrast: 1.24, vignette: 0.7, key: { x: 0.74, y: 0.28, alpha: 0.42 } },
};

/** `panX` / `panY`: stage px the view centre drifts over the push (absent: none). */
export type PushKey = { frame: number; durationFrames: number; factor: number; cx: number; cy: number; panX?: number; panY?: number };
export type LightKey = { frame: number; mood: LightMood; durationFrames: number };
export type BlackEvent = { from: number; to: number; fadeFrames: number };
/** A scene-local score cue; `compileSkit` lifts them into `Program.score`. */
export type SceneScoreCue = { frame: number; cue: string; fadeFrames: number; gain?: number; ducked?: number; path: string };
/** A bed from `frame` (absent `src`: silence), crossfading in over `fadeFrames`. Program frames. */
/** `duck`: per-bed smoothing in frames (attack, release, and gaps shorter than `bridge` stay ducked). */
export type ScoreDuck = { attack: number; release: number; bridge: number };
/** `loopFrames`: the bed's length, so the score layer loops it as back-to-back clips (no `<audio>` metadata wait while rendering). */
export type ScoreCue = { frame: number; src?: string; gain: number; ducked: number; fadeFrames: number; duck?: ScoreDuck; loopFrames?: number };

const blendLook = (a: LightLook, b: LightLook, u: number): LightLook => {
  const m = (x: number, y: number) => x + (y - x) * u;
  return {
    tint: [m(a.tint[0], b.tint[0]), m(a.tint[1], b.tint[1]), m(a.tint[2], b.tint[2])],
    // A neutral end keeps the other end's hue so the tint fades instead of shifting to white.
    tintAlpha: m(a.tintAlpha, b.tintAlpha),
    saturate: m(a.saturate, b.saturate),
    brightness: m(a.brightness, b.brightness),
    contrast: m(a.contrast, b.contrast),
    vignette: m(a.vignette, b.vignette),
    // A key fades in or out where it is; between two keys it slides across.
    ...(a.key || b.key
      ? { key: { x: m((a.key ?? b.key)!.x, (b.key ?? a.key)!.x), y: m((a.key ?? b.key)!.y, (b.key ?? a.key)!.y), alpha: m(a.key?.alpha ?? 0, b.key?.alpha ?? 0) } }
      : {}),
    ...(a.stripes || b.stripes
      ? { stripes: { alpha: m(a.stripes?.alpha ?? 0, b.stripes?.alpha ?? 0), angle: (b.stripes ?? a.stripes)!.angle, period: (b.stripes ?? a.stripes)!.period } }
      : {}),
  };
};

/** The grade at `frame`: each key eases from wherever the light is when it starts. */
export const lightAt = (keys: readonly LightKey[], frame: number): LightLook => {
  let look = LIGHT_LOOKS.neutral;
  for (const k of keys) {
    if (k.frame > frame) break;
    const target = LIGHT_LOOKS[k.mood];
    const u = k.durationFrames > 0 ? easeInOutSine(clamp((frame - k.frame) / k.durationFrames, 0, 1)) : 1;
    // Settle where the previous key had got to by this key's start, then ease to this one.
    look = blendLook(look, target, u);
  }
  return look;
};

/** Black opacity at `frame` (0 when no event covers it). */
export const blackAt = (events: readonly BlackEvent[], frame: number): number => {
  let o = 0;
  for (const e of events) if (frame >= e.from && frame < e.to) o = Math.max(o, e.fadeFrames > 0 ? clamp((frame - e.from + 1) / e.fadeFrames, 0, 1) : 1);
  return o;
};

/** The camera after a push that started inside the current cut. */
export const pushCamera = (pushes: readonly PushKey[], shotFrame: number, frame: number, cam: Camera, width: number, height: number, pictureHeight: number = height): Camera => {
  let p: PushKey | undefined;
  for (const k of pushes) if (k.frame <= frame && k.frame >= shotFrame) p = k;
  if (!p) return cam;
  const u = easeInOutSine(clamp((frame - p.frame) / Math.max(1, p.durationFrames), 0, 1));
  const s = cam.scale * (1 + (p.factor - 1) * u);
  const cx = p.cx - (cam.scale / s) * (p.cx - cam.cx) + (p.panX ?? 0) * u;
  const cy = p.cy - (cam.scale / s) * (p.cy - cam.cy) - (p.panY ?? 0) * u;
  return clampCamera({ scale: s, cx, cy }, width, height, pictureHeight);
};

export type CinemaEvents = { pushes: PushKey[]; lights: LightKey[]; blackouts: BlackEvent[]; score: SceneScoreCue[] };

/** Resolve a scene's cinema cues to frames. Unknown `push.on` is an error. */
export const cinemaEvents = (
  laid: readonly LaidBeat[],
  opening: LightMood | undefined,
  ctx: { cast: readonly CastTrack[]; lib: Library; set: SetDef; shots: readonly ShotKey[]; fps: number; width: number; height: number; durationInFrames: number },
  diags: Diagnostic[],
): CinemaEvents => {
  const { fps, width } = ctx;
  const out: CinemaEvents = { pushes: [], lights: opening ? [{ frame: 0, mood: opening, durationFrames: 0 }] : [], blackouts: [], score: [] };
  const lastBeat = [...laid].reverse().find((x) => !x.synthetic);
  for (const b of laid) {
    if (b.synthetic) continue;
    const where = b.path.join(".").replace(/\.(\d+)/g, "[$1]");
    const end = Math.min(ctx.durationInFrames, msToFrame(b.endMs, fps));
    const { push, light, black, score } = b.beat;
    if (push) {
      const frame = anchorFrame(b, push.at, `${where}.push.at`, fps, diags);
      if (push.on && !ctx.cast.some((c) => c.id === push.on))
        diags.push({ level: "error", code: "unknown-cast-member", path: `${where}.push.on`, message: `"${push.on}" is not on stage in this scene`, expected: ctx.cast.map((c) => c.id).join(", ") || "no one (omit on)" });
      else if (frame !== undefined) {
        let shot = ctx.shots[0]!;
        for (const s of ctx.shots) if (s.frame <= frame) shot = s;
        let cx = shot.camera.cx;
        let cy = shot.camera.cy;
        if (push.on) {
          const actor = stageActorsAt(ctx.lib, ctx.cast, ctx.set, frame, fps, width).find((a) => a.id === push.on)!;
          ({ x: cx, y: cy } = headInStage(actor, width, ctx.set.groundY).head);
        }
        const durationFrames = push.durationMs ? msToFrame(push.durationMs, fps) : Math.max(1, end - frame);
        // A drift is a fraction of what the shot shows, so it reads the same on a wide and a close.
        const drift = { ...(push.pan ? { panX: (push.pan * width) / shot.camera.scale } : {}), ...(push.rise ? { panY: (push.rise * ctx.height) / shot.camera.scale } : {}) };
        out.pushes.push({ frame, durationFrames, factor: push.factor, cx, cy, ...drift });
      }
    }
    if (light) {
      const frame = anchorFrame(b, light.at, `${where}.light.at`, fps, diags);
      if (frame !== undefined) out.lights.push({ frame, mood: light.mood, durationFrames: msToFrame(light.fadeMs, fps) });
    }
    if (black) {
      const cue = black === true ? { at: undefined, fadeMs: 0 } : black;
      const frame = anchorFrame(b, cue.at, `${where}.black.at`, fps, diags);
      // A black on the scene's last beat holds through the tail: the picture never comes back.
      // Two blacks in a row hold through the gap between them (no flash of the scene).
      const real = laid.filter((x) => !x.synthetic);
      const after = real[real.indexOf(b) + 1];
      const bridged = after?.beat.black && (after.beat.black === true || after.beat.black.at === undefined) ? Math.max(end, msToFrame(after.fromMs, fps)) : end;
      const to = b === lastBeat ? ctx.durationInFrames : bridged;
      if (frame !== undefined && frame < to) out.blackouts.push({ from: frame, to, fadeFrames: msToFrame(cue.fadeMs, fps) });
    }
    if (score) {
      const frame = anchorFrame(b, score.at, `${where}.score.at`, fps, diags);
      if (frame !== undefined) out.score.push({ frame, cue: score.cue, fadeFrames: msToFrame(score.fadeMs, fps), gain: score.gain, ducked: score.ducked, path: `${where}.score.cue` });
    }
  }
  const byFrame = <T extends { frame: number }>(xs: T[]) => xs.sort((a, b) => a.frame - b.frame);
  byFrame(out.pushes);
  byFrame(out.lights);
  byFrame(out.score);
  return out;
};

/**
 * The program's score when any beat has a `score` cue: the skit bed at 0, scene beds at their
 * scene start, then the beat cues. `undefined` when no beat has one (the old `music` path holds).
 */
export const programScore = (
  scenes: readonly Pick<ProgramScene, "from" | "timeline">[],
  beds: { skit?: MusicManifest["beds"][number]; scenes: (MusicManifest["beds"][number] | undefined)[] },
  manifest: MusicManifest | undefined,
  fps: number,
  diags: Diagnostic[],
): ScoreCue[] | undefined => {
  const cues = scenes.flatMap((sc) => (sc.timeline.score ?? []).map((c) => ({ ...c, frame: sc.from + c.frame })));
  if (!cues.length) return undefined;
  const fade = msToFrame(800, fps);
  const out: ScoreCue[] = [];
  const loop = (b: { durationMs: number }) => ({ loopFrames: Math.max(1, msToFrame(b.durationMs, fps)) });
  if (beds.skit) out.push({ frame: 0, src: beds.skit.file, gain: beds.skit.gain, ducked: beds.skit.ducked, fadeFrames: fade, ...loop(beds.skit) });
  beds.scenes.forEach((b, i) => b && scenes[i] && out.push({ frame: scenes[i]!.from, src: b.file, gain: b.gain, ducked: b.ducked, fadeFrames: fade, ...loop(b) }));
  for (const c of cues) {
    if (c.cue === "stop") {
      out.push({ frame: c.frame, gain: 0, ducked: 0, fadeFrames: c.fadeFrames });
      continue;
    }
    const bed = manifest?.beds.find((x) => x.id === c.cue);
    if (!bed) {
      diags.push({ level: "error", code: "unknown-music", path: c.path, message: `unknown music bed "${c.cue}"`, expected: [...(manifest?.beds.map((x) => x.id) ?? []), "stop"].join(", ") });
      continue;
    }
    const duck = bed.duck ? { duck: { attack: msToFrame(bed.duck.attackMs, fps), release: msToFrame(bed.duck.releaseMs, fps), bridge: msToFrame(bed.duck.bridgeMs, fps) } } : {};
    out.push({ frame: c.frame, src: bed.file, gain: c.gain ?? bed.gain, ducked: c.ducked ?? bed.ducked, fadeFrames: c.fadeFrames, ...duck, ...loop(bed) });
  }
  return out.sort((a, b) => a.frame - b.frame);
};

/** Score gain at program frame `f` for cue `i`: crossfades in, out under the next cue, ducks under speech. */
export const scoreVolume = (cues: readonly ScoreCue[], i: number, f: number, speechDuck: (f: number) => number): number => {
  const c = cues[i]!;
  const next = cues[i + 1];
  const fin = c.fadeFrames > 0 ? clamp((f - c.frame + 1) / c.fadeFrames, 0, 1) : 1;
  const fout = !next ? 1 : next.fadeFrames > 0 ? 1 - clamp((f - next.frame) / next.fadeFrames, 0, 1) : f < next.frame ? 1 : 0;
  const level = c.gain + (c.ducked - c.gain) * speechDuck(f);
  return fin * fout * level;
};

/** Speech spans with gaps shorter than `bridge` frames filled in, so the score stays down between close lines. */
export const bridgeSpans = (spans: readonly [number, number][], bridge: number): [number, number][] => {
  const sorted = [...spans].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const [s, e] of sorted) {
    const last = out[out.length - 1];
    if (last && s - last[1] <= bridge) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
};

/** Smooth duck amount (0–1) from speech spans: ramps in ~4 frames ahead, releases over ~10. */
export const duckAmount = (spans: readonly [number, number][], f: number, attack = 4, release = 10): number => {
  let a = 0;
  for (const [s, e] of spans) {
    if (f >= s && f < e) return 1;
    if (f < s && f >= s - attack) a = Math.max(a, 1 - (s - f) / attack);
    if (f >= e && f < e + release) a = Math.max(a, 1 - (f - e) / release);
  }
  return a;
};

/** The scene timeline's cinema fields, present only when used (so old timelines stay byte-identical). */
export const cinemaTimelineFields = (c: CinemaEvents) => ({
  ...(c.pushes.length ? { pushes: c.pushes } : {}),
  ...(c.lights.length ? { lights: c.lights } : {}),
  ...(c.blackouts.length ? { blackouts: c.blackouts } : {}),
  ...(c.score.length ? { score: c.score } : {}),
});

/** `shot.over` belongs to `ots`, and `ots` needs an `over` that isn't `on`. */
export const otsChecks = (shot: { framing: string; on?: string; over?: string }, castIds: string[], at: (string | number)[]): Diagnostic[] => {
  if (shot.over !== undefined && !castIds.includes(shot.over)) return [unknownId("cast member", shot.over, castIds, at)];
  const path = at.join(".").replace(/\.(\d+)/g, "[$1]");
  if (shot.over !== undefined && shot.framing !== "ots")
    return [{ level: "error", code: "shot-over-not-ots", path, message: `"over" is for the "ots" framing (got "${shot.framing}")`, expected: `"framing": "ots", or remove "over"` }];
  if (shot.framing !== "ots" || (shot.over && shot.over !== shot.on)) return [];
  const on = shot.on ?? castIds[0] ?? "milo";
  return [
    {
      level: "error",
      code: "ots-needs-over",
      path,
      message: `an over-the-shoulder shot needs "over": the cast member whose shoulder is in the foreground, not "on" itself`,
      expected: `one of ${castIds.filter((c) => c !== shot.on).join(", ")}`,
      example: `"shot": { "framing": "ots", "on": "${on}", "over": "${castIds.find((c) => c !== on) ?? "june"}" }`,
    },
  ];
};

/** The skit's film framing on each scene timeline: subtitle spot and look, letterbox, depth of field (only when set). */
export const frameTimelineFields = (o: { captions?: { y?: number; fontSize?: number; look?: "bold" | "plain" }; letterbox?: number; depthOfField?: boolean }) => ({
  ...(o.captions ? { captionSpot: o.captions } : {}),
  ...(o.letterbox ? { letterbox: o.letterbox } : {}),
  ...(o.depthOfField ? { depthOfField: true } : {}),
});
