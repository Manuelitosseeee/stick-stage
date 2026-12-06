# shorts — long video to 9:16 shorts

Analyse a long video, pick shorts, frame them 9:16, and render them with the `ShortFromFootage`
composition (`src/app/shorts/`). Built for the shorts service: a customer sends a long video, and
we cut, frame, caption and brand the shorts, then review them in t-asset. Plan:
`~/sites/agent-orchestrator/changes/2026-11-04-shorts-service/`.

Every step reads and writes plain JSON in one work dir, so a person, Claude or a Tamtree step can
edit any step's output and re-run only what follows.

```
analysis.json   words (with times and speaker), shots, face tracks          shorts analyse
shorts.json     the picks: segments, hook, title, closing, why, overrides    written by Claude / an LLM, then `shorts snap`
framing.json    per short: spans with a layout and crop keys                 shorts frame
sheet-<id>.jpg  contact sheet: the 9:16 window on a frame of every span      shorts sheet
props-<id>.json props for ShortFromFootage                                   shorts props
```

## Setup

```bash
cd packages/shorts
uv sync --python 3.12
mkdir -p models && curl -sSL -o models/blaze_face_short_range.tflite \
  https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite
```

Whisper (`mlx-community/whisper-large-v3-turbo`, Apple Silicon) downloads on first use.

## Run

```bash
W=work/<name>
uv run shorts analyse <video> --work $W [--sidecar captions.srt|lines.tsv] [--shots shots.json] [--language en]
uv run shorts transcript --work $W          # read this, then write $W/shorts.json
uv run shorts snap --work $W                # snaps edges to words and shot cuts; warns on length, mid-line starts
uv run shorts frame --work $W [--truth groundtruth.json]
uv run shorts sheet --work $W
uv run shorts props --work $W --src-url <url or public path of the source>
cd ../.. && pnpm tsx scripts/short.ts packages/shorts/$W/props-<id>.json [--draft]
```

- `--sidecar` gives speakers: an SRT with `NAME:` prefixes or a TSV (`id start who text`).
  Without one every word is `S1` (diarization comes later; it needs a Hugging Face token).
- `--shots` replaces scene detection with a known shot table.
- `overrides` in shorts.json, per shot id: `layout: "letterbox"`, a fixed `x`, or a `target` speaker.

## shorts.json options

- **Brand** (`brand`, shared by every short): `look: "pop"` (animated brand captions and cards), `palette` (a named palette, default `ember`: orange `#EA5A0C`, navy `#0B1C24`, cream `#F2EBE0`; `accent`, `ink` and `paper` override single colours), `font` (display font, must be loaded in `src/app/fonts.ts`), `nameAccent: "last"` (last word of the show name in the accent), `grade: "warm"`, `cta`, `host`.
- **Per short:** `emphasis` (words in the accent colour), `endHold` (seconds after the last clip, default 3.5).
- **Quote trailers:** `quotes: [{at, text, who}]`. At `at` (source seconds, inside a segment), a big card replaces the captions over blurred footage until that segment ends. `*word*` in `text` is set in the accent. The last card stays up to the end and gains the call to action. Good for 20–30 s reels with 2–3 lines.
- **Locked edges:** `"lock": true` on a segment makes `snap` keep its `t0`/`t1`. Use it when you've set edges from the audio itself, since Whisper's word times can be off by about 0.3 s. Leave at least one frame (1/24 s) of quiet before the first word, because the cut lands on a frame.
- **Rendering under load:** `scripts/short.ts --concurrency=2` if frame fetches time out on a long source.

## Blender films (tam3d)

`blender/groundtruth.py` reads every character's on-screen head position from the `.blend` (no
rendering, a few seconds) and the shot table from the camera markers:

```bash
blender -b film.blend --python blender/groundtruth.py -- $W/groundtruth.json 6
uv run shorts analyse film.mp4 --work $W --shots $W/groundtruth.json --sidecar lines.tsv
uv run shorts score --work $W --truth $W/groundtruth.json   # how good face tracking is on this film
uv run shorts frame --work $W --truth $W/groundtruth.json   # frame from the real positions
```
