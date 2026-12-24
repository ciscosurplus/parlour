# Mr Figgis in the recording booth

Claude wrote the [script](../content/) and the [local recording tools](../tools/voice/). Two more clue lines came from the [integration job](jobs/join2.md). No actor recording was supplied. The Kokoro stock preset was `bm_george`, language `en-GB`, speed `0.91`, pronunciation enabled, through the `mlx-audio` engine in VoiceStudio.

The [original job](jobs/voice.md) includes the single-clip request. The [recording script](../tools/voice/record.py) is the authoritative recipe. Its [input builder](../tools/voice/common.py) gathers the line text or optional spoken form, reads blanks as “blank”, and applies [respellings](../tools/voice/respellings.json). It records the two halves of a joke separately and adds 650 ms between them. FFmpeg trims silence and levels the mono AAC recordings towards −16 LUFS with a −1.5 dB peak target.

With the local service running and the [workshop prerequisites](../docs/workshop.md) installed, run from the repository root.

```sh
python3 -B tools/voice/record.py --dry-run
python3 -B tools/voice/record.py
python3 -B tools/voice/transcribe.py --device cpu
python3 -B tools/voice/validate.py
```

Compare [the manifest](../public/voice/manifest.json) with [the transcript report](../tools/voice/transcripts.json). The drawing titles and written answer explanations have no individual clips.
