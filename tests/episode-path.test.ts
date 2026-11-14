import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { defaultRenderOut, episodeFile } from "../scripts/lib/episodePath";

describe("episode render paths", () => {
  it("names a series episode by show, season, episode and title", () => {
    expect(episodeFile({ format: "series", extensions: { series: { show: "The List", season: 1, episode: 1, title: "All Hands" } } })).toEqual({ show: "the-list", file: "s01e01-all-hands" });
    expect(episodeFile({ format: "series", extensions: { series: { show: "Series Lab", season: 1, episode: 12 } } })).toEqual({ show: "series-lab", file: "s01e12" });
    expect(episodeFile({ format: "explainer" })).toBeUndefined();
  });
  it("puts episodes in their show folder, everything else and partial renders in out/", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "ep-"));
    const write = (id: string, doc: object) => {
      fs.mkdirSync(path.join(root, "public/skits", id), { recursive: true });
      fs.writeFileSync(path.join(root, "public/skits", id, "skit.json"), JSON.stringify(doc));
    };
    write("ep", { format: "series", extensions: { series: { show: "The List", season: 1, episode: 2, title: "Need to Know" } } });
    write("joke", { schemaVersion: 2 });
    expect(defaultRenderOut(root, "ep")).toBe(path.join(root, "out/episodes/the-list/s01e02-need-to-know.mp4"));
    expect(fs.existsSync(path.join(root, "out/episodes/the-list"))).toBe(true);
    expect(defaultRenderOut(root, "ep", { debug: true })).toBe(path.join(root, "out/episodes/the-list/s01e02-need-to-know-debug.mp4"));
    expect(defaultRenderOut(root, "ep", { partial: true })).toBe(path.join(root, "out/ep.mp4"));
    expect(defaultRenderOut(root, "joke")).toBe(path.join(root, "out/joke.mp4"));
  });
});
