import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { defaultRenderOut, episodeFile } from "../scripts/lib/episodePath";
import { kindOf, today, workDir } from "../scripts/lib/outPath";

const D = "2026-12-06";

describe("render paths", () => {
  it("names a series episode by show, season, episode and title", () => {
    expect(episodeFile({ format: "series", extensions: { series: { show: "The List", season: 1, episode: 1, title: "All Hands" } } })).toEqual({ show: "the-list", file: "s01e01-all-hands" });
    expect(episodeFile({ format: "series", extensions: { series: { show: "Series Lab", season: 1, episode: 12 } } })).toEqual({ show: "series-lab", file: "s01e12" });
    expect(episodeFile({ format: "explainer" })).toBeUndefined();
  });
  it("puts full episodes in their show folder, everything else in a dated work folder", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ep-"));
    const write = (id: string, doc: object) => {
      fs.mkdirSync(path.join(root, "public/skits", id), { recursive: true });
      fs.writeFileSync(path.join(root, "public/skits", id, "skit.json"), JSON.stringify(doc));
    };
    write("ep", { format: "series", extensions: { series: { show: "The List", season: 1, episode: 2, title: "Need to Know" } } });
    write("joke", { schemaVersion: 2 });
    write("story", { schemaVersion: 2, meta: { aspect: "16:9" } });
    write("data", { format: "explainer", meta: {} });
    write("data-short", { format: "explainer", meta: { aspect: "9:16" } });
    write("talklab", { schemaVersion: 2 });
    expect(defaultRenderOut(root, "ep")).toBe(path.join(root, "out/episodes/the-list/s01e02-need-to-know.mp4"));
    expect(fs.existsSync(path.join(root, "out/episodes/the-list"))).toBe(true);
    expect(defaultRenderOut(root, "ep", { debug: true })).toBe(path.join(root, "out/episodes/the-list/s01e02-need-to-know-debug.mp4"));
    expect(defaultRenderOut(root, "ep", { frames: [0, 99], date: D })).toBe(path.join(root, `out/${D}_episode_ep/ep-f0-99.mp4`));
    expect(defaultRenderOut(root, "joke", { date: D })).toBe(path.join(root, `out/${D}_short_joke/joke.mp4`));
    expect(defaultRenderOut(root, "joke", { date: D, debug: true })).toBe(path.join(root, `out/${D}_short_joke/joke-debug.mp4`));
    expect(defaultRenderOut(root, "story", { date: D, kind: "3d" })).toBe(path.join(root, `out/${D}_3d_story/story.mp4`));
    expect(fs.existsSync(path.join(root, `out/${D}_short_joke`))).toBe(true);
    expect(kindOf(root, "story")).toBe("long");
    expect(kindOf(root, "data")).toBe("long");
    expect(kindOf(root, "data-short")).toBe("short");
    expect(kindOf(root, "talklab")).toBe("lab");
    expect(kindOf(root, "TalkLabClean")).toBe("lab");
    expect(workDir(root, "SetLab")).toBe(path.join(root, `out/${today()}_lab_setlab`));
  });
});
