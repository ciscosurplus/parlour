# Parlour

One Node 24 process serves the TV, phones, local assets and WebSockets. From the repository root run

```sh
npm ci
npm run build
npm start
```

Open `http://<LAN-address>:3000/tv` on the TV using a hostname or address reachable from all phones. Open the doors, then scan the QR code or visit the same origin on each phone and enter the four letters. Use a separate browser profile per seat. The first connected guest chooses Short or Full once three guests have joined. Leader controls are below the current job. Use the same browser and origin after refreshing. Tap the doors again to unlock TV sound.

The default port is 3000. Set `PORT` to override. The reverse proxy must preserve Host and upgrade `/socket`. Only set `TRUST_PROXY=1` behind a trusted proxy that overwrites the incoming CF-Connecting-IP and X-Forwarded-For headers and prevents direct access. Use HTTPS for wake lock support. Health is at `/healthz`. Rooms are process-local and expire after two idle hours. A restart ends them. The only browser persistence is a room code and opaque seat token.

## Build and test

```sh
npm test
npx playwright install chromium webkit
npm run build
npm run games
docker build -t parlour .
docker run --rm -p 3000:3000 parlour
```

The browser suite opens a loopback server on a random port and writes screenshots to `test-results/`. It advances the server clock to two thirds of each decision timer before submitting through the UI. Other screens use their actual configured deadlines. Timing starts with the story and stops at podium entry. The eight-seat runs disconnect one innocent and the thief in Wild Guess. The three-seat runs keep everyone. All runs reopen the TV, refresh a phone, pause, resume and start another game. WebKit uses a mobile viewport with touch enabled. Drawing strokes use Playwright pointer input. Physical devices and actual TV audio still need a living-room check.

## Episode integration

With no `content/` directory the server reads demo data in `test/fixtures/`. The demo URLs are placeholders. Add all five JSON arrays together as specified in BRIEF.md. Startup checks the fields, globally unique IDs, fixed lines, decoys and minimum Full-game counts. Keep the fixtures available for the fixed line list and type definitions. The server exposes only compiled assets and the public media paths. Rebuild after changing client code. Theme integration is a separate pass.

Add the nine scene WebPs, Figgis and all suspect portraits and thumbnails under `public/art/`. Missing portraits use initials and text lists the clue traits. Add the M4As and duration manifest under `public/voice/` using the exact line or question ID as the filename. The stage decodes audio locally. Its queue allows the declared duration plus 300 ms per clip with a 15-second duration ceiling. The server reserves the same time plus a small scheduling margin. Missing clips fall back to captions. Leader skip overrides the schedule. Recheck game lengths with final voice durations.

## Rules where the brief leaves a choice

- Each correct Tall Tales vote earns 1,000. Spelling variants listed in alsoAccept do not become lies. Duplicate lies share one option and each author earns the fooling points. Nobody can vote for their own invention.
- Number ties use competition ranking. Two guests sharing first leave third as the next place.
- A disconnect passes leadership to the earliest guest still connected. The original suspect cast stays available for clues and accusation so an absent thief remains a possible answer. Only connected phones hold up input. An absent thief misses sabotage. Removal or more than 60 seconds away at the final vote counts as caught and earns no escape bonus. Disconnected innocents who did not vote are excluded from the majority.
- Play again returns connected seats to the lobby. Each bank uses unseen items first and refills when exhausted.
