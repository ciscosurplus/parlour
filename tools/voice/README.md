# Figgis's voice

VoiceStudio must be running at http://127.0.0.1:3900. ffmpeg is also needed.

    python3 -B tools/voice/record.py        # records only new or changed lines, then writes manifest.json
    ~/.venvs/maison-du-lac/bin/python -B tools/voice/transcribe.py --device mps   # listens to changed clips
    python3 -B tools/voice/validate.py      # content, slider, file, loudness and transcript checks

- Text lives in `content/`. A tall tale's `____` is read as "blank". A number's `reveal` is caption only.
- To fix how a word is said, use `spoken` in `lines.json`. For other items use `respellings.json`
  (one entry per spoken part; a joke has two). If you reword an item listed there, reword it there too.
- `--force ID` records a clip again. `recorded.json` and `transcripts.json` are how the scripts know what changed.
