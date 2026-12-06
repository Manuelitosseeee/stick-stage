"""shorts.json + framing.json + analysis.json -> one props file per short for the
`ShortFromFootage` Remotion composition (src/app/shorts/). Times become frames at the source fps;
caption words are re-timed onto the short's own timeline.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

END_CARD_S = 3.5
TITLE_S = 2.2


_NUM_TAIL = re.compile(r"^[,.]\d")
_DIGITS = re.compile(r"^\d{1,3}$")
_THOUSANDS = re.compile(r"^\d{3}[.,!?]?$")


def _join_numbers(words: list[dict]) -> list[dict]:
    """Whisper splits numbers into tokens: "10" ",000", "8" ".75", "60" "000". Join them back into
    one word ("10,000", "8.75", "60,000") so a caption never shows half a number."""
    out: list[dict] = []
    for w in words:
        prev = out[-1] if out else None
        if prev is not None and re.search(r"\d$", prev["text"]):
            if _NUM_TAIL.match(w["text"]):
                out[-1] = {**prev, "text": prev["text"] + w["text"], "t1": w["t1"]}
                continue
            if _DIGITS.match(prev["text"].split(",")[-1]) and _THOUSANDS.match(w["text"]) and w["t0"] - prev["t1"] < 0.4:
                out[-1] = {**prev, "text": prev["text"] + "," + w["text"], "t1": w["t1"]}
                continue
        out.append(w)
    return out


def _captions(words: list[dict], spans: list[dict]) -> list[dict]:
    """Caption lines in StickStage's CaptionLine shape: absolute startMs, line-relative words."""
    words = _join_numbers(words)
    lines: list[dict] = []
    for sp in spans:
        shift = sp["out0"] - sp["src0"]
        for w in words:
            if sp["src0"] <= (w["t0"] + w["t1"]) / 2 < sp["src1"]:
                t0 = max(w["t0"], sp["src0"]) + shift
                t1 = min(w["t1"], sp["src1"]) + shift
                key = (w.get("line") or w["speaker"], sp["segment"])
                if not lines or lines[-1]["_key"] != key or t0 * 1000 - lines[-1]["_end"] > 900:
                    lines.append({"_key": key, "_end": 0, "startMs": round(t0 * 1000), "speaker": w["speaker"], "words": []})
                ln = lines[-1]
                ln["words"].append({"text": w["text"], "startMs": round(t0 * 1000) - ln["startMs"],
                                    "endMs": round(t1 * 1000) - ln["startMs"]})
                ln["_end"] = t1 * 1000
    for ln in lines:
        del ln["_key"], ln["_end"]
    return lines


def build(an: dict, shorts: dict, framing: dict, src_url: str) -> list[dict]:
    fps = an["source"]["fps"]
    f = lambda s: round(s * fps)  # noqa: E731
    by_id = {s["id"]: s for s in framing["shorts"]}
    out = []
    for sh in shorts["shorts"]:
        fr = by_id[sh["id"]]
        spans = []
        for sp in fr["spans"]:
            item = {"from": f(sp["out0"]), "frames": max(1, f(sp["src1"] - sp["src0"])),
                    "srcFrom": f(sp["src0"]), "layout": sp["layout"], "segment": sp["segment"]}
            if sp["layout"] == "single":
                item["keys"] = [{"f": f(k["t"] - sp["src0"]), "x": k["x"]} for k in sp["keys"]]
            spans.append(item)
        # Re-pack so spans tile exactly (rounding can leave a 1-frame gap or overlap).
        at = 0
        for item in spans:
            item["from"] = at
            at += item["frames"]
        teaser_end = sum(it["frames"] for it in spans if sh["segments"][it["segment"]]["role"] == "teaser")
        end_frames = f(sh.get("endHold", END_CARD_S))
        quotes = _quotes(sh, spans, f, at + end_frames)
        out.append({
            "id": sh["id"],
            "src": src_url,
            "fps": fps,
            "srcWidth": an["source"]["width"],
            "srcHeight": an["source"]["height"],
            "window": framing["window"],
            "videoFrames": at,
            "durationInFrames": at + end_frames,
            "teaserFrames": teaser_end,
            "titleFrames": 0 if quotes else f(TITLE_S),
            "spans": spans,
            "captions": _captions(an["words"], fr["spans"]),
            "title": sh["title"],
            "hook": sh.get("hook", ""),
            "closing": sh.get("closing", ""),
            "emphasis": sh.get("emphasis", []),
            "brand": shorts.get("brand", {}),
            **({"quotes": quotes} if quotes else {}),
            **({"panels": _panels(sh, spans, f)} if sh.get("panels") else {}),
        })
    return out


def _out_frame(sh: dict, spans: list[dict], f, t: float) -> int:
    """Source seconds -> output frame. `t` must fall inside a kept span (a segment end counts)."""
    src = f(t)
    for it in spans:
        # 2 frames of slack: span edges are rounded separately from the times that point at them.
        if it["srcFrom"] - 2 <= src <= it["srcFrom"] + it["frames"] + 2:
            return it["from"] + min(max(src - it["srcFrom"], 0), it["frames"])
    raise ValueError(f"{sh['id']}: panel time {t} is outside every kept span")


def _panels(sh: dict, spans: list[dict], f) -> list[dict]:
    """Infographic panels. In shorts.json every time (`at`, `to`, item `at`, `a.at`, `b.at`,
    `verdictAt`) is source seconds; `at`/`to` become `from`/`to` output frames."""
    o = lambda t: _out_frame(sh, spans, f, t)  # noqa: E731
    out = []
    for p in sh["panels"]:
        q = {k: v for k, v in p.items() if k not in ("at", "to")}
        q["from"], q["to"] = o(p["at"]), o(p["to"])
        if p["kind"] == "list":
            q["items"] = [{"text": it["text"], "at": o(it["at"])} for it in p["items"]]
        elif p["kind"] == "versus":
            q["a"] = {**p["a"], "at": o(p["a"]["at"])}
            q["b"] = {**p["b"], "at": o(p["b"]["at"])}
            if "verdictAt" in p:
                q["verdictAt"] = o(p["verdictAt"])
        out.append(q)
    return out


def _quotes(sh: dict, spans: list[dict], f, total: int) -> list[dict]:
    """Quote cards ("trailer" shorts). Each quote in shorts.json has `at` (source seconds, inside a
    segment), `text` (`*word*` = accent) and optional `who`. A card runs from `at` to the end of its
    segment; the last one runs to the end of the short. Returned in output frames."""
    out = []
    qs = sh.get("quotes", [])
    for i, q in enumerate(qs):
        seg = next((k for k, s in enumerate(sh["segments"]) if s["t0"] <= q["at"] < s["t1"]), None)
        if seg is None:
            raise ValueError(f"{sh['id']}: quote at {q['at']} is outside every segment")
        src = f(q["at"])
        sp = next(it for it in spans if it["segment"] == seg and it["srcFrom"] <= src < it["srcFrom"] + it["frames"])
        seg_end = max(it["from"] + it["frames"] for it in spans if it["segment"] == seg)
        out.append({"from": sp["from"] + src - sp["srcFrom"], "to": total if i == len(qs) - 1 else seg_end,
                    "text": q["text"], **({"who": q["who"]} if q.get("who") else {})})
    return out


def write_props(work: Path, src_url: str) -> None:
    an = json.loads((work / "analysis.json").read_text())
    shorts = json.loads((work / "shorts.json").read_text())
    framing = json.loads((work / "framing.json").read_text())
    for p in build(an, shorts, framing, src_url):
        path = work / f"props-{p['id']}.json"
        path.write_text(json.dumps(p))
        print(f"{path}  {p['durationInFrames'] / p['fps']:.1f}s")
