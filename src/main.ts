import QRCode from "qrcode";
import { suspects } from "./rules.ts";
import { cancelVoice, fx, unlock, speak } from "./music.ts";
import { pad } from "./pad.ts";
import "./style.css";
const tv = location.pathname === "/tv",
  key = tv ? "stage" : "seat",
  main = document.querySelector("main")!,
  missing = new Set<string>();
document.body.className = tv ? "tv" : "phone";
let ws: WebSocket,
  state: any,
  code = location.pathname.split("/")[2]?.toUpperCase() || "",
  name = "",
  deadline = 0,
  last = "",
  previous = 0,
  ten = false,
  opened = false;
type Player = {
  name: string;
  id: number;
  online: boolean;
  score: number;
  removed: boolean;
};
const players = (): Player[] => state.players;
const who = (id: number) =>
  players().find((p) => p.id === id)?.name + " · " + suspects[id][1];
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text = "",
  parent: HTMLElement = main,
) {
  const node = document.createElement(tag);
  node.textContent = text;
  parent.append(node);
  return node;
}
function button(text: string, fn: () => void, parent: HTMLElement = main) {
  const b = el("button", text, parent);
  b.onclick = fn;
  return b;
}
function picture(path: string, parent: HTMLElement) {
  const fallback = () => {
    if (path.startsWith("suspects/")) {
      const badge = el("b", path.split("/")[1][0].toUpperCase(), parent);
      badge.className = "badge";
      parent.prepend(badge);
    }
  };
  if (missing.has(path)) return fallback();
  const img = el("img", "", parent);
  img.alt = "";
  img.onerror = () => {
    missing.add(path);
    img.remove();
    fallback();
  };
  img.src = "/art/" + path + ".webp";
}
function traits(id: number) {
  return (
    ["Hat", "Spectacles", "Red", "Animal"]
      .filter((_, i) => suspects[id][2][i] === "1")
      .join(" · ") || "None of the four"
  );
}
function card(id: number, label: string, parent: HTMLElement, fn?: () => void) {
  const row = fn ? button("", fn, parent) : el("article", "", parent);
  picture("suspects/" + suspects[id][0] + "-thumb", row);
  el("strong", label, row);
  el("small", traits(id), row);
}
function send(type: string, more = {}) {
  if (ws?.readyState === 1)
    ws.send(JSON.stringify({ type, serial: state?.serial, ...more }));
}
function answer(value: unknown) {
  send("answer", { value });
}
function form(
  label: string,
  submit: (val: string) => void,
  value = "",
  max = 60,
) {
  const f = el("form"),
    input = el("input", "", f);
  input.required = true;
  input.maxLength = max;
  input.placeholder = label;
  input.ariaLabel = label;
  input.value = value;
  el("button", "Send", f);
  f.onsubmit = (e) => {
    e.preventDefault();
    if (input.value.trim()) submit(input.value.trim());
  };
  return input;
}
function join(error = "") {
  main.replaceChildren();
  el("h1", "The Great Pudding Heist");
  if (error) el("p", error);
  const input = form(
    "Nickname",
    (v) => {
      name = v;
      code = room.value.toUpperCase();
      send("check", { code });
    },
    name,
    18,
  );
  const room = document.createElement("input");
  room.placeholder = "Room code";
  room.ariaLabel = "Room code";
  room.value = code;
  room.maxLength = 4;
  room.required = true;
  room.pattern = "[A-Za-z]{4}";
  input.before(room);
}
function connect() {
  ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/socket",
  );
  ws.onopen = () => {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    if (saved && (!code || saved.code === code)) send("resume", saved);
    else if (tv) send("create");
    else join();
  };
  ws.onmessage = (e) => {
    const v = JSON.parse(e.data);
    if (v.error) {
      if (v.error.includes("expired") || v.error.includes("not found"))
        localStorage.removeItem(key);
      if (tv) {
        main.replaceChildren();
        el("p", v.error);
        button("Try again", () => send("create"));
      } else join(v.error);
      return;
    }
    if (v.taken) {
      main.replaceChildren();
      el("h1", "Pick a suspect");
      const grid = el("div");
      suspects.forEach((s, id) => {
        if (!v.taken.includes(id))
          card(id, s[1], grid, () => send("join", { code, name, id }));
      });
      if (v.taken.length === 8) el("p", "The hall is full.");
      button("Back", () => join());
      return;
    }
    localStorage.setItem(key, JSON.stringify({ code: v.code, token: v.token }));
    const same =
      state &&
      state.serial === v.serial &&
      state.paused === v.paused &&
      state.can === v.can &&
      state.leader === v.leader;
    if (tv && same && state.count < v.count) fx("tap");
    // Keep the current film and live punchline mounted through seat changes.
    if (
      tv &&
      ["story", "joke"].includes(v.phase) &&
      state?.serial === v.serial &&
      state.paused === v.paused
    )
      return;
    state = v;
    deadline = Date.now() + v.remaining;
    if (
      same &&
      !tv &&
      v.can &&
      ["writing", "drawing", "number-question"].includes(v.phase)
    )
      return;
    render();
  };
  ws.onclose = (e) => {
    if (tv) cancelVoice();
    state = null;
    last = "";
    main.replaceChildren();
    if (e.code === 4001 || e.code === 4002) {
      if (e.code === 4001) localStorage.removeItem(key);
      el(
        "p",
        e.code === 4002
          ? "This seat is open elsewhere."
          : "Your visit has ended.",
      );
      button("Return", () => location.assign(tv ? "/tv" : "/"));
      return;
    }
    el("h1", "Reconnecting…");
    setTimeout(connect, 1200);
  };
}
const titles: Record<string, string> = {
  lobby: "The Great Pudding Heist",
  story: "Mistletoe Hall",
  secret: "Your secret",
  question: "Tall Tales",
  writing: "Invent an answer",
  voting: "Find the truth",
  "lie-reveal": "A tall tale",
  "truth-intro": "And the truth…",
  "guess-intro": "Name the picture",
  "number-reading": "Wild Guess",
  joke: "A Christmas cracker",
  "truth-reveal": "The truth",
  drawing: "Sketchy Evidence",
  "drawing-guess": "Pick the title",
  "drawing-reveal": "The masterpiece",
  "number-question": "Wild Guess",
  "number-reveal": "The answer",
  hush: "The Hush",
  spoiled: "Suspicion board",
  clue: "The evidence",
  scores: "Scores",
  accusation: "The Accusation",
  drumroll: "The thief was…",
  podium: "Prize-giving",
  paused: "Tea break",
};
const rounds = ["", "Tall Tales", "Sketchy Evidence", "Wild Guess"];
function render() {
  const {
    me,
    leader,
    paused,
    serial,
    round,
    data: d,
    lines,
    can,
    role,
    clues,
    suspicions,
  } = state;
  const phase = paused ? "paused" : state.phase;
  const fresh = last !== serial + phase;
  if (fresh) {
    last = serial + phase;
    ten = false;
    window.scrollTo(0, 0);
  }
  main.replaceChildren();
  main.dataset.phase = phase;
  main.dataset.serial = String(serial);
  const header = el(
    "header",
    round ? "Round " + round + " · " + rounds[round] : "Parlour",
  );
  if (
    state.remaining &&
    !paused &&
    !["number-reading", "joke", "truth-intro", "guess-intro"].includes(phase)
  )
    el("time", "", header);
  if (tv) {
    if (previous < players().length) fx("join");
    previous = players().length;
    const scene =
      (
        {
          lobby: "hall",
          story: "hall",
          secret: "hall",
          hush: "hush",
          clue: "hush",
          accusation: "accusation",
          "thief-reveal": d.caught ? "caught" : "escaped",
        } as Record<string, string>
      )[phase] || ["title", "library", "studio", "pantry"][round];
    picture("scenes/" + scene, main);
    picture("figgis", main);
    if (fresh) {
      fx(
        phase === "thief-reveal"
          ? d.caught
            ? "caught"
            : "escaped"
          : phase.endsWith("reveal")
            ? "reveal"
            : phase,
      );
      if (phase === "story") {
        main.replaceChildren();
        const film = el("section");
        film.className = "opening-film";
        film.dataset.shot = "2";
        for (let i = 0; i < 3; i++) el("div", "", film);
        const cast = el("section");
        cast.hidden = true;
        el("h1", "The suspects", cast);
        const grid = el("div", "", cast);
        for (const p of players()) card(p.id, who(p.id), grid);
        void speak(phase, lines, state.elapsed, (n) => {
          film.hidden = !n;
          cast.hidden = !!n;
          film.dataset.shot = String(n);
        });
        return;
      }
      void speak(phase, lines, state.elapsed);
    }
  }

  el("h1", titles[phase] || rounds[round]);
  const grid = () => el("div");
  function board(score = false) {
    const list = grid();
    for (const p of [...players()]
      .filter((x) => !x.removed)
      .sort((a, b) => (score ? b.score - a.score : 0)))
      card(
        p.id,
        who(p.id) + (score ? " · " + p.score : !p.online ? " · Away" : ""),
        list,
      );
  }
  if (phase === "lobby") {
    if (tv) {
      const url = location.origin + "/j/" + state.code;
      el("h2", state.code + " · " + location.host);
      const qr = el("canvas");
      qr.className = "qr";
      void QRCode.toCanvas(qr, url, { width: 240 });
    }
    board();
    if (me === leader) {
      const enough = players().filter((p) => p.online).length >= 3;
      for (const full of [false, true])
        button(full ? "Full" : "Short", () =>
          send("start", { full }),
        ).disabled = !enough;
      if (!enough) el("p", "At least three guests, please.");
    } else el("p", "Waiting for the leader to start.");
  }
  if (phase === "joke") {
    if (tv) {
      const cracker = el("section");
      cracker.className = "cracker";
      el("span", "", cracker);
      el("span", "", cracker);
      el("h2", lines[0].text);
      el("h2").id = "punchline";
    } else el("p", "Listen to Mr Figgis.");
  }
  if (d.prompt) el("h2", d.prompt);
  if (phase === "lie-reveal") {
    const names = (ids: number[]) =>
      ids.map((id) => players().find((x) => x.id === id)!.name).join(", ");
    el("h2", d.lie);
    el(
      "p",
      d.authors.length ? "Written by " + names(d.authors) : "A house decoy",
    );
    el(
      "p",
      d.fooled.length ? "Fooled " + names(d.fooled) : "Nobody fell for it.",
    );
  }
  if (tv && phase === "round-intro")
    el(
      "h2",
      rounds[round] === titles[phase]
        ? rounds[round]
        : [
            "",
            "Find the truth · 1,000 points",
            "Guess the title · 500 points",
            "Closest answer · 1,000 points",
          ][round],
    );
  if (!tv && phase === "story") el("p", "Watch the story on the TV.");
  if (!tv && phase === "round-intro")
    el("p", lines.map((l: any) => l.text).join(" "));
  if (phase === "secret") {
    if (tv) el("h2", "Check your envelopes in private.");
    else {
      const sealed = "Hold to open";
      const b = button(sealed, () => {});
      b.className = "envelope";
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        b.textContent = role ? "You took the pudding" : "You are innocent";
      };
      b.onlostpointercapture =
        b.onpointercancel =
        b.onpointerup =
          () => {
            b.textContent = sealed;
          };
      b.oncontextmenu = (e) => e.preventDefault();
    }
  }
  if (phase === "drawing-guess" || phase === "drawing-reveal") {
    el("p", who(d.artist));
    if (d.art?.length) main.append(pad(d.art));
    else el("p", "A blank canvas. Take a guess.");
  }
  if (d.options) {
    const list = grid();
    d.options.forEach((s: string, i: number) => {
      if (can && s !== state.own) button(s, () => answer(i), list);
      else if (tv) el("article", s, list);
    });
  }
  if (d.answer !== undefined) {
    el("h2", String(d.answer) + " " + (d.unit || ""));
    el("p", d.reveal ?? d.right + " correct");
    if (d.guesses)
      el(
        "p",
        Object.entries(d.guesses)
          .map(
            ([id, n]) =>
              players().find((p) => p.id === +id)!.name + " guessed " + n,
          )
          .join(" · "),
      );
  }
  if (can && !paused) {
    if (phase === "writing") form("Your invention", answer);
    if (phase === "number-question") {
      el("p", d.min + " – " + d.max + " " + d.unit);
      const input = form("Your guess", (v) => answer(Number(v)));
      input.type = "number";
      input.inputMode = "decimal";
      input.min = d.min;
      input.max = d.max;
      input.step = d.step;
    }
    if (phase === "drawing") {
      el("h2", state.own);
      main.append(pad(state.ink, (v) => send("ink", { value: v })));
      button("Done", () => answer(true));
    }
    if (phase === "hush" || phase === "accusation") {
      el(
        "p",
        phase === "accusation"
          ? "Who stole the pudding?"
          : role
            ? "Whose score shall we spoil?"
            : "Who do you suspect?",
      );
      const list = grid();
      for (const p of players())
        if (p.id !== me) card(p.id, who(p.id), list, () => answer(p.id));
    }
  }
  if (phase === "spoiled" || phase === "accusation" || phase === "clue") {
    if (phase === "spoiled")
      el(
        "h2",
        d.hit === undefined
          ? "No points spoiled."
          : who(d.hit) + " lost " + d.loss,
      );
    if (phase !== "clue")
      el(
        "p",
        players()
          .map((p) => p.name + " " + (suspicions[p.id] || 0))
          .join(" · "),
      );
    if (phase !== "spoiled") for (const c of clues) el("p", c);
    if (tv && phase !== "spoiled") board();
  }
  if (phase === "scores" || phase === "podium") board(true);
  if (phase === "thief-reveal") {
    el("h2", who(d.thief) + (d.caught ? " was caught!" : " escaped!"));
    picture("suspects/" + suspects[d.thief][0], el("section"));
    el(
      "p",
      d.absent
        ? "The thief fled the hall."
        : d.right + " of " + d.total + " innocents were right.",
    );
  }
  if (phase === "podium") {
    el("h2", d.winners.map(who).join(" & "));
    if (me === leader) button("Play again", () => send("again"));
  }
  if (
    !paused &&
    [
      "writing",
      "voting",
      "drawing",
      "drawing-guess",
      "number-question",
      "hush",
      "accusation",
    ].includes(phase)
  ) {
    if (tv) el("p", state.count + " received · Answer on your phones");
    else if (!can) el("p", "Look up at the TV.");
  }
  if (me === leader) {
    const tools = el("details");
    el("summary", "Leader controls", tools);
    if (state.remaining || paused) {
      button(paused ? "Resume" : "Pause", () => send("pause"), tools);
      if (!paused) button("Skip", () => send("skip"), tools);
    }
    for (const p of players())
      if (p.id !== me && !p.removed)
        button(
          "Remove " + p.name,
          () => {
            if (confirm("Remove " + p.name + "?")) send("remove", { id: p.id });
          },
          tools,
        );
  }
  tick();
}
function tick() {
  const time = document.querySelector("time");
  if (!time) return;
  const n = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  time.textContent = n + "s";
  if (tv && !ten && state.warning) {
    ten = true;
    fx("ten");
    void speak(state.phase, [state.warning]);
  }
}
setInterval(tick, 200);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    const b = document.querySelector(".envelope");
    if (b) b.textContent = "Hold to open";
  } else if (tv && opened)
    void navigator.wakeLock?.request("screen").catch(() => {});
});
if (tv) {
  const filmStyle = el("link", "", document.head);
  filmStyle.rel = "stylesheet";
  filmStyle.href = "/film/story.css";
  picture("scenes/title", main);
  el("h1", "The Great Pudding Heist");
  button("Open the doors", () => {
    if (opened) return;
    opened = true;
    unlock();
    fx("tap");
    void document.documentElement.requestFullscreen?.().catch(() => {});
    void navigator.wakeLock?.request("screen").catch(() => {});
    connect();
  });
} else connect();
