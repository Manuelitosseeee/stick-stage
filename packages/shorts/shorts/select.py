"""Picking shorts is editorial: an LLM (Claude, or a Tamtree Chat step) or a person writes
shorts.json from the transcript. This module prints the transcript for them and checks and snaps
what they wrote.

shorts.json:
  {"version": 1, "shorts": [{
     "id": "s1", "title": "...", "hook": "on-screen hook text", "closing": "moral, fact or CTA",
     "why": "two sentences for the reviewer",
     "segments": [{"role": "teaser", "t0": 0, "t1": 0}, {"role": "main", "t0": 0, "t1": 0}],
     "overrides": {"<shotId>": {"layout": "single|letterbox", "x": 0.5, "target": "<speaker>"}}
  }]}
"""

from __future__ import annotations

import json
from pathlib import Path

PAD_IN = 0.10
PAD_OUT = 0.15
SNAP_TO_CUT = 0.45
SLIVER_WORD = 0.2      # an end may clip this much off the last word's tail to land on a cut
# Whisper's word end times run early: the word can still be sounding 0.1-0.2 s after `t1`. An end is
# checked against the audio and moved to where the sound actually stops.
TAIL_MAX = 0.35        # look this far past the end for the word to go quiet
TAIL_HOP = 0.01        # envelope step (s)
TAIL_QUIET = 0.06      # this long under the threshold counts as quiet
TAIL_KEEP = 0.03       # a hair of silence after the word
TAIL_WORD_MAX = 1.0    # a transcript word longer than this is a smear across a pause, not a word
TARGET = (20.0, 60.0)


def print_transcript(an: dict) -> None:
    cuts = iter(an["shots"])
    shot = next(cuts, None)
    line, cur = [], None
    for w in an["words"]:
        while shot and w["t0"] >= shot["t1"]:
            shot = next(cuts, None)
            if line:
                print(f"{line[0][0]:7.2f}  {cur:>6}  {' '.join(t for _, t in line)}")
                line = []
            if shot:
                print(f"{shot['t0']:7.2f}  ---- shot {shot['id']} ----")
        if cur != w["speaker"] and line:
            print(f"{line[0][0]:7.2f}  {cur:>6}  {' '.join(t for _, t in line)}")
            line = []
        cur = w["speaker"]
        line.append((w["t0"], w["text"]))
    if line:
        print(f"{line[0][0]:7.2f}  {cur:>6}  {' '.join(t for _, t in line)}")


def _snap_in(t: float, words: list[dict], cuts: list[float]) -> float:
    inside = next((w for w in words if w["t0"] < t < w["t1"]), None)
    if inside:
        t = inside["t0"]
    t = max(0.0, t - PAD_IN) if not inside else max(0.0, t - PAD_IN)
    near = [c for c in cuts if 0 <= c - t <= SNAP_TO_CUT or 0 <= t - c <= SNAP_TO_CUT]
    # Moving earlier to a cut must not pull in speech before the pick ("that", "just").
    near = [c for c in near if c >= t or not any(w["t1"] > c + 0.02 and w["t0"] < t for w in words)]
    if near:
        c = min(near, key=lambda c: abs(c - t))
        # Never let the cut snap swallow the first word.
        first = next((w for w in words if w["t1"] > t), None)
        if not first or c <= first["t0"]:
            t = c
    return round(t, 3)


def _snap_out(t: float, words: list[dict], cuts: list[float], duration: float) -> float:
    inside = next((w for w in words if w["t0"] < t < w["t1"]), None)
    if inside:
        t = inside["t1"]
    t = min(duration, t + PAD_OUT)
    near = [c for c in cuts if abs(c - t) <= SNAP_TO_CUT]
    # Moving later to a cut must not pull in speech after the pick ("And that", a repeated word).
    near = [c for c in near if c <= t or not any(w["t0"] < c - 0.02 and w["t1"] > t for w in words)]
    if near:
        c = min(near, key=lambda c: abs(c - t))
        last = next((w for w in reversed(words) if w["t0"] < t), None)
        # End on the cut, not a flash of the next shot, unless that would clip the last word badly.
        if not last or c >= last["t1"] - SLIVER_WORD:
            t = c
    return round(t, 3)


def envelope(wav: Path) -> dict | None:
    """RMS envelope of a mono 16-bit wav (analyse writes `audio16k.wav`), one value per TAIL_HOP."""
    import wave

    import numpy as np

    if not wav.exists():
        return None
    with wave.open(str(wav)) as f:
        rate, n = f.getframerate(), f.getnframes()
        a = np.frombuffer(f.readframes(n), dtype=np.int16).astype(np.float32)
        if f.getnchannels() > 1:
            a = a.reshape(-1, f.getnchannels()).mean(axis=1)
    hop = int(rate * TAIL_HOP)
    frames = len(a) // hop
    rms = np.sqrt((a[: frames * hop].reshape(frames, hop) ** 2).mean(axis=1))
    return {"hop": TAIL_HOP, "rms": rms.tolist()}


def _threshold(env: dict, words: list[dict]) -> float:
    rms, hop = env["rms"], env["hop"]
    if not rms:
        return 0.0
    noise = sorted(rms)[len(rms) // 10]
    spoken = sorted(v for w in words for v in rms[int(w["t0"] / hop) : int(w["t1"] / hop)])
    speech = spoken[len(spoken) // 2] if spoken else noise
    return max(4 * noise, 0.1 * speech)


def _tail_end(t: float, words: list[dict], env: dict | None, thr: float) -> tuple[float, str | None]:
    """Move an end to where the sound actually stops. Returns (end, problem or None)."""
    if not env:
        return t, None
    rms, hop = env["rms"], env["hop"]
    quiet_n = round(TAIL_QUIET / hop)
    i, last = round(t / hop), round((t + TAIL_MAX) / hop)
    if all(v < thr for v in rms[i : i + 2]):
        return t, None                              # quiet at the end: the word is over; later sound is new
    run = 0
    for k in range(i, min(last, len(rms))):
        run = run + 1 if rms[k] < thr else 0
        if run >= quiet_n:
            s = (k - quiet_n + 1) * hop
            if s <= t + hop:
                return t, None                      # already in quiet
            # New speech before the quiet (a word starting at or after the end) is the next word, not
            # this one's tail. Whisper sometimes smears a word across a pause, so ignore long ones.
            if any(t - 0.1 <= w["t0"] < s - 0.05 and w["t1"] - w["t0"] <= TAIL_WORD_MAX for w in words):
                return t, f"speech runs on into the next word at {t:.2f}"
            return round(s + TAIL_KEEP, 3), None
    return t, f"no pause within {TAIL_MAX:.2f} s of the end at {t:.2f}"


def snap(shorts: dict, an: dict, env: dict | None = None) -> list[str]:
    words, duration = an["words"], an["source"]["duration"]
    thr = _threshold(env, words) if env else 0.0
    cuts = sorted({s["t0"] for s in an["shots"]} | {s["t1"] for s in an["shots"]})
    notes = []
    for sh in shorts["shorts"]:
        total = 0.0
        for seg in sh["segments"]:
            # Snap from the editor's pick, never from a previous snap, so re-running is a no-op.
            # Editing t0/t1 by hand makes them the new pick.
            pick = seg.get("pick")
            if seg.get("lock"):
                # Edges checked by hand against the audio (Whisper's word times can be off): keep them.
                pass
            elif not pick or (seg.get("snapped") and [seg["t0"], seg["t1"]] != seg["snapped"]):
                pick = seg["pick"] = [seg["t0"], seg["t1"]]
            if not seg.get("lock"):
                seg["t0"] = _snap_in(pick[0], words, cuts)
                seg["t1"] = _snap_out(pick[1], words, cuts, duration)
            end, problem = _tail_end(seg["t1"], words, env, thr)
            if end != seg["t1"]:
                if seg.get("lock"):
                    notes.append(f"{sh['id']}: locked end {seg['t1']:.2f} -> {end:.2f} (the last word was still sounding)")
                seg["t1"] = min(end, duration)
            if problem:
                notes.append(f"{sh['id']}: {problem}; check this cut by ear")
            if not seg.get("lock"):
                seg["snapped"] = [seg["t0"], seg["t1"]]
            if seg["t1"] <= seg["t0"]:
                notes.append(f"{sh['id']}: a {seg['role']} segment is empty after snapping")
            total += seg["t1"] - seg["t0"]
            heard = [w for w in words if seg["t0"] <= w["t0"] and w["t1"] <= seg["t1"]]
            seg["words"] = len(heard)
            if seg["role"] == "main" and heard and heard[0].get("line"):
                lid = heard[0]["line"]
                if any(w.get("line") == lid and w["t0"] < seg["t0"] for w in words):
                    notes.append(f"{sh['id']}: main starts mid-line ({lid})")
        sh["duration"] = round(total, 2)
        if not TARGET[0] <= total <= TARGET[1]:
            notes.append(f"{sh['id']}: {total:.1f} s is outside {TARGET[0]:.0f}-{TARGET[1]:.0f} s")
        roles = [s["role"] for s in sh["segments"]]
        if "main" not in roles:
            notes.append(f"{sh['id']}: no main segment")
    return notes


def snap_file(work: Path) -> None:
    an = json.loads((work / "analysis.json").read_text())
    path = work / "shorts.json"
    shorts = json.loads(path.read_text())
    notes = snap(shorts, an, envelope(work / "audio16k.wav"))
    path.write_text(json.dumps(shorts, indent=2))
    for sh in shorts["shorts"]:
        segs = ", ".join(f"{s['role']} {s['t0']:.2f}-{s['t1']:.2f}" for s in sh["segments"])
        print(f"{sh['id']}  {sh['duration']:5.1f}s  {segs}  {sh['title']}")
    for n in notes:
        print("  ! " + n)
