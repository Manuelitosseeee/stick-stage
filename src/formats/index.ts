/**
 * Format plugins (planning/2026-11-13-format-plugins). Each format is a folder here that
 * exports one `defineFormat({...})`. The core never imports this folder (eslint enforces it);
 * the render service, the scripts and the Studio pass `formats` into the compiler.
 *
 * Rules: code only (story content and channel data live in the content library, never here),
 * and imports from the core's public entries only (`../engine/core`, `../engine/schemas`,
 * `../engine/remotion`).
 *
 * Published as `stickstage/formats`.
 */
import type { FormatPlugin } from "../engine/core";
import { series } from "./series";

export { series, SeriesSchema, type Series, type Insert } from "./series";

/** Every format the service and the scripts load. Their React views are in `./views` (`stickstage/formats/views`). */
export const formats: readonly FormatPlugin[] = [series];
