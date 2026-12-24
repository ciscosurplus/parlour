# Parlour

One Node 24 process serves the TV, phones, local assets and WebSockets. From the repository root run

```sh
npm ci
npm run build
npm start
```

Open `http://<LAN-address>:3000/tv` on the TV using a hostname or address reachable from all phones. Open the doors, then scan the QR code or visit the same origin on each phone and enter the four letters. Use a separate browser profile per seat. The first connected guest chooses Short or Full once three guests have joined. Tap Leader in the phone header for pause, skip and removal. Short has two Tall Tales and two Wild Guesses and takes about 10–12 minutes. Full has four Tall Tales and five Wild Guesses and takes about 15–18 minutes. Both include a 75-second drawing round. Use the same browser and origin after refreshing. Tap the doors again to unlock TV sound.

The default port is 3000. Set `PORT` to override. The reverse proxy must preserve Host and upgrade `/socket`. For the Cloudflare Tunnel and Traefik deployment, set `TRUST_PROXY=1` only once the origin is reachable exclusively through the trusted ingress. Cloudflare must supply the real `CF-Connecting-IP`. The server ignores X-Forwarded-For. If ingress can be bypassed, clients can forge the Cloudflare header. Without proxy trust or a valid Cloudflare address the socket peer is used. IPv6 addresses share a budget per /64. Use HTTPS for wake lock support. Health is at `/healthz`. Rooms are process-local. Unclaimed lobbies expire after three minutes. Once a player has joined, ten minutes with every screen disconnected ends the room. Timers freeze during a complete outage. Otherwise the idle limit is two hours. Each address may hold three rooms and 40 connections, with global limits of 30 rooms and 1,000 connections. Unseated connections close after two minutes and reconnect on the next join action. Successful seat restorations do not count towards the 100 join attempts per minute. A restart ends them. The only browser persistence is a room code and opaque seat token.

## Build and test

```sh
npm test
npx playwright install chromium webkit
npm run build
npm run games
npm run recovery
npm run screens
npm run audio
python3 -B tools/voice/validate.py
npm run container
docker build -t parlour .
docker run --rm -p 3000:3000 parlour
```

`npm run recovery` checks phone drafts and TV retries in Chromium and WebKit. `npm run container` creates a disposable loopback container, runs request boundary checks and verifies graceful shutdown. The browser suite opens a loopback server on a random port. `npm run screens` uses local example states to capture every screen under `test-results/design/<width>/`. Real games also save snapshots if `SNAP_GAME=1` is set. It advances the server clock to two thirds of each decision timer before submitting through the UI. Other screens use their actual configured deadlines. Timing starts with the story and stops at podium entry. The eight-seat runs disconnect one innocent and the thief in Wild Guess. The three-seat runs keep everyone. All runs reopen the TV, refresh a phone, pause, resume and start another game. WebKit uses a mobile viewport with touch enabled. Drawing strokes use Playwright pointer input. Physical devices and actual TV audio still need a living-room check.

## Episode integration

The server loads all five JSON arrays from `content/`. Startup checks the fields, globally unique IDs, fixed lines, decoys and minimum Full-game counts. Production and Docker use no fixture fallback. The server exposes only compiled assets and the public media paths. Rebuild after changing client code.

The TV decodes the local M4As with Web Audio. Timing comes from `public/voice/manifest.json`. The server holds each screen for the declared clip durations plus 850 ms per line, capped at 15 seconds of speech per clip. The TV preloads the current queue, dips the music under speech and seeks to the current line on refresh. A missing or slow file falls back to captions after 650 ms. Leader skip cancels queued voices and caption changes. Reading a Wild Guess question has its own screen before the 35-second input window.

`npm run audio` checks a Full game in Chromium with real-time voice playback and shortened silent intervals. It also plays the entire catalogue sequentially at 8× speed. The voice validator needs FFmpeg and ffprobe on PATH. If a joke is recorded again, update its cue in `src/data.ts` to the end of the break between the two parts. To locate that break run

```sh
ffmpeg -i public/voice/joke-01.m4a -af silencedetect=n=-40dB:d=0.54 -f null -
```

The opening is cued by the recordings. During story-1 the lights go out at 10.24 seconds so the empty dish appears on “vanished” around 10.61. Story-2 shows snow and story-3 shows the current cast. Vite builds the approved theme from `design/theme.css`. The portraits, Figgis and nine scene WebPs live under `public/art/`. Missing portraits use initials.

## Rules where the brief leaves a choice

- Each correct Tall Tales vote earns 1,000. Spelling variants listed in alsoAccept do not become lies. Duplicate lies share one option and each author earns the fooling points. Nobody can vote for their own invention.
- Number ties use competition ranking. Two guests sharing first leave third as the next place.
- A disconnect passes leadership to the earliest guest still connected. The original suspect cast stays available for clues and accusation so an absent thief remains a possible answer. Only connected phones hold up input. An absent thief misses sabotage. Removal or more than 60 seconds away at the final vote counts as caught and earns no escape bonus. Disconnected innocents who did not vote are excluded from the majority.
- Play again keeps all seats except those the leader removed. A guest who was offline at Start can resume mid-game. Only a connected guest can be chosen as thief. Each bank uses unseen items first and refills when exhausted.


Clues prioritise a trait that reduces the field to at least two candidates. If none is available, Figgis gives an unused shared trait, then a different inconclusive line each time. The gallery narrates the first and last exhibits. Only the TV requests narration, full-size portraits and scene backgrounds.

The Chromium download report includes HTTP transfer bytes and incoming WebSocket payloads through the replay check, including the TV reload. The unique file totals are response body sizes counted once per path. WebKit reports the latter only.

## Coolify releases

Parlour runs as a single instance on the dev context. Leave automatic deployment off. Any deploy or restart ends all current games. Check with the host first. The private source stays in GitHub. As with the other inline Dockerfile apps, packaging happens on the operator’s machine with existing Git access. The helper stages only tracked build inputs and verifies the saved Dockerfile. It never sends Git credentials to the builder.

After merging and pushing main, use the existing authenticated Git remote, Python 3 and Coolify CLI context `dev`. The release helper uses Coolify’s POST API because CLI 1.0.3 sends the obsolete GET deploy request.

```sh
python3 tools/release.py deploy
coolify --context dev app get jadbg8glytterez3b0pllaa7
curl -fsSI https://parlour.ngnc.net/healthz
```

Wait for Coolify to report healthy and compare the X-Parlour-Revision header with the requested commit. To roll back, run `python3 tools/release.py deploy <previous-good-commit>` and repeat the health check. To restart without changing the release, run `python3 tools/release.py restart` and repeat the health check.

The Docker build fetches a checksum-pinned archive of the public media from the running app. It verifies that archive before extraction and keeps it available for later builds. When the public files change or that archive is unavailable, schedule downtime. Run `python3 tools/release.py media-stage`, wait for the temporary media server to be healthy, then run `python3 tools/release.py media-send` followed by `python3 tools/release.py deploy`. For rollback with different media append the same old commit to each of these three commands. The temporary server accepts only the exact public archive matching the preconfigured length and SHA-256, once, in memory. The game image has no upload handler. Only files intended for public download belong under `public/`.
