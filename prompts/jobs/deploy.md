The safety work is accepted. Deploy the game. The owner has asked for it to run on their Coolify.

First, two small fixes:
- Year answers show a thousands comma ("1,970"). Questions whose answer is a year must never have one, on the slider, scale, answers or reveal.
- Shuffle the order of the exhibits, so the artist cannot be worked out from joining order.

Then merge your branch into main and push (this repository holds only our work, so no pull request is needed), and deploy main as a NEW Coolify application at https://parlour.ngnc.net, using the `coolify` CLI's default context `dev`. Look at how the existing golf-coach or five-video-models app is set up (read only) and follow the same pattern: private repository through the existing GitHub access, Dockerfile build, health check on /healthz.

Limits, all firm:
- Create and change only this new app and a project for it. Do not edit, restart, redeploy or delete any other app, service, database, proxy, server or DNS setting. Do not upgrade anything on the server: a newer Docker breaks its Traefik.
- The domain already resolves through a Cloudflare wildcard. If it does not route, report it. Do not change Cloudflare or Traefik.
- One instance only, since rooms live in memory. Set TRUST_PROXY=1 and sensible memory and CPU limits (the reviewer saw a 181 MB peak with 80 phones).
- Turn off automatic deployment on push: a deploy ends every game in progress.
- No secrets in the repository, logs or your report. The app needs none.
- Do not attempt SSH to the host.

Then test the live address, not a local copy:
1. HTTPS, headers, noindex, caching, and art, voice and film files, with no mixed content or third-party requests.
2. Whole games in real browsers: 3 players Short and 8 players Full, with a TV, including a phone refresh, a TV refresh, a phone offline when the game starts, and Play again. Check that the voice files play in order.
3. That a socket stays open through at least 3 quiet minutes in the lobby.
4. That the server sees different visitor addresses rather than one proxy address, and that a forged CF-Connecting-IP sent through the public address is not believed. Test gently. Do not run any load or crash tests on the live server.
5. That all other apps in `coolify app list` have the same status as before you began.

A playtester's findings may follow, which would mean a second deploy. Put the steps to deploy, roll back and restart in README.md.

Report the address, the commit running, the Coolify app name and id, results for each point, and anything the owner must do.
