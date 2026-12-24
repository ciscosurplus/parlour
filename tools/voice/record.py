#!/usr/bin/env python3
"""Record Figgis locally with Kokoro in VoiceStudio. Free: no keys, no credits, no network.

    python3 tools/voice/record.py            record new and changed lines only
    python3 tools/voice/record.py --force ID [ID ...]   record these again
    python3 tools/voice/record.py --dry-run  list what would be recorded

It never changes VoiceStudio's settings, voices or dictionary.
"""
import argparse, hashlib, json, re, subprocess, tempfile
from pathlib import Path
from common import HERE, VOICE, clips

URL = "http://127.0.0.1:3900/generate"
FORM = {"engine": "mlx-audio", "preset_voice": "bm_george", "language": "en-GB",
        "speed": "0.91", "pronounce": "true"}
LUFS, PEAK, JOKE_PAUSE = -16.0, -1.5, 0.65
PIPELINE = 1  # raise this to re-record everything after changing the audio steps
STATE = HERE / "recorded.json"
TRIM = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05"


def run(*cmd):
    p = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if p.returncode:
        raise SystemExit(f"{cmd[0]} failed: {p.stderr[-800:]}")
    return p


def ffmpeg(*args):
    return run("ffmpeg", "-hide_banner", "-nostdin", "-y", *args)


def fingerprint(parts):
    return hashlib.sha256(json.dumps([parts, FORM, LUFS, PEAK, JOKE_PAUSE, PIPELINE]).encode()).hexdigest()[:16]


def loudness(path):
    err = ffmpeg("-i", path, "-af", "loudnorm=print_format=json", "-f", "null", "-").stderr
    d = json.loads(re.findall(r"\{[^{}]*\}", err)[-1])
    return float(d["input_i"]), float(d["input_tp"])


def speak(text, wav, tmp):
    line = tmp / "line.txt"
    line.write_text(text, encoding="utf-8")
    cmd = ["curl", "--fail", "--silent", "--show-error", "--max-time", "180", "--noproxy", "*"]
    for k, v in FORM.items():
        cmd += ["--form-string", f"{k}={v}"]
    run(*cmd, "--form", f"text=<{line}", "--output", wav, URL)


def record(cid, parts, tmp):
    trimmed = []
    for i, text in enumerate(parts):
        raw, cut = tmp / f"raw{i}.wav", tmp / f"cut{i}.wav"
        speak(text, raw, tmp)
        pad = JOKE_PAUSE if i < len(parts) - 1 else 0.15
        ffmpeg("-i", raw, "-af", f"{TRIM},areverse,{TRIM},areverse,apad=pad_dur={pad}", "-ac", "1", "-ar", "48000", cut)
        trimmed.append(cut)
    joined = tmp / "joined.wav"
    inputs = [a for c in trimmed for a in ("-i", c)]
    ffmpeg(*inputs, "-filter_complex", f"concat=n={len(trimmed)}:v=0:a=1", joined)
    # One steady gain per clip, then a limiter for stray peaks. A second pass
    # makes up what the limiter took off.
    gain, level = 0.0, tmp / "level.wav"
    for _ in range(3):
        limit = 10 ** ((PEAK - 0.7) / 20)
        ffmpeg("-i", joined, "-af", f"volume={gain}dB,aresample=192000,alimiter=limit={limit:.4f}:level=false:release=80,aresample=48000", level)
        got, _tp = loudness(level)
        if abs(got - LUFS) < 0.3:
            break
        gain += LUFS - got
    out = VOICE / f"{cid}.m4a"
    ffmpeg("-i", level, "-ac", "1", "-c:a", "aac", "-b:a", "64k", "-map_metadata", "-1", "-movflags", "+faststart", out)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--force", nargs="+", default=[], metavar="ID")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    VOICE.mkdir(parents=True, exist_ok=True)
    want = clips()
    if bad := set(a.force) - set(want):
        raise SystemExit(f"unknown ids: {sorted(bad)}")
    state = json.loads(STATE.read_text()) if STATE.exists() else {}
    todo = [c for c in want if c in a.force or state.get(c) != fingerprint(want[c]) or not (VOICE / f"{c}.m4a").exists()]
    print(f"{len(todo)} of {len(want)} clips to record")
    if a.dry_run:
        print("\n".join(todo))
        return
    for n, cid in enumerate(todo, 1):
        with tempfile.TemporaryDirectory() as t:
            record(cid, want[cid], Path(t))
        state[cid] = fingerprint(want[cid])
        STATE.write_text(json.dumps(state, indent=1, sort_keys=True) + "\n")
        print(f"[{n}/{len(todo)}] {cid}", flush=True)
    for old in VOICE.glob("*.m4a"):
        if old.stem not in want:
            print("removing unused", old.name)
            old.unlink()
    STATE.write_text(json.dumps({c: state[c] for c in sorted(want)}, indent=1) + "\n")
    manifest = {}
    for cid in want:
        f = VOICE / f"{cid}.m4a"
        s = run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f).stdout
        manifest[cid] = {"file": f.name, "ms": round(float(s) * 1000)}
    (VOICE / "manifest.json").write_text(json.dumps(manifest, indent=1) + "\n")
    print("manifest.json written,", len(manifest), "clips")


if __name__ == "__main__":
    main()
