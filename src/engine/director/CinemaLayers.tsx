import React from "react";
import { AbsoluteFill, Html5Audio, Sequence, staticFile } from "remotion";
import type { SafeArea } from "../text/safeArea";
import { blackAt, bridgeSpans, duckAmount, lightAt, scoreVolume, type LightKey } from "./cinema";
import type { OverlayEvent, Program, Timeline } from "./timeline";

/** What a format plugin's view gets: its own local frame, the frame size and fonts, and its event's props. */
export type OverlayViewProps = {
  /** Frames since the overlay came up. */
  frame: number;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
  safeArea: SafeArea;
  fontFamily: string;
  titleFont: string;
  /** The picture band (inside letterbox bars, else the whole frame), px from the top. */
  picture: { top: number; height: number };
  props: Record<string, unknown>;
};
export type OverlayView = React.FC<OverlayViewProps>;
/** Views by `OverlayEvent.view` (`"series/insert"`). The app passes the formats' views to `SkitProgram`. */
export type OverlayViews = Readonly<Record<string, OverlayView>>;

/** The stage under the scene's grade: a CSS filter on the stage, then tint and vignette over it. */
export const LightGrade: React.FC<{ keys: readonly LightKey[] | undefined; frame: number; children: React.ReactNode }> = ({ keys, frame, children }) => {
  if (!keys?.length) return <>{children}</>;
  const l = lightAt(keys, frame);
  const [r, g, b] = l.tint.map(Math.round);
  return (
    <>
      <AbsoluteFill style={{ filter: `saturate(${l.saturate.toFixed(3)}) brightness(${l.brightness.toFixed(3)}) contrast(${l.contrast.toFixed(3)})` }}>{children}</AbsoluteFill>
      {l.tintAlpha > 0.001 ? <AbsoluteFill style={{ background: `rgba(${r},${g},${b},${l.tintAlpha.toFixed(3)})`, mixBlendMode: "multiply" }} /> : null}
      {l.key && l.key.alpha > 0.001 ? (
        <AbsoluteFill
          style={{
            background: `radial-gradient(ellipse 55% 75% at ${(l.key.x * 100).toFixed(1)}% ${(l.key.y * 100).toFixed(1)}%, rgba(255,240,215,${l.key.alpha.toFixed(3)}) 0%, rgba(255,240,215,0) 70%)`,
            mixBlendMode: "screen",
          }}
        />
      ) : null}
      {l.stripes && l.stripes.alpha > 0.001 ? (
        <AbsoluteFill
          style={{
            background: `repeating-linear-gradient(${90 + l.stripes.angle}deg, rgba(20,16,30,0) 0px, rgba(20,16,30,0) ${(l.stripes.period * 52).toFixed(2)}%, rgba(20,16,30,${l.stripes.alpha.toFixed(3)}) ${(l.stripes.period * 62).toFixed(2)}%, rgba(20,16,30,${l.stripes.alpha.toFixed(3)}) ${(l.stripes.period * 100).toFixed(2)}%)`,
            mixBlendMode: "multiply",
          }}
        />
      ) : null}
      {l.vignette > 0.001 ? <AbsoluteFill style={{ background: `radial-gradient(ellipse at center, rgba(0,0,0,0) 52%, rgba(0,0,0,${l.vignette.toFixed(3)}) 100%)` }} /> : null}
    </>
  );
};

export const Blackout: React.FC<{ tl: Pick<Timeline, "blackouts">; frame: number }> = ({ tl, frame }) => {
  const o = tl.blackouts ? blackAt(tl.blackouts, frame) : 0;
  return o > 0 ? <AbsoluteFill style={{ background: "#000", opacity: o }} /> : null;
};

/** Plugin views up at `frame`. A view the app didn't pass shows a red tag, never silently nothing. */
export const Overlays: React.FC<{ events: readonly OverlayEvent[] | undefined; views: OverlayViews | undefined; frame: number } & Omit<OverlayViewProps, "frame" | "durationInFrames" | "props">> = ({
  events,
  views,
  frame,
  ...rest
}) => (
  <>
    {(events ?? []).map((e, i) => {
      if (frame < e.from || frame >= e.to) return null;
      const View = views?.[e.view];
      if (!View)
        return (
          <div key={i} style={{ position: "absolute", left: 24, top: 24, background: "#c00", color: "#fff", font: "600 26px Menlo, monospace", padding: "6px 12px" }}>
            missing view {e.view}
          </div>
        );
      return <View key={i} frame={frame - e.from} durationInFrames={e.to - e.from} props={e.props ?? {}} {...rest} />;
    })}
  </>
);

/** The cued score: one audio per cue, crossfaded, ducked smoothly under every spoken line. */
export const Score: React.FC<{ program: Program; audio?: boolean }> = ({ program, audio = true }) => {
  const cues = program.score;
  if (!audio || !cues?.length) return null;
  // A cold open plays before scene one, so program frames shift by its length.
  const offset = program.hook ? program.hook.prefixFrames - program.hook.transitionFrames : 0;
  const spans = program.scenes.flatMap((sc) => sc.timeline.audio.map((a): [number, number] => [offset + sc.from + a.frame, offset + sc.from + a.frame + a.durationFrames]));
  return (
    <>
      {cues.map((c, i) => {
        if (!c.src) return null;
        const next = cues[i + 1];
        const start = offset + c.frame;
        const end = Math.min(program.durationInFrames, next ? offset + next.frame + next.fadeFrames : program.durationInFrames);
        if (end <= start) return null;
        const d = c.duck;
        const bridged = d ? bridgeSpans(spans, d.bridge) : spans;
        const duck = d ? (x: number) => duckAmount(bridged, x + offset, d.attack, d.release) : (x: number) => duckAmount(spans, x + offset);
        const src = staticFile(c.src);
        // Known length: loop as back-to-back clips. `loop` would make Remotion load an <audio> tag for
        // its duration on every frame chunk, and a long render can stall waiting on one.
        if (c.loopFrames) {
          const n = Math.ceil((end - start) / c.loopFrames);
          return Array.from({ length: n }, (_, k) => {
            const from = start + k * c.loopFrames!;
            return (
              <Sequence key={`score-${i}-${k}`} from={from} durationInFrames={Math.min(c.loopFrames!, end - from)} layout="none">
                <Html5Audio src={src} volume={(f) => scoreVolume(cues, i, c.frame + k * c.loopFrames! + f, duck)} />
              </Sequence>
            );
          });
        }
        return (
          <Sequence key={`score-${i}`} from={start} durationInFrames={end - start} layout="none">
            <Html5Audio src={src} loop volume={(f) => scoreVolume(cues, i, c.frame + f, duck)} />
          </Sequence>
        );
      })}
    </>
  );
};
