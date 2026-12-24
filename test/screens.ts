import { chromium } from "playwright";
import { taleOption } from "../src/game.ts";
import { server } from "../src/server.ts";
import { line, tt, nu, dr } from "../src/data.ts";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";

server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + (server.address() as any).port;
const browser = await chromium.launch();
const root = "test-results/design/";
const players = [
  "MincePieBandit",
  "PuddingPatrol",
  "TinselTrouble",
  "Pip",
  "PolarExpress",
  "BiscuitBaron",
  "CrackerJack",
  "Snowflake",
].map((name, id) => ({
  name,
  id,
  online: true,
  delta: 1250,
  score: 9250 - id * 750,
}));
const longest = (a: string[]) => a.sort((a, b) => b.length - a.length)[0];
const prompt = longest(tt.map((q) => q.prompt)),
  answer = taleOption(longest(tt.map((q) => q.answer)));
const number = nu.find(
  (n) => n.question === longest(nu.map((q) => q.question)),
)!;
const lies = Array.from({ length: 8 }, (_, i) =>
  [
    "An entire Christmas dinner balanced on a borrowed unicycle",
    "A bright green Wellington boot filled with chocolate buttons",
    "Three hundred very small reindeer and a thoroughly wet goose",
    "Puddings",
    "A pair of thermal socks",
    "Twenty-two mice",
    "The chief constable’s Christmas jumper",
    "A very indignant parsnip",
  ][i].slice(0, 60),
);
const options = [...lies, answer];
const titles = dr
  .flatMap((d) => [d.title, ...d.decoys])
  .sort((a, b) => b.length - a.length)
  .slice(0, 4);
const evidence = {
  artist: 1,
  options: titles,
  exhibit: 4,
  art: [
    [0, 160, 680, 180, 480, 300, 280, 530, 250, 760, 360, 830, 680, 160, 680],
    [0, 160, 690, 260, 840, 740, 840, 830, 680],
    [1, 430, 230, 310, 170, 280, 80, 490, 210, 680, 80, 620, 200, 450, 230],
    [3, 375, 490, 380, 498],
    [3, 620, 490, 623, 498],
    [1, 420, 550, 490, 650, 590, 550],
  ],
};
const clues = ["clue-hat-no", "clue-specs-yes", "clue-red-no"].map(
  (id) => line(id).text,
);
async function render(width: number, height: number) {
  const tv = width >= 1200,
    dir = root + width + "/";
  mkdirSync(dir, { recursive: true });
  const p = await browser.newPage({
    viewport: { width, height },
    reducedMotion: "reduce",
    isMobile: !tv,
    hasTouch: !tv,
  });
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "vibrate", {
      value: () => {
        throw Error("Unexpected phone vibration");
      },
    });
    (window as any).WebSocket = class {
      readyState = 1;
      onopen?: () => void;
      constructor() {
        (window as any).mock = this;
        setTimeout(() => this.onopen?.(), 0);
      }
      send() {}
    };
  });
  await p.goto(url + (tv ? "/tv" : "/j/SNOW"));
  const send = async (s: any) =>
    p.evaluate(
      (s) => (window as any).mock.onmessage({ data: JSON.stringify(s) }),
      s,
    );
  async function shot(id: string) {
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images].map((i) => i.decode().catch(() => {})),
      );
    });
    await p.waitForTimeout(50);
    const issues = await p.evaluate((tv) => {
      const bad = new Set<string>();
      for (const n of document.querySelectorAll<HTMLElement>("main *")) {
        if (
          n.closest("details:not([open]) .menu") ||
          n.offsetWidth === 0 ||
          getComputedStyle(n).visibility === "hidden"
        )
          continue;
        const b = n.getBoundingClientRect(),
          cls = n.className || n.tagName;
        if (
          !n.classList.contains("nickname") &&
          n.scrollWidth > n.clientWidth + 3 &&
          getComputedStyle(n).display !== "inline" &&
          !["INPUT", "CANVAS", "IMG"].includes(n.tagName)
        )
          bad.add("wide " + cls);
        if (n.matches(".nickname>span")) {
          const container = n.parentElement!.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(n);
          if (
            b.width > container.width + 1 ||
            b.left < container.left - 1 ||
            b.right > container.right + 1 ||
            range.getClientRects().length !== 1
          )
            bad.add("nickname " + n.textContent);
        }
        if (
          tv &&
          Array.from(n.childNodes).some(
            (c) => c.nodeType === 3 && c.textContent?.trim(),
          )
        ) {
          if (parseFloat(getComputedStyle(n).fontSize) < innerWidth / 60 - 0.01)
            bad.add("small " + cls);
          if (b.bottom > innerHeight || b.top < 0) bad.add("off " + cls);
        }
      }
      const a = document.querySelector(".action"),
        cap = document.querySelector(".tv-caption");
      if (a && a.scrollHeight > a.clientHeight + 6)
        bad.add("high " + (a.scrollHeight - a.clientHeight));
      if (!tv && document.body.scrollHeight > innerHeight + 2)
        bad.add("scroll " + (document.body.scrollHeight - innerHeight));
      return [...bad];
    }, tv);
    const violations = issues.filter(
      (x) => !["wide suspicion-grid", "wide tv-scale-track-wrap"].includes(x),
    );
    if (violations.length) console.log(width, id, violations.join(", "));
    assert(
      !issues.some(
        (x) =>
          x.startsWith("small ") ||
          x.startsWith("off ") ||
          x.startsWith("nickname "),
      ),
      "TV text at " + id + " " + issues,
    );

    await p.screenshot({ path: dir + id + ".jpg", quality: 88, fullPage: !tv });
  }
  async function keyboard(id: string) {
    const field = p.locator("input").last();
    const panel = await p.locator(".phone-body .panel").first().boundingBox();
    assert(panel && panel.y < 125, id + " card is too low");
    await field.focus();
    await p.setViewportSize({ width, height: 350 });
    await p.waitForTimeout(120);
    for (const control of [field, p.locator("form button")]) {
      const rect = await control.boundingBox();
      assert(rect && rect.y >= 0 && rect.y + rect.height <= 350);
    }
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(80);
  }
  if (tv) {
    await shot("doors");
    await p.getByText("Open the doors").click();
  } else {
    await p.getByPlaceholder("Nickname").fill(players[0].name);
    await shot("join");
    await keyboard("join");
    await send({ taken: [3, 6] });
    await shot("pick-suspect");
  }
  async function roleView() {
    return p.evaluate(() => {
      const clone = document
        .querySelector("main")!
        .cloneNode(true) as HTMLElement;
      clone.removeAttribute("data-serial");
      for (const n of clone.querySelectorAll('[style=""]'))
        n.removeAttribute("style");
      for (const node of clone.querySelectorAll(
        ".private-note h1,.private-note p,.hush-question,time",
      ))
        node.textContent = "";
      const controls = Array.from(
        document.querySelectorAll(
          "main button,.private-note,.private-note h1,.private-note p,.hush-question",
        ),
      ).map((node) => {
        const style = getComputedStyle(node),
          rect = node.getBoundingClientRect();
        return [
          rect.x,
          rect.y,
          rect.width,
          rect.height,
          style.backgroundColor,
          style.color,
          style.fontSize,
        ];
      });
      return { controls, markup: clone.outerHTML };
    });
  }
  let serial = 0,
    round = 0;
  async function view(
    phase: string,
    data: any = {},
    ids: string[] = [],
    extra: any = {},
    label = phase,
  ) {
    const v = {
      code: "SNOW",
      me: tv ? -1 : 0,
      leader: 0,
      phase,
      serial: ++serial,
      round,
      data,
      players,
      breakdown: [4250, 2000, 1500, 1500],
      lines: ids.map(line),
      remaining: 24000,
      ready: [1, 3, 5],
      count: 3,
      elapsed: 0,
      possible: [1, 2],
      clues,
      suspicions: { 0: 1, 1: 2, 3: 4 },
      can: !tv,
      ...extra,
    };
    await send(v);
    await shot(label);
    if (!tv && !["podium", "thief-reveal", "paused"].includes(phase)) {
      const before = await roleView();
      await send({ ...v, serial: ++serial, role: !v.role });
      await p.waitForTimeout(30);
      assert.deepEqual(await roleView(), before, "role cue in " + phase);
      await send({ ...v, serial: ++serial });
    }
  }
  await view("lobby", {}, ["welcome"], { remaining: 0, can: false });
  if (!tv) {
    await p.locator("summary").click();
    await shot("controls");
    await p.locator("summary").click();
  }
  await view("story", {}, ["story-1", "story-2", "story-3"], { can: false });
  if (tv) {
    await view(
      "story",
      {},
      ["story-1", "story-2", "story-3"],
      { elapsed: 10800 },
      "empty",
    );
    await view(
      "story",
      {},
      ["story-1", "story-2", "story-3"],
      { elapsed: 13000 },
      "snow",
    );
    await view(
      "story",
      {},
      ["story-1", "story-2", "story-3"],
      { elapsed: 25000 },
      "cast",
    );
  }
  if (tv)
    await view(
      "secret",
      {},
      ["secret"],
      {
        can: false,
        players: players.map((x, id) => ({
          ...x,
          name: id ? "W".repeat(14) : "MincePieBandit",
        })),
      },
      "long-names",
    );
  await view("secret", {}, ["secret"], { can: false, role: true });
  if (!tv) {
    const seal = p.locator(".envelope__seal");
    await p.bringToFront();
    let held;
    for (const event of ["blur", "visibilitychange", "release"]) {
      if (event === "release")
        await view(
          "secret",
          {},
          ["secret"],
          { can: false, role: false },
          "secret-innocent",
        );
      await seal.hover();
      await p.mouse.down();
      await p.locator(".envelope__secret").waitFor({ timeout: 2000 });
      if (event === "blur") {
        await shot("held");
        held = await roleView();
      }
      if (event === "release") {
        await shot("held-innocent");
        assert.deepEqual(await roleView(), held);
      }
      if (event === "release") await p.mouse.up();
      else
        await p.evaluate(
          (e) => (e === "blur" ? window : document).dispatchEvent(new Event(e)),
          event,
        );
      assert.equal(await p.locator(".envelope__secret").count(), 0);
      await p.mouse.up();
    }
  }
  round = 1;
  await view("round-intro", {}, ["tales-intro"], { can: false });
  await view(
    "question",
    { prompt },
    [tt.find((q) => q.prompt === prompt)!.id],
    { can: false },
  );
  await view("writing", { prompt }, ["write-now"]);
  if (!tv) await keyboard("writing");
  await view("voting", { prompt, options }, ["vote-now"], { own: lies[7] });
  if (tv)
    await view(
      "voting",
      {
        prompt,
        options: [...lies.map((_, i) => String(i) + "W".repeat(59)), answer],
      },
      ["vote-now"],
      {},
      "stress-voting",
    );
  await view(
    "lie-reveal",
    { prompt, lie: lies[1], authors: [0], fooled: [1, 2, 3, 4, 5, 6, 7] },
    [],
    { can: false },
  );
  if (tv)
    await view(
      "missed-lies",
      { missed: lies.map((lie, i) => ({ lie, authors: [i] })) },
      [],
      { can: false },
    );
  await view("truth-intro", { prompt }, ["truth"], { can: false });
  await view("truth-reveal", { prompt, answer, right: 3 }, [], { can: false });
  await view("hush", {}, ["hush-1"], { role: false });
  if (!tv) {
    const before = await p.locator(".phone-suspect-grid").boundingBox();
    await p.locator(".phone-suspect-btn").first().click();
    const selected = await roleView();
    await view("hush", {}, ["hush-1"], { role: true }, "hush-thief");
    assert.deepEqual(
      await p.locator(".phone-suspect-grid").boundingBox(),
      before,
    );
    await p.locator(".phone-suspect-btn").first().click();
    assert.deepEqual(await roleView(), selected);
    await view(
      "hush",
      {},
      ["hush-1"],
      { can: false, role: false },
      "hush-waiting",
    );
  }

  await view("spoiled", { hit: 0, loss: 1125 }, ["spoiled-1"], { can: false });
  await view("clue", {}, ["clue-intro-1", "clue-none-1"], {
    elapsed: 4500,
    can: false,
    clues: [line("clue-none-1").text],
  });
  await view(
    "clue",
    {},
    ["clue-intro-1", "clue-pet-yes"],
    {
      elapsed: 4500,
      can: false,
      clues: [line("clue-pet-yes").text],
      possible: [0, 2, 4, 7],
    },
    "clue-trait",
  );
  await view("scores", {}, ["scores-1"], { can: false });
  await view("joke", {}, ["joke-01"], { can: false, elapsed: 5100 });
  round = 2;
  await view("drawing", {}, ["draw-now"], {
    own: titles[0],
    ink: evidence.art,
    remaining: 75000,
  });
  await view("guess-intro", {}, ["guess-drawing"], { can: false });
  await view("drawing-guess", evidence);
  await view(
    "drawing-reveal",
    {
      ...evidence,
      answer: titles[0],
      right: 7,
      correct: [0, 2, 3, 4, 5, 6, 7],
    },
    ["truth"],
    { can: false },
  );
  round = 3;
  for (const year of nu.filter((q) => q.unit === "")) {
    const data = { ...year, prompt: year.question };
    await view("number-question", data, [], {}, "year-slider");
    if (!tv) await p.locator(".stepper-btn").nth(2).click();
    assert(
      !/(?<!\+)\d,\d{3}/.test(
        await p.locator(tv ? ".action" : ".phone-body").innerText(),
      ),
    );
    await view(
      "number-reveal",
      { ...data, guesses: [year.min, year.max, year.answer] },
      [],
      { can: false },
      "year-answer",
    );
    assert(
      !/(?<!\+)\d,\d{3}/.test(
        await p.locator(tv ? ".action" : ".phone-body").innerText(),
      ),
    );
  }
  const q = { ...number, prompt: number.question };
  await view(
    "number-reading",
    { prompt: number.question, unit: number.unit },
    [number.id],
    { can: false },
  );
  await view("number-question", q);
  await view(
    "number-reveal",
    { ...q, guesses: [12, 13, 14, 26, 335, 400, 590, 600] },
    [],
    { can: false },
  );
  await view(
    "number-reveal",
    {
      min: 1,
      max: 100,
      unit: "miles",
      step: 1,
      reveal: "A long walk.",
      answer: 73,
      guesses: [73, 73, 72, 74, 65, 65, 75, 76],
    },
    [],
    { can: false },
    "cluster",
  );
  await view("accusation", {}, ["accuse"]);
  await view("drumroll", {}, ["accuse-locked", "drumroll"], { can: false });
  await view(
    "thief-reveal",
    { thief: 0, caught: true, right: 5, total: 7 },
    ["thief-sprout", "caught"],
    { can: false, elapsed: 4600 },
  );
  await view(
    "thief-reveal",
    { thief: 1, caught: false, right: 3, total: 7 },
    ["thief-cranberry", "escaped"],
    { can: false, elapsed: 4600 },
    "escaped",
  );
  for (const n of [1, 2, 3]) {
    const a = players.map((x, i) => ({ ...x, score: i < n ? 9250 : x.score }));
    await view(
      "podium",
      { thief: 0, caught: true, winners: a.slice(0, n).map((p) => p.id) },
      [n === 1 ? "winner-sprout" : "winner-tie", "again"],
      { can: false, players: a, remaining: 0 },
      n === 1 ? "podium" : "tie-" + n,
    );
  }
  await view("paused", {}, ["paused"], { paused: true, can: false });
  await p.evaluate(() => (window as any).mock.onclose({ code: 1006 }));
  await shot("reconnecting");
  assert.deepEqual(errors, []);
  await p.close();
  console.log(width, "done");
}
try {
  for (const [w, h] of [
    [1920, 1080],
    [1280, 720],
    [375, 667],
    [390, 844],
    [430, 932],
    [768, 1024],
  ])
    if (!process.argv[2] || process.argv.slice(2).includes(String(w)))
      await render(w, h);
} finally {
  await browser.close();
  server.close();
}
