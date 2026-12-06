import path from "node:path";
import type { SheetOptions } from "../../src/node";
import { workDir } from "./outPath";
import { BACKEND, ROOT } from "./tools";

/** Contact sheet PNG (default `out/<YYYY-MM-DD>_lab_<id>/<id>-sheet-<from>-<to>.png`). */
export const renderSheet = (o: Omit<SheetOptions, "out"> & { out?: string; kind?: string }): Promise<string> =>
  BACKEND.renderSheet({ ...o, out: path.resolve(o.out ?? path.join(workDir(ROOT, o.id, { kind: o.kind ?? "lab" }), `${o.id}-sheet-${o.from ?? 0}-${o.to ?? "end"}.png`)) });
