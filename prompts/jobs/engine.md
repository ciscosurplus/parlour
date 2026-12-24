Build the engine of Parlour, a TV-and-phones party game. BRIEF.md in the repo root is the full specification: read all of it first. You own the Engine area in its file contract, and you are the technical lead who will later join everything together.

Deliver a complete game that can be played from lobby to podium using placeholder content, art and sound, so it works before the other workers finish:

- Node 24 + TypeScript server with an authoritative state machine, `ws`, rooms in memory, timers, pause, skip, remove, reconnect for phones and TV, and the privacy and safety limits in the brief.
- Every TV and phone screen the brief lists, functional and tidy. Another worker is designing the look in `design/theme.css` and `design/lookbook.html` at the same time, so use simple semantic markup and keep styling thin and replaceable. A follow-up task will apply their design.
- Loader for `content/*.json`, `public/voice/manifest.json` and `public/art/`, following the file contract exactly. Validate content at start-up with clear errors. Keep your small placeholder content under `test/fixtures/`, not in `content/`.
- An audio director for the TV: a queue for voice lines with captions, music that dips under the voice, and screens that wait for the line to finish, with a cap so a missing file never stalls the game.
- Music and sound effects synthesised in our own code (Web Audio, or rendered files in `public/audio/`): a music-box arrangement of an out-of-copyright carol for the lobby, quiet tension beds for the rounds, and effects for joining, tapping, ten seconds left, reveal, spoiled score, clue, drum roll, caught and escaped.
- A drawing pad that feels good with a finger on iPhone Safari: smooth strokes sent as points, a few brush colours, undo, clear, no page scrolling or zooming.
- A multi-stage Dockerfile that runs as a non-root user with a health check. Do not deploy.

Tests that must pass:
- Unit tests for scoring, ties, the clue rule (always at least two possible players left before the Accusation, checked over every thief and every group of 3 to 8 suspects), thief selection, and the rule that secrets never reach the wrong client (inspect the actual messages each client is sent).
- A Playwright run of whole Short and Full games with 3 and 8 simulated phones plus a TV, in Chromium and with WebKit for the phones. Include a phone refresh in mid-round, a player leaving for good, the thief leaving, a TV refresh, and Play again.
- Report how long the Short and Full games take when players use about two thirds of each timer. If Full goes over 30 minutes, tune the timers and say what you changed.

Work only in this worktree. Commit in sensible steps on your branch and push it to origin. Do not open a pull request and do not merge to main. Do not touch any other project on this Mac, and stop any server you start.

Free tools only, as the brief says. You need no API keys.

If something in the brief is unclear or contradictory, choose what makes a better game for a mixed-age family and note the choice in your report. Ask only if you cannot continue.

Report: branch and last commit, how to run it, test results with real output, screenshots of the main TV and phone screens as file paths, measured game lengths, anything that does not work, and what you need from art and voice.
