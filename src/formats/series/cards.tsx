import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import type { OverlayView } from "../../engine/remotion";

/**
 * Series views on black and in the dark: the countdown card (the show's signature), plain title
 * cards for time jumps, and ceiling light panels clicking on one by one.
 */
const ramp = (f: number, a: number, b: number, ease = Easing.out(Easing.cubic)) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
const inOut = (frame: number, dur: number, n: number) => Math.min(ramp(frame, 0, n), 1 - ramp(frame, dur - n, dur, Easing.in(Easing.cubic)));
const ALERT = "#e5484d";

/** Black, the number big and still, the label under it; it lands with a small settle. */
export const CountdownCard: OverlayView = ({ frame, durationInFrames, width: W, height: H, titleFont, props }) => {
  const { value, label } = props as { value: string; label: string };
  const u = Math.min(W, H);
  const o = inOut(frame, durationInFrames, 10);
  const settle = 1.04 - 0.04 * ramp(frame, 4, 22);
  return (
    <AbsoluteFill style={{ background: "#000", alignItems: "center", justifyContent: "center", fontFamily: titleFont, color: "#f4f1ea" }}>
      <div style={{ opacity: o, textAlign: "center", transform: `scale(${settle})` }}>
        <div style={{ fontSize: u * 0.26, fontWeight: 800, lineHeight: 0.9, letterSpacing: u * 0.004 }}>{value}</div>
        <div style={{ marginTop: u * 0.03, fontSize: u * 0.04, fontWeight: 700, letterSpacing: u * 0.02 }}>{label}</div>
        <div style={{ margin: `${u * 0.02}px auto 0`, height: u * 0.004, width: u * 0.16 * ramp(frame, 8, 30), background: ALERT }} />
      </div>
    </AbsoluteFill>
  );
};

/** Plain words on black, spaced capitals, a slow fade. */
export const TitleCard: OverlayView = ({ frame, durationInFrames, width: W, height: H, titleFont, props }) => {
  const { text } = props as { text: string };
  const u = Math.min(W, H);
  return (
    <AbsoluteFill style={{ background: "#000", alignItems: "center", justifyContent: "center", fontFamily: titleFont }}>
      <div style={{ opacity: inOut(frame, durationInFrames, 14), color: "#e9e4da", fontSize: u * 0.036, fontWeight: 600, letterSpacing: u * 0.012, textTransform: "uppercase" }}>{text}</div>
    </AbsoluteFill>
  );
};

/**
 * Ceiling panels far down a dark room, high in the picture: each snaps on (a short flicker), throws
 * a cone of light down, and stays. Nearer panels sit lower and larger.
 */
export const Panels: OverlayView = ({ frame, width: W, picture, props }) => {
  const { onFrames, xs } = props as { onFrames: number[]; xs: number[] };
  const ph = picture.height;
  return (
    <div style={{ position: "absolute", left: 0, top: picture.top, width: W, height: ph, overflow: "hidden", pointerEvents: "none" }}>
      {onFrames.map((on, i) => {
        if (frame < on) return null;
        const t = frame - on;
        // A fluorescent start: on, off, on.
        const flick = t < 2 ? 1 : t < 4 ? 0.25 : 1;
        const near = i / Math.max(1, onFrames.length - 1);
        const w = W * (0.06 + 0.05 * near);
        const y = ph * (0.08 + 0.05 * near);
        const x = xs[i]! * W;
        return (
          <React.Fragment key={i}>
            <div style={{ position: "absolute", left: x - w * 2.2, top: y, width: w * 4.4, height: ph * 0.9, opacity: 0.32 * flick, background: "radial-gradient(ellipse 50% 70% at 50% 0%, rgba(235,240,255,0.9) 0%, rgba(235,240,255,0) 70%)", mixBlendMode: "screen" }} />
            <div style={{ position: "absolute", left: x - w / 2, top: y - ph * 0.012, width: w, height: ph * 0.02, borderRadius: ph * 0.004, opacity: flick, background: "#f2f5ff", boxShadow: `0 0 ${ph * 0.04}px rgba(235,240,255,0.9)` }} />
          </React.Fragment>
        );
      })}
    </div>
  );
};
