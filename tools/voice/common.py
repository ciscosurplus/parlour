"""Shared by record.py, transcribe.py and validate.py. Standard library only."""
import hashlib, json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
VOICE = ROOT / "public" / "voice"
HERE = Path(__file__).resolve().parent


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()[:16]


def load(name):
    return json.loads((CONTENT / f"{name}.json").read_text(encoding="utf-8"))


def clips():
    """id -> list of spoken parts. Parts are recorded apart and joined with a pause."""
    respell = json.loads((HERE / "respellings.json").read_text(encoding="utf-8"))
    out = {}
    for x in load("lines"):
        out[x["id"]] = [x.get("spoken", x["text"])]
    for x in load("tall-tales"):
        out[x["id"]] = [x["prompt"].replace("____", "blank")]
    for x in load("numbers"):
        out[x["id"]] = [x["question"]]
    for x in load("jokes"):
        out[x["id"]] = [x["setup"], x["punchline"]]
    for cid, parts in respell.items():
        if cid not in out:
            raise SystemExit(f"respellings.json names an unknown id: {cid}")
        out[cid] = parts
    return out


def written():
    """id -> the text as a player reads it, for comparing with the transcript."""
    out = {x["id"]: x["text"] for x in load("lines")}
    out |= {x["id"]: x["prompt"].replace("____", "blank") for x in load("tall-tales")}
    out |= {x["id"]: x["question"] for x in load("numbers")}
    out |= {x["id"]: f'{x["setup"]} {x["punchline"]}' for x in load("jokes")}
    return out
