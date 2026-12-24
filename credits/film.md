# Opening film

The three paintings were made with Codex's built-in image generation under the ChatGPT plan, with no API key, separate purchase or trial credits. Source references were the project's own art. The exterior adapts the title painting to midday snow with closed gates. The dining room uses the hall as a style reference. The empty dish is an edit of the completed pudding painting. The local open-source libwebp encoder produced the 1920 × 1080 delivery files. No lettering or additional audio was added.

| File under public/film | Bytes | WebP quality |
| --- | ---: | ---: |
| story-1.webp | 402248 | 86 |
| story-2.webp | 399508 | 89 |
| story-3.webp | 306016 | 89 |

## Video cost check

Requested Seedance 4.5 Draft, 480p, image-to-video, 5–8 seconds per shot. The Codex Picsart tool `picsart_model_catalog` returned 70 video generation models accepting images. Its Seedance entries were 2.0, 2.0 Fast, 2.0 Mini, 2.5, 2.5 Flash, 2.6 and 2.6 Flash. No matching 4.5 Draft model ID was available for a preflight quote. **No quote was available** for the snow, pudding or cloche shots. None qualified for generation. No frames were uploaded for video, no generation was submitted, no credits were spent and no MP4s were made.

### Higgsfield follow-up

The shared balance was **1,778.24 credits before and 1,778.24 after** the catalogue check. The Codex plugin exposed `models_list` and `models_search` in place of `models_explore`. Both showed Seedance 2.0, 2.0 Mini, 2.5, 2.5 Flash, 2.6 and 2.6 Flash for image-to-video. The 4.5 Preview entry belonged to Kling.

**Quote unavailable.** No Seedance 4.5 Draft model ID existed to request an estimate for the silent five-second 480p shot from story-2 to story-3. No substitute was used. No uploads, generation jobs or charges occurred. The CSS sequence remains the opening film.

## CSS playback

The original CSS effects use only the three local pictures. Serve `/film/story.css` and the adjacent WebPs together. Mount the backdrop behind the TV captions for the story.

```html
<link rel="stylesheet" href="/film/story.css">
<div class="opening-film" aria-hidden="true">
  <div></div><div></div><div></div>
</div>
```

Without a cue attribute it runs the fixture sequence at four seconds per picture and holds the empty dish. For real narration, keep the element mounted and set `data-shot` on it to 1, 2 or 3 at the start of the corresponding line. Toggle `data-paused` to pause animations. Reduced motion uses direct cuts between stills. The game server route and TV mounting belong to the integration pass.

Chromium and WebKit both decoded all three pictures at 1920 × 1080 and passed automatic and cued playback checks with reduced motion on and off. Normal playback cuts through black. Reduced motion omits the push, snow, glow and blackout.
