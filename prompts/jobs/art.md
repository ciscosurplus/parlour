You are the art director of Parlour, a TV-and-phones party game. BRIEF.md in the repo root is the full specification: read all of it first. You own the Art area in its file contract: `public/art/`, `public/fonts/`, `design/`, and `credits/art.md`. Do not edit anything else.

Deliver:

1. **Images**, made with Antigravity's built-in image generation: the eight suspects with thumbnails, Mr Figgis, and the nine scenes, at the sizes and paths in the file contract.
   - Make one suspect first and settle the style. Then keep it the same across all of them: same paint, paper, light, framing and background treatment. They must look like one illustrator made them for one book.
   - The clue traits are game rules. For each finished portrait, open the image and check it against all four columns of the table: hat, spectacles, red clothing, animal. Red anywhere on the clothes of a "no red" suspect is a failure. Regenerate anything that fails. Put a table of your checks in `credits/art.md`.
   - No lettering inside images. No extra fingers, melted objects or half-drawn animals. Look at every image at full size before you accept it.
   - Scenes need a calm area where large text can sit.
2. **Fonts**: one characterful display face and one very readable text face, open-licensed, self-hosted as woff2 with their licence files.
3. **`design/theme.css`**: tokens (colour, type, spacing, motion) and components for both TV and phone. Plain CSS, no framework, no remote requests.
4. **`design/lookbook.html`**: every TV screen and every phone screen the brief lists, as static HTML using `theme.css` and the real art, with believable sample content that includes the awkward cases: 8 players, a 14-character nickname, a long question, a long answer. The engine worker will copy this markup into the real game, so keep it clean, semantic and well named, with short notes where something should move and how.

Make it feel designed for this game, not a template. The suspicion board, the sealed envelope, the drawing pinned up as evidence, the clue reveal and the thief reveal are the five moments people will remember, so spend your effort there.

Check your work in a real browser at 1920x1080 and 390x844, plus 1280x720 and 375x667. Take screenshots, look at them, and fix overlaps, clipped text, weak contrast (WCAG AA) and touch targets under 48px.

Free only, and this is a hard rule: use the image generation built into Antigravity on the Google plan. Do not use GEMINI_API_KEY or any other API key, Google Flow, Higgsfield, or anything that spends credits. If the allowance runs out, stop generating, finish what you can, and list exactly which images are missing. They can be made with Codex instead.

Work only in this worktree. Commit in steps on your branch and push it to origin. Do not open a pull request and do not merge to main. Stop any server you start.

Report: branch and last commit, list of finished and missing files, the trait check table, screenshot file paths, and any weak image you would redo.
