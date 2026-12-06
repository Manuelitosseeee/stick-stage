/**
 * Print (and create) the day's work folder for a piece of work, for hand-picked output paths:
 *   npx tsx scripts/out.ts <name> [--kind=short|long|episode|lab|3d|…]  →  out/<YYYY-MM-DD>_<kind>_<name>
 *   pnpm still SetLab "$(npx tsx scripts/out.ts SetLab)/SetLab.png"   (pnpm out SetLab prints pnpm noise too)
 * Kind defaults to what the skit is (scripts/lib/outPath.ts), `lab` when it isn't a skit.
 */
import path from "node:path";
import { kindFlag, workDir } from "./lib/outPath";
import { ROOT } from "./lib/tools";

const args = process.argv.slice(2);
const name = args.find((a) => !a.startsWith("--"));
if (!name) {
  console.error("usage: pnpm -s out <name> [--kind=short|long|episode|lab|3d]");
  process.exit(1);
}
console.log(path.relative(process.cwd(), workDir(ROOT, name, { kind: kindFlag(args) })) || ".");
