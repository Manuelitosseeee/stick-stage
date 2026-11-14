/**
 * Where a finished render goes. A serialized episode (`format: "series"`) gets one folder per show,
 * named so episodes sort in order: out/episodes/<show>/s01e01-<title>.mp4. Everything else, and any
 * partial (`--frames`) render, stays at out/<skitId>.mp4 so a test range never overwrites an episode.
 */
import fs from "node:fs";
import path from "node:path";

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const pad = (n: number) => String(n).padStart(2, "0");

/** The episode file name for a skit document, or undefined when it isn't a series episode. */
export const episodeFile = (doc: { format?: string; extensions?: Record<string, unknown> }): { show: string; file: string } | undefined => {
  const s = doc.format === "series" ? (doc.extensions?.series as { show?: string; season?: number; episode?: number; title?: string } | undefined) : undefined;
  if (!s?.show || !s.season || !s.episode) return undefined;
  return { show: slug(s.show), file: `s${pad(s.season)}e${pad(s.episode)}${s.title ? `-${slug(s.title)}` : ""}` };
};

/** The default output path for `pnpm render <id>`. Creates the episode folder when needed. */
export const defaultRenderOut = (root: string, id: string, o: { debug?: boolean; partial?: boolean } = {}): string => {
  const flat = path.join(root, "out", `${id}${o.debug ? "-debug" : ""}.mp4`);
  if (o.partial) return flat;
  const skit = path.join(root, "public", "skits", id, "skit.json");
  if (!fs.existsSync(skit)) return flat;
  let ep: ReturnType<typeof episodeFile>;
  try {
    ep = episodeFile(JSON.parse(fs.readFileSync(skit, "utf8")));
  } catch {
    return flat;
  }
  if (!ep) return flat;
  const dir = path.join(root, "out", "episodes", ep.show);
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, `${ep.file}${o.debug ? "-debug" : ""}.mp4`);
};
