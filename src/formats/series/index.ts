/**
 * `format: "series"`: a serialized drama episode (first user: The List). Data in
 * `extensions.series`; the core cinema cues (`push`, `light`, `black`, `score`, close-ups) do
 * the directing. This plugin adds the episode furniture: screen inserts, the countdown card,
 * the previously-on recap and the episode title. Views: `./views.tsx` (`series/*`).
 */
import { defineFormat, docBeats, msToFrame, type Diagnostic, type LightKey, type OverlayEvent, type Program, type SkitDoc } from "../../engine/core";
import { SeriesSchema, type Series } from "./schema";

export { SeriesSchema, type Series, type Insert } from "./schema";

const TITLE_MS = 2600;

const checks = (doc: SkitDoc, ext: Series | undefined): Diagnostic[] => {
  if (!ext) return [{ level: "error", code: "series-missing", path: "extensions.series", message: `format "series" needs "extensions.series"`, example: `"extensions": { "series": { "show": "…", "season": 1, "episode": 1 } }` }];
  const out: Diagnostic[] = [];
  const beats = docBeats(doc).map((b) => b.id);
  const needBeat = (id: string, path: string) => {
    if (!beats.includes(id)) out.push({ level: "error", code: "series-beat", path, message: `no beat "${id}"`, expected: beats.join(", ") });
  };
  ext.inserts.forEach((x, i) => needBeat(x.beat, `extensions.series.inserts[${i}].beat`));
  if (ext.countdown) needBeat(ext.countdown.beat, "extensions.series.countdown.beat");
  ext.names.forEach((x, i) => needBeat(x.beat, `extensions.series.names[${i}].beat`));
  ext.titles.forEach((x, i) => needBeat(x.beat, `extensions.series.titles[${i}].beat`));
  if (ext.titleScene && !(doc.scenes ?? []).some((s) => s.id === ext.titleScene))
    out.push({ level: "error", code: "series-title-scene", path: "extensions.series.titleScene", message: `no scene "${ext.titleScene}"`, expected: (doc.scenes ?? []).map((s) => s.id).join(", ") });
  ext.panels.forEach((x, i) => needBeat(x.beat, `extensions.series.panels[${i}].beat`));
  if (ext.previously) {
    const ids = (doc.scenes ?? []).map((s) => s.id);
    if (!doc.scenes) out.push({ level: "error", code: "series-previously", path: "extensions.series.previously", message: `a recap needs "scenes" (the recap scenes, then the episode)` });
    ext.previously.scenes.forEach((id, i) => {
      if (doc.scenes && ids[i] !== id)
        out.push({ level: "error", code: "series-previously", path: `extensions.series.previously.scenes[${i}]`, message: `recap scenes come first, in order: expected "${ids[i] ?? "(none)"}", got "${id}"` });
    });
    if (doc.scenes && ext.previously.scenes.length >= doc.scenes.length)
      out.push({ level: "error", code: "series-previously", path: "extensions.series.previously.scenes", message: "the whole episode is recap; leave at least one scene after it" });
  }
  return out;
};

/** Beat `id`'s span in its scene, and the scene's index. */
const findBeat = (program: Program, id: string) => {
  for (let s = 0; s < program.scenes.length; s++) {
    const b = program.scenes[s]!.timeline.beats.find((x) => x.id === id && !x.synthetic);
    if (b) return { s, b };
  }
  return undefined;
};

const finish = (program: Program, doc: SkitDoc, ext: Series | undefined): Program => {
  if (!ext) return program;
  const fps = program.fps;
  const add = program.scenes.map((): { overlays: OverlayEvent[]; lights: LightKey[] } => ({ overlays: [], lights: [] }));
  const place = (id: string, atMs: number, durationMs: number | undefined, view: string, props: Record<string, unknown>) => {
    const hit = findBeat(program, id);
    if (!hit) return;
    const len = program.scenes[hit.s]!.timeline.durationInFrames;
    const from = Math.min(len - 1, hit.b.from + msToFrame(atMs, fps));
    const to = Math.min(len, durationMs ? from + msToFrame(durationMs, fps) : Math.max(from + 1, hit.b.to));
    add[hit.s]!.overlays.push({ view, from, to, props });
  };
  for (const { beat, atMs, durationMs, ...screen } of ext.inserts) place(beat, atMs, durationMs, "series/insert", { ...screen, toastFrames: msToFrame(screen.toastMs, fps), staggerFrames: msToFrame(screen.staggerMs, fps) });
  for (const { beat, atMs, durationMs, name, role } of ext.names) place(beat, atMs, durationMs, "series/name", { name, role: role ?? "" });
  for (const { beat, atMs, durationMs, text } of ext.titles) place(beat, atMs, durationMs, "series/titlecard", { text });
  for (const { beat, atMs, durationMs, onMs, xs } of ext.panels) place(beat, atMs, durationMs, "series/panels", { onFrames: onMs.map((m) => msToFrame(m, fps)), xs: xs ?? onMs.map((_, i) => 0.92 - i * 0.2) });
  if (ext.countdown) {
    const { beat, atMs, durationMs, value, label, style } = ext.countdown;
    place(beat, atMs, durationMs, style === "card" ? "series/countdown-card" : "series/countdown", { value, label });
  }
  const recap = ext.previously ? ext.previously.scenes.length : 0;
  for (let s = 0; s < recap; s++) {
    add[s]!.lights.push({ frame: 0, mood: "memory", durationFrames: 0 });
    add[s]!.overlays.push({ view: "series/previously", from: 0, to: program.scenes[s]!.timeline.durationInFrames, props: { label: ext.previously!.label ?? `Previously on ${ext.show}`, first: s === 0 } });
  }
  const at = ext.titleScene ? program.scenes.findIndex((sc) => sc.id === ext.titleScene) : recap;
  const opener = program.scenes[at];
  if (opener) {
    const tag = `S${ext.season} · E${ext.episode}`;
    add[at]!.overlays.push({ view: "series/title", from: 0, to: Math.min(opener.timeline.durationInFrames, msToFrame(TITLE_MS, fps)), props: { show: ext.show, tag, title: ext.title ?? "" } });
  }
  return {
    ...program,
    scenes: program.scenes.map((sc, i) => {
      const a = add[i]!;
      if (!a.overlays.length && !a.lights.length) return sc;
      const tl = sc.timeline;
      // The recap grade replaces whatever mood the scene opened in.
      const lights = a.lights.length ? [...a.lights, ...(tl.lights ?? []).filter((k) => k.frame > 0)] : tl.lights;
      return { ...sc, timeline: { ...tl, ...(lights?.length ? { lights } : {}), overlays: [...(tl.overlays ?? []), ...a.overlays].sort((x, y) => x.from - y.from) } };
    }),
  };
};

const review = (_doc: SkitDoc, ext: Series | undefined, program: Program): Diagnostic[] => {
  const out: Diagnostic[] = [];
  const min = msToFrame(1200, program.fps);
  program.scenes.forEach((sc) =>
    (sc.timeline.overlays ?? []).forEach((o) => {
      if (o.view === "series/insert" && o.to - o.from < min)
        out.push({ level: "warning", code: "series-insert-short", path: "extensions.series.inserts", message: `a screen insert in "${sc.id}" is up ${((o.to - o.from) / program.fps).toFixed(1)} s; under 1.2 s nobody can read it` });
    }),
  );
  if (ext && !ext.countdown) out.push({ level: "warning", code: "series-no-countdown", path: "extensions.series", message: "no countdown card: the clock is the series' spine" });
  return out;
};

export const series = defineFormat<Series>({
  id: "series",
  description: "Serialized drama episode: screen inserts, name cards, countdown card, previously-on recap, episode title.",
  schema: SeriesSchema,
  defaultAspect: "16:9",
  defaultStyle: "story",
  checks,
  finish,
  review,
});
