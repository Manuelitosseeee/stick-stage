import React, { useId } from "react";
import { Actor } from "../rig/Actor";
import type { ActorState } from "../rig/actorState";
import { f2, f4 } from "../lib/math";
import { SetLayers } from "../set/Set";
import type { PartLabel, SetDef } from "../set/schema";
import { getPalette } from "../set/palettes";
import { Figures } from "../viz/Figures";
import { themeFor } from "../viz/theme";
import type { Lettering } from "../text/fonts";
import type { FigureTrack } from "../viz/track";
import { FigureFinishFilter, FinishContext, FinishLight, FinishOverlay, type Finish } from "./finish";
import { nightDrift, NightOverlay } from "./nightFinish";

export type StageActor = {
  id: string;
  state: ActorState;
  /** Horizontal root position, fraction of frame width. */
  x: number;
  facing: "left" | "right";
  /** Vertical root offset in stage px (negative = up), e.g. a hop. */
  dy?: number;
  /** Forward tilt in degrees, around the feet (a faint). */
  tilt?: number;
};

export type Camera = {
  /** Zoom factor (1 = full frame). */
  scale: number;
  /** Stage point (px) that lands at the frame center when zoomed. */
  cx: number;
  cy: number;
};

export const FULL_FRAME = (width: number, height: number): Camera => ({ scale: 1, cx: width / 2, cy: height / 2 });

export type StageProps = {
  set: SetDef;
  actors: readonly StageActor[];
  width: number;
  height: number;
  frame: number;
  camera?: Camera;
  /** Font for text on props, boards, and screens. */
  fontFamily?: string;
  /** Scene words for boards, desks, and TVs. */
  labels?: readonly PartLabel[];
  /** Diagrams: back-layer figures sit behind the cast, front-layer ones over it. */
  figures?: readonly FigureTrack[];
  fps?: number;
  /** "flat" (default, the house look) or the opt-in "illustrated" finish (`shots/finish.tsx`). */
  finish?: Finish;
  /** Depth of field: blur the set's background layer by this many screen px (0: sharp). */
  backgroundBlur?: number;
  /** The program's lettering; "modern" (Look 2.0) gives figures the outline-free type and colours. */
  lettering?: Lettering;
};

/** Set background → actors → set foreground, under one camera transform. */
export const Stage: React.FC<StageProps> = ({ set, actors, width, height, frame, camera, fontFamily, labels, figures, fps = 30, finish = "flat", backgroundBlur = 0, lettering }) => {
  const night = finish === "night";
  const cam = night ? nightDrift(camera ?? FULL_FRAME(width, height), frame, width, height) : (camera ?? FULL_FRAME(width, height));
  const palette = getPalette(set.palette);
  // Look 2.0: outline-free figure text in the series colours; labels pick their own voice (`Txt` role).
  const figs = figures?.length ? { figures, frame, fps, width, height, theme: themeFor(palette, lettering === "modern"), fontFamily } : undefined;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const rimId = "rim" + uid;
  const lightId = "light" + uid;
  const finishId = "fin" + uid;
  const dofId = "dof" + uid;
  const unit = set.figureHeightPx / 640;
  const illustrated = finish === "illustrated";
  const t = `translate(${f2(width / 2)} ${f2(height / 2)}) scale(${f4(cam.scale)}) translate(${f2(-cam.cx)} ${f2(-cam.cy)})`;
  const stage = (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ display: "block" }}>
      <g transform={t}>
        {backgroundBlur > 0 ? (
          <filter id={dofId} x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation={f2(backgroundBlur / Math.max(1, cam.scale))} />
          </filter>
        ) : null}
        <g filter={backgroundBlur > 0 ? `url(#${dofId})` : undefined}>
          <SetLayers set={set} width={width} height={height} layer="background" labels={labels} fontFamily={fontFamily} frame={frame} />
        </g>
        {illustrated ? <FinishLight width={width} height={height} /> : null}
        {figs ? <Figures {...figs} layer="back" /> : null}
        {palette.rim ? <RimFilter id={rimId} color={palette.rim} radius={(set.figureHeightPx / 640) * 6} /> : null}
        {palette.light ? <LightFilter id={lightId} color={palette.light} /> : null}
        <g filter={palette.rim ? `url(#${rimId})` : undefined}>
          <g filter={palette.light ? `url(#${lightId})` : undefined}>
            <FinishContext.Provider value={{ kind: finish, unit }}>
              {illustrated ? <FigureFinishFilter id={finishId} unit={unit} /> : null}
              {actors.map((a) => {
                const actor = <Actor key={a.id} state={a.state} x={a.x * width} groundY={set.groundY + (a.dy ?? 0)} facing={a.facing} frame={frame} fontFamily={fontFamily} tilt={a.tilt} />;
                return illustrated ? <g key={a.id} filter={`url(#${finishId})`}>{actor}</g> : actor;
              })}
            </FinishContext.Provider>
          </g>
        </g>
        {figs ? <Figures {...figs} layer="front" /> : null}
        <SetLayers set={set} width={width} height={height} layer="foreground" labels={labels} fontFamily={fontFamily} frame={frame} />
      </g>
      {figs && !illustrated && !night ? <Figures {...figs} layer="screen" /> : null}
    </svg>
  );
  if (night)
    return (
      <div style={{ position: "relative", width, height }}>
        {stage}
        <NightOverlay width={width} height={height} />
        {figs ? (
          <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
            <Figures {...figs} layer="screen" />
          </svg>
        ) : null}
      </div>
    );
  if (!illustrated) return stage;
  // The finish overlay sits on its own layer (cached between frames), with screen figures above it.
  return (
    <div style={{ position: "relative", width, height }}>
      {stage}
      <FinishOverlay width={width} height={height} />
      {figs ? (
        <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
          <Figures {...figs} layer="screen" />
        </svg>
      ) : null}
    </div>
  );
};

/** A soft light outline around everything it wraps: dilate the alpha, flood it light, blur a touch. */
const RimFilter: React.FC<{ id: string; color: string; radius: number }> = ({ id, color, radius }) => (
  <defs>
    <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
      <feMorphology in="SourceAlpha" operator="dilate" radius={f2(radius)} result="d" />
      <feFlood floodColor={color} floodOpacity={0.75} />
      <feComposite in2="d" operator="in" result="rim" />
      <feGaussianBlur in="rim" stdDeviation={f2(radius / 3)} result="rb" />
      <feMerge>
        <feMergeNode in="rb" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
);

/** The place's light on the cast: a soft-light wash of `color`, kept inside the figures' shapes. */
const LightFilter: React.FC<{ id: string; color: string }> = ({ id, color }) => (
  <defs>
    <filter id={id} x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
      <feFlood floodColor={color} floodOpacity={0.45} result="f" />
      <feBlend in="f" in2="SourceGraphic" mode="soft-light" result="lit" />
      <feComposite in="lit" in2="SourceAlpha" operator="in" />
    </filter>
  </defs>
);
