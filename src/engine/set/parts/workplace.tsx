import React from "react";
import { darken, lighten, mix } from "../../lib/color";
import { randRange } from "../../lib/seed";
import { edge, flipAt, partBase, partX, SET_LINE, type PartComponent } from "./types";

/**
 * Drama workplace parts. `coffee-machine`: an office machine on a counter (its little screen shows
 * `screen`). `seated-crowd`: background extras, seated rows seen from behind, muted toward the wall
 * so they never compete with the cast (they never speak and never get a shot).
 */

/** Sits with its base at `y` (fraction of H; a counter top), else on the floor. */
export const CoffeeMachine: PartComponent = ({ part, palette, W, H, groundY, fig, marks, fontFamily }) => {
  const s = fig * part.size;
  const cx = partX(part, W, marks, 0.5);
  const base = partBase(part, H, groundY);
  const w = s * 0.24;
  const h = s * 0.32;
  const x0 = cx - w / 2;
  const top = base - h;
  const body = darken(mix(palette.detail, palette.shade, 0.4), 0.35);
  const screen = mix(palette.accent, palette.detail, 0.2);
  return (
    <g transform={flipAt(part.flip, cx)}>
      <rect x={x0} y={top} width={w} height={h} rx={s * 0.02} fill={body} stroke={edge(body)} strokeWidth={SET_LINE} />
      <rect x={x0 + w * 0.12} y={top + h * 0.1} width={w * 0.76} height={h * 0.2} rx={s * 0.008} fill={darken(body, 0.3)} />
      <text x={cx} y={top + h * 0.235} textAnchor="middle" fontFamily={fontFamily} fontWeight={700} fontSize={s * 0.032} fill={lighten(screen, 0.4)}>
        {part.screen ?? "READY"}
      </text>
      <rect x={x0 + w * 0.36} y={top + h * 0.42} width={w * 0.28} height={h * 0.12} fill={darken(body, 0.2)} />
      <rect x={x0 + w * 0.08} y={base - h * 0.08} width={w * 0.84} height={h * 0.08} fill={darken(body, 0.15)} />
      <rect x={cx - w * 0.13} y={base - h * 0.3} width={w * 0.26} height={h * 0.22} rx={s * 0.01} fill={lighten(palette.wallA, 0.5)} stroke={edge(palette.wallA)} strokeWidth={SET_LINE * 0.8} />
    </g>
  );
};

/** Rows of seated people from behind (heads and shoulders), from `x` ± width/2. Extras: muted, no faces. */
export const SeatedCrowd: PartComponent = ({ part, palette, W, groundY, fig, seed, marks }) => {
  const s = fig * part.size;
  const cx = partX(part, W, marks, 0.6);
  const span = W * 0.5 * part.size;
  const tones = [palette.detail, palette.shade, palette.accent, palette.wallB].map((c) => mix(c, palette.wallA, 0.45));
  const rows = [0, 1];
  return (
    <g>
      {rows.map((r) => {
        const y = groundY - s * (0.36 - r * 0.07);
        const n = 7;
        const step = span / n;
        const k = 1 + r * 0.08;
        return Array.from({ length: n }, (_, i) => {
          const x = cx - span / 2 + step * (i + 0.5) + (r ? step * 0.45 : 0) + randRange(seed, `cx${r}-${i}`, -step * 0.08, step * 0.08);
          const tone = tones[(i + r * 2) % tones.length]!;
          const hair = darken(mix(palette.detail, palette.wallA, 0.3), 0.25 + randRange(seed, `h${r}-${i}`, 0, 0.2));
          const R = s * 0.075 * k;
          return (
            <g key={`${r}-${i}`}>
              <rect x={x - R * 1.5} y={y} width={R * 3} height={s * 0.3} rx={R * 0.9} fill={tone} stroke={edge(tone, 0.08)} strokeWidth={SET_LINE * 0.7} />
              <circle cx={x} cy={y - R * 0.55} r={R} fill={hair} stroke={edge(hair, 0.08)} strokeWidth={SET_LINE * 0.7} />
            </g>
          );
        });
      })}
    </g>
  );
};
