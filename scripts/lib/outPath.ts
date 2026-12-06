/**
 * Where test and work-in-progress output goes: one flat folder per piece of work per day, so
 * `ls out` sorts by date and every name says what it is.
 *
 *   out/<YYYY-MM-DD>_<kind>_<name>/<files>
 *   e.g. out/2026-12-06_short_fine-print/fine-print.mp4, …/fine-print-sheet.png
 *
 * `kind` is inferred from the skit (`episode`, `long` for 16:9, `short` for 9:16, `lab` for a lab
 * skit or a composition) unless the caller passes one (`--kind=3d`). Everything for one piece on one
 * day (mp4, debug, partial ranges, contact sheets, stills) lands in the same folder.
 * Finished deliverables keep their own homes: out/episodes/<show>/, out/posts/<id>/.
 */
import fs from "node:fs";
import path from "node:path";

export const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Local date as YYYY-MM-DD. */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** `episode` | `long` | `short` | `lab`, from public/skits/<id>/skit.json; `lab` when it isn't a skit. */
export const kindOf = (root: string, id: string): string => {
  const file = path.join(root, "public", "skits", id, "skit.json");
  if (!fs.existsSync(file)) return "lab";
  if (/lab$/i.test(id)) return "lab";
  try {
    const doc = JSON.parse(fs.readFileSync(file, "utf8")) as { format?: string; meta?: { aspect?: string; width?: number; height?: number } };
    if (doc.format === "series") return "episode";
    const m = doc.meta ?? {};
    const wide = m.aspect ? m.aspect === "16:9" : m.width !== undefined && m.height !== undefined ? m.width > m.height : doc.format === "explainer";
    return wide ? "long" : "short";
  } catch {
    return "short";
  }
};

/** The work folder for `name` (created). `kind` defaults to `kindOf(root, name)`. */
export const workDir = (root: string, name: string, o: { kind?: string; date?: string } = {}): string => {
  const dir = path.join(root, "out", `${o.date ?? today()}_${slug(o.kind ?? kindOf(root, name)) || "misc"}_${slug(name) || "untitled"}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};

/** `--kind=x` from an argv list, if present. */
export const kindFlag = (args: readonly string[]): string | undefined => args.find((a) => a.startsWith("--kind="))?.slice(7) || undefined;
