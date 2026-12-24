#!/usr/bin/env python3
"""Check the content files and the recordings.  python3 tools/voice/validate.py [--no-audio]

Standard library, plus ffprobe and ffmpeg for the audio checks. Exits 1 on any error.
"""
import json, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from common import HERE, ROOT, VOICE, clips, digest, load

SUSPECTS = "sprout cranberry parsnip clementine butterworth thistle cracker nutmeg".split()
FIXED = ("welcome lobby-1 lobby-2 lobby-3 story-1 story-2 story-3 secret tales-intro draw-intro numbers-intro "
         "ten-seconds times-up write-now vote-now truth nobody-knew everybody-knew draw-now guess-drawing closest exact "
         "hush-1 hush-2 hush-3 spoiled-1 spoiled-2 spoiled-3 clue-intro-1 clue-intro-2 clue-intro-3 clue-hat-yes "
         "clue-hat-no clue-specs-yes clue-specs-no clue-red-yes clue-red-no clue-pet-yes clue-pet-no clue-none-1 clue-none-2 clue-none-3 "
         "scores-1 scores-2 scores-3 accuse accuse-locked drumroll caught escaped winner-tie again goodbye paused").split()
FIXED += [f"{k}-{s}" for k in ("thief", "winner") for s in SUSPECTS]
SHAPE = {
    "tall-tales": (30, "tt-{:03}", {"id", "prompt", "answer", "alsoAccept", "decoys", "sourceUrl", "kidFriendly"}),
    "drawings": (60, "dr-{:03}", {"id", "title", "decoys"}),
    "numbers": (24, "nu-{:03}", {"id", "question", "answer", "unit", "min", "max", "step", "reveal", "sourceUrl"}),
    "jokes": (20, "joke-{:02}", {"id", "setup", "punchline"}),
    "lines": (len(FIXED), None, {"id", "text"}),
}
errors = []


def check(ok, msg):
    if not ok: errors.append(msg)


def key(s):
    return re.sub(r"^(a|an|the|some) ", "", re.sub(r"[^a-z0-9 ]", "", s.lower().replace("-", " ")).strip())


def unique(where, values):
    seen = set()
    for v in values:
        check(key(v) not in seen, f"{where}: duplicate text: {v}")
        seen.add(key(v))


def main():
    data = {n: load(n) for n in SHAPE}
    for name, (count, pattern, fields) in SHAPE.items():
        rows = data[name]
        ids = [r["id"] for r in rows]
        check(len(rows) == count, f"{name}: {len(rows)} items, expected {count}")
        check(len(set(ids)) == len(ids), f"{name}: duplicate ids")
        if pattern: check(ids == [pattern.format(i) for i in range(1, len(ids) + 1)], f"{name}: ids are not in sequence")
        for r in rows:
            extra = {"spoken"} if name == "lines" else set()
            check(fields <= set(r) <= fields | extra, f"{r['id']}: wrong fields")
            check(all(v.strip() == v and "  " not in v for v in r.values() if isinstance(v, str)), f"{r['id']}: stray spaces")
    check({r["id"] for r in data["lines"]} == set(FIXED),
          f"lines: ids differ from the brief: {sorted({r['id'] for r in data['lines']} ^ set(FIXED))}")

    for r in data["tall-tales"]:
        check(r["prompt"].count("____") == 1 and r["prompt"].count("_") == 4, f"{r['id']}: needs exactly one blank")
        right, wrong = {key(x) for x in [r["answer"], *r["alsoAccept"]]}, [key(x) for x in r["decoys"]]
        check(len(set(wrong)) == 3 == len(wrong), f"{r['id']}: needs three different decoys")
        check(not right & set(wrong), f"{r['id']}: a decoy equals an answer")
        check(r["kidFriendly"] is True, f"{r['id']}: kidFriendly must be true")
        check(key(r["answer"]) not in key(r["prompt"]), f"{r['id']}: the prompt gives the answer away")
    for r in data["drawings"]:
        four = {key(x) for x in [r["title"], *r["decoys"]]}
        check(len(r["decoys"]) == 3 and len(four) == 4, f"{r['id']}: needs three different decoys, none equal to the title")
    for r in data["numbers"]:
        lo, hi, a, step = r["min"], r["max"], r["answer"], r["step"]
        check(lo < a < hi, f"{r['id']}: answer is outside its limits")
        check(step > 0 and (a - lo) % step == 0 and (hi - lo) % step == 0, f"{r['id']}: slider cannot land on the answer or the end")
        where = (a - lo) / (hi - lo)
        check(0.05 <= where <= 0.95 and not 0.45 <= where <= 0.55, f"{r['id']}: answer sits at {where:.0%} of the slider")
    for name in ("tall-tales", "numbers"):
        for r in data[name]: check(re.match(r"https?://[^\s/]+\.[^\s]+$", r["sourceUrl"]), f"{r['id']}: bad sourceUrl")

    unique("tall-tales", [r["prompt"] for r in data["tall-tales"]])
    unique("tall-tales answers", [r["answer"] for r in data["tall-tales"]])
    unique("drawings", [r["title"] for r in data["drawings"]])
    unique("drawing decoys", [d for r in data["drawings"] for d in r["decoys"]])
    unique("numbers", [r["question"] for r in data["numbers"]])
    unique("jokes", [r["setup"] for r in data["jokes"]])
    unique("lines", [r["text"] for r in data["lines"]])
    titles = {key(r["title"]) for r in data["drawings"]}
    for r in data["drawings"]:
        for d in r["decoys"]: check(key(d) not in titles, f"{r['id']}: decoy is also a real title: {d}")
    text = (ROOT / "content").glob("*.json")
    check(not any(re.search("[\u2014\U0001F300-\U0001FAFF]", f.read_text(encoding="utf-8")) for f in text), "content: em dash or emoji found")

    size = 0
    if "--no-audio" not in sys.argv: size = audio()
    for e in errors: print("ERROR", e)
    n = {k: len(v) for k, v in data.items()}
    print(f"{n}; voice {size / 1e6:.2f} MB; {len(errors)} errors")
    sys.exit(bool(errors))


def probe(f):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-i", str(f), "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    d = json.loads(re.findall(r"\{[^{}]*\}", p)[-1])
    q = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,channels:format=duration", "-of", "json", str(f)],
                       capture_output=True, text=True).stdout
    q = json.loads(q)
    return float(d["input_i"]), float(d["input_tp"]), float(q["format"]["duration"]), q["streams"][0]


def audio():
    from record import LUFS, fingerprint
    want = clips()
    manifest = json.loads((VOICE / "manifest.json").read_text())
    recorded = json.loads((HERE / "recorded.json").read_text())
    check(set(manifest) == set(want), "manifest: ids differ from the content")
    files = {f.stem: f for f in VOICE.glob("*.m4a")}
    check(set(files) == set(want), f"voice files differ from the content: {sorted(set(files) ^ set(want))}")
    check({f.name for f in VOICE.iterdir()} == {f"{c}.m4a" for c in want} | {"manifest.json"}, "voice folder has other files in it")
    ids = [c for c in want if c in files and c in manifest]
    with ThreadPoolExecutor(6) as pool: measured = dict(zip(ids, pool.map(lambda c: probe(files[c]), ids)))
    for c, (lufs, peak, secs, stream) in measured.items():
        check(recorded.get(c) == fingerprint(want[c]), f"{c}: text changed since it was recorded")
        check(manifest[c]["file"] == f"{c}.m4a" and abs(manifest[c]["ms"] - secs * 1000) < 2, f"{c}: manifest is wrong")
        check(stream["codec_name"] == "aac" and stream["channels"] == 1, f"{c}: not mono AAC")
        check(abs(lufs - LUFS) <= 1, f"{c}: loudness {lufs} LUFS")
        check(peak <= -1, f"{c}: true peak {peak} dBTP")
        limit = 15 if c.startswith(("story-", "tt-", "nu-")) else 10 if c.startswith("joke-") else 8
        check(0.6 <= secs <= limit, f"{c}: {secs:.1f} s, limit {limit}")
    heard = json.loads((HERE / "transcripts.json").read_text())
    stale = [c for c in ids if heard.get(c, {}).get("sha") != digest(files[c])]
    check(not stale, f"run transcribe.py again, these clips have changed: {stale}")
    for c in ids:
        if heard.get(c, {}).get("diff"): print(f"note: {c} transcript differs: {heard[c]['diff']}")
    size = sum(f.stat().st_size for f in files.values())
    check(size < 40e6, "voice folder is over 40 MB")
    return size


if __name__ == "__main__":
    main()
