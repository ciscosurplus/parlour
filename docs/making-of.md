# How the pudding disappeared

[Play Parlour](../README.md) · [Read the original jobs](../prompts/README.md)

The first design decision was where to look. Everyone should be looking at the same television when a lie is exposed. The phones are for things you would rather keep to yourself.

In Orca, GPT-6.3 Astra in Codex built a working game with placeholder content while Gemini 4 Neon in Antigravity directed the illustrated cast, rooms, theme and lookbook. Claude wrote the questions, checked sources and made the recording tools. A local Kokoro voice gave Mr Figgis his weary delivery. Codex joined the pieces and handled the release.

The pictures had to tell the truth. A hat, spectacles, red clothing and an animal are four separate clues. A portrait could look splendid and still fail the game if a crop hid the pug. The final accusation shows the whole portrait, with traits written underneath.

## A cut on one word

The requested Seedance 4.5 Draft mode was absent from the catalogues. There was no zero-cost quote, so no video was made. Codex generated three stills. Editing the pudding picture into an empty dish kept the chairs, silver and candles in place. The lights go out just before Figgis says “vanished”. The snowbound house comes second and the guests themselves appear third. Reduced motion turns the animation into still cuts.

## The bits that broke

An independent Claude safety review found two requests that could end every room. One exceeded a socket message limit. The other asked for a filename too long for the filesystem. The server now isolates faults, closes cancelled streams and limits abandoned rooms. Offline seats survive a start or replay. When the leader changes, a half-written lie stays in its box.

One giveaway was something the server tests could never see. The thief’s phone flashed red and the innocent phones went green. A review of the screens had asked for that check, and it was fixed while the Antigravity playtest was still running. The playtest, working from the earlier version, found the same fault independently. Now both envelopes look alike from across the sofa. The playtest led to private retries for true answers, shorter reveals for unsuccessful lies and a face, value and score for every number guess. Phones wait for a TV acknowledgement before showing results.

## What we actually checked

The private GitHub snapshot was too large for a single inline deployment command. The release now separates the public media from the source and verifies the media digest. Only the game is public.

The first live three-player Short and eight-player Full checks both reached the podium and returned to the lobby. The test script compared audio arrays **after** Play again had added a new welcome to the expected list. Both assertions failed. Comparing the lists captured before replay gave exact matches for 50 and 58 cues respectively. That was a check of the captured evidence, not another live run.

The local audio harness also needed real socket joins. Its old pretend seats left the server thinking nobody had claimed the room. The test now joins through the same path as the phones.

We have mobile WebKit results, simulated keyboard heights, playback traces and automated transcripts. We have yet to try a physical iPhone or living-room TV, hear the whole performance end to end or verify visitor separation from two independent public networks. The next useful test involves a sofa.
