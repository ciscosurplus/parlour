import { chromium } from "playwright";
import { once } from "node:events";
import { server } from "../src/server.ts";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";

// Supplement the real-time game with an accelerated pass over every alternate
// line, including questions, endings and suspects that game did not select.
const manifest: Record<string, { file: string; ms: number }> = JSON.parse(
  readFileSync("public/voice/manifest.json", "utf8"),
);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const browser = await chromium.launch();
try {
  const tv = await browser.newPage();
  await tv.goto("http://127.0.0.1:" + (server.address() as any).port + "/tv");
  await tv.mouse.click(1, 1);
  const played = await tv.evaluate(async (manifest) => {
    const ctx = new AudioContext();
    await ctx.resume();
    const played: string[] = [];
    for (const [id, { file, ms }] of Object.entries(manifest)) {
      const r = await fetch("/voice/" + file);
      const b = await ctx.decodeAudioData(await r.arrayBuffer());
      if (Math.abs(b.duration * 1000 - ms) > 100) throw Error(id + " duration");
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = 8;
      s.connect(ctx.destination);
      const start = ctx.currentTime;
      await new Promise<void>((resolve) => {
        s.onended = () => resolve();
        s.start();
      });
      if (ctx.currentTime - start < b.duration / 8 - 0.025)
        throw Error(id + " stopped early");
      played.push(id);
    }
    await ctx.close();
    return played;
  }, manifest);
  assert.deepEqual(played, Object.keys(manifest));
  console.log(
    played.length,
    "clips played in manifest order to natural end at 8x, durations within 100 ms",
  );
} finally {
  await browser.close();
  server.close();
}
