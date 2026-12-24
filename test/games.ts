import { chromium, webkit, type Page } from "playwright";
import { server, rooms } from "../src/server.ts";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import { strict as assert } from "node:assert";
let clock = Date.now();
Date.now = () => clock;
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + (server.address() as any).port;
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch();
const safari = await webkit.launch();
const wait = async (f: () => unknown) => {
  for (let i = 0; i < 300; i++) {
    if (f()) return;
    await new Promise((r) => setTimeout(r, 15));
  }
  throw Error("State timeout");
};
const seen = new Set();
async function shot(p: Page, label: string) {
  if (seen.has(label)) return;
  seen.add(label);
  await p.screenshot({
    path: "test-results/" + label + ".png",
    fullPage: true,
  });
}
async function game(size: number, full: boolean, ios: boolean) {
  const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors: string[] = [];
  tv.on("pageerror", (e) => errors.push(e.message));
  async function open() {
    await tv.goto(url + "/tv");
    await shot(tv, "tv-doors");
    await tv.locator("button").first().click();
    await tv.locator("[data-phase]").waitFor();
  }
  await open();
  const room = [...rooms.values()].at(-1)!;
  const phones: Page[] = [];
  for (let id = 0; id < size; id++) {
    const p = await (ios ? safari : browser).newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    phones.push(p);
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url + "/j/" + room.code);
    await p.getByPlaceholder("Nickname").fill("Guest " + (id + 1));
    await shot(p, "phone-join");
    await p.locator("form button").click();
    await p.locator("div button").first().waitFor();
    await shot(p, "phone-pick");
    await p.locator("div button").first().click();
    await p.locator("[data-phase=lobby]").waitFor();
  }
  await shot(tv, "tv-lobby");
  if (size === 8) await shot(tv, "eight-lobby");
  const lead = phones[0];
  await lead.getByText(full ? "Full" : "Short", { exact: true }).click();
  await wait(() => room.phase === "story");
  const start = clock;
  let refresh = false,
    away = false,
    tvRefresh = false,
    disconnected = false;
  const disconnectedIds = new Set<number>();
  for (let k = 0; k < 100; k++) {
    const phase = room.phase,
      serial = room.serial;
    const active = phones.filter((_, i) => !disconnectedIds.has(i));
    const sync = async (p: Page) =>
      p
        .locator('[data-phase="' + phase + '"][data-serial="' + serial + '"]')
        .waitFor({ timeout: 6000 });
    await Promise.all([tv, ...active].map(sync));
    if (phase === "story") {
      await lead.locator("summary").click();
      await lead.getByText("Pause", { exact: true }).click();
      await tv.locator("[data-phase=paused]").waitFor();
      await shot(tv, "tv-paused");
      await lead.locator("summary").click();
      await lead.getByText("Resume", { exact: true }).click();
      await sync(tv);
    }
    if (phase === "secret") {
      const envelope = lead.locator(".envelope");
      await envelope.hover();
      await lead.mouse.down();
      assert.equal(
        await envelope.innerText(),
        room.thief === 0 ? "You took the pudding" : "You are innocent",
      );
      await lead.mouse.up();
      assert.equal(await envelope.innerText(), "Hold to open");
    }
    if (phase === "writing" && !refresh) {
      refresh = true;
      await phones[1].reload();
      await sync(phones[1]);
    }
    if (phase === "drawing" && !tvRefresh) {
      tvRefresh = true;
      await open();
      await sync(tv);
    }
    if (size === 8 && phase === "number-question" && !away) {
      away = true;
      const id = room.thief === 7 ? 6 : 7;
      await phones[id].close();
      disconnectedIds.add(id);
      await wait(() => !room.players[id].ws);
    }
    if (size === 8 && phase === "number-question" && !disconnected) {
      disconnected = true;
      const id = room.thief;
      await phones[id].close();
      disconnectedIds.add(id);
      await wait(() => !room.players[id].ws);
    }
    const live = phones.filter((_, i) => !disconnectedIds.has(i));
    await shot(tv, "tv-" + phase);
    if (
      size === 8 &&
      ["lobby", "accusation", "scores", "podium"].includes(phase)
    )
      await shot(tv, "eight-" + phase);
    await shot(live[0], "phone-" + phase);
    if (phase === "podium") {
      if (size === 8) assert(room.result.absent && room.result.caught);
      await live[0].getByText("Play again", { exact: true }).click();
      await tv.locator("[data-phase=lobby]").waitFor();
      await live[0].getByText("Short", { exact: true }).click();
      await tv.locator("[data-phase=story]").waitFor();
      assert.deepEqual(errors, []);
      console.log(
        ios ? "WebKit" : "Chromium",
        size,
        full ? "Full" : "Short",
        ((clock - start) / 1000).toFixed(1) + "s",
        k + 1,
        "screens, replay OK",
      );
      await Promise.all([tv, ...live].map((p) => p.close()));
      rooms.delete(room.code);
      return;
    }
    const input = room.live.some((p) => room.can(p));
    const finish = room.end;
    if (input) {
      clock += Math.round(((finish - clock) * 2) / 3);
      await Promise.all(
        room.live
          .filter((p) => room.can(p))
          .map(async (seat) => {
            const p = phones[seat.id];
            if (phase === "writing" || phase === "number-question") {
              await p
                .locator("input")
                .fill(
                  phase === "writing"
                    ? "Tart " + seat.id
                    : String(room.data.min),
                );
              await p.locator("form button").click();
            } else if (phase === "drawing") {
              const box = (await p.locator("canvas").boundingBox())!;
              await p.mouse.move(box.x + 30, box.y + 50);
              await p.mouse.down();
              await p.mouse.move(box.x + 150, box.y + 120, { steps: 5 });
              await p.mouse.up();
              await p.getByText("Done", { exact: true }).click();
            } else await p.locator("div button").first().click();
          }),
      );
      await wait(
        () => room.serial !== serial || room.live.every((p) => !room.can(p)),
      );
      if (phase === "drawing") assert.equal(room.art.size, size);
      if (room.serial === serial) clock = Math.max(clock, room.earliest);
    } else clock = finish;
    if (room.serial === serial) room.tick();
    assert.notEqual(room.serial, serial);
  }
  throw Error("No podium");
}
try {
  for (const ios of [false, true])
    for (const size of [3, 8])
      for (const full of [false, true]) await game(size, full, ios);
} finally {
  await Promise.all([safari.close(), browser.close()]);
  server.close();
}
