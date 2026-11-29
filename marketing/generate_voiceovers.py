"""
NUVEXA AI — Neural Voiceover Generator for Instagram Reels
Generates crisp per-scene spoken voiceover clips into marketing/assets/voice/
and writes manifest.json with exact speech timing metadata for WebAudio mixing.

Primary engine: Microsoft Neural TTS (via edge-tts)
Automatic offline fallback: Windows WinRT SpeechSynthesis (.wav)
"""

import asyncio
import json
import os
import subprocess
import sys
import wave
from pathlib import Path

SCRATCH_TTS = r"C:\Users\admin\.gemini\antigravity\brain\86d3c466-55bf-4575-a263-219a2486145b\scratch\tts_deps"
if os.path.isdir(SCRATCH_TTS) and SCRATCH_TTS not in sys.path:
    sys.path.insert(0, SCRATCH_TTS)

ROOT_DIR = Path(__file__).resolve().parent
VOICE_DIR = ROOT_DIR / "assets" / "voice"
MANIFEST_PATH = VOICE_DIR / "manifest.json"

REEL_SCRIPTS = [
    {
        "id": "01_nuvexa_ai_launch_reel",
        "voice": "en-US-AndrewNeural",
        "winVoice": "Microsoft George",
        "rate": "+14%",
        "cues": [
            {"scene": 1, "startSec": 0.08, "maxDur": 2.35, "text": "Stop juggling five different A.I. apps."},
            {"scene": 2, "startSec": 2.50, "maxDur": 3.55, "text": "Nuvexa powers a five-tier auto-failover cascade across top models."},
            {"scene": 3, "startSec": 6.20, "maxDur": 3.40, "text": "Chat, code, and create visuals synced across desktop and mobile."},
            {"scene": 4, "startSec": 9.72, "maxDur": 2.55, "text": "Try Nuvexa A.I. today. Link in bio."}
        ]
    },
    {
        "id": "02_nuvexa_live_sandbox_reel",
        "voice": "en-US-AvaNeural",
        "winVoice": "Microsoft Hazel",
        "rate": "+14%",
        "cues": [
            {"scene": 1, "startSec": 0.08, "maxDur": 2.35, "text": "Prompt to live app in one click."},
            {"scene": 2, "startSec": 2.50, "maxDur": 3.55, "text": "Edit HTML, CSS, and JavaScript with instant preview and console."},
            {"scene": 3, "startSec": 6.20, "maxDur": 3.40, "text": "Run Node, Python, and Linux terminals right beside your chat."},
            {"scene": 4, "startSec": 9.72, "maxDur": 2.55, "text": "Ship faster with Nuvexa A.I."}
        ]
    },
    {
        "id": "03_nuvexa_waf_security_reel",
        "voice": "en-US-ChristopherNeural",
        "winVoice": "Microsoft George",
        "rate": "+18%",
        "cues": [
            {"scene": 1, "startSec": 0.08, "maxDur": 2.35, "text": "Is your A.I. app truly protected?"},
            {"scene": 2, "startSec": 2.50, "maxDur": 3.55, "text": "Nuvexa's four-layer firewall blocks SQL injection, XSS, and prompt attacks."},
            {"scene": 3, "startSec": 6.20, "maxDur": 3.40, "text": "Tested across fifty thousand threats with one hundred percent recall."},
            {"scene": 4, "startSec": 9.72, "maxDur": 2.55, "text": "Zero-trust A.I. security, with Nuvexa."}
        ]
    }
]


async def synth_edge_clip(text: str, voice: str, rate: str, out_file: Path) -> float:
    import edge_tts

    last_err = None
    for attempt in range(2):
        try:
            communicate = edge_tts.Communicate(
                text=text,
                voice=voice,
                rate=rate,
                connect_timeout=12,
                receive_timeout=18,
            )
            audio_chunks = bytearray()
            last_end_ticks = 0

            async def _collect():
                nonlocal last_end_ticks
                async for chunk in communicate.stream():
                    ctype = chunk.get("type")
                    if ctype == "audio":
                        audio_chunks.extend(chunk["data"])
                    elif ctype == "WordBoundary":
                        end_ticks = int(chunk.get("offset", 0)) + int(chunk.get("duration", 0))
                        if end_ticks > last_end_ticks:
                            last_end_ticks = end_ticks

            await asyncio.wait_for(_collect(), timeout=22.0)
            if not audio_chunks:
                raise RuntimeError("Empty audio buffer from edge-tts")

            out_file.write_bytes(bytes(audio_chunks))
            speech_dur = (last_end_ticks / 10_000_000.0) if last_end_ticks > 0 else 2.2
            return round(speech_dur + 0.12, 3)
        except Exception as err:
            last_err = err
            await asyncio.sleep(0.5 * (attempt + 1))

    raise last_err


def synth_winrt_fallback(text: str, win_voice: str, out_file: Path) -> float:
    safe_txt = text.replace("'", "''")
    safe_voice = win_voice.replace("'", "''")
    safe_path = str(out_file).replace("'", "''")
    ps_script = (
        "[Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime] | Out-Null; "
        "$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer; "
        f"$v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object {{ $_.DisplayName -eq '{safe_voice}' }} | Select-Object -First 1; "
        "if ($v) { $synth.Voice = $v }; "
        "$synth.Options.SpeakingRate = 1.15; "
        f"$streamTask = $synth.SynthesizeTextToStreamAsync('{safe_txt}'); "
        "while (-not $streamTask.Completed) { Start-Sleep -Milliseconds 20 }; "
        "$stream = $streamTask.GetResults(); "
        "$reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0)); "
        "$loadTask = $reader.LoadAsync($stream.Size); "
        "while (-not $loadTask.Completed) { Start-Sleep -Milliseconds 20 }; "
        "$loadTask.GetResults() | Out-Null; "
        "$bytes = New-Object byte[] $stream.Size; "
        "$reader.ReadBytes($bytes); "
        f"[System.IO.File]::WriteAllBytes('{safe_path}', $bytes); "
        "$synth.Dispose()"
    )
    subprocess.run(["powershell", "-NoProfile", "-Command", ps_script], check=True)
    with wave.open(str(out_file), "rb") as w:
        return round(w.getnframes() / float(w.getframerate()), 3)


async def generate_cue(sem, reel, cue, use_edge):
    rid = reel["id"]
    ext = "mp3" if use_edge else "wav"
    fname = f"{rid}_s{cue['scene']}.{ext}"
    out_path = VOICE_DIR / fname

    async with sem:
        used_engine = "edge-tts" if use_edge else "windows-winrt"
        if use_edge:
            try:
                dur = await synth_edge_clip(cue["text"], reel["voice"], reel["rate"], out_path)
            except Exception as err:
                print(f"  [fallback] {fname} edge-tts error ({err}), using WinRT...", flush=True)
                fname = f"{rid}_s{cue['scene']}.wav"
                out_path = VOICE_DIR / fname
                dur = await asyncio.to_thread(synth_winrt_fallback, cue["text"], reel["winVoice"], out_path)
                used_engine = "windows-winrt"
        else:
            dur = await asyncio.to_thread(synth_winrt_fallback, cue["text"], reel["winVoice"], out_path)

    warn = " [LONG]" if dur > cue["maxDur"] else ""
    print(f"  [{rid}] Scene {cue['scene']} ({dur:.2f}s / {cue['maxDur']:.2f}s, {used_engine}){warn}: {cue['text']}", flush=True)
    return {
        "scene": cue["scene"],
        "file": f"assets/voice/{fname}",
        "startSec": cue["startSec"],
        "speechDurSec": dur,
        "text": cue["text"]
    }


async def build_all():
    VOICE_DIR.mkdir(parents=True, exist_ok=True)
    use_edge = False
    try:
        import edge_tts  # noqa: F401
        use_edge = True
    except ImportError:
        use_edge = False

    print(f"Starting voiceover generation (engine={'edge-tts' if use_edge else 'windows-winrt'})...", flush=True)
    sem = asyncio.Semaphore(4)
    manifest = {"engine": "edge-tts" if use_edge else "windows-winrt", "reels": {}}

    for reel in REEL_SCRIPTS:
        rid = reel["id"]
        print(f"Reel {rid} -> {reel['voice'] if use_edge else reel['winVoice']}", flush=True)
        cue_results = await asyncio.gather(*(generate_cue(sem, reel, c, use_edge) for c in reel["cues"]))
        cue_results.sort(key=lambda x: x["scene"])
        manifest["reels"][rid] = {
            "voice": reel["voice"] if use_edge else reel["winVoice"],
            "cues": cue_results
        }

    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"\nVoiceover manifest saved: {MANIFEST_PATH}", flush=True)


if __name__ == "__main__":
    asyncio.run(build_all())
