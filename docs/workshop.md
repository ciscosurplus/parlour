# Preparing another mystery

[Back to Parlour](../README.md) · [Production prompts](../prompts/README.md)

## Change the episode

The game loads **one episode at a time**. Start on a branch. Keep a copy of the original banks and make a small change first. For example, swap one drawing and all three of its decoys, then play the drawing round. Drawing titles have no recordings.

```sh
git switch -c episode-workshop
npm ci
python3 -B tools/voice/validate.py --no-audio
```

Keep the existing JSON keys and ID sequences. The [brief](../BRIEF.md) specifies the formats. The [validator](../tools/voice/validate.py) expects these bank sizes.

| Bank | What to prepare |
| --- | --- |
| [30 Tall Tales](../content/tall-tales.json) | A true prompt with one `____` blank, answer, accepted variants, three false decoys, source URL and family suitability flag. Truth and variants privately prompt a rewrite. |
| [60 drawings](../content/drawings.json) | A short drawable title and three distinct alternatives. The artist earns points when guests recognise it. |
| [24 numbers](../content/numbers.json) | A sourced question, answer, unit, min, max, step and a readable reveal. The slider must reach the answer. An empty unit denotes a calendar year. |
| [20 jokes](../content/jokes.json) | Separate setup and punchline. The recording pipeline inserts a pause. |
| [70 lines](../content/lines.json) | Keep the fixed IDs. Use `text` for the screen and optional `spoken` for pronunciation. |

Check facts against the source pages. An accepted duplicate lie gives each author the fooling points. A number tie takes the higher place. After the Hush, clues narrow the field while leaving at least two possibilities, then use unused shared traits, then distinct inconclusive lines.

A different setting also needs changes to the title, story, suspects and cues. Match [the trait table](../src/rules.ts) to the portraits and [written traits](../src/ui.ts), including thumbnails. Check [phone copy](../src/phone.ts), [TV copy](../src/stage.ts), [page title](../src/index.html), [theme](../design/theme.css), [data loader](../src/data.ts) and [voice director](../src/music.ts) for episode-specific text and paths. Update [art](../public/art/), [film](../public/film/) and [credits](../credits/). Changing IDs or counts requires changing both validators. Rebuild and restart your local server after edits.

## Record Mr Figgis locally

Playback uses the checked-in files. Recording requires a separate local VoiceStudio installation with the Kokoro voice available through the compatible `/generate` endpoint on loopback port 3900. The original setup used Apple silicon and MLX Audio. Installing the game alone does not install that service.

Use Python 3.11 or later, FFmpeg and ffprobe on PATH. For transcript checks use a Python environment with NumPy, faster-whisper and the large-v3 model already cached. The script loads the model offline. The recording settings and tested request are in the [voice prompt](../prompts/jobs/voice.md) and [recording script](../tools/voice/record.py).

```sh
python3 -B tools/voice/record.py --dry-run
python3 -B tools/voice/record.py
python3 -B tools/voice/transcribe.py --device cpu
python3 -B tools/voice/validate.py
```

For a single retake use `python3 -B tools/voice/record.py --force story-1`. A compatible Metal build can use `--device mps` for transcription. Edit [respellings](../tools/voice/respellings.json) for non-line clips. Keep the host’s global dictionary unchanged. The recorder updates changed clips and the [manifest](../public/voice/manifest.json) and removes recordings for retired IDs. Review the diff and listen before committing. The playback queue uses real durations and allows a scheduling margin. Missing clips fall back to captions.

The current opening goes dark at 10.24 seconds and shows the empty dish around “vanished” at 10.61. Story two shows snow and story three shows the current guests. Recheck those cues after a new performance. After re-recording a joke, find the end of its pause and update `punchAt` in the data loader.

```sh
ffmpeg -i public/voice/joke-01.m4a -af silencedetect=n=-40dB:d=0.54 -f null -
```

## Run the checks

From the repository root, with Node 24, Python, FFmpeg and Docker available, run the following. On Linux, Playwright may also need system browser libraries.

```sh
npm ci
npm run build
npm test
npx playwright install chromium webkit
npm run games
npm run recovery
npm run screens
npm run audio
python3 -B tools/voice/validate.py
npm run container
```

The games use local browser profiles and an accelerated server clock. Set `SNAP_GAME=1` for extra screenshots. The separate screens suite uses controlled examples for layout checks. Recovery tests exercise seat changes, TV takeover and interrupted inputs. Audio plays real-time narration with shorter silent intervals, then checks the whole catalogue at eight times speed. Allow several minutes. Container checks build a disposable local image and verify health and clean shutdown. No production access is required.
