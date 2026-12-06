import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { goldenEntry, GOLDEN_FILE, goldenIds, type GoldenEntry } from "./golden";

// Format-plugins gate (planning/2026-11-13-format-plugins): moving format code out of the
// director must not change any skit's compile. `pnpm golden --update` only after an intended change.
const was = JSON.parse(fs.readFileSync(GOLDEN_FILE, "utf8")) as Record<string, GoldenEntry>;

describe("golden compile snapshot", () => {
  it("covers every skit in public/skits", () => expect(goldenIds()).toEqual(Object.keys(was).sort()));
  for (const id of Object.keys(was)) it(`${id} compiles exactly as recorded`, () => expect(goldenEntry(id)).toEqual(was[id]));
});
