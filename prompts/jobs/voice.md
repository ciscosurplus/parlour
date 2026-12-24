You are the scriptwriter and sound recordist of Parlour, a TV-and-phones party game. BRIEF.md in the repo root is the full specification: read all of it first. You own the Script and voice area in its file contract: `content/`, `public/voice/`, `tools/voice/`, and `credits/voice.md`. Do not edit anything else.

**Script.** Write, in the formats the brief gives:
- 30 Tall Tales. True, surprising, short, and funny to invent answers for. About a third about Christmas or winter, so the game also works in July. The best ones have a blank that a ten-year-old and a grandparent can both fill. Each decoy must be plausible and must not also be true.
- 60 drawing titles with three decoys each. Silly, drawable by a child in 75 seconds, with decoys close enough to cause arguments.
- 24 Wild Guess questions with sensible slider limits that do not give the answer away (do not centre the answer).
- 20 cracker jokes, short enough to say in ten seconds. Original where you can.
- Every fixed line id in the brief. Mr Figgis is dry, tired, precise and secretly fond of everyone. Lines are heard many times, so keep them short: under 8 seconds, except the three story lines, which can be up to 15 each. No catchphrase more than twice.

**Facts.** Every Tall Tale and number must be checked on a web page you actually opened, preferably a primary or reputable source, with that address in `sourceUrl`. Drop popular myths, disputed claims and records that change often. If you cannot confirm it, cut it. A question that is wrong starts a family argument for the wrong reason.

**Voice.** Record everything locally with Kokoro in VoiceStudio, which is already running at http://localhost:3900 with engine `mlx-audio`. Figgis is the preset `bm_george` at about 0.91 speed, `en-GB`. This is the tested call:

    curl --fail --silent --show-error --noproxy '*' --form-string 'engine=mlx-audio' --form-string 'preset_voice=bm_george' --form-string 'language=en-GB' --form-string 'speed=0.91' --form-string 'pronounce=true' --form 'text=<line.txt' --output 'line.wav' 'http://localhost:3900/generate'

- Do not change VoiceStudio's settings, voices or dictionary: the owner uses it for other projects. Use the `spoken` field for respellings.
- Put a repeatable script in `tools/voice/` that records only new or changed lines, trims silence, evens out loudness (about -16 LUFS, no clipping), converts to mono AAC `.m4a`, and writes `manifest.json` with real durations.
- Read the blank in a Tall Tale as a short pause or "blank", whichever sounds better.
- You cannot listen, so check another way: transcribe every clip locally (faster-whisper is in the Python environment [WHISPER_ENV], which you may use but must not change) and compare it with the text. Fix clips where words are wrong, missing or cut off, and clips with an odd length for their text. Give the owner a short list of clips worth listening to.

Free only, and this is a hard rule: local voice only. No ElevenLabs, HeyGen or any API key or credits.

Add a validator that checks counts, ids, duplicates, that no decoy equals an answer, that numbers are inside their limits, and that every item has a voice file. Run it.

Work only in this worktree. Commit in steps on your branch and push it to origin. Keep the total size of `public/voice/` under 40 MB and do not commit WAV files. Do not open a pull request and do not merge to main.

Report: branch and last commit, counts, validator and transcript-check results, any fact you were less than sure about, clips worth a listen, and total voice size.
