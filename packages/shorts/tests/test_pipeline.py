from shorts.analyse import shots_from_cuts
from shorts.frame import plan, speaker_at
from shorts.props import build
from shorts.select import snap
from shorts.transcript import assign_speakers


def W(text, t0, t1, speaker="S1"):
    return {"text": text, "t0": t0, "t1": t1, "p": 1.0, "speaker": speaker}


def analysis():
    words = [W("Hello", 1.0, 1.4), W("there.", 1.5, 2.0), W("A", 5.0, 5.2), W("secret.", 5.3, 6.0)]
    return {
        "source": {"path": "x.mp4", "width": 1920, "height": 1080, "fps": 24.0, "duration": 10.0},
        "words": words,
        "shots": [{"id": "a", "t0": 0.0, "t1": 4.0}, {"id": "b", "t0": 4.0, "t1": 10.0}],
        "faces": [],
    }


def test_shots_from_cuts_drops_tiny_shots():
    shots = shots_from_cuts([0.2, 3.0, 3.3, 9.8], 10.0)
    assert [(s["t0"], s["t1"]) for s in shots] == [(0.0, 3.0), (3.0, 10.0)]


def test_snap_never_cuts_inside_a_word_and_is_idempotent():
    an = analysis()
    shorts = {"shorts": [{"id": "s1", "title": "t", "segments": [{"role": "main", "t0": 1.2, "t1": 5.5}]}]}
    snap(shorts, an)
    seg = dict(shorts["shorts"][0]["segments"][0])
    assert seg["t0"] <= 1.0 and seg["t1"] >= 6.0
    snap(shorts, an)
    assert shorts["shorts"][0]["segments"][0]["t0"] == seg["t0"]
    assert shorts["shorts"][0]["segments"][0]["t1"] == seg["t1"]


def test_hand_edit_becomes_the_new_pick():
    an = analysis()
    shorts = {"shorts": [{"id": "s1", "title": "t", "segments": [{"role": "main", "t0": 1.2, "t1": 5.5}]}]}
    snap(shorts, an)
    shorts["shorts"][0]["segments"][0]["t0"] = 4.9
    snap(shorts, an)
    assert shorts["shorts"][0]["segments"][0]["pick"][0] == 4.9


def test_speakers_follow_the_script_text_not_the_sidecar_clock():
    words = [W("You", 9.4, 9.6), W("know,", 9.7, 10.0), W("that", 10.2, 10.4), W("bag.", 10.5, 10.9), W("Hmm", 30.0, 30.2)]
    lines = [{"id": "l1", "t0": 5.0, "t1": 10.0, "who": "pim", "text": "I didn't!"},
             {"id": "l2", "t0": 10.0, "t1": 20.0, "who": "bobo", "text": "You know, that bag."}]
    assign_speakers(words, lines)
    assert [w["speaker"] for w in words] == ["bobo"] * 4  # "Hmm" is noise, dropped
    assert speaker_at(words, 9.5) == "bobo"


class _Fixed:
    def at(self, t, shot, who):
        return 0.7, [0.7]


def test_plan_and_props_tile_spans_and_retime_captions():
    an = analysis()
    shorts = {"shorts": [{"id": "s1", "title": "t", "hook": "h", "closing": "c",
                          "segments": [{"role": "teaser", "t0": 5.0, "t1": 6.0}, {"role": "main", "t0": 1.0, "t1": 6.0}]}]}
    framing = plan(an, shorts, _Fixed())
    spans = framing["shorts"][0]["spans"]
    assert [sp["shot"] for sp in spans] == ["b", "a", "b"]
    assert all(sp["layout"] == "single" for sp in spans)
    props = build(an, shorts, framing, "x.mp4")[0]
    at = 0
    for sp in props["spans"]:
        assert sp["from"] == at
        at += sp["frames"]
    assert props["videoFrames"] == at
    assert props["teaserFrames"] == 24
    # The teaser's "A secret." starts at 0 on the short's clock.
    assert props["captions"][0]["startMs"] == 0


def test_locked_segment_keeps_hand_checked_edges():
    an = analysis()
    # Unlocked, snap would pad 1.45 back and move 5.25 (inside "secret.") to the word end.
    seg = {"role": "main", "t0": 1.45, "t1": 5.25, "lock": True}
    shorts = {"shorts": [{"id": "s1", "title": "t", "segments": [seg]}]}
    snap(shorts, an)
    snap(shorts, an)
    assert (seg["t0"], seg["t1"]) == (1.45, 5.25)


def _spans(fps, segs):
    """Props-style spans tiling the given (src0, src1) segments back to back."""
    out, at = [], 0
    for i, (a, b) in enumerate(segs):
        n = round((b - a) * fps)
        out.append({"from": at, "frames": n, "srcFrom": round(a * fps), "segment": i})
        at += n
    return out, at


def test_quote_cards_map_to_output_frames():
    from shorts.props import _quotes

    fps = 24
    f = lambda s: round(s * fps)  # noqa: E731
    sh = {"id": "q", "segments": [{"t0": 10.0, "t1": 14.0}, {"t0": 50.0, "t1": 53.0}],
          "quotes": [{"at": 12.0, "text": "one", "who": "A"}, {"at": 51.0, "text": "two"}]}
    spans, total = _spans(fps, [(10.0, 14.0), (50.0, 53.0)])
    q = _quotes(sh, spans, f, total + 48)
    # First card: from 2 s into segment 0, to the end of segment 0 (4 s = 96 frames).
    assert q[0] == {"from": 48, "to": 96, "text": "one", "who": "A"}
    # Last card: 1 s into segment 1 (96 + 24), and it holds to the very end (end card included).
    assert q[1] == {"from": 120, "to": total + 48, "text": "two"}


def test_quote_outside_every_segment_is_an_error():
    from shorts.props import _quotes

    sh = {"id": "q", "segments": [{"t0": 10.0, "t1": 14.0}], "quotes": [{"at": 30.0, "text": "x"}]}
    spans, total = _spans(24, [(10.0, 14.0)])
    try:
        _quotes(sh, spans, lambda s: round(s * 24), total)
    except ValueError as e:
        assert "outside every segment" in str(e)
    else:
        raise AssertionError("expected ValueError")


def _env(level_at, duration=10.0, hop=0.01):
    """A fake envelope: `level_at(t)` gives the RMS at time t."""
    return {"hop": hop, "rms": [level_at(i * hop) for i in range(int(duration / hop))]}


def test_end_moves_to_where_the_last_word_goes_quiet():
    from shorts.select import TAIL_KEEP, _tail_end, _threshold

    # "done." ends at 2.0 by the transcript but sounds until 2.18; the next word starts at 2.7.
    words = [W("gets", 1.5, 1.7), W("done.", 1.7, 2.0), W("So", 2.7, 3.0)]
    env = _env(lambda t: 2000.0 if 1.5 <= t < 2.18 or 2.7 <= t < 3.0 else 30.0)
    end, problem = _tail_end(2.0, words, env, _threshold(env, words))
    assert problem is None and abs(end - (2.18 + TAIL_KEEP)) < 0.02
    # Idempotent: from the new end it is already quiet.
    assert _tail_end(end, words, env, _threshold(env, words)) == (end, None)


def test_run_on_speech_leaves_the_end_and_reports_it():
    from shorts.select import _tail_end, _threshold

    # No pause: "done" runs straight into "and so" until 2.5.
    words = [W("done", 1.7, 2.0), W("and", 2.05, 2.2), W("so", 2.2, 2.4)]
    env = _env(lambda t: 2000.0 if 1.5 <= t < 2.5 else 30.0)
    end, problem = _tail_end(2.0, words, env, _threshold(env, words))
    assert end == 2.0 and problem


def test_locked_end_is_extended_with_a_note():
    an = analysis()
    # "there." ends at 2.0 by the transcript but sounds until 2.2.
    env = _env(lambda t: 2000.0 if (1.0 <= t < 2.2) or (5.0 <= t < 6.0) else 30.0)
    seg = {"role": "main", "t0": 0.9, "t1": 2.0, "lock": True}
    shorts = {"shorts": [{"id": "s1", "title": "t", "segments": [seg]}]}
    notes = snap(shorts, an, env)
    assert 2.2 <= seg["t1"] <= 2.26 and any("locked end" in n for n in notes)
    snap(shorts, an, env)
    assert 2.2 <= seg["t1"] <= 2.26


def test_end_already_in_the_next_word_is_not_stretched_into_it():
    from shorts.select import _tail_end, _threshold

    # The end (2.4) sits just after "And" starts (2.34): the sound after it is "And", not a tail.
    words = [W("customer.", 1.9, 2.3), W("And", 2.34, 2.6)]
    env = _env(lambda t: 2000.0 if 1.9 <= t < 2.6 else 30.0)
    end, problem = _tail_end(2.4, words, env, _threshold(env, words))
    assert end == 2.4 and problem


def test_end_in_a_short_gap_is_not_pulled_into_the_next_sound():
    from shorts.select import _tail_end, _threshold

    # The word ended at 2.2; the end at 2.25 sits in a 40 ms gap before the next sound at 2.29.
    words = [W("change", 1.7, 2.0), W("so", 2.0, 3.4)]
    env = _env(lambda t: 2000.0 if 1.7 <= t < 2.2 or 2.29 <= t < 2.45 else 30.0)
    assert _tail_end(2.25, words, env, _threshold(env, words)) == (2.25, None)
