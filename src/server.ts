import { pipeline } from "node:stream";
import { isIP } from "node:net";
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { randomInt } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import { Room, Seat, token } from "./game.ts";
export const rooms = new Map<string, Room>();
export const server = createServer((req, res) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; media-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  const path = req.url?.split("?")[0] || "";
  if (path === "/healthz" || path === "/robots.txt") {
    res.setHeader("Content-Type", "text/plain");
    res.setHeader("Cache-Control", "no-store");
    if (path === "/healthz") {
      if (process.env.PARLOUR_REVISION)
        res.setHeader("X-Parlour-Revision", process.env.PARLOUR_REVISION);
      // Compare against the caller's Cloudflare trace without returning or logging an IP.
      const expected = req.headers["x-parlour-check-address"];
      if (typeof expected === "string" && isIP(expected)) {
        const actual = address(
          req.socket.remoteAddress ?? "unknown",
          req.headers["cf-connecting-ip"],
        );
        res.setHeader(
          "X-Parlour-Address",
          actual === address(expected, null, false) ? "match" : "different",
        );
      }
    }
    return res.end(path === "/healthz" ? "ok" : "User-agent: *\nDisallow: /\n");
  }
  const file = /^\/(tv|j\/[A-Za-z]{4})?$/.test(path)
    ? "dist/index.html"
    : /^\/(assets|voice|art|fonts|audio|film)\/[\w/-]+\.\w+$/.test(path)
      ? (path.startsWith("/assets/") ? "dist" : "public") + path
      : "";
  const mime: Record<string, string> = {
    html: "text/html",
    js: "text/javascript",
    css: "text/css",
    woff2: "font/woff2",
    webp: "image/webp",
    m4a: "audio/mp4",
    json: "application/json",
    mp3: "audio/mpeg",
  };
  let info;
  try {
    if (file) info = statSync(file, { throwIfNoEntry: false });
  } catch {
    /* Invalid path, including oversized components. */
  }
  const size = info?.isFile() ? info.size : 0;
  if (!size) {
    res.statusCode = 404;
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    mime[file.split(".").pop()!] || "application/octet-stream",
  );
  if (path.startsWith("/assets/"))
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  else {
    res.setHeader("Cache-Control", "no-cache");
    const etag = 'W/"' + size + "-" + info!.mtimeMs + '"';
    res.setHeader("ETag", etag);
    if (req.headers["if-none-match"]?.split(/,\s*/).includes(etag)) {
      res.statusCode = 304;
      return res.end();
    }
  }
  const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = range ? Number(range[1]) : 0,
    end = range?.[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end) {
    res.statusCode = 416;
    return res.end();
  }
  if (range) {
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${size}`);
  }
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Length", end - start + 1);
  if (req.method === "HEAD") return res.end();
  pipeline(createReadStream(file, { start, end }), res, () => {});
});

// Only enable proxy trust when the origin is restricted to Cloudflare.
export function address(
  peer: string,
  forwarded: unknown,
  trust = process.env.TRUST_PROXY === "1",
) {
  const ip =
    trust && typeof forwarded === "string" && isIP(forwarded)
      ? forwarded
      : peer;
  if (isIP(ip) !== 6) return ip;
  const canonical = new URL(
    "http://[" + ip.split("%")[0] + "]/",
  ).hostname.slice(1, -1);
  if (canonical.startsWith("::ffff:")) {
    const octets = canonical
      .slice(7)
      .split(":")
      .flatMap((x) => [parseInt(x, 16) >> 8, parseInt(x, 16) & 255]);
    if (octets.length === 4) return octets.join(".");
  }
  const [left, right] = canonical.split("::");
  const front = left ? left.split(":") : [];
  const back = right ? right.split(":") : [];
  return (
    [...front, ...Array(8 - front.length - back.length).fill("0"), ...back]
      .slice(0, 4)
      .join(":") + "::/64"
  );
}
const owners = new WeakMap<Room, string>();
const unclaimed = new WeakMap<Room, number>();
const emptySince = new WeakMap<Room, number>();
const unseated = new Map<WebSocket, number>();
const connections = new Map<string, number>();
function endRoom(r: Room, code: number) {
  if (rooms.get(r.code) !== r) return;
  rooms.delete(r.code);
  for (const seat of [r.tv, ...r.players]) {
    const ws = seat.ws;
    seat.ws = undefined;
    if (!ws) continue;
    try {
      ws.close(code);
    } catch {
      ws.terminate();
    }
  }
}
function guarded(r: Room, action: () => void) {
  try {
    action();
  } catch {
    endRoom(r, 4011);
  }
}
export function capacity(local: number, total: number) {
  return local < 40 && total < 1000;
}
const wss: WebSocketServer = new WebSocketServer({
  server,
  path: "/socket",
  maxPayload: 48000,
  verifyClient: ({
    origin,
    req,
  }: {
    origin: string;
    req: import("node:http").IncomingMessage;
  }) => {
    if (
      origin &&
      !["https://", "http://"].some((s) => origin === s + req.headers.host)
    )
      return false;
    const ip = address(
      req.socket.remoteAddress ?? "unknown",
      req.headers["cf-connecting-ip"],
    );
    return capacity(connections.get(ip) ?? 0, wss.clients.size);
  },
});
const limits = new Map<string, { at: number; n: number }>();
const pending = new Set<WebSocket>();
wss.on("connection", (ws, req) => {
  ws.on("error", () => ws.terminate());
  const ip = address(
    req.socket.remoteAddress ?? "unknown",
    req.headers["cf-connecting-ip"],
  );
  const local = connections.get(ip) ?? 0;
  connections.set(ip, local + 1);
  unseated.set(ws, Date.now());
  let r: Room | undefined,
    p: Seat | undefined,
    window = 0,
    count = 0;
  ws.on("pong", () => pending.delete(ws));
  ws.on("close", () => {
    pending.delete(ws);
    unseated.delete(ws);
    const left = (connections.get(ip) ?? 1) - 1;
    if (left) connections.set(ip, left);
    else connections.delete(ip);
    if (r && p && p.ws === ws) {
      p.ws = undefined;
      p.gone = Date.now();
      const room = r;
      guarded(room, () => {
        if (!room.tv.ws && !room.live.length) emptySince.set(room, p!.gone);
        room.broadcast();
      });
    }
  });
  const error = (message: string) =>
    ws.send(JSON.stringify({ error: message }));
  ws.on("message", (buf) => {
    if (ws.readyState !== 1) return;
    try {
      receive(buf.toString());
    } catch {
      if (p && r) endRoom(r, 4011);
      else ws.terminate();
    }
  });
  function receive(buf: string) {
    const now = Date.now();
    if (now - window > 1000) {
      window = now;
      count = 0;
    }
    if (++count > 35) return ws.close(4008);
    let m;
    try {
      m = JSON.parse(buf.toString());
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (p && r) {
      if (p.ws === ws) {
        r.active = now;
        r.action(p, m);
      }
      return;
    }
    // A valid returning seat never consumes the join budget.
    const existing = m.type === "resume" ? rooms.get(m.code) : undefined;
    const returning =
      existing &&
      [existing.tv, ...existing.players].find(
        (x) => !x.removed && x.token === m.token,
      );
    if (!returning) {
      let limit = limits.get(ip);
      if (!limit || now - limit.at > 60000) {
        limit = { at: now, n: 0 };
        limits.set(ip, limit);
      }
      if (++limit.n > 100)
        return error("Too many attempts. Please wait a minute.");
    }
    if (m.type === "create") {
      if (
        [...rooms.values()].filter((room) => owners.get(room) === ip).length >=
        3
      )
        return error(
          "Three rooms are already open here. Please use an existing TV or try again later.",
        );
      if (rooms.size >= 30) return error("All the rooms are busy.");
      r = new Room();
      owners.set(r, ip);
      unclaimed.set(r, now);
      do {
        r.code = Array.from({ length: 4 }, () =>
          String.fromCharCode(65 + randomInt(26)),
        ).join("");
      } while (rooms.has(r.code));
      rooms.set(r.code, r);
      p = r.tv;
    } else {
      r = rooms.get(m.code);
      if (!r) return error("Room not found.");
      if (m.type === "tv-join") {
        if (r.tv.ws) return error("The television is still connected.");
        p = r.tv;
        p.token = token();
      } else if (m.type === "resume") {
        p = returning;
        if (!p) return error("Seat expired.");
      } else {
        if (r.phase !== "lobby") return error("Game already in progress.");
        if (m.type === "check")
          return ws.send(JSON.stringify({ taken: r.players.map((x) => x.id) }));
        if (
          m.type !== "join" ||
          typeof m.name !== "string" ||
          !m.name.trim() ||
          m.name.length > 14 ||
          !Number.isInteger(m.id) ||
          m.id < 0 ||
          m.id > 7
        )
          return error("Check your name and suspect.");
        if (r.players.some((x) => x.id === m.id))
          return ws.send(JSON.stringify({ taken: r.players.map((x) => x.id) }));
        p = new Seat();
        p.name = m.name.trim();
        p.id = m.id;
        r.players.push(p);
        unclaimed.delete(r);
      }
    }
    unseated.delete(ws);
    const since = emptySince.get(r);
    if (since !== undefined) {
      if (!r.paused) {
        const gap = now - since;
        r.started += gap;
        if (r.end) {
          r.end += gap;
          r.earliest += gap;
        }
      }
      emptySince.delete(r);
    }
    p.ws?.close(4002);
    p.ws = ws;
    r.active = now;
    r.checkTV(now);
    r.broadcast();
  }
});
setInterval(() => {
  for (const ws of wss.clients)
    if (pending.has(ws)) ws.terminate();
    else {
      pending.add(ws);
      ws.ping();
    }
  for (const [ip, v] of limits)
    if (Date.now() - v.at > 60000) limits.delete(ip);
}, 25000).unref();
export function maintain(now = Date.now()) {
  for (const [ws, opened] of unseated)
    if (now - opened >= 120000) {
      unseated.delete(ws);
      ws.close(4009);
    }
  for (const r of rooms.values())
    guarded(r, () => {
      const created = unclaimed.get(r);
      if (created !== undefined && now - created >= 180000)
        return endRoom(r, 4001);
      const since = emptySince.get(r);
      if (since !== undefined) {
        if (now - since >= 600000) endRoom(r, 4001);
      } else if (now - r.active >= 7200000) endRoom(r, 4001);
      else {
        r.checkTV(now);
        r.tick(now);
      }
    });
}
setInterval(maintain, 150).unref();
if (import.meta.main) {
  server.listen(Number(process.env.PORT || 3000));
  const shutdown = () => {
    server.close();
    wss.close();
    for (const ws of wss.clients) ws.close(1001);
    setTimeout(() => {
      for (const ws of wss.clients) ws.terminate();
      server.closeAllConnections();
    }, 1500).unref();
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
