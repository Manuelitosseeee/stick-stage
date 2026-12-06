import React from "react";
import { AbsoluteFill, Easing, interpolate } from "remotion";
import type { OverlayView, OverlayViews } from "../../engine/remotion";
import type { Insert } from "./schema";
import { typedAt } from "./typing";
import { CountdownCard, Panels, TitleCard } from "./cards";

/** Frame-pure ramp: 0 → 1 over `[a, b]`, clamped. */
const ramp = (f: number, a: number, b: number, ease = Easing.out(Easing.cubic)) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
/** In over the first `n` frames, out over the last `n`. */
const inOut = (frame: number, dur: number, n: number) => Math.min(ramp(frame, 0, n), 1 - ramp(frame, dur - n, dur, Easing.in(Easing.cubic)));

const INK = "#e8ecf2";
const MUTED = "#8a94a6";
const ALERT = "#e5484d";
const ACCENT = "#4c8dff";

type InsertProps = Omit<Insert, "beat" | "atMs" | "durationMs" | "toastMs" | "staggerMs"> & { toastFrames: number; staggerFrames: number };

const SCREEN: Record<Insert["device"], { w: number; h: number; bezel: number; radius: number; tilt: number }> = {
  laptop: { w: 0.52, h: 0.56, bezel: 0.016, radius: 0.018, tilt: -7 },
  monitor: { w: 0.54, h: 0.58, bezel: 0.012, radius: 0.008, tilt: 6 },
  phone: { w: 0.3, h: 0.84, bezel: 0.014, radius: 0.045, tilt: -4 },
  tv: { w: 0.66, h: 0.66, bezel: 0.01, radius: 0.006, tilt: 0 },
};

/**
 * A device in the scene, not a cutaway: the stage stays behind it, out of focus and dimmed (a
 * shallow-focus shot of the screen), the screen throws a cool glow, and the device sits at a slight
 * angle with a slow handheld drift. A laptop has its keyboard deck, a monitor its stand, a phone
 * the hand holding it. Rows tick in; a notification drops from the top.
 */
const ScreenInsert: OverlayView = ({ frame, durationInFrames, fps, width: W, fontFamily, picture, props }) => {
  const p = props as InsertProps;
  const ph = picture.height;
  const u = Math.min(W, ph);
  const dev = SCREEN[p.device];
  const sw = p.device === "phone" ? Math.min(W * 0.9, ph * dev.h * 0.5) : W * dev.w;
  const sh = p.device === "phone" ? ph * dev.h : Math.min(ph * dev.h, sw * 0.6);
  const bez = u * dev.bezel;
  const fade = inOut(frame, durationInFrames, 6);
  const t = frame / 30;
  // Rack focus in, then a slow push and a breath of handheld movement.
  const zoom = 0.97 + 0.03 * ramp(frame, 0, 12) + 0.025 * (frame / Math.max(1, durationInFrames));
  const sway = { x: Math.sin(t * 0.9) * u * 0.004, y: Math.sin(t * 0.7 + 1) * u * 0.003, r: Math.sin(t * 0.5) * 0.4 };
  const focus = ramp(frame, 0, 10);
  const fs = sh * (p.device === "phone" ? 0.032 : 0.05);
  const toastY = ramp(frame, p.toastFrames, p.toastFrames + 8, Easing.out(Easing.back(1.4)));
  // Centre the screen and its base together: the base hangs below the screen.
  const lift = p.device === "laptop" ? sh * 0.035 : p.device === "monitor" ? sh * 0.08 : 0;
  return (
    <div style={{ position: "absolute", left: 0, top: picture.top, width: W, height: ph, overflow: "hidden", opacity: fade, fontFamily }}>
      <div style={{ position: "absolute", inset: 0, backdropFilter: `blur(${(u * 0.012 * focus).toFixed(1)}px) brightness(${(1 - 0.45 * focus).toFixed(3)}) saturate(0.8)` }} />
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse 45% 55% at 50% 48%, rgba(120,160,255,${(0.16 * focus).toFixed(3)}) 0%, rgba(120,160,255,0) 70%)`, mixBlendMode: "screen" }} />
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", perspective: W * 1.2 }}>
        <div style={{ position: "relative", transform: `translate(${sway.x}px, ${sway.y - lift}px) scale(${zoom}) rotateY(${dev.tilt}deg) rotateX(3deg) rotateZ(${sway.r}deg)` }}>
          <div style={{ width: sw + 2 * bez, height: sh + 2 * bez, padding: bez, background: "#15181e", borderRadius: u * dev.radius, boxShadow: "0 40px 90px rgba(0,0,0,0.65)" }}>
            <div style={{ position: "relative", width: sw, height: sh, background: "#11151c", borderRadius: u * dev.radius * 0.6, overflow: "hidden", fontFamily: p.mono ? "Menlo, Consolas, monospace" : undefined }}>
              {p.device === "tv" ? <TvVideo p={p} frame={frame} sw={sw} sh={sh} /> : null}
              <div style={{ height: fs * 2.1, background: "#1b2330", display: p.device === "tv" ? "none" : "flex", alignItems: "center", padding: `0 ${fs}px`, gap: fs * 0.6, color: INK, fontSize: fs * 0.9, fontWeight: 700, letterSpacing: 0.5 }}>
                <div style={{ width: fs * 0.7, height: fs * 0.7, borderRadius: "50%", background: ACCENT }} />
                {p.app}
              </div>
              <div style={{ padding: `${fs * 0.9}px ${fs * 1.1}px` }}>
                {p.heading ? <div style={{ color: INK, fontSize: fs * 1.25, fontWeight: 700, marginBottom: fs * 0.7 }}>{p.heading}</div> : null}
                {p.body || p.typing ? <Body p={p} frame={frame} fps={fps} fs={fs} /> : null}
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
              {/* Glass: a faint diagonal sheen. */}
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(115deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 38%)" }} />
            </div>
          </div>
          <DeviceBase device={p.device} sw={sw + 2 * bez} sh={sh} u={u} />
        </div>
      </div>
    </div>
  );
};

/** The message text; with `typing`, written out live with a blinking cursor. */
const Body: React.FC<{ p: InsertProps; frame: number; fps: number; fs: number }> = ({ p, frame, fps, fs }) => {
  const ms = (frame / fps) * 1000;
  const typed = p.typing ? typedAt(p.body ?? "", p.typing, ms) : undefined;
  const cursorOn = typed && (typed.busy || Math.floor(ms / 530) % 2 === 0);
  return (
    <div style={{ color: INK, opacity: typed ? 1 : ramp(frame, 4, 12), fontSize: fs * 0.95, lineHeight: 1.45, whiteSpace: "pre-wrap", marginBottom: fs * 0.7 }}>
      {typed ? typed.text : p.body}
      {typed ? <span style={{ display: "inline-block", width: fs * 0.08, height: fs * 1.05, marginLeft: fs * 0.05, verticalAlign: "text-bottom", background: ACCENT, opacity: cursorOn ? 1 : 0 }} /> : null}
    </div>
  );
};

/**
 * A recorded video on a wall screen: a soft, slowly breathing figure (an off-screen speaker never
 * gets a drawn face) and a lower third with `heading` (who) and `body` (the caption line).
 */
const TvVideo: React.FC<{ p: InsertProps; frame: number; sw: number; sh: number }> = ({ p, frame, sw, sh }) => {
  const breath = 1 + 0.01 * Math.sin(frame / 18);
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 1, background: "linear-gradient(160deg, #3a4a66 0%, #1d2638 70%)" }}>
      <div style={{ position: "absolute", left: "50%", top: "22%", transform: `translateX(-50%) scale(${breath})`, filter: `blur(${sh * 0.012}px)` }}>
        <div style={{ width: sh * 0.26, height: sh * 0.26, borderRadius: "50%", background: "#c9b9a8", margin: "0 auto" }} />
        <div style={{ width: sh * 0.62, height: sh * 0.5, borderRadius: `${sh * 0.2}px ${sh * 0.2}px 0 0`, background: "#26324a", marginTop: sh * 0.02 }} />
      </div>
      <div style={{ position: "absolute", left: sw * 0.05, bottom: sh * 0.08, background: "rgba(10,14,22,0.82)", padding: `${sh * 0.02}px ${sw * 0.02}px`, borderLeft: `${sw * 0.006}px solid ${ACCENT}` }}>
        {p.heading ? <div style={{ color: INK, fontWeight: 700, fontSize: sh * 0.05 }}>{p.heading}</div> : null}
        {p.body ? <div style={{ color: MUTED, fontSize: sh * 0.036, marginTop: sh * 0.006 }}>{p.body}</div> : null}
      </div>
    </div>
  );
};

/** What the screen stands on or is held by. */
const DeviceBase: React.FC<{ device: Insert["device"]; sw: number; sh: number; u: number }> = ({ device, sw, sh, u }) => {
  if (device === "laptop")
    return <div style={{ width: sw * 1.12, marginLeft: -sw * 0.06, height: sh * 0.07, background: "linear-gradient(#2a2f38, #1a1d23)", clipPath: "polygon(4% 0, 96% 0, 100% 100%, 0 100%)", borderRadius: `0 0 ${u * 0.01}px ${u * 0.01}px` }} />;
  if (device === "tv") return null;
  if (device === "monitor")
    return (
      <>
        <div style={{ width: sw * 0.08, height: sh * 0.14, margin: "0 auto", background: "#1a1d23" }} />
        <div style={{ width: sw * 0.3, height: sh * 0.025, margin: "0 auto", background: "#1a1d23", borderRadius: u * 0.006 }} />
      </>
    );
  // A hand: fingers along the left edge, the thumb over the bottom right.
  return (
    <>
      {[0.42, 0.56, 0.7].map((y) => (
        <div key={y} style={{ position: "absolute", left: -u * 0.03, top: sh * y, width: u * 0.06, height: u * 0.034, borderRadius: u * 0.02, background: "#1c1a20" }} />
      ))}
      <div style={{ position: "absolute", right: -u * 0.035, top: sh * 0.62, width: u * 0.07, height: u * 0.16, borderRadius: u * 0.035, background: "#1c1a20", transform: "rotate(-24deg)" }} />
    </>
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

export const seriesViews: OverlayViews = { "series/countdown-card": CountdownCard, "series/titlecard": TitleCard, "series/panels": Panels, "series/name": NameCard, "series/insert": ScreenInsert, "series/countdown": Countdown, "series/previously": Previously, "series/title": Title };
