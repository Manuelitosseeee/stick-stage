import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import type { OverlayView, OverlayViews } from "../../engine/remotion";
import type { Insert } from "./schema";

/** Frame-pure ramp: 0 → 1 over `[a, b]`, clamped. */
const ramp = (f: number, a: number, b: number, ease = Easing.out(Easing.cubic)) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
/** In over the first `n` frames, out over the last `n`. */
const inOut = (frame: number, dur: number, n: number) => Math.min(ramp(frame, 0, n), 1 - ramp(frame, dur - n, dur, Easing.in(Easing.cubic)));

const INK = "#e8ecf2";
const MUTED = "#8a94a6";
const ALERT = "#e5484d";
const ACCENT = "#4c8dff";

type InsertProps = Omit<Insert, "beat" | "atMs" | "durationMs" | "toastMs" | "staggerMs"> & { toastFrames: number; staggerFrames: number };

const SCREEN: Record<Insert["device"], { w: number; h: number; bezel: number; radius: number }> = {
  laptop: { w: 0.72, h: 0.72, bezel: 0.018, radius: 0.02 },
  monitor: { w: 0.8, h: 0.78, bezel: 0.012, radius: 0.008 },
  phone: { w: 0.3, h: 0.86, bezel: 0.014, radius: 0.045 },
};

/** A cutaway to a device: the screen fills the frame, eases in, rows tick in, a notification drops. */
const ScreenInsert: OverlayView = ({ frame, durationInFrames, width: W, height: H, fontFamily, props }) => {
  const p = props as InsertProps;
  const u = Math.min(W, H);
  // A phone keeps its shape on a 16:9 frame: size it by height.
  const dev = SCREEN[p.device];
  const sw = p.device === "phone" ? Math.min(W * 0.9, H * dev.h * 0.5) : W * dev.w;
  const sh = p.device === "phone" ? H * dev.h : Math.min(H * dev.h, sw * 0.62);
  const bez = u * dev.bezel;
  const zoom = 1.04 - 0.04 * ramp(frame, 0, 8) + 0.02 * (frame / Math.max(1, durationInFrames));
  const fade = inOut(frame, durationInFrames, 4);
  const fs = sh * (p.device === "phone" ? 0.032 : 0.05);
  const toastY = ramp(frame, p.toastFrames, p.toastFrames + 8, Easing.out(Easing.back(1.4)));
  return (
    <AbsoluteFill style={{ background: "#07090c", opacity: fade, alignItems: "center", justifyContent: "center", fontFamily }}>
      <div style={{ transform: `scale(${zoom})`, width: sw + 2 * bez, height: sh + 2 * bez, padding: bez, background: "#1a1d23", borderRadius: u * dev.radius, boxShadow: "0 30px 80px rgba(0,0,0,0.6)" }}>
        <div style={{ position: "relative", width: sw, height: sh, background: "#11151c", borderRadius: u * dev.radius * 0.6, overflow: "hidden" }}>
          <div style={{ height: fs * 2.1, background: "#1b2330", display: "flex", alignItems: "center", padding: `0 ${fs}px`, gap: fs * 0.6, color: INK, fontSize: fs * 0.9, fontWeight: 700, letterSpacing: 0.5 }}>
            <div style={{ width: fs * 0.7, height: fs * 0.7, borderRadius: "50%", background: ACCENT }} />
            {p.app}
          </div>
          <div style={{ padding: `${fs * 0.9}px ${fs * 1.1}px` }}>
            {p.heading ? <div style={{ color: INK, fontSize: fs * 1.25, fontWeight: 700, marginBottom: fs * 0.7 }}>{p.heading}</div> : null}
            {p.body ? <div style={{ color: INK, opacity: ramp(frame, 4, 12), fontSize: fs * 0.95, lineHeight: 1.45, whiteSpace: "pre-wrap", marginBottom: fs * 0.7 }}>{p.body}</div> : null}
            {p.rows.map((r, i) => {
              const on = ramp(frame, 4 + i * p.staggerFrames, 8 + i * p.staggerFrames);
              return (
                <div key={i} style={{ opacity: on, transform: `translateY(${(1 - on) * fs * 0.5}px)`, display: "flex", justifyContent: "space-between", alignItems: "center", padding: `${fs * 0.45}px 0`, borderBottom: "1px solid #232a36", fontSize: fs, color: r.flag ? ALERT : INK }}>
                  <span style={{ display: "flex", alignItems: "center", gap: fs * 0.5 }}>
                    {r.flag ? <span style={{ width: fs * 0.45, height: fs * 0.45, borderRadius: "50%", background: ALERT }} /> : null}
                    {r.label}
                  </span>
                  <span style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", color: r.flag ? ALERT : MUTED }}>{r.value}</span>
                </div>
              );
            })}
          </div>
          {p.toast ? (
            <div style={{ position: "absolute", left: "6%", right: "6%", top: fs * 0.6, transform: `translateY(${(toastY - 1) * fs * 4}px)`, opacity: Math.min(1, toastY * 1.5), background: "#f4f6fa", color: "#11151c", borderRadius: fs * 0.5, padding: `${fs * 0.6}px ${fs * 0.8}px`, fontSize: fs * 0.95, fontWeight: 600, boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}>
              {p.toast}
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** The clock: a big number and its label, low right, in and out. */
const Countdown: OverlayView = ({ frame, durationInFrames, width: W, height: H, safeArea, titleFont, props }) => {
  const { value, label } = props as { value: string; label: string };
  const u = Math.min(W, H);
  const o = inOut(frame, durationInFrames, 8);
  const tick = 1 + 0.06 * (1 - ramp(frame, 2, 12, Easing.out(Easing.back(2))));
  return (
    <div style={{ position: "absolute", right: W * Math.max(0.06, safeArea.right), bottom: H * Math.max(0.12, safeArea.bottom), opacity: o, textAlign: "right", fontFamily: titleFont, color: "#fff", textShadow: "0 4px 18px rgba(0,0,0,0.6)" }}>
      <div style={{ fontSize: u * 0.2, fontWeight: 800, lineHeight: 0.9, transform: `scale(${tick})`, transformOrigin: "right bottom" }}>{value}</div>
      <div style={{ display: "inline-block", fontSize: u * 0.036, fontWeight: 700, letterSpacing: u * 0.006, color: "#fff", background: ALERT, textShadow: "none", padding: `${u * 0.008}px ${u * 0.016}px`, marginTop: u * 0.01 }}>{label}</div>
    </div>
  );
};

/** "Previously on …": a small banner top left over every recap scene. */
const Previously: OverlayView = ({ frame, width: W, height: H, safeArea, titleFont, props }) => {
  const { label, first } = props as { label: string; first: boolean };
  const u = Math.min(W, H);
  const w = first ? ramp(frame, 0, 10) : 1;
  return (
    <div style={{ position: "absolute", left: W * Math.max(0.05, safeArea.left), top: H * Math.max(0.07, safeArea.top), fontFamily: titleFont, color: "#fff", fontSize: u * 0.034, fontWeight: 700, letterSpacing: u * 0.005, textTransform: "uppercase", textShadow: "0 2px 10px rgba(0,0,0,0.6)" }}>
      <div style={{ opacity: w }}>{label}</div>
      <div style={{ height: u * 0.005, width: `${w * 100}%`, background: ALERT, marginTop: u * 0.008 }} />
    </div>
  );
};

/** The episode title over the opening shot. */
const Title: OverlayView = ({ frame, durationInFrames, width: W, height: H, titleFont, props }) => {
  const { show, tag, title } = props as { show: string; tag: string; title: string };
  const u = Math.min(W, H);
  const o = inOut(frame, durationInFrames, 10);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: o, fontFamily: titleFont, color: "#fff", textShadow: "0 4px 24px rgba(0,0,0,0.7)", background: `rgba(0,0,0,${0.35 * o})` }}>
      <div style={{ fontSize: u * 0.11, fontWeight: 800, letterSpacing: u * 0.01, textTransform: "uppercase" }}>{show}</div>
      <div style={{ marginTop: u * 0.02, fontSize: u * 0.036, fontWeight: 600, letterSpacing: u * 0.004 }}>
        <span style={{ color: "#fff", background: ALERT, padding: `0 ${u * 0.012}px`, textShadow: "none" }}>{tag}</span>
        {title ? `  ·  ${title}` : ""}
      </div>
    </AbsoluteFill>
  );
};

/** A name card, low left over the picture: the name, a red rule, the role. */
const NameCard: OverlayView = ({ frame, durationInFrames, width: W, height: H, titleFont, props }) => {
  const { name, role } = props as { name: string; role: string };
  const u = Math.min(W, H);
  const o = inOut(frame, durationInFrames, 8);
  const w = ramp(frame, 2, 12);
  return (
    <div style={{ position: "absolute", left: W * 0.06, top: H * 0.66, opacity: o, fontFamily: titleFont, color: "#fff", textShadow: "0 2px 12px rgba(0,0,0,0.75)" }}>
      <div style={{ fontSize: u * 0.042, fontWeight: 800, letterSpacing: u * 0.006, textTransform: "uppercase" }}>{name}</div>
      <div style={{ height: u * 0.004, width: u * 0.12 * w, background: ALERT, margin: `${u * 0.008}px 0` }} />
      {role ? <div style={{ fontSize: u * 0.026, fontWeight: 500, opacity: 0.9 }}>{role}</div> : null}
    </div>
  );
};

export const seriesViews: OverlayViews = { "series/name": NameCard, "series/insert": ScreenInsert, "series/countdown": Countdown, "series/previously": Previously, "series/title": Title };
