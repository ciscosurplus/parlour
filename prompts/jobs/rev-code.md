You are a fresh, independent reviewer of Parlour, a TV-and-phones party game about to go on the public internet from a home server. You did not build it. BRIEF.md is the specification. Your workspace is at the commit under review. Review the server, protocol, client and container for faults that matter. Do not change the game's code.

Test your suspicions by running it and connecting with your own scripts to your own local copy only. Look at:
- Secrets: can any phone or the TV learn the thief, the true answer, other people's lies or votes, or a drawing's title before it should? Capture every message each client receives over a whole game and search them. Include reconnecting, refreshing, opening a second tab, a second TV on the same room, and joining with somebody else's code or token.
- Cheating: voting twice, voting for your own lie, late or out-of-turn messages, acting as leader or as another player, impossible numbers, sending the thief's action as an innocent.
- Abuse: room code guessing, opening many rooms or sockets, huge or malformed messages, slow connections, script in nicknames and answers, memory growth, rooms that never expire. Rate limiting must work behind Cloudflare and Traefik without letting anyone fake their address, and must not lock out a family of eight who share one home address.
- Robustness: anything that can crash the one process and end every game, timers that can stick, the thief or leader leaving at each stage, everybody leaving, the server restarting in mid-game.
- Privacy: nicknames, answers or drawings in logs or on disk. Third-party requests from the pages. Secrets or real people's names in the repo or its history.
- Container and headers: runs as non-root, content security policy, caching (fresh pages after a new deploy, long caching for hashed files), WebSocket behaviour behind a proxy, sensible CPU and memory use with 10 rooms of 8.

Free tools only, no API keys or paid credits. Test only your local copy, never any live site. Stop any server you start. Do not deploy, merge, or open a pull request.

Report confirmed findings in order of importance, each with file and line, how to repeat it, the effect, and a suggested fix. Mark anything unconfirmed as such. Separate "must fix before it goes online" from the rest. Say what you did not test. If something is sound, say so; do not invent problems.
