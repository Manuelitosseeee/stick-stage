import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { library, musicLibrary, reactions, safeArea, sets, sfxLibrary } from "../src/data";
import { clampCamera, compileSkit, lightAt, LIGHT_LOOKS, parseSkit, pictureHeightOf, SkitError, skitLines } from "../src/engine";
import { formats } from "../src/formats";
import { fakeVoice } from "./director-fixtures";

/** Film framing: over-the-shoulder shots, letterbox, plain captions, low-key moods. */
const base = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../public/skits/familylab/skit.json"), "utf8"));
const compile = (skit: unknown) => {
  const lines = skitLines(parseSkit(skit)).map((l) => ({ id: l.id, text: l.text, durationMs: 400 + l.text.split(/\s+/).length * 330 }));
  return compileSkit({ skit, voice: fakeVoice(lines), lib: library, sets, sfx: sfxLibrary, music: musicLibrary, reactions, safeArea, formats });
};
const codes = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    if (e instanceof SkitError) return e.diagnostics.map((d) => d.code);
    throw e;
  }
  return [];
};
const withBeat = (i: number, extra: Record<string, unknown>, root: Record<string, unknown> = {}) => ({
  ...base,
  ...root,
  beats: base.beats.map((b: object, j: number) => (j === i ? { ...b, ...extra } : b)),
});

describe("ots framing", () => {
  it("cuts over a shoulder and records whose", () => {
    const r = compile(withBeat(1, { shot: { framing: "ots", on: "lila", over: "june" } }));
    const tl = r.program.scenes[0]!.timeline;
    const ots = tl.shots.find((s) => s.framing === "ots")!;
    expect(ots).toMatchObject({ on: "lila", over: "june" });
    expect(ots.camera.scale).toBeGreaterThan(tl.shots[0]!.camera.scale);
  });
  it("needs over, and over only goes with ots", () => {
    expect(codes(() => compile(withBeat(1, { shot: { framing: "ots", on: "lila" } })))).toContain("ots-needs-over");
    expect(codes(() => compile(withBeat(1, { shot: { framing: "ots", on: "lila", over: "lila" } })))).toContain("ots-needs-over");
    expect(codes(() => compile(withBeat(1, { shot: { framing: "close", on: "lila", over: "june" } })))).toContain("shot-over-not-ots");
  });
});

describe("letterbox", () => {
  it("is absent unless asked for", () => {
    const tl = compile(base).program.scenes[0]!.timeline;
    expect(tl.letterbox).toBeUndefined();
    expect(pictureHeightOf(tl)).toBe(tl.height);
  });
  it("keeps every shot's picture band on the set", () => {
    const skit = withBeat(1, { shot: { framing: "close", on: "lila" } }, { overlay: { subtitles: true, letterbox: 2.39, captions: { look: "plain" } } });
    const tl = compile(skit).program.scenes[0]!.timeline;
    expect(tl.letterbox).toBe(2.39);
    expect(tl.captionSpot?.look).toBe("plain");
    const band = pictureHeightOf(tl);
    expect(band).toBeLessThan(tl.height);
    for (const s of tl.shots) {
      const half = band / (2 * s.camera.scale);
      expect(s.camera.cy - half).toBeGreaterThanOrEqual(-0.5);
      expect(s.camera.cy + half).toBeLessThanOrEqual(tl.height + 0.5);
    }
  });
  it("clamps to the band when given one", () => {
    expect(clampCamera({ scale: 1, cx: 960, cy: 300 }, 1920, 1080).cy).toBe(540);
    expect(clampCamera({ scale: 1, cx: 960, cy: 410 }, 1920, 1080, 803).cy).toBe(410);
  });
});

describe("low-key moods", () => {
  it("carry a key pool that fades in from a mood without one", () => {
    expect(LIGHT_LOOKS.lowkey.key?.alpha).toBeGreaterThan(0);
    const mid = lightAt([{ frame: 0, mood: "day", durationFrames: 0 }, { frame: 10, mood: "lowkey", durationFrames: 20 }], 20);
    expect(mid.key!.x).toBeCloseTo(LIGHT_LOOKS.lowkey.key!.x);
    expect(mid.key!.alpha).toBeGreaterThan(0);
    expect(mid.key!.alpha).toBeLessThan(LIGHT_LOOKS.lowkey.key!.alpha);
    expect(lightAt([{ frame: 0, mood: "day", durationFrames: 0 }], 5).key).toBeUndefined();
  });
});

describe("camera moves and lens", () => {
  it("drifts a push sideways and up, and pulls back", () => {
    const tl = compile(withBeat(1, { shot: { framing: "wide" }, push: { factor: 1.2, pan: 0.05, rise: 0.1 } })).program.scenes[0]!.timeline;
    const p = tl.pushes![0]!;
    expect(p.panX).toBeCloseTo(0.05 * tl.width);
    expect(p.panY).toBeCloseTo(0.1 * tl.height);
    const back = compile(withBeat(1, { shot: { framing: "close", on: "lila" }, push: { on: "lila", factor: 0.5 } })).program.scenes[0]!.timeline;
    expect(back.pushes![0]!.factor).toBe(0.5);
  });
  it("records depth of field only when asked", () => {
    expect(compile(base).program.scenes[0]!.timeline.depthOfField).toBeUndefined();
    expect(compile({ ...base, overlay: { subtitles: true, depthOfField: true } }).program.scenes[0]!.timeline.depthOfField).toBe(true);
  });
});
