# Hosting Parlour

[Back to the game](../README.md)

## A new Coolify installation

Start with a Coolify server, a hostname you control, HTTPS and read access to this private repository. You need permission to create an application. There is no database or persistent storage to provision.

1. In a new project, create a private Git application. Use an authorised [GitHub App or read-only deploy key](https://coolify.io/docs/applications/ci-cd/github/overview). Select this repository, branch `main`, base directory `/`, [Dockerfile build](https://coolify.io/docs/applications/builds/dockerfile) and the root [Dockerfile](../Dockerfile). No custom build command is needed.
2. Set your HTTPS domain and expose container port **3000** internally. Keep one replica. A starting allocation of one CPU and 512 MB matches the existing installation. Keep automatic deployment on push **off**. Do not map a second public port.
3. Set the health check to HTTP GET on `/healthz`, port 3000, expecting 200. The proxy must preserve Host and upgrade WebSocket connections on `/socket`. The image already sets `PORT=3000` and production mode.
4. Leave `TRUST_PROXY` unset unless all traffic reaches the origin through trusted Cloudflare ingress that supplies the real `CF-Connecting-IP`. Only then set `TRUST_PROXY=1` at runtime. The app ignores X-Forwarded-For. If a direct route bypasses Cloudflare, a visitor could supply the header. Without trust, all visitors behind one proxy may share its limits.
5. Save those settings. In an authenticated Coolify CLI context, use **your new application’s** identifier. Replace both example values below. If the CLI reports that deployment requires POST, use the application’s Deploy button instead. The application page is also where you can follow the build.

```sh
APP_ID='YOUR_NEW_APPLICATION_ID'
SITE='https://your-game.example'
coolify app get "$APP_ID"
coolify deploy uuid "$APP_ID"
# Once the deployment has finished
curl -fsS "$SITE/healthz"
curl -fsSI "$SITE/tv"
```

Expect `ok` and HTTP 200. Load `/tv`, open the doors and join from a phone. If a page loads but the code never appears, check the secure WebSocket upgrade. If the room disappears, check for multiple replicas or a container restart. A single address may create three rooms and hold 40 sockets. The process caps rooms at 30 and sockets at 1,000. IPv6 addresses share a budget per /64. Restoring a valid seat bypasses the 100 join attempts per minute limit. Unseated sockets close after two minutes and reconnect on the next join action.

## Existing installation only

**Do not use the release helper for another server.** [tools/release.py](../tools/release.py) targets the original production app and domain. This runbook follows the recorded deployment settings and the helper. It is separate from the Git-connected setup above.

The original server had no installed GitHub App with access to this repository. Instead, an operator with Git access packages a tracked snapshot of main. Coolify stores an inline Dockerfile. Git credentials stay off the builder. The helper reads the operator’s authenticated Coolify CLI context `dev` and uses POST because the installed CLI’s deployment command used an obsolete GET. It checks the app name, hostname and automatic deployment setting. The instance uses one CPU, 512 MB, port 3000 and trusted Cloudflare ingress.

**Every operation below ends current games.** Agree on a quiet time first. Run from the repository root with Python 3, Git supporting `git archive --mtime`, the authenticated CLI and a clean checkout. Record the previous good revision from the health header before making a change.

### Release

```sh
curl -fsSI https://parlour.ngnc.net/healthz
git fetch origin main
git rev-parse origin/main
python3 tools/release.py deploy
```

Wait for the deployment to finish. Check the application in Coolify and compare the returned `X-Parlour-Revision` with the requested commit. The helper prints the deployment ID. Use the app ID from the original app’s settings for the status command.

```sh
coolify --context dev app get YOUR_APPLICATION_ID
curl -fsSI https://parlour.ngnc.net/healthz
```

### Changed or missing media

The source snapshot fits the inline build command. The much larger archive of [public files](../public/) is downloaded from the existing app and verified by SHA-256 before extraction. If it is unavailable or the public files changed, schedule downtime for a temporary media server. Use the **same revision** at every step.

```sh
git fetch origin main
REV=$(git rev-parse origin/main)
python3 tools/release.py media-stage "$REV"
# Wait until the temporary deployment has fully finished and is healthy.
python3 tools/release.py media-send "$REV"
python3 tools/release.py deploy "$REV"
```

The [temporary receiver](../tools/media-stage.mjs) accepts one archive matching the configured size and digest in memory. The game image keeps the public archive for future builds and has no upload handler. Keep private material out of `public/`. Recheck the revision after rollout.

### Roll back or restart

```sh
# Roll back to a commit on main that was known to work.
python3 tools/release.py deploy PREVIOUS_GOOD_COMMIT
```

If the old release needs different media, use the three media commands with `REV` set to that previous commit instead. To restart the installed release without changing it, use the separate command below. After either operation check health and revision again.

```sh
python3 tools/release.py restart
curl -fsSI https://parlour.ngnc.net/healthz
```
