import { test, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { existsSync, readdirSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import WebSocket from "ws";
import { server, rooms, address, capacity, maintain } from "../src/server.ts";

process.env.TRUST_PROXY = "1";
server.listen(0, "127.0.0.1");
await once(server, "listening");
const host = "127.0.0.1:" + (server.address() as any).port;
const http = "http://" + host;
const clients = new Set<WebSocket>();
after(() => server.close());
afterEach(async () => {
  for (const ws of clients) ws.terminate();
  clients.clear();
  network++;
  rooms.clear();
  await sleep(10);
});
let network = 10;
async function open(ip = "192.0.2." + network) {
  const ws = new WebSocket("ws://" + host + "/socket", {
    headers: { "cf-connecting-ip": ip },
  });
  clients.add(ws);
  await once(ws, "open");
  return ws;
}
async function request(ws: WebSocket, m: object) {
  const reply = once(ws, "message");
  ws.send(JSON.stringify(m));
  return JSON.parse((await reply)[0].toString());
}
async function create() {
  const ws = await open();
  const seat = await request(ws, { type: "create" });
  return { ws, seat, r: rooms.get(seat.code)! };
}
async function close(ws: WebSocket) {
  const ended = once(ws, "close");
  ws.close();
  await ended;
  await sleep(5);
}
test("1 and 2: oversized input and long URL leave health and other rooms intact", async () => {
  const { seat } = await create();
  const ws = await open();
  const ended = once(ws, "close");
  ws.send("x".repeat(60000));
  assert.equal((await ended)[0], 1009);
  assert.equal(
    (await fetch(http + "/assets/" + "a".repeat(300) + ".js")).status,
    404,
  );
  assert.equal(await (await fetch(http + "/healthz")).text(), "ok");
  assert(rooms.has(seat.code));
});
test("1: tick and message faults close only their rooms", async () => {
  const good = await create();
  for (const kind of ["tick", "action"] as const) {
    const { r, ws } = await create();
    const guest = await open();
    await request(guest, { type: "join", code: r.code, id: 0, name: "Pie" });
    r[kind] = () => {
      throw Error("test fault");
    };
    const exited = [once(ws, "close"), once(guest, "close")];
    if (kind === "action") guest.send("{}");
    else maintain();
    for (const e of exited) assert.equal((await e)[0], 4011);
    assert(!rooms.has(r.code));
    assert(rooms.has(good.r.code));
    assert.equal(good.ws.readyState, 1);
  }
});
test("3: three rooms per address, empty lobby clears in three minutes", async () => {
  for (let i = 0; i < 3; i++) await close((await create()).ws);
  const ws = await open();
  assert.match((await request(ws, { type: "create" })).error, /Three rooms/);
  maintain(Date.now() + 175000);
  assert.equal(rooms.size, 3);
  maintain(Date.now() + 181000);
  assert.equal(rooms.size, 0);
});
test("3: disconnected games freeze and resume, then expire after ten minutes", async () => {
  const { r, seat, ws } = await create();
  const guests = [];
  for (let id = 0; id < 3; id++) {
    const g = await open();
    guests.push(g);
    await request(g, { type: "join", id, code: r.code, name: "Seat" + id });
  }
  r.start(false);
  await Promise.all([...guests, ws].map(close));
  maintain(Date.now() + 599000);
  assert.equal(r.phase, "story");
  const tv = await open();
  assert.equal(
    (await request(tv, { type: "resume", code: r.code, token: seat.token }))
      .phase,
    "story",
  );
  await close(tv);
  maintain(Date.now() + 601000);
  assert(!rooms.has(r.code));
});
test("4: only trusted valid CF addresses override the peer and IPv6 is grouped", () => {
  assert.equal(address("127.0.0.1", "192.0.2.99", false), "127.0.0.1");
  assert.equal(address("127.0.0.1", "192.0.2.99", true), "192.0.2.99");
  assert.equal(address("::ffff:127.0.0.1", "bad", true), "127.0.0.1");
  assert.equal(
    address("2001:db8::1", null),
    address("2001:db8:0:0:aaaa:ffff:100:1", null),
  );
  assert.notEqual(
    address("2001:db8::1", null),
    address("2001:db8:0:1::2", null),
  );
});
test("4 and 6: eight phones and TV can refresh repeatedly even at the join limit", async () => {
  const { r, seat } = await create();
  const seats = [seat];
  for (let id = 0; id < 8; id++)
    seats.push(
      await request(await open(), {
        type: "join",
        id,
        name: "Pie" + id,
        code: r.code,
      }),
    );
  const unseated = await open();
  for (let i = 0; i < 100; i++) {
    const status = await request(unseated, { type: "check", code: r.code });
    if (status.error?.includes("Too many attempts")) break;
    if (i % 24 === 23) await sleep(1010);
  }
  assert.match(
    (await request(unseated, { type: "check", code: r.code })).error,
    /Too many attempts/,
  );
  assert.equal(
    (await request(await open("192.0.2.2"), { type: "check", code: r.code }))
      .taken.length,
    8,
  );
  for (let i = 0; i < 12; i++)
    for (const { token, me } of seats) {
      const resumed = await request(await open(), {
        type: "resume",
        code: r.code,
        token,
      });
      assert.equal(resumed.me, me);
    }
});
test("5: cancelling streamed downloads closes the file descriptors", async () => {
  const before = readdirSync("/dev/fd").length;
  for (let i = 0; i < 12; i++) {
    const res = await fetch(http + "/art/scenes/hall.webp", {
      headers: { Connection: "close" },
    });
    assert.equal(res.status, 200);
    await res.body!.cancel();
  }
  await sleep(250);
  assert(readdirSync("/dev/fd").length <= before + 2);
});
test("6: held lobby seat rejoins after start and replay without blocking input", async () => {
  const { r } = await create();
  const guests = [];
  for (let id = 0; id < 4; id++) {
    const ws = await open();
    const data = await request(ws, {
      type: "join",
      id,
      code: r.code,
      name: "Seat" + id,
    });
    guests.push({ ws, data });
  }
  const held = guests[3];
  await close(held.ws);
  const cmd = (type: string) => r.action(r.leader!, { type, serial: r.serial });
  cmd("start");
  assert.notEqual(r.thief, 3);
  while (r.phase !== "writing") r.next();
  for (const p of r.live)
    r.action(p, { type: "answer", serial: r.serial, value: "Pie" });
  r.tick(r.earliest);
  assert.equal(r.phase, "voting");
  const resume = (ws: WebSocket) =>
    request(ws, { type: "resume", code: r.code, token: held.data.token });
  const phone = await open();
  assert((await resume(phone)).can);
  await close(phone);
  while (r.steps.length) r.next();
  cmd("again");
  cmd("start");
  assert.notEqual(r.thief, 3);
  assert.equal((await resume(await open())).me, 3);
});
test("9: unseated sockets expire, joined TV survives and admission is bounded", async () => {
  assert(capacity(39, 999));
  assert(!capacity(40, 999));
  assert(!capacity(1, 1000));
  const { ws: tv } = await create();
  const idle = await open();
  for (let i = 2; i < 40; i++) await open();
  await assert.rejects(open(), /401/);
  const closed = once(idle, "close");
  maintain(Date.now() + 121000);
  assert.equal((await closed)[0], 4009);
  assert.equal(tv.readyState, 1);
});
test("10: HTML and stable assets revalidate, fingerprints are immutable", async () => {
  for (const path of [
    "/tv",
    "/film/story.css",
    "/voice/secret.m4a",
    "/art/figgis.webp",
  ]) {
    const res = await fetch(http + path, { method: "HEAD" });
    assert.equal(res.headers.get("cache-control"), "no-cache");
    const etag = res.headers.get("etag");
    assert(etag);
    assert.equal(
      (await fetch(http + path, { headers: { "If-None-Match": etag } })).status,
      304,
    );
  }
  const file =
    existsSync("dist/assets") &&
    readdirSync("dist/assets").find((x) => x.endsWith(".js"));
  if (file)
    assert.equal(
      (await fetch(http + "/assets/" + file)).headers.get("cache-control"),
      "public, max-age=31536000, immutable",
    );
});
