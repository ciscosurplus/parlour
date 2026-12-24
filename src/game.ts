import { randomBytes, randomInt } from "node:crypto";
import type { WebSocket } from "ws";
import { tt, dr, nu, line, jokes } from "./data.ts";
import { suspects, shuffle, clue, numberScore, verdict } from "./rules.ts";
export const token = () => randomBytes(24).toString("hex");
export const choose = (players: number[]) => players[randomInt(players.length)];
export class Seat {
  token = token();
  ws?: WebSocket;
  gone = 0;
  removed = false;
  score = 0;
  base = 0;
  breakdown: number[] = [];
  name = "";
  id = -1;
}
type Step = {
  phase: string;
  seconds: number;
  lines: string[];
  enter?: () => void;
};
type Stroke = number[][];
// Only change the initial letter. Internal capitals can be meaningful.
export function taleOption(s: string) {
  return s
    .trim()
    .replace(/[.\s]+$/u, "")
    .replace(/\s+/gu, " ")
    .replace(
      /^([^\p{L}\p{N}]*)(\p{L})/u,
      (_, prefix, letter) => prefix + letter.toUpperCase(),
    );
}
const normal = (s: string) => taleOption(s).toLowerCase();
export class Room {
  code = "";
  active = Date.now();
  tv = new Seat();
  players: Seat[] = [];
  get live() {
    return this.players.filter((p) => p.ws && !p.removed);
  }
  get leader() {
    return this.live[0];
  }
  thief = -1;
  phase = "lobby";
  round = 0;
  serial = 0;
  full = false;
  steps: Step[] = [];
  end = 0;
  earliest = 0;
  started = Date.now();
  warned = 0;
  lobbyIndex = 0;

  paused = 0;
  tvAway = false;
  presented = false;
  truthful: string[] = [];
  setPaused(value: boolean, now = Date.now()) {
    if (value === !!this.paused) return;
    if (value) this.paused = now;
    else {
      this.started += now - this.paused;
      this.end += now - this.paused;
      this.earliest += now - this.paused;
      this.paused = 0;
    }
  }
  checkTV(now = Date.now()) {
    if (this.tvAway && this.tv.ws) {
      this.tvAway = false;
      this.setPaused(false, now);
    } else if (
      this.end &&
      !this.tv.ws &&
      this.tv.gone &&
      !this.paused &&
      now - this.tv.gone >= 5000
    ) {
      this.tvAway = true;
      this.setPaused(true, now);
      this.broadcast();
    }
  }
  lines = ["welcome"];
  data: Record<string, any> = {};
  result: Record<string, any> = {};
  answers = new Map<number, string | number>();
  art = new Map<number, Stroke>();
  prompts = new Map<number, string>();
  future = new Set<string>();
  clues: string[] = [];
  clueIds: string[] = [];
  peeked = new Set<number>();
  possible: number[] = [];
  suspicions: Record<number, number> = {};
  deck<T extends { id: string }>(bank: T[], count: number) {
    let a = shuffle(bank.filter((q) => !this.future.has(q.id)));
    if (a.length < count) {
      bank.forEach((q) => this.future.delete(q.id));
      a.push(...shuffle(bank.filter((q) => !a.includes(q))));
    }
    return a.slice(0, count);
  }
  start(full: boolean) {
    this.players = this.players.filter((p) => !p.removed);
    this.full = full;
    this.warned = 0;
    this.possible = this.players.map((p) => p.id);
    this.thief = choose(this.live.map((p) => p.id));
    this.clues = [];
    this.clueIds = [];
    this.peeked.clear();
    this.suspicions = {};
    this.round = 0;
    this.result = {};
    this.players.forEach((p) => {
      p.score = p.base = 0;
      p.breakdown = [];
    });
    const add = (
      phase: string,
      seconds: number,
      lines: string[],
      enter?: () => void,
    ) => this.steps.push({ phase, seconds, lines, enter });
    const intro = (n: number, id: string) =>
      add("round-intro", 7, [id + "-intro"], () => {
        this.round = n;
        this.players.forEach((p) => (p.base = p.score));
      });
    const hush = (n: number) => {
      add("hush", 22, ["hush-" + n]);
      add("spoiled", 6, ["spoiled-" + n], () => {
        this.suspicions = {};
        for (const [id, v] of this.answers)
          if (id !== this.thief)
            this.suspicions[+v] = (this.suspicions[+v] || 0) + 1;
        const hit = this.players.find(
          (p) => p.id === this.answers.get(this.thief),
        );
        if (hit) {
          const loss = (hit.score - hit.base) / 2;
          hit.score -= loss;
          this.data = { hit: hit.id, loss };
        } else this.lines = [];
      });
      add("clue", 8, ["clue-intro-" + n], () => {
        const { id, left } = clue(this.possible, this.thief, this.clueIds);
        this.clueIds.push(id);
        this.possible = left;
        this.lines.push(id);
        this.clues.push(line(id).text);
      });
      add("scores", 8, ["scores-" + n], () => {
        for (const p of this.players) p.breakdown.push(p.score - p.base);
      });
      if (n < 3)
        add("joke", 1, [], () => {
          const [j] = this.deck(jokes, 1);
          this.future.add(j.id);
          this.lines = [j.id];
        });
    };
    add("story", 12, ["story-1", "story-2", "story-3"]);
    add("secret", 16, ["secret"]);
    intro(1, "tales");
    for (const q of this.deck(tt, full ? 4 : 2)) {
      const { prompt } = q;
      const answer = taleOption(q.answer);
      let finalVotes = new Map<number, number>();
      let lies = new Map<number, string>(),
        options: string[] = [];
      add("question", 6, [q.id], () => {
        this.future.add(q.id);
        this.data = { prompt };
      });
      add("writing", 45, ["write-now"], () => {
        this.truthful = [q.answer, ...q.alsoAccept].map(normal);
        this.data = { prompt };
      });
      add("voting", 30, ["vote-now"], () => {
        const acceptable = [answer, ...q.alsoAccept].map(normal);
        const choices = new Map([[normal(answer), answer]]);
        for (const [id, s] of this.answers) {
          const key = normal(String(s));
          if (key && !acceptable.includes(key)) {
            if (!choices.has(key)) choices.set(key, taleOption(String(s)));
            lies.set(id, choices.get(key)!);
          }
        }
        for (const s of shuffle(q.decoys))
          if (choices.size < 4 && !choices.has(normal(s)))
            choices.set(normal(s), taleOption(s));
        options = shuffle([...choices.values()]);
        this.prompts = lies;
        this.data = { prompt, options };
      });
      // Build the reveal order only once the votes have closed.
      add("lie-reveal", 6, [], () => {
        finalVotes = new Map([...this.answers].map(([id, v]) => [id, +v]));
        const details = options
          .filter((s) => s !== answer)
          .map((lie) => ({
            lie,
            prompt,
            authors: [...lies].filter(([, s]) => s === lie).map(([id]) => id),
            fooled: [...finalVotes]
              .filter(([, v]) => options[v] === lie)
              .map(([id]) => id),
          }));
        const missed = details.filter((x) => !x.fooled.length);
        const hits = details
          .filter((x) => x.fooled.length)
          .sort((a, b) => a.fooled.length - b.fooled.length);
        const cards: Step[] = hits.map((row) => ({
          phase: "lie-reveal",
          seconds: 6,
          lines: [],
          enter: () => {
            this.data = row;
          },
        }));
        if (missed.length)
          cards.unshift({
            phase: "missed-lies",
            seconds: 4,
            lines: [],
            enter: () => {
              this.data = { missed };
            },
          });
        const first = cards.shift()!;
        this.phase = first.phase;
        first.enter!();
        this.steps.unshift(...cards);
      });
      add("truth-intro", 1, ["truth"], () => {
        this.data = { prompt };
      });
      add("truth-reveal", 6, [], () => {
        let right = 0;
        for (const [id, i] of finalVotes) {
          if (options[+i] === answer) {
            this.award(id, 1000);
            right++;
          } else
            for (const [author, s] of lies)
              if (s === options[+i]) this.award(author, 500);
        }
        this.data = { prompt, answer, right };
      });
    }
    hush(1);
    intro(2, "draw");
    const drawings = this.deck(dr, this.players.length);
    add("drawing", 75, ["draw-now"], () => {
      this.art.clear();
      this.players.forEach(({ id }, i) => {
        this.prompts.set(id, drawings[i].title);
        this.future.add(drawings[i].id);
      });
    });

    const gallery = shuffle(
      this.players.map((p, i) => ({ artist: p.id, drawing: drawings[i] })),
    );
    for (const [i, { artist, drawing }] of gallery.entries()) {
      const { title, decoys } = drawing,
        options = shuffle([title, ...decoys]);
      const narrated = i === 0 || i === drawings.length - 1;
      if (narrated) add("guess-intro", 1, ["guess-drawing"]);
      add("drawing-guess", 18, [], () => {
        this.data = {
          exhibit: i + 1,
          artist,
          options,
          art: this.art.get(artist),
        };
      });
      add("drawing-reveal", 6, narrated ? ["truth"] : [], () => {
        let right = 0;
        const correct: number[] = [];
        for (const [id, v] of this.answers)
          if (options[+v] === title) {
            this.award(id, 500);
            this.award(artist, 250);
            correct.push(id);
            right++;
          }
        this.data = {
          exhibit: i + 1,
          options,
          artist,
          art: this.art.get(artist),
          answer: title,
          correct,
          right,
        };
      });
    }
    hush(2);
    intro(3, "numbers");
    for (const q of this.deck(nu, full ? 5 : 2)) {
      const { question: prompt, min, max, unit, step, answer, reveal } = q;
      add("number-reading", 1, [q.id], () => {
        this.future.add(q.id);
        this.data = { prompt, unit };
      });
      add("number-question", 35, [], () => {
        this.data = { prompt, min, max, unit, step };
      });
      add("number-reveal", 6, [], () => {
        const guesses = [...this.answers.values()].map(Number);
        for (const [id, v] of this.answers)
          this.award(id, numberScore(+v, guesses, answer));

        this.data = {
          prompt,
          answer,
          unit,
          reveal,
          min,
          max,
          step,
          guesses: Object.fromEntries(this.answers),
        };
      });
    }
    hush(3);
    add("accusation", 35, ["accuse"]);
    add("drumroll", 6, ["accuse-locked", "drumroll"], () => {
      let right = 0,
        total = 0;
      for (const p of this.players)
        if (
          p.id !== this.thief &&
          !p.removed &&
          (p.ws || this.answers.has(p.id))
        ) {
          total++;
          if (this.answers.get(p.id) === this.thief) {
            right++;
            p.score += 1500;
          }
        }
      const t = this.players.find((p) => p.id === this.thief)!;
      const absent = t.removed || (!t.ws && Date.now() - t.gone > 60000);
      const { caught, bonus } = verdict(right, total);
      if (!absent) t.score += bonus;
      this.result = {
        thief: this.thief,
        right,
        total,
        caught: absent || caught,
        absent,
      };
    });
    add("thief-reveal", 12, [], () => {
      for (const p of this.players)
        p.breakdown.push(p.score - p.breakdown.reduce((a, b) => a + b, 0));
      this.data = this.result;
      this.lines = [
        "thief-" + this.slug(this.thief),
        this.result.caught ? "caught" : "escaped",
      ];
    });
    add("podium", 0, [], () => {
      const best = Math.max(
        ...this.players.filter((p) => !p.removed).map((p) => p.score),
      );
      const winners = this.players
        .filter((p) => !p.removed && p.score === best)
        .map((p) => p.id);
      this.data = { ...this.result, winners };
      this.lines = [
        winners.length === 1 ? "winner-" + this.slug(winners[0]) : "winner-tie",
        "again",
      ];
    });
    this.next();
  }
  slug(id: number) {
    return suspects[id][0];
  }
  award(id: number, n: number) {
    this.players.find((p) => p.id === id)!.score += n;
  }
  next() {
    const step = this.steps.shift();
    if (!step) return;
    this.serial++;
    this.phase = step.phase;
    this.presented = false;
    this.lines = step.lines;
    this.data = {};
    this.prompts = new Map();
    step.enter?.();
    this.answers.clear();
    const now = Date.now();
    this.started = now;
    this.earliest =
      now +
      this.lines.reduce((n, id) => n + line(id).ms + 850, 0) +
      (this.phase === "joke" ? 1400 : 0);
    this.end = step.seconds
      ? Math.max(
          now + (this.phase === "missed-lies" ? 4 : step.seconds) * 1000,
          this.earliest,
        )
      : 0;
    this.broadcast();
  }
  can(p: Seat) {
    return (
      p !== this.tv &&
      !this.answers.has(p.id) &&
      p.id !== this.data.artist &&
      [
        "writing",
        "voting",
        "drawing",
        "drawing-guess",
        "number-question",
        "hush",
        "accusation",
      ].includes(this.phase)
    );
  }
  tick(now = Date.now()) {
    if (
      !this.paused &&
      this.end - now <= 10000 &&
      this.end - now > 9000 &&
      this.round > this.warned &&
      this.phase !== "accusation" &&
      this.live.some((p) => this.can(p))
    ) {
      this.warned = this.round;
      this.earliest = Math.max(
        this.earliest,
        now + line("ten-seconds").ms + 850,
      );
      this.send(this.tv, true);
    }
    if (
      this.phase === "lobby" &&
      now - this.started >= 25000 &&
      this.lobbyIndex < 3
    ) {
      this.started = now;
      this.lines = ["lobby-" + ++this.lobbyIndex];
      this.serial++;
      this.broadcast();
    }
    if (
      !this.paused &&
      this.end &&
      (now >= this.end ||
        (now >= this.earliest &&
          this.answers.size &&
          this.live.every((p) => !this.can(p))))
    )
      this.next();
  }
  action(p: Seat, m: any) {
    if (m.serial !== this.serial) return;
    if (
      m.type === "peek" &&
      p !== this.tv &&
      this.phase === "secret" &&
      !this.paused
    ) {
      this.peeked.add(p.id);
      this.send(this.tv);
      return;
    }
    if (p === this.tv) {
      if (m.type === "presented" && !this.presented && !this.paused) {
        this.presented = true;
        for (const seat of this.live) this.send(seat);
      }
      return;
    }
    if (p === this.leader) {
      if (
        m.type === "start" &&
        ["lobby", "podium"].includes(this.phase) &&
        this.live.length >= 3
      )
        return this.start(m.full === true);
      if (m.type === "again" && this.phase === "podium") {
        this.players = this.players.filter((p) => !p.removed);
        this.phase = "lobby";
        this.art.clear();
        this.result = {};
        this.thief = -1;
        this.serial++;
        this.lobbyIndex = 0;
        this.started = Date.now();
        this.lines = ["welcome"];
        this.round = 0;
        this.data = {};
        this.clues = [];
        this.clueIds = [];
        this.peeked.clear();
        this.suspicions = {};
        this.players.forEach((p) => (p.score = 0));
        return this.broadcast();
      }
      if (m.type === "remove") {
        const victim = this.players.find(
          (v) => v.id === m.id && v !== p && !v.removed,
        );
        if (victim) {
          victim.removed = true;
          victim.ws?.close(4001);
          victim.ws = undefined;
          victim.token = "";
          if (this.phase === "lobby")
            this.players = this.players.filter((v) => v !== victim);
          this.broadcast();
        }
        return;
      }
      if (this.end && m.type === "pause") {
        if (this.tvAway) return;
        this.setPaused(!this.paused);
        return this.broadcast();
      }
      if (this.end && !this.paused && m.type === "skip") return this.next();
    }
    if (this.paused || !this.can(p) || Date.now() >= this.end) return;
    const v = m.value,
      d = this.data;
    if (this.phase === "drawing" && m.type === "ink") {
      if (
        Array.isArray(v) &&
        v.length <= 300 &&
        v.every(
          (a) =>
            Array.isArray(a) &&
            a.length >= 3 &&
            a.length % 2 === 1 &&
            a[0] >= 0 &&
            a[0] < 5 &&
            a.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000),
        ) &&
        v.reduce((n, a) => n + a.length, 0) <= 8000
      )
        this.art.set(p.id, v);
      return;
    }
    if (m.type !== "answer") return;
    switch (this.phase) {
      case "writing":
        if (typeof v !== "string" || !v.trim() || v.length > 60) return;
        if (this.truthful.includes(normal(v))) {
          p.ws?.send(
            JSON.stringify({
              serial: this.serial,
              retry: "Too close to the truth. Invent something else.",
            }),
          );
          return;
        }
        break;
      case "number-question":
        if (
          !Number.isFinite(v) ||
          v < d.min ||
          v > d.max ||
          Math.abs((v - d.min) / d.step - Math.round((v - d.min) / d.step)) >
            1e-6
        )
          return;
        break;
      case "voting":
      case "drawing-guess":
        if (
          !Number.isInteger(v) ||
          !d.options[v] ||
          d.options[v] === this.prompts.get(p.id)
        )
          return;
        break;
      case "drawing":
        if (v !== true) return;
        break;
      default:
        if (!this.players.some((x) => x.id === v && v !== p.id)) return;
    }
    this.answers.set(p.id, v);
    this.send(p);
    this.send(this.tv);
    this.tick();
  }
  send(p: Seat, warning = false) {
    if (!p.ws || p.ws.readyState !== 1) return;
    if (p.ws.bufferedAmount > 256000) return p.ws.terminate();
    const tv = p === this.tv;
    const reveal =
      this.phase.endsWith("-reveal") ||
      ["clue", "scores", "spoiled", "podium", "missed-lies"].includes(
        this.phase,
      );
    const waiting = reveal && !this.presented && !tv;
    const data = this.paused || waiting ? {} : { ...this.data };
    if (this.phase === "drawing-guess") delete data.artist;

    p.ws.send(
      JSON.stringify({
        code: this.code,
        token: p.token,
        me: p.id,
        leader: this.leader?.id,
        phase: this.phase,
        serial: this.serial,
        round: this.round,
        full: this.full,
        paused: !!this.paused,
        tvAway: this.tvAway,
        waiting,
        needsAck: tv && reveal && !this.presented,
        remaining: this.end
          ? Math.max(0, this.end - (this.paused || Date.now()))
          : 0,
        players: this.players.map((x) => ({
          id: x.id,
          name: x.name,
          delta:
            !waiting && this.phase === "scores" ? x.score - x.base : undefined,
          online: !!x.ws,
          removed: x.removed,
          score: waiting || this.phase === "drumroll" ? undefined : x.score,
        })),
        data,
        lines: waiting
          ? []
          : this.paused
            ? [line("paused")]
            : this.lines.map(line).map((l) => (tv ? l : { text: l.text })),
        elapsed: this.paused ? 0 : Math.max(0, Date.now() - this.started),
        warning: warning ? line("ten-seconds") : undefined,
        clues: waiting ? [] : this.clues,
        revealAt:
          this.phase === "clue" ? line(this.lines[0]).ms + 350 : undefined,
        breakdown:
          this.phase === "podium" && !tv && !waiting ? p.breakdown : undefined,
        suspicions: waiting ? {} : this.suspicions,
        possible: !waiting && this.clues.length ? this.possible : undefined,
        ready: tv
          ? this.phase === "secret"
            ? [...this.peeked]
            : [...this.answers.keys()]
          : undefined,
        count: tv ? this.answers.size : undefined,
        can: this.can(p),
        own: this.prompts.get(p.id),
        ink: this.phase === "drawing" ? this.art.get(p.id) : undefined,
        role:
          !tv && ["secret", "hush"].includes(this.phase)
            ? p.id === this.thief
            : undefined,
      }),
    );
  }
  broadcast() {
    for (const p of [this.tv, ...this.live]) this.send(p);
  }
}
