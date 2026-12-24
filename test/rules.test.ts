import test from "node:test";
import assert from "node:assert/strict";
import { clue, numberScore, verdict, suspects } from "../src/rules.ts";
import { Room, Seat, choose, taleOption } from "../src/game.ts";
import { tt } from "../src/data.ts";
test("all groups and thieves retain two possibilities through every useful trait sequence", () => {
  let cases = 0;
  for (let mask = 0; mask < 256; mask++) {
    const group = suspects.map((_, i) => i).filter((i) => mask & (1 << i));
    if (group.length < 3) continue;
    for (const thief of group) {
      cases++;
      function verify(pool: number[], depth: number) {
        const result = clue(pool, thief);
        assert(result.left.includes(thief) && result.left.length >= 2);
        const available = [0, 1, 2, 3]
          .map((j) =>
            pool.filter((i) => suspects[i][2][j] === suspects[thief][2][j]),
          )
          .filter((a) => a.length >= 2 && a.length < pool.length);
        if (!available.length) {
          const shared = [0, 1, 2, 3].some((i) =>
            pool.every((p) => suspects[p][2][i] === suspects[thief][2][i]),
          );
          assert.equal(result.id.startsWith("clue-none"), !shared);
          assert.deepEqual(result.left, pool);
        } else {
          assert(available.some((a) => a.join() === result.left.join()));
          if (depth < 3) available.forEach((a) => verify(a, depth + 1));
        }
      }
      verify(group, 1);
      let remaining = group;
      const used: string[] = [];
      for (let i = 0; i < 3; i++) {
        const c = clue(remaining, thief, used);
        assert(c.id && !used.includes(c.id));
        assert(c.left.includes(thief) && c.left.length >= 2);
        remaining = c.left;
        used.push(c.id);
      }
    }
  }
  assert.equal(cases, 960);
});
test("thief drawn only from occupied seats, including last", () => {
  const group = [1, 4, 7];
  assert.deepEqual(
    new Set(Array.from({ length: 500 }, () => choose(group))),
    new Set(group),
  );
});
test("competition ties, exact bonus and strict majority", () => {
  const guesses = [9, 11, 8, 7];
  assert.deepEqual(
    guesses.map((x) => numberScore(x, guesses, 10)),
    [1000, 1000, 300, 0],
  );
  assert.equal(numberScore(7, [7, 7], 7), 1500);
  assert.deepEqual(verdict(2, 4), { caught: false, bonus: 1500 });
  assert.deepEqual(verdict(2, 3), { caught: true, bonus: 750 });
});
function setup() {
  const r = new Room();
  r.players = [0, 1, 2].map((id) => Object.assign(new Seat(), { id }));
  const messages: any[][] = [];
  for (const p of [r.tv, ...r.players]) {
    const log: any[] = [];
    messages.push(log);
    p.ws = {
      readyState: 1,
      send: (s: string) => log.push(JSON.parse(s)),
    } as any;
  }
  r.start(false);
  function go(phase: string) {
    while (r.phase !== phase) {
      assert(r.steps.length);
      r.next();
    }
  }
  function answer(id: number, value: unknown) {
    r.action(r.players[id], { type: "answer", value, serial: r.serial });
  }
  return { r, messages, go, answer };
}
test("serialised per-client frames hide roles, other tokens, private work and outcomes until reveal", () => {
  const { r, messages, go, answer } = setup();
  go("writing");
  answer(0, "SECRET DRAFT");
  for (const log of messages)
    assert(!JSON.stringify(log).includes("SECRET DRAFT"));
  go("voting");
  answer(0, 0);
  go("drawing");
  const titles = new Map(r.prompts);
  r.action(r.players[0], {
    type: "ink",
    value: [[0, 321, 678]],
    serial: r.serial,
  });
  r.broadcast();
  for (const log of messages.slice(2))
    assert(!JSON.stringify(log).includes("321,678"));
  go("number-question");
  answer(0, r.data.min);
  go("accusation");
  answer(0, 1);
  answer(1, 2);
  answer(2, 0);
  go("drumroll");
  for (const [index, log] of messages.entries())
    for (const m of log) {
      assert.equal(m.me, index - 1);
      assert.equal(
        m.role,
        index > 0 && ["secret", "hush"].includes(m.phase)
          ? m.me === r.thief
          : undefined,
      );
      for (const p of [r.tv, ...r.players])
        if (p.id !== m.me) assert(!JSON.stringify(m).includes(p.token));
      assert.equal(m.data.thief, undefined);
      assert.equal(m.answers, undefined);
      assert.equal(
        m.data.guesses !== undefined,
        m.phase === "number-reveal" && !m.waiting,
      );
      if (!m.phase.endsWith("reveal")) assert.equal(m.data.answer, undefined);
      if (m.phase === "drawing-guess") assert.equal(m.data.artist, undefined);
      if (!m.waiting && m.phase === "drawing-reveal")
        assert(Number.isInteger(m.data.artist));
      if (m.phase === "drawing") assert.equal(m.own, titles.get(m.me));
      if (m.phase === "drumroll")
        assert(m.players.every((p: any) => p.score === undefined));
    }
  r.next();
  for (const log of messages.slice(1))
    assert.equal(log.at(-1).data.thief, undefined);
  r.action(r.tv, { type: "presented", serial: r.serial });
  for (const log of messages) assert.equal(log.at(-1).data.thief, r.thief);
});
test("truth, fooling votes, sabotage, artist points and accusation", () => {
  const { r, go, answer } = setup();
  r.thief = 2;
  go("writing");
  answer(0, "Pie lie");
  go("voting");
  const truth = tt.find((q) => q.prompt === r.data.prompt)!.answer;
  answer(0, r.data.options.indexOf("Pie lie"));
  assert(!r.answers.has(0));
  answer(0, r.data.options.indexOf(taleOption(truth)));
  answer(1, r.data.options.indexOf("Pie lie"));
  go("truth-reveal");
  assert.equal(r.players[0].score, 1500);
  go("hush");
  answer(2, 0);
  answer(1, 2);
  go("spoiled");
  assert.equal(r.players[0].score, 750);
  assert.deepEqual(r.suspicions, { 2: 1 });
  go("drawing");
  const title = r.prompts.get(0);
  go("drawing-guess");
  while (r.data.artist !== 0) {
    r.next();
    go("drawing-guess");
  }
  answer(1, r.data.options.indexOf(title));
  r.next();
  assert.deepEqual(
    r.players.map((p) => p.score),
    [1000, 500, 0],
  );
  go("accusation");
  answer(0, 2);
  answer(1, 0);
  go("thief-reveal");
  assert.deepEqual(
    r.players.map((p) => p.score),
    [2500, 500, 750],
  );
  assert(!r.result.caught);
});
test("only the current leader can pause, skip or remove a seat", () => {
  const { r, go } = setup();
  const command = (id: number, type: string) =>
    r.action(r.players[id], { type, id: 2, serial: r.serial });
  command(1, "skip");
  assert.equal(r.phase, "story");
  command(0, "skip");
  assert.equal(r.phase, "secret");
  command(0, "pause");
  r.tick(r.end + 1);
  assert.equal(r.phase, "secret");
  r.players[0].ws = undefined;
  command(1, "pause");
  assert.equal(r.paused, 0);
  r.players[2].ws!.close = () => {};
  command(1, "remove");
  assert.equal(r.players[2].token, "");
  assert.deepEqual(
    r.live.map((p) => p.id),
    [1],
  );
  go("writing");
  command(1, "skip");
  assert.equal(r.phase, "voting");
});
test("bad ink, oversized messages at application level and late votes are ignored", () => {
  const { r, go, answer } = setup();
  go("writing");
  answer(0, "x".repeat(61));
  assert.equal(r.answers.size, 0);
  const old = r.serial;
  go("drawing");
  for (const value of [
    [[0, 1001, 2]],
    [[0, 2]],
    [[5, 0, 2]],
    [Array(8001).fill(1)],
  ])
    r.action(r.players[1], { type: "ink", value, serial: r.serial });
  assert.equal(r.art.size, 0);
  r.action(r.players[1], { type: "answer", value: true, serial: old });
  assert.equal(r.answers.size, 0);
});
test("replay uses unseen questions before recycling", () => {
  const { r, go } = setup();
  go("podium");
  const used = new Set(r.future);
  r.start(false);
  go("question");
  assert(!used.has(r.lines[0]));
  go("number-reading");
  assert(!used.has(r.lines[0]));
});
test("lie authors and fooled voters appear individually before the silent truth", () => {
  const { r, go, answer } = setup();
  go("writing");
  answer(0, "Copper");
  answer(1, "Copper");
  answer(2, "Tin");
  go("voting");
  answer(2, r.data.options.indexOf("Copper"));
  answer(0, r.data.options.indexOf("Tin"));
  const shown: string[] = [];
  r.next();
  assert.equal(String(r.phase), "missed-lies");
  assert.equal(r.data.missed.length, 1);
  r.next();
  while (r.phase === "lie-reveal") {
    shown.push(r.data.lie);
    assert.equal(r.data.answer, undefined);
    assert.equal(r.end - r.started, 6000);
    assert.deepEqual(
      r.players.map((p) => p.score),
      [0, 0, 0],
    );
    if (r.data.lie === "Copper") {
      assert.deepEqual(r.data.authors, [0, 1]);
      assert.deepEqual(r.data.fooled, [2]);
    }
    r.next();
  }
  assert.equal(shown.length, 2);
  assert(shown.includes("Copper") && shown.includes("Tin"));
  assert.equal(r.phase, "truth-intro");
  r.next();
  assert.equal(r.phase, "truth-reveal");
  assert.deepEqual(r.lines, []);
  assert.deepEqual(
    r.players.map((p) => p.score),
    [500, 500, 500],
  );
});
test("all 20 cracker jokes play before the first repeat", () => {
  const { r } = setup();
  const used = new Set<string>();
  for (let i = 0; i < 10; i++) {
    if (i) r.start(false);
    while (r.steps.length) {
      const prev = r.phase;
      r.next();
      if (r.phase === "joke") {
        assert.equal(prev, "scores");
        assert(r.round < 3);
        assert(!used.has(r.lines[0]));
        used.add(r.lines[0]);
      }
    }
  }
  assert.equal(used.size, 20);
});
test("reading and warning cues respect each answer window", () => {
  const { r, messages } = setup();
  while (r.steps.length) {
    r.next();
    if (r.phase === "drawing") assert.equal(r.end - r.started, 75000);
    if (r.phase === "number-reading" || r.phase === "question")
      assert(!r.can(r.players[0]));
    if (r.phase === "number-question") {
      assert.equal(r.end - r.started, 35000);
      assert.deepEqual(r.lines, []);
    }
    if (r.phase === "number-reveal") {
      assert.deepEqual(r.lines, []);
      assert.equal(r.end - r.started, 6000);
    }
    if (r.live.some((p) => r.can(p))) {
      r.tick(r.end - 9999);
      r.tick(r.end - 9800);
    }
  }
  assert.deepEqual(
    messages[0].filter((x) => x.warning).map((x) => x.round),
    [1, 2, 3],
  );
});
test("Full has four tales, five number readings and two narrated exhibits", () => {
  const { r } = setup();
  r.steps = [];
  r.start(true);
  const phases: string[] = [],
    spoken: string[] = [],
    exhibits: number[] = [];
  while (r.steps.length) {
    r.next();
    phases.push(r.phase);
    spoken.push(...r.lines);
    if (r.phase === "drawing-reveal" && r.lines.includes("truth"))
      exhibits.push(r.data.exhibit);
  }
  assert.equal(phases.filter((x) => x === "question").length, 4);
  assert.equal(phases.filter((x) => x === "number-reading").length, 5);
  assert.equal(spoken.filter((x) => x === "guess-drawing").length, 2);
  assert.deepEqual(exhibits, [1, 3]);
});
test("joint champions receive the tie line and the same place", () => {
  for (const count of [2, 3]) {
    const { r, go } = setup();
    go("thief-reveal");
    r.players.forEach((p, i) => (p.score = i < count ? 5000 : 4500));
    r.next();
    assert.equal(r.data.winners.length, count);
    assert.equal(r.lines[0], "winner-tie");
  }
});

test("Tall Tales use identical formatting on every wire and preserve internal capitals", () => {
  for (const [raw, shown] of [
    [" score   goals with a tiny ball.  ", "Score goals with a tiny ball"],
    ["Donald Duck...", "Donald Duck"],
    [" H0H  0H0.", "H0H 0H0"],
  ])
    assert.equal(taleOption(raw), shown);
  const { r, go, answer, messages } = setup();
  go("writing");
  const truth = tt.find((q) => q.prompt === r.data.prompt)!.answer;
  answer(0, "  custard   pies. ");
  answer(1, "Custard pies");
  answer(2, truth + ".");
  go("voting");
  assert.equal(r.data.options.length, 4);
  assert.equal(r.prompts.get(0), "Custard pies");
  assert.equal(r.prompts.get(1), "Custard pies");
  assert(!r.prompts.has(2));
  for (const log of messages) {
    const options = log.at(-1).data.options;
    assert.deepEqual(options, r.data.options);
    for (const text of options) assert.equal(text, taleOption(text));
    assert(options.includes(taleOption(truth)));
  }
});

test("shuffled exhibits retain each artist's title and eligibility", () => {
  const orders = new Set();
  for (let i = 0; i < 20; i++) {
    const { r, go } = setup();
    go("drawing");
    const titles = r.prompts,
      order = [];
    while (r.phase !== "hush") {
      r.next();
      if (r.phase === "drawing-guess") {
        const a = r.data.artist;
        order.push(a);
        assert(!r.can(r.players[a]));
        assert(r.data.options.includes(titles.get(a)));
      }
    }
    orders.add(order.join());
    assert.deepEqual(order.sort(), [0, 1, 2]);
  }
  assert(orders.size > 1);
});

test("typing the truth stays private and permits a new lie", () => {
  const { r, go, messages, answer } = setup();
  go("writing");
  const q = tt.find((x) => x.prompt === r.data.prompt)!;
  const before = messages.map((a) => a.length);
  for (const v of [q.answer, ...q.alsoAccept]) {
    answer(0, " " + v.toUpperCase() + ".");
    assert(r.can(r.players[0]));
    assert.equal(
      messages[1].at(-1).retry,
      "Too close to the truth. Invent something else.",
    );
    for (const i of [0, 2, 3]) assert.equal(messages[i].length, before[i]);
  }
  answer(0, "An orange nose");
  assert.equal(r.answers.get(0), "An orange nose");
});
test("phone reveals, scores and clues wait for the TV to paint", () => {
  const { r, messages } = setup();
  while (r.steps.length) {
    r.next();
    if (!messages[0].at(-1).needsAck) continue;
    const ack = { type: "presented", serial: r.serial };
    r.action(r.players[0], ack);
    for (const log of messages.slice(1)) {
      const m = log.at(-1);
      assert(m.waiting);
      assert.deepEqual(m.data, {});
      assert(m.players.every((x: any) => x.score === undefined));
      assert.equal(m.clues.length, 0);
    }
    r.action(r.tv, ack);
    assert(messages.slice(1).every((log) => !log.at(-1).waiting));
  }
});
