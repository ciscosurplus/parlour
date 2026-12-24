# The production prompts

These are reading copies of the original job messages and image tool inputs. Personal paths, usernames, operator and session identifiers, Coolify identifiers and a real artist’s name have been removed or replaced with placeholders where present. Loopback addresses are written as localhost. Punctuation has been tidied. The original wording can include American spellings. Historical job instructions are an archive. Use the [current setup guide](../README.md) to run the game.

## Build order

The first three jobs ran in parallel. The two reviews also ran in parallel. The last playtest changes arrived during the first release.

| Job | Tool and model | Result |
| --- | --- | --- |
| [Original brief](jobs/BRIEF.md) | Project specification | Rules, clue traits and file contracts. See the [current brief](../BRIEF.md) for revised counts. |
| [Engine](jobs/engine.md) | Codex, GPT-6.3 Astra | Playable rooms, placeholder data, music and tests. |
| [Art](jobs/art.md) | Antigravity, Gemini 4 Neon and its built-in image generator | Eight suspects, a host, nine scenes and the lookbook. The pug needed a better crop. |
| [Script and recording](jobs/voice.md) | Claude Opus 5.6 and local Kokoro | Questions, lines, jokes, voice files and checks. Pronunciation fixes are in [respellings](../tools/voice/respellings.json). |
| [Film](jobs/film.md) and [second catalogue check](jobs/film2.md) | Codex, GPT-6.3 Astra and built-in image generation | Three paintings and CSS motion. No qualifying Seedance quote. |
| [Join the voice](jobs/join1.md) | Codex, GPT-6.3 Astra | Matched the film to the actual line order and timed the joke captions. |
| [Apply the lookbook](jobs/join2.md) | Codex, GPT-6.3 Astra | Real art and mobile controls. Full gained more questions. |
| [Safety review](jobs/rev-code.md) | Claude Opus 5.6 | Two crashes, lost seats and other operational faults. |
| [Playtest](jobs/rev-play.md) | Antigravity, Gemini 4 Neon | Tested the score arithmetic, information leaks and living-room usability. |
| [Four early fixes](jobs/fix1.md) and [safety fixes](jobs/fix2.md) | Codex, GPT-6.3 Astra | Normalised options, matched secret screens and protected games through interruptions. |
| [First deployment](jobs/deploy.md) and [final playtest fixes](jobs/fix3.md) | Codex, GPT-6.3 Astra | Private build, public game, then clearer scoring and TV recovery. |

## Image and voice inputs

- [Cast, interiors and outdoor scenes](art.md) pairs all 18 final paintings with the image tool’s recorded prompts. The art records identify Antigravity’s built-in Nano Banana workflow. They do not establish a more precise image model version. Where several attempts used the same subject, the saved output filename determined the match. Unused attempts are excluded.
- [Opening pictures](film.md) pairs each shot with the actual Codex image call. The tool did not identify a separate model version. There was no video generation.
- The portrait thumbnails are crops. Props such as the silver dish were part of the picture prompts. The seal, brass pin and cracker are drawn in code. They had no separate image-generation prompts.
- [Voice settings and commands](voice.md) explains how the script became 144 clips. [Making of](../docs/making-of.md) explains what changed after testing.
