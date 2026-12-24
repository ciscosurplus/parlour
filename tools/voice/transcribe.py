#!/usr/bin/env python3
"""Check every clip by transcribing it locally and comparing it with the text.

    ~/.venvs/maison-du-lac/bin/python -B tools/voice/transcribe.py [--model large-v3] [ID ...]

Writes tools/voice/transcripts.json. Needs faster-whisper with the model already downloaded.
"""
import argparse, difflib, json, re, statistics, subprocess
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from faster_whisper import WhisperModel
from common import HERE, VOICE, digest, written
from record import JOKE_PAUSE

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "x x twenty thirty forty fifty sixty seventy eighty ninety".split()


def words(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ("" if n % 10 == 0 else " " + ONES[n % 10])
    if n < 1000: return ONES[n // 100] + " hundred" + ("" if n % 100 == 0 else " and " + words(n % 100))
    if 2000 <= n < 2010: return "two thousand" + ("" if n == 2000 else " and " + words(n % 10))
    if 1100 <= n < 2100: return words(n // 100) + " " + ("oh " + ONES[n % 100] if n % 100 < 10 else words(n % 100))
    return words(n // 1000) + " thousand" + ("" if n % 1000 == 0 else " " + words(n % 1000))


def norm(s):
    s = s.lower().replace("’", "'").replace("mr ", "mister ").replace("mr. ", "mister ").replace("st paul", "saint paul").replace("st. paul", "saint paul")
    for uk, us in (("metre", "meter"), ("programme", "program"), ("travelling", "traveling"), ("tonne", "ton")):
        s = s.replace(uk, us)
    s = re.sub(r"(\d),(\d{3})\b", r"\1\2", s).replace("hoo is it", "who is it")  # the owl
    s = re.sub(r"\b(\d+) april (\d+)", r"the \1 of april \2", s).replace("the 1 of", "the first of")
    s = s.replace("1880s", "eighteen eighties")
    s = re.sub(r"(\d+)(st|nd|rd|th)\b", lambda m: {"1": "first", "3": "third", "23": "twenty third"}.get(m[1], m[1]), s)
    s = re.sub(r"\d+", lambda m: f" {words(int(m[0]))} ", s)
    return re.sub(r"[^a-z ]", "", s.replace("-", " ").replace("ä", "a")).split()


def samples(f):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(f), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)


def hear(job):
    name, device, threads, ids = job
    model = WhisperModel(name, device=device, compute_type="int8" if device == "cpu" else "float16", cpu_threads=threads, local_files_only=True)
    got = {}
    for cid in ids:
        segs, _ = model.transcribe(samples(VOICE / f"{cid}.m4a"), language="en", beam_size=5,
                                   condition_on_previous_text=False, temperature=0)
        got[cid] = " ".join(s.text.strip() for s in segs)
    return got


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="large-v3")
    ap.add_argument("--device", default="cpu", help="cpu, or mps for the Mac GPU")
    ap.add_argument("--jobs", type=int, default=2, help="worker processes, about 2 GB each")
    ap.add_argument("--threads", type=int, default=4, help="threads per worker")
    ap.add_argument("--all", action="store_true", help="repeat clips that have not changed")
    ap.add_argument("ids", nargs="*")
    a = ap.parse_args()
    text = written()
    manifest = json.loads((VOICE / "manifest.json").read_text())
    out_file = HERE / "transcripts.json"
    out = json.loads(out_file.read_text()) if out_file.exists() else {}
    sha = {c: digest(VOICE / f"{c}.m4a") for c in text}
    ids = a.ids or [c for c in text if a.all or out.get(c, {}).get("sha") != sha[c]]
    print(f"{len(ids)} clips to transcribe", flush=True)
    jobs = [(a.model, a.device, a.threads, ids[i::a.jobs]) for i in range(a.jobs) if ids[i::a.jobs]]
    got = {}
    with ProcessPoolExecutor(max(1, len(jobs))) as pool:
        for part in pool.map(hear, jobs):
            got |= part
    for cid in ids:
        out[cid] = {"sha": sha[cid], "heard": got[cid]}
    for cid in text:
        if cid not in out: continue
        heard = out[cid]["heard"]
        w, h = norm(text[cid]), norm(heard)
        diff = [f"{' '.join(w[i:j]) or '-'} => {' '.join(h[k:l]) or '-'}"
                for op, i, j, k, l in difflib.SequenceMatcher(None, w, h, autojunk=False).get_opcodes() if op != "equal"]
        if "".join(w) == "".join(h): diff = []
        out[cid]["diff"] = diff
        if diff: print(f"{cid}: {diff}\n    heard: {heard}", flush=True)
    out = {c: out[c] for c in text if c in out}
    out_file.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"{sum(not v['diff'] for v in out.values())} of {len(out)} match word for word")
    # Odd lengths: a straight line fit of duration against letters, then the outliers.
    x = [sum(map(len, norm(text[c]))) for c in text]
    y = [manifest[c]["ms"] - (JOKE_PAUSE * 1000 if c.startswith("joke-") else 0) for c in text]
    m, b = statistics.linear_regression(x, y)
    res = [yy - (m * xx + b) for xx, yy in zip(x, y)]
    sd = statistics.pstdev(res)
    for c, r in zip(text, res):
        if abs(r) > 2.5 * sd: print(f"odd length: {c} {manifest[c]['ms']} ms, {r:+.0f} ms from expected")


if __name__ == "__main__":
    main()
