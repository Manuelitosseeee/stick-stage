/**
 * The formats' React views, by overlay view id. The Remotion entry passes them to `SkitProgram`
 * (`views`). Kept apart from `./index` so compiling a format never loads React.
 *
 * Published as `stickstage/formats/views`.
 */
import type { OverlayViews } from "../engine/remotion";
import { seriesViews } from "./series/views";

export { seriesViews } from "./series/views";

export const formatViews: OverlayViews = { ...seriesViews };
