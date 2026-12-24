import { chromium, webkit } from "playwright";
import { once } from "node:events";
import assert from "node:assert/strict";
import { rooms, server, maintain } from "../src/server.ts";

server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + (server.address() as any).port;
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      const tv = await browser.newPage();
      tv.setDefaultTimeout(5000);
      const doors = async () => {
        await tv.goto(base + "/tv");
        await tv.getByText("Open the doors").click();
      };
      await doors();
      await tv.locator("[data-phase=lobby]").waitFor();
      const room = [...rooms.values()][0];
      const join = base + "/j/" + room.code;
      const phones = [];
      for (let i = 0; i < 3; i++) {
        const p = await browser.newPage({
          isMobile: true,
          hasTouch: true,
          viewport: { width: 390, height: 844 },
        });
        p.setDefaultTimeout(5000);
        phones.push(p);
        const socket = p.waitForEvent("websocket");
        await p.goto(join);
        await p.getByPlaceholder("Nickname").fill("Seat" + i);
        if (i === 0) {
          const closed = (await socket).waitForEvent("close");
          maintain(Date.now() + 121000);
          await closed;
        }
        await p.locator("form button").click();
        await p.locator(".phone-suspect-btn:enabled").first().click();
        await p.locator("[data-phase=lobby]").waitFor();
      }
      const [leader, ...others] = phones;
      await leader.getByText("Start the Mystery").click();
      await tv.locator("[data-phase=story]").waitFor();
      for (const phase of ["writing", "number-question"]) {
        while (room.phase !== phase) {
          assert(room.steps.length);
          room.next();
        }
        const values = [];
        for (const p of others) {
          await p.locator('[data-phase="' + phase + '"]').waitFor();
          const input = p.locator("input");
          if (phase === "writing") await input.fill("Half a mince p");
          else await input.click();
          values.push(await input.inputValue());
          if (phase === "number-question")
            assert.notEqual(values.at(-1), String(room.data.min));
        }
        for (const leave of [true, false]) {
          await leader.goto(leave ? "about:blank" : join);
          await others[0]
            .locator("summary")
            .waitFor({ state: leave ? "visible" : "detached" });
          for (const [i, p] of others.entries()) {
            assert.equal(await p.locator("input").inputValue(), values[i]);
            if (phase === "number-question")
              assert(await p.locator("footer button").isEnabled());
          }
        }
        console.log(
          engine.name(),
          phase,
          "preserved on leader loss and return",
          values,
        );
      }
      const saved = await tv.evaluate(() => localStorage.getItem("stage"));
      const requests: string[] = [];
      await tv.routeWebSocket("**/socket", (client) => {
        const remote = client.connectToServer();
        client.onMessage((msg) => {
          requests.push(JSON.parse(String(msg)).type);
          if (requests.length === 1)
            client.send(
              JSON.stringify({
                error: "Too many attempts. Please wait a minute.",
              }),
            );
          else remote.send(msg);
        });
      });
      await doors();
      await tv.getByText("Try again").click();
      await tv.locator("[data-phase=number-question]").waitFor();
      assert.deepEqual(requests, ["resume", "resume"]);
      assert.equal(
        await tv.evaluate(() => localStorage.getItem("stage")),
        saved,
      );
      assert.equal(rooms.size, 1);
      console.log(engine.name(), "TV retry resumed original game and seat");
      const fresh = await browser.newPage();
      fresh.setDefaultTimeout(10000);
      const rejoin = async () => {
        await fresh.goto(urlForTv);
        await fresh.getByText("Rejoin an existing room").click();
        await fresh.locator("input").fill(room.code);
        await fresh.locator("form button").click();
      };
      const urlForTv = base + "/tv";
      await rejoin();
      await fresh.getByText("The television is still connected.").waitFor();
      await tv.close();
      await leader
        .getByText("The television has wandered off")
        .waitFor({ timeout: 9000 });
      assert(room.paused);
      await rejoin();
      await fresh.locator("[data-phase=number-question]").waitFor();
      await leader.locator("input[type=range]").waitFor();
      assert(!room.paused);
      assert.notEqual(
        await fresh.evaluate(() => localStorage.getItem("stage")),
        saved,
      );
      console.log(
        engine.name(),
        "takeover refused while active, paused after 5s, new TV restored room",
      );
      room.tick = () => {
        throw Error("isolated fault");
      };
      maintain();
      for (const p of [fresh, ...phones])
        await p.getByText(/room closed because of a game error/).waitFor();
      console.log(engine.name(), "room fault explained on all screens");
    } finally {
      await browser.close();
      rooms.clear();
    }
  }
} finally {
  server.close();
}
