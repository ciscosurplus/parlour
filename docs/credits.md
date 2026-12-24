# Credits and licences

[Back to Parlour](../README.md)

**No project licence has been set.** The repository is private. Individual dependencies and assets have their own terms. Availability without extra payment does not establish permission to redistribute them.

## Pictures, type and sound

| Material | Source and evidence |
| --- | --- |
| Cast, rooms and lookbook | Gemini 4 Neon in Antigravity, with the built-in image tool. See [art production notes](../credits/art.md) and [picture prompts](../prompts/art.md). The original crop of Sprout was later widened to include her pug. |
| Opening | Codex image generation and locally written CSS. See [film notes](../credits/film.md) and [the three prompts](../prompts/film.md). |
| Fonts | Fraunces and Cabin are self-hosted under SIL Open Font License 1.1. Preserve the bundled [Fraunces licence](../public/fonts/FRAUNCES-OFL.txt) and [Cabin licence](../public/fonts/CABIN-OFL.txt). |
| Voice | Local Kokoro, with the stock British preset. The [MLX model card](https://huggingface.co/mlx-community/Kokoro-82M-bf16) and [upstream model card](https://huggingface.co/hexgrad/Kokoro-82M) declare [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0.txt). The local MLX snapshot declares the licence in its README and contains no separate licence file. Only the finished recordings ship. See [voice notes](../credits/voice.md). |
| Music and effects | Original Web Audio synthesis and a music-box arrangement of the traditional Welsh tune Nos Galan, also known as Deck the Hall. No sampled recording. See [engine notes](../credits/engine.md). |

The generated pictures have no standalone licence files. Consult the terms applicable to the original accounts and dates, including [Google Antigravity terms](https://antigravity.google/terms/) and [OpenAI terms for Europe](https://openai.com/policies/eu-terms-of-use/). No separate grant for artwork or generated recordings is asserted here. The Kokoro model licence describes the weights.

## Software

The following checks use the licence files present after `npm ci`. Paths in this table are relative to `node_modules/`. See [the lockfile](../package-lock.json) for versions and the full dependency tree.

| Package | Licence | Installed evidence |
| --- | --- | --- |
| ws | MIT | `ws/LICENSE` |
| qrcode | MIT | `qrcode/license` |
| dijkstrajs, used by qrcode | MIT | `dijkstrajs/LICENSE.md` |
| Vite | MIT for core | `vite/LICENSE.md`, including dependency notices |
| TypeScript | Apache 2.0 | `typescript/LICENSE` and `typescript/NOTICE.txt` |
| Playwright | Apache 2.0 | `playwright/LICENSE` |
| Prettier | MIT for core | `prettier/LICENSE` |
| Type definitions for Node, ws and qrcode | MIT | `@types/node/LICENSE`, `@types/ws/LICENSE`, `@types/qrcode/LICENSE` |

Before public distribution, review the entire Git history, personal metadata, production-specific release settings, source and media rights, account terms and required third-party notices. Preserve original notices when distributing dependencies or bundles. A maintainer would also need to decide what permissions to grant for Parlour itself.
