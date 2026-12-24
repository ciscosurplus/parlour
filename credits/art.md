# Art Credits & Verification — Parlour: The Great Pudding Heist

All visual assets, fonts, and stylesheets were created exclusively with free tools permitted by `BRIEF.md`. No API keys, no paid credits, no third-party runtime requests, and no real people's names were used.

## Free-Tool Provenance

- **Illustrations (18 original paintings + 8 thumbnails):** Generated using Antigravity's built-in `image-generator` subagent (Google plan Nano Banana, zero external API keys, zero paid credits). Cropped, scaled (Lanczos), and encoded to `.webp` locally using `ffmpeg` and `cwebp`.
- **Fonts (self-hosted `.woff2` + licences):**
  - **Fraunces** (variable display serif, weights 600–900 normal and 600–800 italic) — Open-licensed under **SIL Open Font License 1.1**, licence stored at `public/fonts/FRAUNCES-OFL.txt`.
  - **Cabin** (variable humanist sans, weights 400–700 normal and 400–600 italic) — Open-licensed under **SIL Open Font License 1.1**, licence stored at `public/fonts/CABIN-OFL.txt`.
- **Stylesheet & Lookbook (`design/theme.css`, `design/lookbook.html`):** Hand-authored plain CSS and static HTML with inline SVG icons/sample sketch/local QR placeholder; verified locally in Headless Google Chrome.

## Suspect Clue Trait Verification Table

Every suspect portrait was opened at full resolution and checked against all four gameplay clue columns (`BRIEF.md` rules: no red clothing on any "no red" suspect, no monocles, no lettering, clean hands/anatomy, complete animals, and unified mid-century British gouache-and-ink picture-book style anchored to `sprout`).

| slug | Name | Hat | Spectacles | Wears red | Has an animal | Full-size check & notes |
|---|---|---|---|---|---|---|
| `sprout` | Lady Araminta Sprout | **YES** (emerald feathered hat) | **NO** (bare eyes) | **NO** (emerald velvet dress, cream lace collar, gold pearl brooch; zero red clothing) | **YES** (fawn pug cradled in arms, complete paws & curly tail) | PASS · 1024×1280 (154 KB), thumb 256×256 (15 KB). Style anchor for entire cast. |
| `cranberry` | Colonel Cranberry | **NO** (bare receding silver-white hair) | **YES** (round gold-and-ink spectacles, both lenses, no monocle) | **YES** (rich claret-red jacket with gold trim) | **NO** (brass-topped cane only) | PASS · 1024×1280 (136 KB), thumb 256×256 (14 KB). Clean hands & moustache. |
| `parsnip` | Professor Parsnip | **NO** (bare rumpled sandy-grey hair) | **YES** (round dark tortoiseshell spectacles, both lenses) | **NO** (mustard herringbone tweed jacket, ochre waistcoat, bottle-green tie, olive notebook; zero red) | **YES** (brown-and-cream tawny owl perched securely on right shoulder) | PASS · 1024×1280 (154 KB), thumb 256×256 (16 KB). Owl even peeks into thumb. |
| `clementine` | Dame Clementine | **YES** (wide-brimmed claret velvet hat with cream bow) | **YES** (tortoiseshell cat-eye spectacles, both lenses) | **YES** (claret velvet capelet, crimson dress, claret hat) | **NO** (cream folding fan only) | PASS · 1024×1280 (130 KB), thumb 256×256 (14 KB). Clean 5-finger hands. |
| `butterworth` | Baron Butterworth | **NO** (bare chestnut-and-silver hair) | **NO** (bare eyes) | **YES** (claret-red velvet quilted smoking jacket with gold frogs) | **YES** (plump white domestic goose cradled against chest) | PASS · 1024×1280 (145 KB), thumb 256×256 (15 KB). Goose peeks into thumb. |
| `thistle` | Miss Holly Thistle | **NO** (bare wavy dark-chestnut hair) | **NO** (bare eyes) | **NO** (heather-purple knitted cardigan & tweed dress, cream lace collar, silver thistle brooch; zero red or red berries) | **NO** (cream china teacup & saucer only) | PASS · 1024×1280 (129 KB), thumb 256×256 (13 KB). Clean hands & cup. |
| `cracker` | Captain Cracker | **YES** (claret-red peaked naval cap with gold braid) | **NO** (bare eyes, no eyepatch/monocle) | **YES** (claret-red double-breasted captain's coat & cap) | **NO** (folded brass spyglass only; zero parrot/birds) | PASS · 1024×1280 (143 KB), thumb 256×256 (15 KB). Clean hands & spyglass. |
| `nutmeg` | Chef Nutmeg | **YES** (tall puffy white pleated chef's toque, uncropped) | **YES** (round dark-ink spectacles, both lenses) | **NO** (white double-breasted chef's jacket, brown buttons, walnut-brown neckerchief & apron; zero red) | **YES** (warm-brown-and-cream kitchen mouse perched on left shoulder) | PASS · 1024×1280 (143 KB), thumb 256×256 (14 KB). Mouse fits inside thumb too. |

## Host Portrait & Scene Inventory

All scenes are 1920×1080 `.webp`, under 450 KB, full-bleed gouache and charcoal-ink matching the portraits, with zero lettering and a calm central/upper expanse reserved for large TV typography.

| File | Dimensions | Size | Purpose / Calm Text Area |
|---|---|---|---|
| `public/art/figgis.webp` | 1024×1280 | 118 KB | Mr Figgis lifting silver cloche over empty platter; same speckled cream paper & sage-ochre oval wash |
| `public/art/scenes/title.webp` | 1920×1080 | 217 KB | Mistletoe Hall snowy twilight exterior; calm deep bottle-green sky left/centre |
| `public/art/scenes/hall.webp` | 1920×1080 | 243 KB | Grand entrance hall (staircase left, roaring hearth right); calm bottle-green panelled wall centre |
| `public/art/scenes/library.webp` | 1920×1080 | 179 KB | Tall Tales library (plain-spined bookshelves & drapes at edges); calm panelled alcove centre |
| `public/art/scenes/studio.webp` | 1920×1080 | 215 KB | Sketchy Evidence attic studio (skylight/easel left, lamp/mistletoe right); calm plaster wall centre |
| `public/art/scenes/pantry.webp` | 1920×1080 | 210 KB | Wild Guess pantry (copper moulds left, scales & empty cloche right); calm panelled wall centre |
| `public/art/scenes/hush.webp` | 1920×1080 | 170 KB | Candlelit drawing room (snowy bay window left, single candle right); calm shadowed wall centre |
| `public/art/scenes/accusation.webp` | 1920×1080 | 182 KB | Dining room showdown (candelabras & curtains left/right, empty silver platter bottom); calm wall upper-centre |
| `public/art/scenes/caught.webp` | 1920×1080 | 225 KB | Celebratory dining room (recovered flaming Christmas pudding lower-right, stars top); calm wall left/centre |
| `public/art/scenes/escaped.webp` | 1920×1080 | 192 KB | Moonlit snowy garden terrace (open French doors left, bootprints & dropped holly/spoon lower); calm night sky upper-centre |

## Browser Verification Summary

Verified in real Headless Google Chrome across **1920×1080**, **1280×720**, **390×844**, and **375×667** (68 screen-viewport pairs across all 21 TV screens and 13 phone screens):
- **0 horizontal overflows**, **0 TV vertical clippings**, **0 broken images**, **0 remote network requests**.
- **Self-hosted Fraunces & Cabin verified loaded** via `document.fonts`.
- **TV text minimum ≥ 32px at 1920×1080** across all headings, questions, answers, nicknames, kickers, and captions; proportionally scaled for 1280×720.
- **Phone touch targets ≥ 48×48px** verified across every button, suspect tile, ink swatch, range slider, stepper, and input at both 390×844 and 375×667.
- **Issues found and fixed during visual inspection:** lifted `.tv-doors` above the TV vignette scrim for full brightness; moved `.suspicion-tally` badges onto portrait top-right corners so 14-character nicknames fit unclipped on the Suspicion Board; staggered Wild Guess scale pins into two vertical tiers with leader stems to eliminate label collision; wrapped the Sketchy Evidence prompt heading in a high-contrast parlour plaque; tightened the Accusation top bar to a single row; and tuned compact iPhone SE (`375×667`) canvas and suspect-grid proportions so Sketchy Evidence and Hush fit cleanly in one screen.
