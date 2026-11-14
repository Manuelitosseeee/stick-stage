import React from "react";
import { f2, f4 } from "../lib/math";
import { Actor } from "../rig/Actor";
import { headInStage, otsSide } from "./framing";
import type { Camera, StageActor } from "./Stage";

/**
 * The foreground of an over-the-shoulder shot: the listener drawn again, much bigger than the
 * subject, on the near edge, out of focus and in shadow. Most of the head is out of frame, so it
 * reads as a shoulder and the back of a head, not a second face.
 */
export const OTS_SHOULDER = {
  /** Size against the subject (the camera's scale). */
  scale: 1.75,
  /** Head centre on screen, fractions of the frame (left-edge case; mirrored on the right). */
  x: -0.05,
  y: 0.7,
  /** Blur in px at 1080 p, and how dark the shoulder sits. */
  blur: 16,
  brightness: 0.24,
} as const;

export const OtsShoulder: React.FC<{
  over: StageActor;
  on: StageActor;
  camera: Camera;
  width: number;
  height: number;
  groundY: number;
  frame: number;
  fontFamily?: string;
}> = ({ over, on, camera, width, height, groundY, frame, fontFamily }) => {
  const side = otsSide(on, over);
  // The back of the head faces into the frame: on one plane, a profile toward the subject would
  // put the listener's eyes on screen, and an OTS shows hair and shoulder, not a second face.
  const facing = side === "left" ? "left" : "right";
  const a: StageActor = { ...over, facing };
  const { head } = headInStage(a, width, groundY);
  const s = camera.scale * OTS_SHOULDER.scale;
  const hx = (side === "left" ? OTS_SHOULDER.x : 1 - OTS_SHOULDER.x) * width;
  const hy = OTS_SHOULDER.y * height;
  const t = `translate(${f2(hx)} ${f2(hy)}) scale(${f4(s)}) translate(${f2(-head.x)} ${f2(-head.y)})`;
  const blur = (OTS_SHOULDER.blur * Math.min(width, height)) / 1080;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      style={{ position: "absolute", left: 0, top: 0, filter: `blur(${blur.toFixed(1)}px) brightness(${OTS_SHOULDER.brightness}) saturate(0.6)` }}
    >
      <g transform={t}>
        <Actor state={a.state} x={a.x * width} groundY={groundY + (a.dy ?? 0)} facing={facing} frame={frame} fontFamily={fontFamily} tilt={a.tilt} />
      </g>
    </svg>
  );
};
