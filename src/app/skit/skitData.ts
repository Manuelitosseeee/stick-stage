import { staticFile } from "remotion";
import { calculateStickStageMetadata, skitCompositionSchema, type SkitCompositionProps } from "../../engine";
import { images, library, musicLibrary, reactions, safeArea, series, sets, sfxLibrary } from "../../data";
import { formats } from "../../formats";

export { skitCompositionSchema, type SkitCompositionProps };

const load = async (file: string): Promise<unknown | undefined> => {
  const res = await fetch(staticFile(file));
  return res.ok ? res.json() : undefined;
};

/** Load skit.json + prepared voice from `public/skits/<id>/` (local files only), compile, size the composition. */
export const calculateSkitMetadata = calculateStickStageMetadata({ load, lib: library, sets, sfx: sfxLibrary, music: musicLibrary, reactions, safeArea, series, images, formats });
