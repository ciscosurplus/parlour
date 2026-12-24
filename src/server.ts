import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { randomInt } from "node:crypto";
import { WebSocketServer, type WebSocket } from "ws";
import { Room, Seat } from "./game.ts";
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
  const size = file && statSync(file, { throwIfNoEntry: false })?.size;
  if (!size) {
    res.statusCode = 404;
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    mime[file.split(".").pop()!] || "application/octet-stream",
  );
  if (!file.endsWith(".html"))
    res.setHeader("Cache-Control", "private, max-age=7200");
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
  createReadStream(file, { start, end })
    .on("error", () => res.destroy())
    .pipe(res);
});
const wss = new WebSocketServer({
  server,
  path: "/socket",
  maxPayload: 48000,
  verifyClient: ({
    origin,
    req,
  }: {
    origin: string;
    req: import("node:http").IncomingMessage;
  }) =>
    !origin ||
    ["https://", "http://"].some((s) => origin === s + req.headers.host),
});
const limits = new Map<string, { at: number; n: number }>();
const pending = new Set<WebSocket>();
wss.on("connection", (ws, req) => {
  const ip = String(
    (process.env.TRUST_PROXY === "1" &&
      (req.headers["cf-connecting-ip"] ||
        req.headers["x-forwarded-for"]?.toString().split(",")[0])) ||
      req.socket.remoteAddress,
  );
  let r: Room | undefined,
    p: Seat | undefined,
    window = 0,
    count = 0;
  ws.on("pong", () => pending.delete(ws));
  ws.on("close", () => {
    pending.delete(ws);
    if (r && p && p.ws === ws) {
      p.ws = undefined;
      p.gone = Date.now();
      r.broadcast();
    }
  });
  const error = (message: string) =>
    ws.send(JSON.stringify({ error: message }));
  ws.on("message", (buf) => {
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
    let limit = limits.get(ip);
    if (!limit || now - limit.at > 60000) {
      limit = { at: now, n: 0 };
      limits.set(ip, limit);
    }
    if (++limit.n > 100)
      return error("Too many attempts. Please wait a minute.");
    if (m.type === "create") {
      if (rooms.size >= 30) return error("All the rooms are busy.");
      r = new Room();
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
      if (m.type === "resume") {
        p = [r.tv, ...r.players].find((x) => !x.removed && x.token === m.token);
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
      }
    }
    p.ws?.close(4002);
    p.ws = ws;
    r.active = now;
    r.broadcast();
  });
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
setInterval(() => {
  for (const [code, r] of rooms)
    if (Date.now() - r.active > 7200000) {
      rooms.delete(code);
      for (const p of [r.tv, ...r.players]) p.ws?.close(4001);
    } else r.tick();
}, 150).unref();
if (import.meta.main) server.listen(Number(process.env.PORT || 3000));
