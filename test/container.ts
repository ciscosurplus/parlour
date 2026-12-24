// Exercise only an ephemeral build on loopback. Nothing is published remotely.
import { execFile, execFileSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import WebSocket from "ws";
const docker = (...args: string[]) =>
  execFileSync("docker", args, { encoding: "utf8" }).trim();
const image = docker("build", "-q", ".");
const cid = docker("run", "-d", "-p", "127.0.0.1::3000", image);
const inspect = (attr: string) =>
  docker("inspect", "--format", "{{.State." + attr + "}}", cid);
try {
  const host = docker("port", cid, "3000/tcp");
  assert(host.startsWith("127.0.0.1:"));
  for (let i = 0; i < 45 && inspect("Health.Status") === "starting"; i++)
    await sleep(1000);
  assert.equal(inspect("Health.Status"), "healthy");
  console.log("Healthy", image, docker("exec", cid, "id"));
  const open = async () => {
    const ws = new WebSocket("ws://" + host + "/socket");
    await once(ws, "open");
    return ws;
  };
  const tv = await open();
  tv.send(JSON.stringify({ type: "create" }));
  const seat = JSON.parse(String((await once(tv, "message"))[0]));
  assert(seat.token);
  const check = async () => {
    assert.equal(
      await (await fetch("http://" + host + "/healthz")).text(),
      "ok",
    );
    assert.equal(tv.readyState, 1);
  };
  const ws = await open();
  ws.send("a".repeat(60000));
  assert.equal((await once(ws, "close"))[0], 1009);
  await check();
  console.log("1: oversized payload closed with 1009, health ok");
  const r = await fetch(
    "http://" + host + "/assets/" + "a".repeat(300) + ".js",
  );
  assert.equal(r.status, 404);
  await check();
  console.log("2: long component returned 404, health ok");
  const restored = await open();
  restored.send(
    JSON.stringify({ type: "resume", token: seat.token, code: seat.code }),
  );
  assert.equal(
    JSON.parse(String((await once(restored, "message"))[0])).token,
    seat.token,
  );
  console.log("Original room resumed after both cases");
  const closed = once(restored, "close");
  // Keep the event loop available to answer the WebSocket close handshake.
  await Promise.all([
    new Promise<void>((resolve, reject) =>
      execFile("docker", ["stop", "-t", "6", cid], (e) =>
        e ? reject(e) : resolve(),
      ),
    ),
    closed,
  ]);
  assert.equal(docker("wait", cid), "0");
  console.log("13: SIGTERM with open TV exited 0");
} finally {
  docker("rm", "-f", cid);
}
