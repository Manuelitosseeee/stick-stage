import type { z } from "zod";
import type { Aspect } from "../format/aspect";
import type { Diagnostic } from "./diagnostics";
import type { SkitDoc } from "./schema";
import { isScienceSkit } from "./scienceChecks";
import type { StyleId } from "./style";
import type { Program } from "./timeline";

/**
 * Format plugins (planning/2026-11-13-format-plugins). A format adds data, checks and program
 * changes on top of the core compile without the core knowing it. Formats live in `src/formats`
 * and reach the compiler through `CompileInput.formats`, like `lib` or `sets`: the core holds no
 * registry of its own, and a caller that passes none compiles exactly as before.
 *
 * The built-in formats (explainer, science, verdict) still live in the director; they move out
 * one at a time, behind the golden snapshot (`pnpm golden`).
 */
export type FormatPlugin<Ext = unknown> = {
  /** The `format` value a skit names. Lowercase words joined by hyphens. */
  id: string;
  /** One line for diagnostics and `GET /formats`. */
  description?: string;
  /** Validates `skit.extensions[id]`. Its issues are reported under `extensions.<id>`. */
  schema?: z.ZodType<Ext>;
  /** Applied when the skit leaves the aspect unset (no `meta.aspect`, no `meta.width`). */
  defaultAspect?: Aspect;
  /** Applied when neither the skit nor its series names a style. */
  defaultStyle?: StyleId;
  /** Checks before the error gate. An `error` stops the compile. */
  checks?: (doc: SkitDoc, ext: Ext | undefined) => Diagnostic[];
  /** Checks after a clean compile (warnings for the self-check and the service). */
  review?: (doc: SkitDoc, ext: Ext | undefined, program: Program) => Diagnostic[];
  /** Last change to the program before the cover and the cold open. Must be frame-pure data. */
  finish?: (program: Program, doc: SkitDoc, ext: Ext | undefined) => Program;
};

/**
 * Types a plugin against its own extension, then returns it as a plain `FormatPlugin` so it fits
 * in a `formats` list. Sound because the compiler hands `ext` only after `schema` parsed it.
 */
export const defineFormat = <Ext>(f: FormatPlugin<Ext>): FormatPlugin => f as unknown as FormatPlugin;

/** `format` values the core handles itself. */
export const BUILTIN_FORMATS = ["skit", "explainer"] as const;

/**
 * The legacy resolver: which built-in behaviour a document gets today, named. Documents are
 * never rewritten; this only names what `format`, `claims` and `overlay.verdict` already switch on.
 */
export type LegacyFormat = "skit" | "explainer" | "science" | "verdict";
export const legacyFormatsOf = (doc: Pick<SkitDoc, "format" | "claims" | "template" | "overlay">): LegacyFormat[] => {
  const out: LegacyFormat[] = [];
  if (doc.format === "explainer") out.push("explainer");
  if (isScienceSkit(doc)) out.push("science");
  if (doc.overlay?.verdict) out.push("verdict");
  return out.length ? out : ["skit"];
};

/** The plugin a document names, if any. */
export const pluginOf = (doc: Pick<SkitDoc, "format">, formats: readonly FormatPlugin[] | undefined): FormatPlugin | undefined =>
  doc.format ? formats?.find((f) => f.id === doc.format) : undefined;

/** `unknown-format` for a `format` that is neither built in nor passed in. */
export const formatPluginDiagnostics = (doc: Pick<SkitDoc, "format" | "extensions">, formats: readonly FormatPlugin[] | undefined): Diagnostic[] => {
  const known = [...BUILTIN_FORMATS, ...(formats ?? []).map((f) => f.id)];
  const out: Diagnostic[] = [];
  if (doc.format && !known.includes(doc.format))
    out.push({ level: "error", code: "unknown-format", path: "format", message: `unknown format "${doc.format}"`, expected: known.join(", ") });
  const plugin = pluginOf(doc, formats);
  for (const [key, value] of Object.entries(doc.extensions ?? {})) {
    if (key !== plugin?.id) {
      out.push({ level: "error", code: "extension-format", path: `extensions.${key}`, message: `"extensions.${key}" needs "format": "${key}"`, expected: plugin ? `extensions.${plugin.id}` : "no extensions" });
      continue;
    }
    const r = plugin.schema?.safeParse(value);
    if (r && !r.success)
      for (const issue of r.error.issues)
        out.push({ level: "error", code: "extension", path: ["extensions", key, ...issue.path].join("."), message: issue.message });
  }
  return out;
};

/** The plugin's parsed extension block (after `formatPluginDiagnostics` passed). */
export const extensionOf = (doc: Pick<SkitDoc, "extensions">, plugin: FormatPlugin | undefined): unknown => {
  const raw = plugin ? doc.extensions?.[plugin.id] : undefined;
  if (raw === undefined || !plugin?.schema) return raw;
  return plugin.schema.parse(raw);
};
