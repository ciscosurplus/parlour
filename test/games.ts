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
  if (seen.has(label) || !process.env.SNAP_GAME) return;
  seen.add(label);
  await p.screenshot({
    path: "test-results/" + label + ".png",
    fullPage: true,
  });
}
async function game(size: number, full: boolean, ios: boolean) {
  const tv = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors: string[] = [];
  const bytes = [0, 0],
    urls = [new Set<string>(), new Set<string>()];
  const transfer = [0, 0];
  const meter = async (p: Page, i: number) => {
    if (!ios) {
      const session = await p.context().newCDPSession(p);
      await session.send("Network.enable");
      session.on(
        "Network.loadingFinished",
        (e) => (transfer[i] += e.encodedDataLength),
      );
      session.on(
        "Network.webSocketFrameReceived",
        (e) => (transfer[i] += Buffer.byteLength(e.response.payloadData)),
      );
    }

    p.on("response", async (response) => {
      const path = new URL(response.url()).pathname;
      if (
        i &&
        (/voice|scenes|story-|film/.test(path) ||
          (path.endsWith(".webp") &&
            !path.endsWith("-thumb.webp") &&
            !path.endsWith("figgis.webp")))
      )
        errors.push("Phone fetched " + path);
      if (urls[i].has(path)) return;
      urls[i].add(path);
      bytes[i] += Number(response.headers()["content-length"]) || 0;
    });
  };
  await meter(tv, 0);
  tv.on("pageerror", (e) => errors.push(e.message));
  async function open() {
    await tv.goto(url + "/tv");
    await shot(tv, "tv-doors");
    await tv.locator("button").first().click();
    await tv.locator("[data-serial]").waitFor();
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
    if (!id) await meter(p, 1);
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url + "/j/" + room.code);
    await p.getByPlaceholder("Nickname").fill("Guest " + (id + 1));
    await shot(p, "phone-join");
    await p.locator("form button").click();
    await p
      .locator(".phone-suspect-btn:enabled")
      .first()
      .waitFor()
      .catch(async (e) => {
        console.log(
          "Join failed",
          id,
          await p.locator("body").innerText(),
          errors,
        );
        throw e;
      });
    await shot(p, "phone-pick");
    await p.locator(".phone-suspect-btn:enabled").first().click();
    await p.locator("[data-phase=lobby]").waitFor();
  }
  await shot(tv, "tv-lobby");
  if (size === 8) await shot(tv, "eight-lobby");
  const lead = phones[0];
  await lead
    .locator(".segmented__opt")
    .nth(full ? 1 : 0)
    .click();
  await lead.getByText("Start the Mystery").click();
  await wait(() => room.phase === "story");
  const start = clock;
  let refresh = false,
    away = false,
    tvRefresh = false,
    disconnected = false;
  const disconnectedIds = new Set<number>();
  for (let k = 0; k < 140; k++) {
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
      await lead.bringToFront();
      const envelope = lead.locator(".envelope__seal");
      const sealBox = (await envelope.boundingBox())!;
      await lead.mouse.move(sealBox.x + 45, sealBox.y + 45);
      await lead.mouse.down();
      assert.equal(
        await lead.locator(".envelope__secret h1").innerText(),
        room.thief === 0 ? "You took the pudding" : "You are innocent",
      );
      await lead.mouse.up();
      assert.equal(await lead.locator(".envelope__secret").count(), 0);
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
      await live[0].locator(".segmented__opt").first().click();
      await live[0].getByText("Start the Mystery").click();
      await tv.locator("[data-phase=story]").waitFor();
      assert.deepEqual(errors, []);
      console.log(
        ios ? "WebKit" : "Chromium",
        size,
        full ? "Full" : "Short",
        ((clock - start) / 1000).toFixed(1) + "s",
        k + 1,
        "screens, replay OK, unique TV / phone bytes",
        bytes,
        ios ? "" : { transfer },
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
            if (phase === "writing") {
              await p.locator("input").fill("Tart " + seat.id);
              await p.locator("form button").click();
            } else if (phase === "number-question") {
              assert.equal(
                await p.locator("input").inputValue(),
                String(room.data.min),
              );
              assert(await p.locator("footer button").isDisabled());
              await p.locator(".stepper-btn").nth(2).click();
              await p.locator("footer button").click();
            } else if (phase === "drawing") {
              const box = (await p.locator("canvas").boundingBox())!;
              await p.mouse.move(box.x + 30, box.y + 50);
              await p.mouse.down();
              await p.mouse.move(box.x + 150, box.y + 120, { steps: 5 });
              await p.mouse.up();
              await p.getByText("Pin Up Sketch", { exact: true }).click();
            } else {
              await p
                .locator(".phone-suspect-btn,.phone-choice-btn")
                .first()
                .click();
              await p.locator("footer button").click();
            }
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
