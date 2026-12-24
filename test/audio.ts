import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { rooms, server } from "../src/server.ts";
import WebSocket from "ws";
import { line } from "../src/data.ts";

// Keep real Web Audio time. Advance only silent holds and input waits.
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + (server.address() as any).port;
const browser = await chromium.launch();
const phones: WebSocket[] = [];
try {
  const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors: string[] = [];
  tv.on("pageerror", (e) => errors.push(e.message));
  await tv.addInitScript(() => {
    const files = new WeakMap<ArrayBuffer, string>();
    const labels = new WeakMap<AudioBuffer, string>();
    const read = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = async function () {
      const bytes = await read.call(this);
      files.set(bytes, this.url.split("/").pop()!.split(".")[0]);
      return bytes;
    };
    const decode = AudioContext.prototype.decodeAudioData;
    AudioContext.prototype.decodeAudioData = async function (bytes) {
      const buffer = await decode.call(this, bytes);
      labels.set(buffer, files.get(bytes)!);
      return buffer;
    };
    const events: any[] = ((window as any).events = []);
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when, offset) {
      const id = labels.get(this.buffer!);
      const record = {
        id,
        offset,
        at: this.context.currentTime,
        duration: this.buffer!.duration,
        end: 0,
      };
      events.push(record);
      this.addEventListener("ended", () => {
        record.end = this.context.currentTime;
      });
      start.call(this, when, offset);
    };
  });
  async function open() {
    await tv.goto(url + "/tv");
    await tv.getByText("Open the doors").click();
    await tv.waitForFunction(() => (window as any).events.length > 0);
  }
  await open();
  const room = [...rooms.values()][0];
  // Join over the wire so the server knows the lobby has been claimed.
  for (let id = 0; id < 3; id++) {
    const phone = new WebSocket(url.replace("http:", "ws:") + "/socket");
    phones.push(phone);
    await once(phone, "open");
    phone.send(
      JSON.stringify({
        type: "join",
        id,
        code: room.code,
        name: "Guest " + id,
      }),
    );
    const [frame] = await once(phone, "message");
    assert.equal(JSON.parse(frame.toString()).me, id);
  }
  const events = () => tv.evaluate(() => (window as any).events);
  const ended = async (n: number) => {
    await tv.waitForFunction((i) => (window as any).events[i - 1]?.end > 0, n, {
      timeout: 45000,
    });
  };
  await ended(1);
  room.start(true);
  await tv.waitForFunction(() => (window as any).events.length === 2);
  await tv.waitForTimeout(1350);
  await open();
  const first = (await events())[0];
  assert.equal(first.id, "story-1");
  assert(first.offset > 1 && first.offset < 6);
  console.log("Refresh resumed story-1 at", first.offset);
  const expected: string[] = [];
  let skipped = -1;
  for (let i = 0; i < 120; i++) {
    const { serial, phase, lines } = room;
    await tv.locator('[data-phase="' + phase + '"]').waitFor({ timeout: 3000 });
    expected.push(...lines);
    if (phase === "story") {
      await tv.locator('[data-shot="3"]').waitFor();
      await tv.locator('[data-shot="1"]').waitFor();
      await tv.locator('[data-shot="0"]').waitFor({ state: "attached" });
    }
    if (phase === "joke") {
      assert.equal(await tv.locator("#punchline").textContent(), "");
      await tv.waitForFunction(
        () => !!document.querySelector("#punchline")?.textContent,
      );
      assert.equal(
        await tv.locator("#punchline").textContent(),
        line(lines[0]).punchline,
      );
    }
    if (phase === "secret") {
      await tv.waitForFunction(
        (n) => (window as any).events.length === n,
        expected.length,
      );
      await tv.waitForTimeout(900);
      skipped = expected.length - 1;
      room.action(room.leader!, { type: "skip", serial });
      continue;
    }
    await ended(expected.length);
    assert.deepEqual(
      (await events()).map((e: any) => e.id),
      expected,
    );
    if (phase === "podium") break;
    if (phase === "writing")
      for (const p of room.live)
        room.action(p, { type: "answer", serial, value: "Fib " + p.id });
    if (phase === "hush")
      for (const p of room.live)
        room.action(p, { type: "answer", serial, value: (p.id + 1) % 3 });
    if (room.serial === serial) room.tick(room.end);
  }
  assert.equal(room.phase, "podium");
  const all = await events();
  for (const [i, e] of all.entries()) {
    const played = e.end - e.at;
    if (i === skipped) assert(played < 1.5);
    else assert(played + e.offset >= e.duration - 0.035, JSON.stringify(e));
    if (i > 0 && i - 1 !== skipped)
      assert(e.at >= all[i - 1].end, "Overlap " + e.id);
  }
  console.log(expected.join(" → "));
  console.log(
    all.length,
    "clips in order, one intentional skip, no accidental cuts or overlaps",
  );
  const ids = Object.keys(
    JSON.parse(readFileSync("public/voice/manifest.json", "utf8")),
  );
  const count = await tv.evaluate(async (ids) => {
    const ctx = new AudioContext();
    for (const id of ids) {
      const b = await ctx.decodeAudioData(
        await (await fetch("/voice/" + id + ".m4a")).arrayBuffer(),
      );
      if (!b.duration) throw Error(id);
    }
    await ctx.close();
    return ids.length;
  }, ids);
  assert.deepEqual(errors, []);
  console.log(count, "manifest files decoded in Chromium");
} finally {
  for (const p of phones) p.close();
  await browser.close();
  server.close();
}
