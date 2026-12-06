/** Deep time: `decay` (atoms flipping from parent to child, half-life by half-life) and `deeptime` (a zoomable timeline in years ago). */
import React from "react";
import { mix } from "../../lib/color";
import { clamp, f2 } from "../../lib/math";
import { rand } from "../../lib/seed";
import type { DecayP, DeepTimeP } from "../paramsTime";
import { resolveColor } from "../theme";
import { phase, Txt, type DrawProps } from "./common";

/** When each atom flips, in half-lives: ranks spread evenly, so exactly half have gone at 1. */
const flipTimes = (seed: string, n: number): number[] => {
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => rand(seed, a) - rand(seed, b));
  const at = new Array<number>(n);
  order.forEach((atom, rank) => {
    at[atom] = -Math.log2(1 - (rank + 0.5) / n);
  });
  return at;
};

const plain = (v: number) => (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));

/** A grid of atoms: the parent glows, then pops into the child as the half-lives tick by. */
export const Decay: React.FC<DrawProps<DecayP> & { fs: number }> = ({ p, w, h, theme, reveal, t, unit, fontFamily, fs }) => {
  const sw = theme.stroke * unit;
  const footer = (p.tally ? 1 : 0) + (p.perHalf > 0 ? 1 : 0);
  const gridH = h * (1 - 0.13 * footer);
  const cols = Math.max(1, Math.round(Math.sqrt((p.count * w) / gridH)));
  const rows = Math.ceil(p.count / cols);
  const cell = Math.min(w / cols, gridH / rows);
  const ox = (w - cell * cols) / 2;
  const oy = (gridH - cell * rows) / 2;
  const r = cell * 0.38;
  const flips = flipTimes(p.seed, p.count);
  const parentCol = resolveColor(theme, p.parentColor, "#7ee081");
  const childCol = resolveColor(theme, p.childColor, "#8f9bb3");
  let left = 0;
  const atoms = flips.map((at, i) => {
    const on = phase(reveal, (i / p.count) * 0.6, (i / p.count) * 0.6 + 0.4);
    if (on <= 0) return null;
    const gone = p.elapsed >= at;
    if (!gone) left += 1;
    const since = (p.elapsed - at) / 0.1;
    const burst = gone && since < 1 ? Math.sin(Math.PI * since) : 0;
    const cx = ox + (i % cols) * cell + cell / 2;
    const cy = oy + Math.floor(i / cols) * cell + cell / 2;
    const pulse = gone ? 0 : 0.5 + 0.5 * Math.sin(t * 3.2 + i * 1.7);
    const col = gone ? childCol : parentCol;
    const rr = r * on * (1 + 0.45 * burst);
    return (
      <g key={i}>
        {!gone ? <circle cx={f2(cx)} cy={f2(cy)} r={f2(rr * (1.25 + 0.12 * pulse))} fill={parentCol} opacity={0.22 + 0.12 * pulse} /> : null}
        {burst > 0 ? <circle cx={f2(cx)} cy={f2(cy)} r={f2(r * (1 + 1.1 * since))} fill="none" stroke="#ffffff" strokeWidth={f2(sw * 0.5)} opacity={1 - since} /> : null}
        <circle cx={f2(cx)} cy={f2(cy)} r={f2(rr)} fill={col} stroke={mix(col, theme.ink, 0.45)} strokeWidth={f2(sw * 0.35)} />
        {r > fs * 0.42 ? (
          <Txt x={cx} y={cy} size={r * 0.78} color={mix(col, "#000000", 0.62)} halo={col} weight={800} fontFamily={fontFamily}>
            {gone ? p.child : p.parent}
          </Txt>
        ) : null}
      </g>
    );
  });
  const foot = phase(reveal, 0.5, 1);
  const lineY = (k: number) => gridH + h * 0.13 * (k + 0.5);
  return (
    <g>
      {atoms}
      {p.tally ? (
        <g opacity={foot}>
          <Txt x={w * 0.3} y={lineY(0)} size={fs * 1.05} color={parentCol} halo={theme.paper} weight={800} fontFamily={fontFamily}>{`${p.parentName} ${left}`}</Txt>
          <Txt x={w * 0.7} y={lineY(0)} size={fs * 1.05} color={childCol} halo={theme.paper} weight={800} fontFamily={fontFamily}>{`${p.childName} ${p.count - left}`}</Txt>
        </g>
      ) : null}
      {p.perHalf > 0 ? (
        <Txt x={w / 2} y={lineY(p.tally ? 1 : 0)} size={fs * 0.95} color={theme.ink} halo={theme.paper} weight={800} fontFamily={fontFamily} opacity={foot}>
          {p.elapsed <= 0 ? "time: 0" : `after ${plain(p.elapsed * p.perHalf)} ${p.unit}`}
        </Txt>
      ) : null}
    </g>
  );
};

/** "4 billion", "500 million", "2,000": a years-ago figure for a tick. */
const yearsText = (v: number): string => {
  if (v === 0) return "0";
  if (v >= 1e9) return `${plain(v / 1e9)} billion`;
  if (v >= 1e6) return `${plain(v / 1e6)} million`;
  return Math.round(v).toLocaleString("en-GB");
};

const niceStep = (span: number): number => {
  const base = Math.pow(10, Math.floor(Math.log10(span)));
  for (const m of [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5]) {
    if (span / (base * m) <= 6) return base * m;
  }
  return base * 10;
};

/** A timeline from `10^span` years ago to now; tween `span` to zoom toward the present. */
export const DeepTime: React.FC<DrawProps<DeepTimeP> & { fs: number; id: string }> = ({ p, w, h, theme, reveal, unit, fontFamily, fs, id }) => {
  const sw = theme.stroke * unit;
  const S = Math.pow(10, p.span);
  const x0 = w * 0.04;
  const x1 = w * 0.92;
  const axisY = h * 0.6;
  const bandH = h * 0.17;
  const xOf = (ago: number) => x1 - (clamp(ago, 0, S) / S) * (x1 - x0);
  const drawn = clamp(p.draw * phase(reveal, 0, 0.7), 0, 1);
  const clipX = x0 + (x1 + w * 0.08 - x0) * drawn;
  const clip = `deeptime-${id}`;
  const step = niceStep(S);
  const ticks: number[] = [];
  for (let v = 0; v <= S * 1.0001 && ticks.length < 12; v += step) ticks.push(v);
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <rect x={0} y={0} width={f2(clipX)} height={f2(h)} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        {p.bands.map((b, i) => {
          const xa = xOf(Math.max(b.from, b.to));
          const xb = xOf(Math.min(b.from, b.to));
          if (xb - xa < 0.5) return null;
          const col = resolveColor(theme, b.color, theme.a[i % 5]!);
          const fits = b.label && (xb - xa) > b.label.length * fs * 0.42;
          return (
            <g key={`b${i}`}>
              <rect x={f2(xa)} y={f2(axisY - bandH)} width={f2(xb - xa)} height={f2(bandH)} fill={col} opacity={0.88} stroke={theme.ink} strokeWidth={f2(sw * 0.3)} />
              {fits ? (
                <Txt x={(xa + xb) / 2} y={axisY - bandH / 2} size={fs * 0.72} color={mix(col, "#000000", 0.7)} halo={col} weight={800} fontFamily={fontFamily}>{b.label!}</Txt>
              ) : null}
            </g>
          );
        })}
        <line x1={f2(x0)} y1={f2(axisY)} x2={f2(x1)} y2={f2(axisY)} stroke={theme.ink} strokeWidth={f2(sw * 0.9)} strokeLinecap="round" />
        {ticks.map((v, i) => (
          <g key={`t${i}`}>
            <line x1={f2(xOf(v))} y1={f2(axisY)} x2={f2(xOf(v))} y2={f2(axisY + h * 0.035)} stroke={theme.ink} strokeWidth={f2(sw * 0.4)} />
            {v > 0 ? <Txt x={xOf(v)} y={axisY + h * 0.08} size={fs * 0.62} color={theme.muted} halo={theme.paper} weight={700} fontFamily={fontFamily}>{yearsText(v)}</Txt> : null}
          </g>
        ))}
        {p.marks.map((m, i) => {
          if (m.ago > S * 1.0001) return null;
          const x = xOf(m.ago);
          const col = resolveColor(theme, m.color, theme.highlight);
          const up = i % 2 === 0;
          const ty = up ? axisY - bandH - h * 0.1 - (i % 4 === 0 ? 0 : h * 0.07) : axisY + h * 0.2 + (i % 4 === 1 ? 0 : h * 0.08);
          const anchor = x > w * 0.8 ? "end" : x < w * 0.2 ? "start" : "middle";
          return (
            <g key={`m${i}`}>
              <line x1={f2(x)} y1={f2(axisY)} x2={f2(x)} y2={f2(ty + (up ? fs * 0.5 : -fs * 0.6))} stroke={col} strokeWidth={f2(sw * 0.5)} />
              <circle cx={f2(x)} cy={f2(axisY)} r={f2(fs * 0.28)} fill={col} stroke={theme.ink} strokeWidth={f2(sw * 0.4)} />
              <Txt x={x} y={ty} size={fs * 0.8} color={col} halo={theme.paper} weight={800} anchor={anchor} fontFamily={fontFamily}>{m.label}</Txt>
            </g>
          );
        })}
      </g>
      <g opacity={phase(reveal, 0.5, 1)}>
        <circle cx={f2(x1)} cy={f2(axisY)} r={f2(fs * 0.36)} fill={theme.highlight} stroke={theme.ink} strokeWidth={f2(sw * 0.5)} />
        <Txt x={x1 + fs * 0.6} y={axisY} size={fs * 0.8} color={theme.ink} halo={theme.paper} weight={800} anchor="start" fontFamily={fontFamily}>{p.nowLabel}</Txt>
        <Txt x={x0} y={axisY + h * 0.16} size={fs * 0.6} color={theme.muted} halo={theme.paper} weight={700} anchor="start" fontFamily={fontFamily}>years ago</Txt>
      </g>
    </g>
  );
};
