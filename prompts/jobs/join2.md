Now put the design on. Merge origin/[OWNER]/parlour-art at 70be311 and rebuild every TV and phone screen from design/lookbook.html and design/theme.css with the real art. Match the lookbook closely: it is the approved look. The suspicion board, envelope, pinned drawing, clue reveal and thief reveal deserve real movement and good timing with the sound.

The lookbook is a mock-up, so correct these as you go:

SECRETS
1. The phone Hush screen carries a note explaining what the thief sees. Remove it. Innocent and thief screens differ only in the question, at the same size and with the same shape of text.
2. The envelope's "innocent state preview" panel and "Preview Open / Sealed" button must not ship. The secret shows only while the seal is held, and hides on release, on losing focus and when the page is hidden. Stop iPhone text selection and the long-press menu there.

CLUES MUST BE VISIBLE
3. The Accusation portraits crop out Lady Sprout's pug, and small thumbnails lose animals. Wherever people decide from appearance (pick a suspect, clue, Accusation, on TV and phone) every trait must be visible in the picture or written beside it in words.
4. With few players the same "no clue" line repeats. Order of choice: a trait that narrows the field but leaves at least two; then an unused true trait that all remaining suspects share; only then a "no clue" line. Add and record with tools/voice: clue-none-2 "I found a footprint. It was mine." and clue-none-3 "The evidence has been eaten. I suspect everybody." Never repeat one in a game.

WORDS AND VOICE
5. Mr Figgis's caption bar shows only what he is really saying, from lines.json. All his lookbook quotes and invented facts are samples: do not ship them.
6. With 8 players, "truth" plays after all eight drawings. Say the guess-drawing and truth lines for the first and the last exhibit only, and use sound effects for the others.

SIZE
7. Nothing on the TV under 32px at 1080p, including the suspects' names under nicknames and the pills. The clue itself should be the largest thing on its screen and fill that empty card.
8. On phones, use the height: the drawing canvas as large as fits, main button in thumb reach near the bottom, safe areas respected, nothing covered by the keyboard. Check 375x667, 390x844 and 430x932, and a tablet.
9. The slider must not start near the answer. Start every one at the low end, and require a touch before it can be locked in.

LENGTH
10. Full is too close to Short. Make Full 4 Tall Tales and 5 Wild Guesses. Label both with the measured time, to the nearest few minutes.

Check a two-way and a three-way tie, a 14-character nickname and the longest question and answers on every screen that shows them.

Then rerun all tests and full games, including voice playback, and save a fresh screenshot of every screen on TV at 1920x1080 and 1280x720 and on a phone. Look at them yourself against the lookbook and fix what is off. Measure total download for the TV and for a phone; phones must not download the voice files or large scenes. Rebuild the container and check it runs healthy.

Do not deploy and do not merge to main yet: a fresh reviewer will play it first. Commit, push and report with screenshot paths, new game lengths and anything you are unhappy with.
