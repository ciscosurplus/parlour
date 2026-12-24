Start joining the game together. The script and voice are finished on origin/[OWNER]/parlour-voice at b314137: merge that branch into yours now. The art branch is nearly done (its lookbook is being checked); I will send it to you separately, so do not merge it yet or restyle screens. You may now edit files in any area where a fix is needed.

1. Use the real content and voice everywhere, with fixtures only for tests. Run the content validator that came with the voice branch.

2. The story pictures and lines are in a different order, so cue by picture, not by number:
   - line story-1 (table laid, pudding vanished, 11.4 s): film/story-2.webp, then candles out and story-3.webp on the word "vanished" near the end of the clip. Find the real time from the audio.
   - line story-2 (snow, road closed): film/story-1.webp.
   - line story-3 (you are all suspects): a line-up of the portraits of the suspects in this game, with initials until the art arrives.

3. Tell the cracker jokes. After the scores for rounds 1 and 2, Figgis pulls a cracker and reads one joke: setup, a beat, then the punchline. The captions must not show the punchline before he says it. Each joke is one clip, so find the gap in the audio, or show the punchline at the end. The leader can skip it. No repeats until all are used.

4. content/drawings.json: replace the two decoys that mention electrocution with "A man who lost an argument with a toaster" and "An octopus tangled in a washing line". Drawings have no voice clips.

5. "draw-now" says seventy-five seconds, so the drawing timer must be 75. The reading time for a question must never eat into the time to answer. Play "ten-seconds" at most once per round, because hearing it at every question will grate. Vary the numbered lines instead of repeating number 1.

6. Number reveals and Tall Tale answers have no voice: show them large on the TV and hold them long enough to read aloud (about 5 seconds). Show who wrote each lie and who fell for it, one lie at a time, with the truth last. That is the best moment of the round, so do not rush it.

7. Measure again how long each length takes with real voice durations, and check in Chromium that each clip actually plays in order, never overlaps, and that the next screen does not cut it off. Include leader skip in mid-line and a TV refresh in mid-line.

Seedance is closed: no more checks. Commit and push on your branch. Report results, new game lengths and anything still rough. Applying the design is your next task after this.
