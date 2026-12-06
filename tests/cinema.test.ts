import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { library, musicLibrary, reactions, safeArea, sets, sfxLibrary } from "../src/data";
import { cameraAt, compileSkit, duckAmount, lightAt, LIGHT_LOOKS, parseSkit, scoreVolume, SkitError, skitLines, type ScoreCue } from "../src/engine";
import { formats } from "../src/formats";
import { formatViews } from "../src/formats/views";
import { fakeVoice } from "./director-fixtures";

const skitOf = (id: string) => JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../public/skits", id, "skit.json"), "utf8"));
const base = skitOf("familylab");

const compile = (skit: unknown) => {
  const lines = skitLines(parseSkit(skit)).map((l) => ({ id: l.id, text: l.text, durationMs: 400 + l.text.split(/\s+/).length * 330 }));
  return compileSkit({ skit, voice: fakeVoice(lines), lib: library, sets, sfx: sfxLibrary, music: musicLibrary, reactions, safeArea, formats });
};
const codes = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    if (e instanceof SkitError) return e.diagnostics.map((d) => `${d.code} ${d.path}`);
    throw e;
  }
  return [];
};
/** familylab with extra fields on beat `i`. */
const withBeat = (i: number, extra: Record<string, unknown>, root: Record<string, unknown> = {}) => ({
  ...base,
  ...root,
  beats: base.beats.map((b: object, j: number) => (j === i ? { ...b, ...extra } : b)),
});
/** familylab split into two scenes. */
const twoScenes = (a: Record<string, unknown> = {}, b: Record<string, unknown> = {}, root: Record<string, unknown> = {}) => {
  const { beats, set, ...rest } = base;
  return { ...rest, ...root, set, scenes: [{ id: "one", beats: beats.slice(0, 2), ...a }, { id: "two", beats: beats.slice(2), ...b }] };
};

describe("push", () => {
  it("zooms in over the beat and resets at the next cut", () => {
    const r = compile(withBeat(1, { push: { on: "june", factor: 1.3 } }));
    const tl = r.timeline;
    const p = tl.pushes![0]!;
    const b = tl.beats.find((x) => x.id === "l2")!;
    expect(p.frame).toBe(b.audioFrom);
    const before = cameraAt(tl, p.frame).scale;
    expect(cameraAt(tl, p.frame + p.durationFrames - 1).scale).toBeGreaterThan(before * 1.2);
  });
  it("refuses someone not on stage", () => expect(codes(() => compile(withBeat(1, { push: { on: "nobody" } })))).toContain("unknown-cast-member beats[1].push.on"));
});

describe("light", () => {
  it("opens in the skit's mood and fades to a beat's", () => {
    const tl = compile(withBeat(1, { light: { mood: "night", fadeMs: 500 } }, { light: "day" })).timeline;
    expect(tl.lights!.map((k) => k.mood)).toEqual(["day", "night"]);
    expect(lightAt(tl.lights!, 0)).toEqual(LIGHT_LOOKS.day);
    expect(lightAt(tl.lights!, tl.durationInFrames - 1)).toEqual(LIGHT_LOOKS.night);
  });
  it("carries the last mood into a scene that names none", () => {
    const r = compile(twoScenes({ light: "dusk" }));
    expect(r.program.scenes[1]!.timeline.lights).toEqual([{ frame: 0, mood: "dusk", durationFrames: 0 }]);
  });
  it("adds nothing when unused", () => expect(compile(base).timeline.lights).toBeUndefined());
});

describe("black", () => {
  it("holds to the scene's end on the last beat, and to the beat's end before it", () => {
    const last = base.beats.length - 1;
    const end = compile(withBeat(last, { black: true })).timeline;
    expect(end.blackouts![0]!.to).toBe(end.durationInFrames);
    const mid = compile(withBeat(0, { black: { fadeMs: 200 } })).timeline;
    expect(mid.blackouts![0]!.to).toBeLessThan(mid.durationInFrames);
    expect(mid.blackouts![0]!.fadeFrames).toBeGreaterThan(0);
  });
});

describe("score", () => {
  it("replaces the bed with one cued track", () => {
    const r = compile(withBeat(1, { score: { cue: "build" } }, { music: "room" }));
    expect(r.program.music).toBeUndefined();
    expect(r.program.score!.map((c) => c.src)).toEqual(["music/room.wav", "music/build.wav"]);
  });
  it("stops", () => {
    const r = compile(withBeat(2, { score: { cue: "stop", fadeMs: 1000 } }, { music: "room" }));
    expect(r.program.score![1]).toMatchObject({ gain: 0 });
    expect(r.program.score![1]!.src).toBeUndefined();
  });
  it("refuses an unknown bed", () => expect(codes(() => compile(withBeat(1, { score: { cue: "nope" } })))).toContain("unknown-music beats[1].score.cue"));
  it("keeps the old music path when no beat cues", () => {
    const r = compile({ ...base, music: "room" });
    expect(r.program.music).toBeDefined();
    expect(r.program.score).toBeUndefined();
  });
  it("crossfades and ducks smoothly", () => {
    const cues: ScoreCue[] = [
      { frame: 0, src: "a", gain: 0.2, ducked: 0.05, fadeFrames: 0 },
      { frame: 100, src: "b", gain: 0.3, ducked: 0.1, fadeFrames: 20 },
    ];
    const none = () => 0;
    expect(scoreVolume(cues, 0, 50, none)).toBeCloseTo(0.2);
    expect(scoreVolume(cues, 0, 110, none)).toBeCloseTo(0.1);
    expect(scoreVolume(cues, 1, 110, none)).toBeCloseTo(0.165);
    const spans: [number, number][] = [[50, 60]];
    expect(duckAmount(spans, 55)).toBe(1);
    expect(duckAmount(spans, 48)).toBeCloseTo(0.5);
    expect(duckAmount(spans, 65)).toBeCloseTo(0.5);
    expect(duckAmount(spans, 80)).toBe(0);
  });
});

describe("series format", () => {
  const lab = skitOf("serieslab");
  it("lays out the recap, title, inserts and countdown as overlays", () => {
    const r = compile(lab);
    const [recap, city, desk, , alone] = r.program.scenes;
    expect(city!.timeline.overlays!.map((o) => o.view)).toEqual(["series/title"]);
    expect(alone!.timeline.overlays!.map((o) => o.view).sort()).toEqual(["series/countdown", "series/insert"]);
    expect(recap!.timeline.lights![0]).toMatchObject({ frame: 0, mood: "memory" });
    expect(recap!.timeline.overlays!.map((o) => o.view).sort()).toEqual(["series/insert", "series/previously"]);
    expect(desk!.timeline.overlays!.map((o) => o.view).sort()).toEqual(["series/insert", "series/name", "series/name"]);
    const reed = desk!.timeline.overlays!.find((o) => o.view === "series/name")!;
    expect(reed.props).toEqual({ name: "Reed", role: "Lead developer, Web tools" });
    expect(r.program.width).toBe(1920);
  });
  it("has a view for every overlay it makes", () => {
    const views = compile(lab).program.scenes.flatMap((s) => (s.timeline.overlays ?? []).map((o) => o.view));
    for (const v of views) expect(formatViews[v]).toBeDefined();
  });
  it("checks beat ids and recap order", () => {
    const ext = lab.extensions.series;
    expect(codes(() => compile({ ...lab, extensions: { series: { ...ext, countdown: { ...ext.countdown, beat: "zz" } } } }))).toContain("series-beat extensions.series.countdown.beat");
    expect(codes(() => compile({ ...lab, extensions: { series: { ...ext, previously: { scenes: ["late"] } } } }))).toContain("series-previously extensions.series.previously.scenes[0]");
    expect(codes(() => compile({ ...lab, extensions: { series: { ...ext, names: [{ beat: "nope", name: "X" }] } } }))).toContain("series-beat extensions.series.names[0].beat");
  });
  it("needs its extension block", () => expect(codes(() => compile({ ...lab, extensions: undefined }))).toContain("series-missing extensions.series"));
});
