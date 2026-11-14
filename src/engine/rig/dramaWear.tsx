/** Accessories for the drama cast (The List): an open cardigan and a lanyard covered in pins. */
import React from "react";
import { darken, lighten } from "../lib/color";
import { f2 } from "../lib/math";
import { torsoFrame, torsoWidthPx, type AccessoryDef } from "./accessoryKit";

const pts = (xs: [number, number][]) => xs.map(([x, y]) => `${f2(x)},${f2(y)}`).join(" ");

export const DRAMA_WEAR: Record<string, AccessoryDef> = {
  /** A soft open cardigan to the hips: a back panel, two front panels, a few buttons. */
  "cardigan-01": {
    slot: "body",
    layers: {
      body: ({ stroke, sw, color, character, hip, neck, heightPx: H }) => {
        if (!hip || !neck || H == null) return null;
        const { len: T, angle } = torsoFrame(hip, neck);
        const w = Math.max(torsoWidthPx(character, H), H * 0.1);
        return (
          <g transform={`translate(${f2(hip.x)} ${f2(hip.y)}) rotate(${f2(angle)})`}>
            <polygon points={pts([[-w * 0.62, -T * 0.94], [w * 0.62, -T * 0.94], [w * 0.74, T * 0.12], [-w * 0.74, T * 0.12]])} fill={color} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />
          </g>
        );
      },
      belly: ({ stroke, sw, color, character, hip, neck, heightPx: H }) => {
        if (!hip || !neck || H == null) return null;
        const { len: T, angle } = torsoFrame(hip, neck);
        const w = Math.max(torsoWidthPx(character, H), H * 0.1);
        const side = (s: 1 | -1) => pts([[s * w * 0.62, -T * 0.94], [s * w * 0.1, -T * 0.6], [s * w * 0.12, T * 0.12], [s * w * 0.74, T * 0.12]]);
        return (
          <g transform={`translate(${f2(hip.x)} ${f2(hip.y)}) rotate(${f2(angle)})`}>
            <polygon points={side(-1)} fill={color} stroke={stroke} strokeWidth={sw * 0.8} strokeLinejoin="round" />
            <polygon points={side(1)} fill={color} stroke={stroke} strokeWidth={sw * 0.8} strokeLinejoin="round" />
            {[-0.35, -0.12].map((y) => (
              <circle key={y} cx={w * 0.17} cy={T * y} r={sw * 0.45} fill={darken(color, 0.3)} />
            ))}
          </g>
        );
      },
    },
  },
  /** A lanyard round the neck to a badge on the chest, the cord dotted with coloured pins. */
  "lanyard-01": {
    slot: "neck",
    layers: {
      belly: ({ stroke, sw, color, character, hip, neck, heightPx: H }) => {
        if (!hip || !neck || H == null) return null;
        const { len: T, angle } = torsoFrame(hip, neck);
        const w = Math.max(torsoWidthPx(character, H), H * 0.1);
        const top = -T * 0.95;
        const badgeY = -T * 0.42;
        const pins = ["#e8b33a", "#d4566a", "#4c9a6a", "#5a7fd0"];
        return (
          <g transform={`translate(${f2(hip.x)} ${f2(hip.y)}) rotate(${f2(angle)})`}>
            <path d={`M ${f2(-w * 0.28)} ${f2(top)} L ${f2(-w * 0.02)} ${f2(badgeY)} L ${f2(w * 0.24)} ${f2(top)}`} fill="none" stroke={color} strokeWidth={sw * 0.55} strokeLinejoin="round" />
            {pins.map((c, i) => {
              const u = 0.25 + i * 0.18;
              const x = (i % 2 ? w * 0.24 : -w * 0.28) * (1 - u) + -w * 0.02 * u;
              const y = top * (1 - u) + badgeY * u;
              return <circle key={c} cx={f2(x)} cy={f2(y)} r={sw * 0.42} fill={c} stroke={stroke} strokeWidth={sw * 0.18} />;
            })}
            <rect x={-w * 0.17} y={badgeY} width={w * 0.3} height={T * 0.2} rx={sw * 0.3} fill={lighten(color, 0.8)} stroke={stroke} strokeWidth={sw * 0.45} />
          </g>
        );
      },
    },
  },
};
