import React from "react";
import { darken, lighten, mix } from "../../lib/color";
import { rand, randRange } from "../../lib/seed";
import { edge, partX, SET_LINE, type PartComponent } from "./types";

/**
 * A high view over a city at dusk, for establishing shots (B-roll): sky gradient with a low sun,
 * two hazy skyline layers, one hero glass tower (its sign is `text`), and dark rooftops in front.
 * Sized to the frame, not to figures: a cast never stands in it. Lit windows come on at random;
 * the tower's window at `AERIAL_WINDOW` is always lit (a push-in target).
 * Ambient motion: clouds drift and the mast light blinks (frame-pure). `variant: "night"`: no
 * sun, stars, and most offices dark, so the one lit window stands alone.
 */

/** The hero tower's always-lit window, fractions of the frame (for a `push` that ends on it). */
export const AERIAL_WINDOW = { x: 0.535, y: 0.355 } as const;

type Block = { x: number; w: number; h: number; i: number };

const skyline = (seed: string, key: string, W: number, minH: number, maxH: number, minW: number, maxW: number): Block[] => {
  const out: Block[] = [];
  let x = -W * 0.02;
  for (let i = 0; x < W * 1.02; i++) {
    const w = W * randRange(seed, `${key}w${i}`, minW, maxW);
    out.push({ x, w, h: randRange(seed, `${key}h${i}`, minH, maxH), i });
    x += w + W * randRange(seed, `${key}g${i}`, -0.004, 0.006);
  }
  return out;
};

export const CityAerial: PartComponent = ({ part, palette, W, H, seed, frame = 0, fontFamily, marks, prefix }) => {
  const horizon = H * 0.66;
  const zenith = darken(palette.detail, 0.25);
  const glowWin = palette.glow ?? lighten(palette.accent, 0.4);
  const haze = palette.sky;
  const id = (s: string) => `${prefix}-${s}`;
  const far = skyline(seed, "far", W, H * 0.06, H * 0.2, 0.03, 0.07);
  const mid = skyline(seed, "mid", W, H * 0.16, H * 0.36, 0.05, 0.1);
  const near = skyline(seed, "near", W, H * 0.06, H * 0.16, 0.08, 0.16);
  const tx = partX(part, W, marks, 0.5);
  const tw = W * 0.15 * part.size;
  const top = H * 0.17;
  const floors = 22;
  const cols = 9;
  const fh = (H - top) / floors;
  const cw = tw / cols;
  const blink = Math.floor(frame / 24) % 3 === 0;
  const night = part.variant === "night";
  /** Share of windows lit: dusk is busy, night is a few late workers. */
  const litAbove = night ? 0.965 : 0.8;
  const drift = (frame * 0.35) % (W * 1.4);
  return (
    <g>
      <defs>
        <linearGradient id={id("sky")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={zenith} />
          <stop offset="0.55" stopColor={mix(palette.detail, palette.accent, 0.55)} />
          <stop offset="1" stopColor={haze} />
        </linearGradient>
        <linearGradient id={id("glass")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={darken(palette.shade, 0.05)} />
          <stop offset="0.45" stopColor={mix(palette.shade, palette.accent, 0.35)} />
          <stop offset="1" stopColor={darken(palette.wallB, 0.08)} />
        </linearGradient>
        <linearGradient id={id("haze")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={haze} stopOpacity="0" />
          <stop offset="1" stopColor={haze} stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#${id("sky")})`} />
      {night ? (
        Array.from({ length: 40 }, (_, k) => <circle key={k} cx={W * rand(seed, `st${k}`)} cy={H * randRange(seed, `sy${k}`, 0.02, 0.45)} r={H * randRange(seed, `sr${k}`, 0.0012, 0.0028)} fill={lighten(palette.sky, 0.7)} opacity={0.8} />)
      ) : (
        <circle cx={W * 0.2} cy={horizon - H * 0.05} r={H * 0.07} fill={lighten(palette.accent, 0.35)} opacity={0.9} />
      )}
      {[0, 1, 2].map((k) => {
        const cx = ((W * (0.1 + 0.42 * k) + drift * (0.6 + 0.2 * k)) % (W * 1.4)) - W * 0.2;
        const cy = H * (0.1 + 0.07 * k);
        return <ellipse key={k} cx={cx} cy={cy} rx={W * 0.12} ry={H * 0.018} fill={lighten(palette.accent, 0.25)} opacity={0.35} />;
      })}
      {far.map((b) => (
        <rect key={`f${b.i}`} x={b.x} y={horizon - b.h} width={b.w} height={H - horizon + b.h} fill={mix(palette.wallA, haze, 0.55)} />
      ))}
      <rect y={horizon - H * 0.22} width={W} height={H * 0.3} fill={`url(#${id("haze")})`} />
      {mid.map((b) => {
        const y0 = horizon + H * 0.05 - b.h;
        const fill = mix(palette.wallA, haze, 0.18);
        return (
          <g key={`m${b.i}`}>
            <rect x={b.x} y={y0} width={b.w} height={H - y0} fill={fill} stroke={edge(fill, 0.06)} strokeWidth={SET_LINE * 0.6} />
            {Array.from({ length: 40 }, (_, k) => {
              if (rand(seed, `mw${b.i}-${k}`) < (night ? 0.93 : 0.72)) return null;
              const wx = b.x + b.w * randRange(seed, `mx${b.i}-${k}`, 0.1, 0.85);
              const wy = y0 + (H - y0) * randRange(seed, `my${b.i}-${k}`, 0.04, 0.7);
              return <rect key={k} x={wx} y={wy} width={W * 0.004} height={H * 0.008} fill={glowWin} opacity={0.8} />;
            })}
          </g>
        );
      })}
      <g>
        <rect x={tx - tw / 2} y={top} width={tw} height={H - top} fill={`url(#${id("glass")})`} stroke={edge(palette.wallB, 0.15)} strokeWidth={SET_LINE} />
        <rect x={tx - tw * 0.32} y={top - H * 0.035} width={tw * 0.64} height={H * 0.035} fill={darken(palette.wallB, 0.1)} />
        <line x1={tx} y1={top - H * 0.035} x2={tx} y2={top - H * 0.11} stroke={darken(palette.wallB, 0.2)} strokeWidth={SET_LINE} />
        <circle cx={tx} cy={top - H * 0.11} r={H * 0.006} fill={blink ? lighten(palette.accent, 0.1) : darken(palette.wallB, 0.1)} />
        {Array.from({ length: floors * cols }, (_, k) => {
          const c = k % cols;
          const r = Math.floor(k / cols);
          const x = tx - tw / 2 + c * cw + cw * 0.18;
          const y = top + H * 0.045 + r * fh;
          const always = Math.abs(x + cw * 0.32 - AERIAL_WINDOW.x * W) < cw * 0.5 && Math.abs(y + fh * 0.3 - AERIAL_WINDOW.y * H) < fh * 0.5;
          const on = always || rand(seed, `tw${k}`) > litAbove;
          return <rect key={k} x={x} y={y} width={cw * 0.64} height={fh * 0.6} fill={on ? glowWin : darken(palette.shade, 0.12)} opacity={on ? 0.95 : 0.55} />;
        })}
        {part.text ? (
          <text x={tx} y={top + H * 0.032} textAnchor="middle" fontFamily={fontFamily} fontWeight={800} fontSize={H * 0.026} letterSpacing={H * 0.006} fill={glowWin}>
            {part.text}
          </text>
        ) : null}
      </g>
      {near.map((b) => {
        const y0 = H - b.h;
        const fill = palette.floor;
        return (
          <g key={`n${b.i}`}>
            <rect x={b.x} y={y0} width={b.w} height={b.h} fill={fill} stroke={edge(fill, 0.1)} strokeWidth={SET_LINE * 0.6} />
            {rand(seed, `tank${b.i}`) > 0.6 ? <rect x={b.x + b.w * 0.6} y={y0 - H * 0.04} width={b.w * 0.14} height={H * 0.04} rx={W * 0.004} fill={darken(fill, 0.05)} /> : null}
          </g>
        );
      })}
    </g>
  );
};
