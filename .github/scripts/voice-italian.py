#!/usr/bin/env python3
"""Generate Italian dialogue WAVs for a StickStage skit using the free Edge TTS endpoint."""
import asyncio, json, pathlib, subprocess, wave

ROOT = pathlib.Path(__file__).resolve().parents[2]
SKIT = ROOT / "public" / "skits" / "13th-floor"
doc = json.loads((SKIT / "skit.json").read_text(encoding="utf-8"))
lines = []
for scene in doc.get("scenes", []):
    for beat in scene.get("beats", []):
        if beat.get("line") and beat.get("speaker"):
            lines.append({
                "id": beat["id"],
                "speaker": beat["speaker"],
                "text": beat["line"],
                **({"spoken": beat["spoken"]} if beat.get("spoken") else {})
            })
if not lines:
    raise SystemExit("No spoken beats found in skit.json")

async def main():
    import edge_tts
    voice_dir = SKIT / "voice"
    voice_dir.mkdir(parents=True, exist_ok=True)
    manifest = []
    for line in lines:
        mp3 = voice_dir / (line["id"] + ".mp3")
        wav = voice_dir / (line["id"] + ".wav")
        await edge_tts.Communicate(line.get("spoken", line["text"]), "it-IT-DiegoNeural", rate="+12%").save(str(mp3))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3), "-ac", "1", "-ar", "24000", str(wav)], check=True)
        with wave.open(str(wav), "rb") as f:
            duration_ms = round(f.getnframes() * 1000 / f.getframerate())
        item = {"id": line["id"], "speaker": line["speaker"], "text": line["text"], "audio": "voice/" + wav.name, "durationMs": duration_ms}
        if "spoken" in line:
            item["spoken"] = line["spoken"]
        manifest.append(item)
        print(f"Voiced {line['id']} ({duration_ms} ms): {line['text']}")
    (SKIT / "voice.json").write_text(json.dumps({"schemaVersion": 1, "lines": manifest}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

asyncio.run(main())
