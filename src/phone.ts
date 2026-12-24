import {
  main,
  clueBadge,
  nickname,
  tag,
  box,
  badge,
  image,
  button,
  role,
  traits,
  points,
  formatGuess,
  rank,
  sorted,
  letter,
  rounds,
  type Send,
  type Guest,
} from "./ui.ts";
import { pad } from "./pad.ts";
import { suspects } from "./rules.ts";
const paper = "paper-card paper-card--framed panel";
function heading(p: HTMLElement, t: string) {
  return tag(p, "h1", "phone-heading", t);
}
function lead(p: HTMLElement, t: string, dark = false) {
  tag(p, "p", "phone-lead" + (dark ? " phone-lead--dark" : ""), t);
}
function dots(p: HTMLElement) {
  const d = box(p, "brass-dots");
  for (let i = 0; i < 3; i++) tag(d, "span");
}
function header(t: string, sub = "", portrait?: number) {
  const h = tag(main, "header", "phone-header"),
    who = box(h, "phone-header__who");
  if (portrait !== undefined) image(who, portrait, "phone-header__thumb");
  const info = box(who, "identity");
  const label = box(info, "phone-header__title");
  if (portrait !== undefined || sub === "Guest pass") nickname(label, t);
  else label.textContent = t;
  if (sub) box(info, "phone-header__sub", sub);
  return h;
}
function footer() {
  return tag(main, "footer", "phone-footer");
}
function screen(id: string) {
  main.replaceChildren();
  main.dataset.phase = id;
  window.scrollTo(0, 0);
}
function field(p: HTMLElement, title: string, max: number, value: string) {
  const l = tag(p, "label", "field");
  box(l, "field__label", title);
  const input = tag(l, "input", "field__input");
  input.placeholder = title;
  input.ariaLabel = title;
  input.maxLength = max;
  input.value = value;
  input.required = true;
  input.autocomplete = "off";
  return input;
}
export function join(
  code: string,
  name: string,
  onJoin: (c: string, n: string) => void,
  error: string,
) {
  screen("join");
  badge(header("Parlour · Mistletoe Hall"), "Guest Pass");
  const f = tag(box(main, "phone-body middle"), "form", paper);
  heading(f, "Step Inside");
  if (error) tag(f, "p", "retry", error).role = "alert";
  else lead(f, "Enter the four-letter code on the television.");
  const c = field(f, "Room code", 4, code);
  c.classList.add("field__input--code");
  c.placeholder = "ABCD";
  c.pattern = "[A-Za-z]{4}";
  const n = field(f, "Nickname", 14, name);
  n.pattern = ".*\\S.*";
  tag(f, "button", "btn btn--primary btn--full", "Enter the Hall");
  f.onsubmit = (e) => {
    e.preventDefault();
    onJoin(c.value.toUpperCase(), n.value.trim());
  };
}
export function reconnecting(code: string) {
  screen("reconnecting");
  badge(header("Parlour · " + code), "Reconnecting", "claret");
  const p = box(box(main, "phone-body middle"), paper);
  image(p, -1, "guest-photo");
  heading(p, "Holding your seat…");
  lead(p, "We’ll bring you back when the connection returns.");
  dots(p);
  button(p, "Reconnect now", () => location.reload(), "btn btn--bottle");
}
function suspect(grid: HTMLElement, id: number, nick: string, fn?: () => void) {
  const b = fn
    ? button(grid, "", fn, "phone-suspect-btn")
    : box(grid, "phone-suspect-btn");
  image(b, id, "phone-suspect-btn__img");
  const info = box(b, "phone-suspect-btn__info");
  const label = box(info, "phone-suspect-btn__name");
  if (nick) nickname(label, nick);
  else label.textContent = role(id);
  if (nick) box(info, "phone-suspect-btn__meta", role(id));
  box(info, "phone-suspect-btn__meta", traits(id));
  return b;
}
export function pick(
  taken: number[],
  name: string,
  choose: (id: number) => void,
  back: () => void,
) {
  screen("pick-suspect");
  badge(header(name, "Guest pass"), taken.length + " / 8");
  const body = box(main, "phone-body");
  heading(body, "Choose your suspect");
  lead(body, "Later clues describe what you wear.", true);
  const grid = box(body, "phone-suspect-grid");
  suspects.forEach((_, i) => {
    const b = suspect(grid, i, "", () => choose(i)) as HTMLButtonElement;
    if (taken.includes(i)) {
      b.disabled = true;
      b.classList.add("phone-suspect-btn--taken");
      box(
        b.querySelector(".phone-suspect-btn__info")! as HTMLElement,
        "phone-suspect-btn__meta",
        "Taken",
      );
    }
  });
  button(footer(), "Back", back, "btn btn--paper btn--full");
}
function envelope(body: HTMLElement, thief: boolean, send: Send) {
  heading(body, "Your Private Envelope");
  lead(body, "Press and hold the wax seal. Let go to hide it again.", true);
  const e = box(box(body, "envelope-stage"), "envelope");
  box(e, "envelope__flap");
  box(e, "envelope__seam-bottom");
  const seal = button(e, "Hold", () => {}, "wax-seal envelope__seal");
  seal.ariaLabel = "Hold to open";
  box(e, "envelope__prompt", "Hold to peek inside");
  let active: number | undefined;
  function hide() {
    if (active === undefined) return;
    active = undefined;
    e.classList.remove("envelope--open");
    e.querySelector(".envelope__secret")?.remove();
    if (e.isConnected) send("peek");
  }
  function open(id: number) {
    if (active !== undefined || document.hidden) return;
    active = id;
    const secret = box(e, "envelope__secret private-note");
    badge(secret, "Secret role");
    heading(secret, thief ? "You took the pudding" : "You are innocent");
    lead(
      secret,
      thief
        ? "Blend in and spoil a score in the Hush."
        : "Study the clues and unmask the thief.",
      true,
    );
    e.classList.add("envelope--open");
  }
  seal.onpointerdown = (evt) => {
    if (evt.isPrimary && evt.button === 0) {
      seal.setPointerCapture(evt.pointerId);
      open(evt.pointerId);
    }
  };
  seal.onpointerup = seal.onpointercancel = seal.onlostpointercapture = hide;
  seal.onkeydown = (e) => {
    if ([" ", "Enter"].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) open(-1);
    }
  };
  seal.onkeyup = seal.onblur = hide;
  e.oncontextmenu = (evt) => evt.preventDefault();
  window.onblur = hide;
  document.onvisibilitychange = hide;
}
let full = false;
function lobby(
  body: HTMLElement,
  leader: boolean,
  guests: Guest[],
  me: number,
  send: Send,
) {
  const panel = box(body, paper);
  image(panel, me, "guest-photo");
  heading(panel, "You’re on the list");
  const n = guests.filter((p) => p.online).length;
  lead(
    panel,
    n < 3
      ? "At least three guests are needed."
      : leader
        ? "Choose how long to play."
        : "Your leader will start the mystery.",
  );
  const row = box(panel, "joined");
  for (const p of guests) image(row, p.id, "phone-header__thumb");
  if (!leader) return;
  const bar = box(body, "segmented");
  const choices = ["Short · 10–12 min", "Full · 15–18 min"].map((t, i) =>
    button(
      bar,
      t,
      () => {
        full = !!i;
        select();
      },
      "segmented__opt",
    ),
  );
  function select() {
    choices.forEach((b, i) => {
      b.classList.toggle("segmented__opt--active", !!i === full);
      b.ariaPressed = String(!!i === full);
    });
  }
  select();
  button(
    footer(),
    "Start the Mystery",
    () => send("start", { full }),
    "btn btn--gold btn--full",
  ).disabled = n < 3;
}
function slider(body: HTMLElement, d: any, answer: (n: number) => void) {
  box(body, paper + " prompt", d.prompt);
  const panel = box(body, paper);
  const display = box(panel, "number-readout"),
    value = box(display, "number-readout__val", formatGuess(d.min, d.unit));
  box(display, "number-readout__unit", d.unit);
  const input = tag(panel, "input", "number-range");
  input.type = "range";
  input.min = d.min;
  input.max = d.max;
  input.step = d.step;
  input.value = d.min;
  input.ariaLabel = "Your guess";
  const limits = box(panel, "field__label");
  for (const n of [d.min, d.max]) box(limits, "", formatGuess(n, d.unit));
  const steps = box(panel, "stepper-row");
  const confirm = button(footer(), "Choose a number", () =>
    answer(input.valueAsNumber),
  );
  confirm.disabled = true;
  function update() {
    confirm.disabled = false;
    value.textContent = formatGuess(input.valueAsNumber, d.unit);
    confirm.textContent = "Lock in " + value.textContent;
  }
  input.oninput = input.onpointerup = update;
  for (const factor of [-10, -1, 1, 10]) {
    button(
      steps,
      (factor > 0 ? "+" : "") + formatGuess(d.step * factor, d.unit),
      () => {
        input.valueAsNumber += d.step * factor;
        update();
      },
      "stepper-btn",
    );
  }
}
export function refreshControls(s: any, send: Send) {
  const header = main.querySelector<HTMLElement>(".phone-header");
  if (!header) return;
  const previous = header.querySelector("details");
  previous?.remove();
  if (s.me === s.leader) {
    controls(header, s, send);
    if (previous?.open) header.querySelector("details")!.open = true;
  }
}
function controls(h: HTMLElement, s: any, send: Send) {
  const tools = tag(h, "details", "controls");
  tag(tools, "summary", "", "Leader");
  const popup = box(tools, "parlour-card menu");
  if (s.remaining && !s.paused) {
    button(popup, "Pause", () => send("pause"), "btn btn--paper");
    if (!s.paused) button(popup, "Skip", () => send("skip"), "btn btn--paper");
  }
  for (const p of s.players)
    if (p.id !== s.me && !p.removed) {
      const remove = button(
        popup,
        "Remove ",
        () => {
          if (confirm("Remove " + p.name + "?")) send("remove", { id: p.id });
        },
        "btn btn--paper",
      );
      nickname(remove, p.name);
    }
}
export function phone(s: any, phase: string, send: Send) {
  window.onblur = document.onvisibilitychange = null;
  const { me, can, data: d, round: r } = s,
    guests: Guest[] = s.players;
  const self = guests.find((p) => p.id === me)!;
  const leader = s.leader === me;
  const answer = (value: unknown) => send("answer", { value });
  const label: Record<string, string> = {
    hush: "The Hush",
    accusation: "Final Accusation",
    voting: "Spot the Truth",
    "drawing-guess": "Pick the Title",
    drawing: "Sketchy Evidence",
    writing: "Tall Tales",
    "number-question": "Wild Guess",
  };
  const h =
    can && !s.paused
      ? header(label[phase])
      : header(self.name, phase === "lobby" ? "Room " + s.code : role(me), me);
  if (s.remaining && !s.paused) tag(h, "time", "badge badge--gold");
  else if (self.score !== undefined) badge(h, points(self.score) + " pts");
  if (leader) controls(h, s, send);
  const body = box(main, "phone-body");
  if (s.waiting && !s.paused) {
    const p = box(body, paper);
    heading(p, "Eyes on the telly");
    dots(p);
    return;
  }
  if (phase === "lobby") return lobby(body, leader, guests, me, send);
  if (phase === "secret") return envelope(body, s.role, send);
  if (phase === "podium" || phase === "thief-reveal") {
    const panel = box(body, paper),
      place = rank(sorted(guests), self);
    badge(
      panel,
      phase === "podium"
        ? place === 1
          ? d.winners?.length > 1
            ? "Joint champion"
            : "Champion"
          : "Place " + place
        : d.caught
          ? "Caught!"
          : "Escaped!",
      "bottle",
    );
    image(panel, phase === "podium" ? me : d.thief, "guest-photo");
    heading(panel, points(self.score) + " pts");
    lead(panel, role(d.thief) + " took the pudding.");
    if (phase === "podium" && s.breakdown) {
      const table = box(panel, "breakdown");
      s.breakdown.forEach((v: number, i: number) => {
        const row = box(table, "field__label");
        box(row, "", rounds[i + 1] || "Accusation");
        box(row, "", "+" + points(v));
      });
    }
    if (leader && phase === "podium")
      button(
        footer(),
        "Play again",
        () => send("again"),
        "btn btn--gold btn--full",
      );
    return;
  }
  if (phase === "clue") {
    const title = heading(body, "A clue…");
    const reveal = () => {
      title.textContent = s.clues.at(-1);
      grid.hidden = false;
    };
    const wait = Math.max(0, (s.revealAt ?? 0) - s.elapsed);
    const grid = box(body, "phone-suspect-grid");
    for (const p of guests)
      suspect(grid, p.id, p.name).classList.toggle(
        "out",
        !s.possible.includes(p.id),
      );
    grid.hidden = true;
    setTimeout(reveal, wait);
    return;
  }
  if (!can || s.paused) {
    const panel = box(body, paper);
    image(panel, me, "guest-photo");
    if (s.tvAway) {
      heading(panel, "The television has wandered off");
      lead(panel, "Open the TV page again or rejoin with room " + s.code + ".");
      return;
    }
    heading(panel, s.paused ? "A brief intermission" : "Eyes on the telly");
    lead(
      panel,
      s.paused
        ? leader
          ? "Resume when everyone is ready."
          : "Your leader will resume the game."
        : d.answer !== undefined
          ? String(d.answer) + " " + (d.unit || "")
          : phase === "drumroll"
            ? "The votes are in."
            : r
              ? rounds[r] + " · " + points(self.score) + " pts"
              : "The mystery is about to begin.",
    );
    if (s.paused && leader) button(panel, "Resume", () => send("pause"));
    else dots(panel);
    return;
  }
  if (phase === "writing") {
    box(body, paper + " prompt", d.prompt);
    const f = tag(body, "form", paper);
    const input = field(f, "Your convincing fib", 60, "");
    const message = tag(f, "p", "retry");
    message.role = "alert";
    input.oninput = () => (message.textContent = "");
    tag(f, "button", "btn btn--primary btn--full", "Seal My Tall Tale");
    f.onsubmit = (e) => {
      e.preventDefault();
      if (input.value.trim()) answer(input.value.trim());
    };
    return;
  }
  if (phase === "drawing") {
    box(body, paper + " prompt", s.own);
    body.append(pad(s.ink, (v) => send("ink", { value: v })));
    button(footer(), "Pin Up Sketch", () => answer(true));
    return;
  }
  if (phase === "number-question") return slider(body, d, answer);
  const hush = phase === "hush",
    accuse = phase === "accusation";
  if (hush)
    box(
      body,
      "parlour-card hush-question",
      s.role ? "Whose score shall we spoil?" : "Who do you suspect?",
    );
  else if (accuse) {
    const rail = box(body, "clues");
    for (const clue of s.clues)
      if (clue.startsWith("The thief")) badge(rail, clueBadge(clue));
  } else if (d.prompt) lead(body, d.prompt, true);
  else heading(body, "Look at the telly!");
  let selected = -1;
  const list = box(
    body,
    hush || accuse ? "phone-suspect-grid" : "phone-choice-list",
  );
  const lock = button(
    footer(),
    hush
      ? "Confirm quietly"
      : accuse
        ? "Accuse"
        : phase === "voting"
          ? "Lock In My Vote"
          : "Submit Guess",
    () => answer(selected),
  );
  lock.disabled = true;
  function choose(i: number, b: HTMLElement) {
    selected = i;
    lock.disabled = false;
    for (const c of list.children)
      c.setAttribute("aria-pressed", String(c === b));
    if (accuse) lock.textContent = "Accuse " + role(i);
  }
  if (hush || accuse) {
    for (const p of guests)
      if (p.id !== me) {
        const b = suspect(list, p.id, p.name, () => choose(p.id, b));
        if (accuse && !s.possible.includes(p.id)) b.classList.add("eliminated");
      }
  } else
    d.options.forEach((text: string, i: number) => {
      if (text === s.own) return;
      const b = button(list, "", () => choose(i, b), "phone-choice-btn");
      box(b, "phone-choice-btn__key", letter(i));
      box(b, "", text);
    });
}
