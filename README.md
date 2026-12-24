# Parlour

One Node 24 process serves the TV, phones, local assets and WebSockets. From the repository root run

```sh
npm ci
npm run build
npm start
```

Open `http://<LAN-address>:3000/tv` on the TV using a hostname or address reachable from all phones. Open the doors, then scan the QR code or visit the same origin on each phone and enter the four letters. Use a separate browser profile per seat. The first connected guest chooses Short or Full once three guests have joined. Tap Leader in the phone header for pause, skip and removal. Short has two Tall Tales and two Wild Guesses and takes about 10–12 minutes. Full has four Tall Tales and five Wild Guesses and takes about 15–18 minutes. Both include a 75-second drawing round. Use the same browser and origin after refreshing. Tap the doors again to unlock TV sound.

The default port is 3000. Set `PORT` to override. The reverse proxy must preserve Host and upgrade `/socket`. Only set `TRUST_PROXY=1` behind a trusted proxy that overwrites the incoming CF-Connecting-IP and X-Forwarded-For headers and prevents direct access. Use HTTPS for wake lock support. Health is at `/healthz`. Rooms are process-local and expire after two idle hours. A restart ends them. The only browser persistence is a room code and opaque seat token.

## Build and test

```sh
npm test
npx playwright install chromium webkit
npm run build
npm run games
npm run screens
npm run audio
python3 -B tools/voice/validate.py
docker build -t parlour .
docker run --rm -p 3000:3000 parlour
```

The browser suite opens a loopback server on a random port. `npm run screens` uses local example states to capture every screen under `test-results/design/<width>/`. Real games also save snapshots if `SNAP_GAME=1` is set. It advances the server clock to two thirds of each decision timer before submitting through the UI. Other screens use their actual configured deadlines. Timing starts with the story and stops at podium entry. The eight-seat runs disconnect one innocent and the thief in Wild Guess. The three-seat runs keep everyone. All runs reopen the TV, refresh a phone, pause, resume and start another game. WebKit uses a mobile viewport with touch enabled. Drawing strokes use Playwright pointer input. Physical devices and actual TV audio still need a living-room check.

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
- Play again returns connected seats to the lobby. Each bank uses unseen items first and refills when exhausted.


Clues prioritise a trait that reduces the field to at least two candidates. If none is available, Figgis gives an unused shared trait, then a different inconclusive line each time. The gallery narrates the first and last exhibits. Only the TV requests narration, full-size portraits and scene backgrounds.

The Chromium download report includes HTTP transfer bytes and incoming WebSocket payloads through the replay check, including the TV reload. The unique file totals are response body sizes counted once per path. WebKit reports the latter only.
