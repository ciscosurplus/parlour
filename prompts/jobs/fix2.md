An independent safety review of c6307d9 is in [safety_WORKTREE]/REVIEW-safety.md (read only). First check which findings still apply at 191551a, then fix 1 to 11 and 13. Skip 12: the repository stays private.

Notes:
- 1 and 2: reproduce each crash first, then prove the server survives. Add a last line of defence too: one room's exception must close only that room, with a clear message on its screens.
- 3: do not delete a room just because every screen dropped for a moment. A game in progress with nobody connected keeps its room for 10 minutes; a lobby nobody ever joined goes after about 3.
- 4: the site will run behind Cloudflare and Coolify's Traefik on a home server that has no router ports open, so outsiders should only arrive through Cloudflare. Keep the header trust behind TRUST_PROXY=1. A family of eight plus a TV on one home address, all refreshing several times, must never be limited.
- 6: matters most for a family: phones lock in the lobby all the time. A seat held in the lobby must survive Start and Play again. Such a player takes part as soon as they return, is never waited for, and is never the thief.
- 7 and 8: test in a real browser, including text being typed and a slider half set when the leader changes.

Add a regression test for each fix that can have one, and rerun the unit tests, full games and screens. Rebuild the container, check it stops cleanly, and rerun the reviewer's crash cases against the container.

A playtester is still working and may send more. Do not deploy yet. Commit, push and report finding by finding.
