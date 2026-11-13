/**
 * Golden snapshot for the format-plugins refactor: pnpm golden [--update]
 * Checks every skit's compile + self-check hash against `tests/golden/compile.json`.
 */
import fs from "node:fs";
import path from "node:path";
import { goldenAll, GOLDEN_FILE, type GoldenEntry } from "../tests/golden";

const now = goldenAll();
if (process.argv.includes("--update")) {
  fs.mkdirSync(path.dirname(GOLDEN_FILE), { recursive: true });
  fs.writeFileSync(GOLDEN_FILE, `${JSON.stringify(now, null, 1)}\n`);
  const errors = Object.values(now).filter((e) => e.error).length;
  console.log(`golden: wrote ${Object.keys(now).length} skits (${errors} refuse to compile, recorded as such)`);
  process.exit(0);
}
const was = JSON.parse(fs.readFileSync(GOLDEN_FILE, "utf8")) as Record<string, GoldenEntry>;
const ids = [...new Set([...Object.keys(was), ...Object.keys(now)])].sort();
const diff = ids.filter((id) => JSON.stringify(was[id]) !== JSON.stringify(now[id]));
for (const id of diff) console.log(`  ${id}: ${JSON.stringify(was[id])} → ${JSON.stringify(now[id])}`);
console.log(diff.length ? `golden: ${diff.length} of ${ids.length} skits changed` : `golden: all ${ids.length} skits unchanged`);
process.exit(diff.length ? 1 : 0);
