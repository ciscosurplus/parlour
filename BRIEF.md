# Parlour: The Great Pudding Heist

A party game for the living room. The TV (any browser) is the stage. Every phone is a controller. A weary butler, Mr Figgis, hosts it with a real voice. 3 to 8 players, all ages, no app and no accounts.

It has to be good enough to play after lunch on Christmas Day, 25 December 2026. "Parlour" is the reusable game. "The Great Pudding Heist" is its first episode, so all content is data in `content/`, not code.

## The story

Mistletoe Hall, an hour before lunch. The Christmas pudding has vanished. Snow has closed the road, so the thief is still in the house. Each player is one of eight suspects. One player is secretly the thief.

## How a game runs

1. **Lobby.** The TV shows a four-letter code and a QR code. Players type a nickname and choose a free suspect. The first player to join is the leader and can start, skip, pause, or remove someone. Leader picks Short or Full.
2. **The secret.** Every phone shows a sealed envelope that opens only while it is held down. One says "You took the pudding". The others say "You are innocent".
3. **Round 1, Tall Tales.** A strange true fact with a blank. Everyone invents a fake answer, then votes for the one they believe. 1000 for finding the truth, 500 for each person you fool. Short 2 questions, Full 4.
4. **Round 2, Sketchy Evidence.** Everyone draws a different silly prompt on their phone for 75 seconds. Each drawing is shown on the TV and everybody else picks its title from four options (one real, three decoys supplied with the prompt). 500 for a right answer, 250 to the artist for each right answer. Nobody has to type.
5. **Round 3, Wild Guess.** A question with a number for an answer. Closest 1000, next 600, next 300, exact answer 500 bonus. Ties share the higher score. Short 2 questions, Full 5.
6. **After each round: the Hush.** Every phone shows the same grid of the other suspects at the same time and everyone taps one, so nobody can spot the thief by watching hands. For innocents it asks "Who do you suspect?" and the totals go on the TV's suspicion board. For the thief it asks "Whose score shall we spoil?" and that player loses half the points earned in that round. The TV says who was hit, never who did it. Then Figgis gives one clue.
7. **The Accusation.** Everyone accuses one suspect. 1500 for each innocent who is right. The thief gets 750 for each innocent who is wrong. If more than half of the innocents are right, the thief is caught.
8. **Reveal and prize-giving**, then "Play again" with the same players and unused questions.

### Suspects and clue traits

Clues are about what the suspect looks like, so the portraits MUST match this table exactly. All eight combinations are different.

| slug | Name | Hat | Spectacles | Wears red | Has an animal |
|---|---|---|---|---|---|
| sprout | Lady Araminta Sprout | yes | no | no (emerald) | yes, a pug |
| cranberry | Colonel Cranberry | no | yes | yes | no |
| parsnip | Professor Parsnip | no | yes | no (mustard) | yes, an owl |
| clementine | Dame Clementine | yes | yes | yes | no |
| butterworth | Baron Butterworth | no | no | yes | yes, a goose |
| thistle | Miss Holly Thistle | no | no | no (heather purple) | no |
| cracker | Captain Cracker | yes | no | yes | no |
| nutmeg | Chef Nutmeg | yes, a chef's hat | yes | no (white and brown) | yes, a mouse |

"No red" means no visible red clothing at all. Monocles are not allowed because they confuse the spectacles clue.

A clue names one trait that is true of the thief. Choose a trait that removes at least one suspect still in play but always leaves at least two possible players before the Accusation. If no trait can do that, use `clue-none-1`. Only suspects in this game count.

## Architecture

- Node 24, TypeScript, one process, one container. `ws` for sockets. Vite for the client. Keep dependencies few. No database.
- `/` is the phone page (enter a code), `/j/CODE` joins from the QR code, `/tv` is the stage, `/healthz` is health.
- The server owns all game state and timers. Phones get only what that player may know: the thief's identity, true answers and other people's choices must never reach a client before the reveal.
- Refreshing or locking a phone must never lose the player. Keep a random token in the phone's storage and restore them to the current screen. The TV can refresh too. If someone leaves for good, the game carries on without them and never waits for them. If the thief is gone for more than 60 seconds, the game still finishes sensibly.
- Heartbeat every 25 seconds (Cloudflare closes idle sockets).
- Browsers block sound until a tap: the TV starts with one "Open the doors" button that unlocks audio and requests full screen and a wake lock.
- If a voice or image file is missing, show the text and carry on. Captions are always on.
- QR codes are made locally. No third-party requests of any kind at runtime, fonts included.

### Privacy and safety

- Rooms live in memory only and expire 2 hours after the last activity. Never log or store nicknames, answers or drawings.
- `noindex` header and robots.txt. Rate-limit joining by address (the site is behind Cloudflare and Traefik), cap rooms at 30, players at 8, message sizes and drawing points. Lock a room once its game starts, except to returning players.
- Treat all player text as text, never HTML. Security headers with a strict CSP.
- Never put real people's names, or anything about the owner's family, in the repo or the assets.

## Look and sound

- Mid-century British picture-book gouache and cut paper, with visible brush and paper texture. Bottle green, claret, candle yellow, cream, ink. Think of the lid of an old box of Christmas crackers. No photorealism, no 3D-render gloss, no purple gradients, no glass cards, no emojis.
- TV text is readable from three metres on a 1080p screen: 32px minimum, much larger for questions. Phones: 48px minimum touch targets, one job per screen, works one-handed on a small iPhone, and nothing hidden behind the keyboard.
- Fonts are self-hosted and open-licensed. Colour is never the only signal. Respect reduced motion. WCAG AA contrast.
- British English, dry and warm, family-safe. Mr Figgis is tired, precise and secretly fond of everyone.
- Music and sound effects are synthesised by us, or are our own arrangement of a tune that is out of copyright.

## File contract

Each area belongs to one worker. Do not edit another area; ask the coordinator.

- **Engine** owns `src/`, `test/`, `package.json`, `Dockerfile`, build files, `README.md`.
- **Art** owns `public/art/`, `public/fonts/`, `design/`.
- **Script and voice** owns `content/`, `public/voice/`, `tools/voice/`.
- **Everyone** adds a section to their own file in `credits/` (`credits/engine.md`, `credits/art.md`, `credits/voice.md`, `credits/film.md`): what made each asset, and proof it was free.

Art files:

- `public/art/suspects/<slug>.webp` (4:5, 1024 px wide, under 250 KB) and `<slug>-thumb.webp` (256 px square, face clear)
- `public/art/figgis.webp`
- `public/art/scenes/{title,hall,library,studio,pantry,hush,accusation,caught,escaped}.webp` (1920x1080, under 450 KB, calm areas where text goes). Library is Tall Tales, studio is Sketchy Evidence, pantry is Wild Guess.
- `design/theme.css` (tokens and components) and `design/lookbook.html` (every screen below as static HTML using theme.css, TV at 1920x1080 and phone at 390x844)

Screens. TV: doors, lobby, story, secret, round-intro, question, writing, voting, truth-reveal, drawing, drawing-guess, drawing-reveal, number-question, number-reveal, hush, clue, scores, accusation, thief-reveal, podium, paused. Phone: join, pick-suspect, waiting, envelope, write, vote, draw, guess, number, hush, accuse, result, reconnecting.

Content files (JSON arrays):

- `content/tall-tales.json`: `{id:"tt-001", prompt (with ____), answer, alsoAccept:[], decoys:[3], sourceUrl, kidFriendly:true}`. Decoys fill the list when there are few players or somebody runs out of time.
- `content/drawings.json`: `{id:"dr-001", title, decoys:[3]}`
- `content/numbers.json`: `{id:"nu-001", question, answer, unit, min, max, step, reveal, sourceUrl}`
- `content/jokes.json`: `{id:"joke-01", setup, punchline}`
- `content/lines.json`: `{id, text, spoken}` where `spoken` is optional respelling for the voice
- `public/voice/<id>.m4a` for every line, joke, tall tale prompt and number question, and `public/voice/manifest.json` as `{ "<id>": {"file": "...", "ms": 1234} }`

Fixed line ids: `welcome`, `lobby-1..3`, `story-1..3`, `secret`, `tales-intro`, `draw-intro`, `numbers-intro`, `ten-seconds`, `times-up`, `write-now`, `vote-now`, `truth`, `nobody-knew`, `everybody-knew`, `draw-now`, `guess-drawing`, `closest`, `exact`, `hush-1..3`, `spoiled-1..3`, `clue-intro-1..3`, `clue-hat-yes`, `clue-hat-no`, `clue-specs-yes`, `clue-specs-no`, `clue-red-yes`, `clue-red-no`, `clue-pet-yes`, `clue-pet-no`, `clue-none-1`, `scores-1..3`, `accuse`, `accuse-locked`, `drumroll`, `thief-<slug>`, `caught`, `escaped`, `winner-<slug>`, `winner-tie`, `again`, `goodbye`, `paused`. Figgis uses suspect names, never nicknames, so everything can be recorded in advance.

## Free tools only. This is a hard rule.

Allowed: Codex's built-in image generation on the ChatGPT plan, Antigravity's built-in image generation on the Google plan, Kokoro in VoiceStudio on this Mac, ffmpeg, our own code.

Seedance 4.5 draft at 480p through Codex is allowed only when the tool itself quotes a cost of 0 before generating. Record the quote. If it quotes anything else or gives no quote, do not generate.

Never use: any API key (OpenAI, Gemini, ElevenLabs, Higgsfield or other), any paid credits or trial, ElevenLabs, HeyGen, Google Flow. Do not read other projects' `.env` files. If a free allowance runs out, stop, keep what you have and say so. Do not switch to a paid route.

## Not in this version

Accounts, saved history, a question editor, AI calls while playing, more episodes.
