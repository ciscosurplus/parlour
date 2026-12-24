import QRCode from "qrcode";
import {
  tag,
  clueBadge,
  nickname,
  box,
  badge,
  button,
  main,
  image,
  traits,
  role,
  points,
  formatGuess,
  sorted,
  rank,
  letter,
  rounds,
  type Guest,
} from "./ui.ts";
import { fx, speak } from "./music.ts";
import { numberScore } from "./rules.ts";
import { pad } from "./pad.ts";

const paper = "paper-card paper-card--framed ";
const title = (p: HTMLElement, t: string, size = "lg") =>
  tag(p, "h1", "tv-title tv-title--" + size, t);
const rule = (p: HTMLElement) => tag(box(p, "book-rule"), "span", "", "✦");
export function doors(open: (code?: string) => void) {
  main.dataset.phase = "doors";
  main.dataset.scene = "title";
  const plaque = box(box(main, "tv-doors"), "tv-doors__plaque");
  box(plaque, "tv-doors__eyebrow", "Mistletoe Hall · Christmas Day");
  title(plaque, "Parlour", "hero");
  rule(plaque);
  box(plaque, "tv-doors__sub", "The Great Pudding Heist");
  box(
    plaque,
    "tv-body",
    "Three to eight guests, one television, and a mysteriously empty silver platter.",
  );
  button(plaque, "Open the doors", () => open(), "btn btn--gold tv-doors__cta");
  const link = button(
    plaque,
    "Rejoin an existing room",
    () => {
      link.hidden = true;
      form.hidden = false;
      input.focus();
    },
    "tv-rejoin",
  );
  const form = tag(plaque, "form", "tv-rejoin-form");
  form.hidden = true;
  const input = tag(form, "input", "field__input field__input--code");
  input.placeholder = "ABCD";
  input.ariaLabel = "Room code";
  input.maxLength = 4;
  input.pattern = "[a-zA-Z]{4}";
  input.required = true;
  tag(form, "button", "btn btn--gold", "Rejoin");
  form.onsubmit = (e) => {
    e.preventDefault();
    open(input.value.toUpperCase());
  };
}
function roster(
  parent: HTMLElement,
  guests: Guest[],
  leader?: number,
  ready?: number[],
  possible?: number[],
) {
  const list = box(parent, "tv-lobby__roster");
  if (guests.length <= 4) list.classList.add("few");
  for (const p of guests) {
    const row = box(
      list,
      "suspect-card" + (!p.name ? " suspect-card--empty" : ""),
    );
    if (possible && !possible.includes(p.id)) row.classList.add("eliminated");
    if (p.id === leader || ready?.includes(p.id))
      badge(
        row,
        p.id === leader ? "Leader" : "✓ Voted",
        p.id === leader ? "gold" : "bottle",
      ).classList.add("suspect-card__corner");
    image(box(row, "suspect-card__media"), p.id, "suspect-card__img", true);
    const info = box(row, "suspect-card__meta");
    const label = box(info, "suspect-card__nick");
    if (p.name) nickname(label, p.name);
    else label.textContent = "Available";
    if (p.name && !p.online) label.append(" · Away");
    box(info, "suspect-card__role", role(p.id));
    if (ready) box(info, "traits", traits(p.id));
  }
  return list;
}
function rail(
  parent: HTMLElement,
  guests: Guest[],
  ready: number[],
  secret = false,
) {
  const list = box(parent, secret ? "tv-secret-grid" : "tv-status-rail");
  for (const p of guests) {
    const ok = ready.includes(p.id),
      cls = secret ? "tv-secret-tile" : "tv-status-chip";
    const row = box(
      list,
      (secret ? "paper-card " : "") +
        cls +
        (ok ? " " + cls + (secret ? "--peeked" : "--done") : ""),
    );
    image(row, p.id, cls + "__thumb");
    const info = box(row, "rail-info");
    nickname(box(info, cls + "__name"), p.name);
    if (secret) box(info, cls + "__sub", ok ? "✓ Peeked" : "Sealed");
    else box(row, "", ok ? "✓" : "···");
  }
}
function podium(parent: HTMLElement, guests: Guest[]) {
  const all = sorted(guests),
    wrap = box(parent, "tv-podium-wrap");
  const top = box(wrap, "tv-podium-top3");
  for (const i of [1, 0, 2]) {
    const p = all[i];
    if (!p) continue;
    const n = rank(all, p);
    const row = box(top, paper + "podium-plinth podium-plinth--" + n);
    badge(
      row,
      n === 1
        ? all[1]?.score === p.score
          ? "Joint champion"
          : "Champion"
        : n === 2
          ? "2nd"
          : "3rd",
      n === 1 ? "claret" : "bottle",
    );
    image(row, p.id, "podium-plinth__thumb");
    nickname(title(row, "", "md"), p.name);
    title(row, points(p.score), "lg");
  }
  const rest = box(wrap, "tv-podium-rest");
  for (const p of all.slice(3)) {
    const card = box(rest, "parlour-card placing");
    nickname(card, p.name);
    box(card, "", rank(all, p) + " · " + points(p.score));
  }
}
function scale(parent: HTMLElement, d: any, guests: Guest[]) {
  const panel = box(parent, paper + "tv-scale-card");
  title(panel, formatGuess(d.answer, d.unit) + " " + d.unit);
  box(panel, "tv-body", d.reveal);
  const chart = box(panel, "tv-scale-track-wrap");
  box(chart, "tv-scale-track");
  const pos = (v: number) => (100 * (v - d.min)) / (d.max - d.min) + "%";
  const guesses = guests
    .filter((p) => d.guesses[p.id] !== undefined)
    .map((p) => ({ guest: p, value: d.guesses[p.id] as number }))
    .sort(
      (a, b) => Math.abs(a.value - d.answer) - Math.abs(b.value - d.answer),
    );
  const all = guesses.map((x) => x.value);
  const marker = box(chart, "tv-scale-answer-marker");
  marker.style.left = pos(d.answer);
  const labels = box(panel, "tv-topbar");
  const step = d.step || 1;
  for (const n of [
    d.min,
    d.min + Math.floor((d.max - d.min) / (2 * step)) * step,
    d.max,
  ])
    box(labels, "", formatGuess(n, d.unit));
  const results = box(panel, "tv-status-rail");
  for (const { guest, value } of guesses) {
    const earned = numberScore(value, all, d.answer);
    const winner = earned >= 1000;
    const pin = box(chart, "guess-dot" + (winner ? " best" : ""));
    pin.style.left = pos(value);
    const cell = box(
      results,
      "tv-status-chip guess-cell" + (winner ? " best" : ""),
    );
    image(cell, guest.id, "tv-status-chip__thumb");
    const text = box(cell, "rail-info");
    nickname(text, guest.name);
    box(
      text,
      "",
      formatGuess(value, d.unit) +
        " · " +
        (value === d.answer ? "Exact " : "") +
        "+" +
        points(earned),
    );
  }
}
const headings: Record<string, string> = {
  story: "Prologue · The Suspects",
  lobby: "Mistletoe Hall · The Drawing-Room Roll Call",
  secret: "Eyes Down · Private Envelopes",
  question: "Tall Tales · The Question",
  writing: "Tall Tales · Invent Your Fib",
  voting: "Tall Tales · Spot the Genuine Truth",
  "truth-intro": "Tall Tales · The Truth",
  "missed-lies": "Tall Tales · Nobody fell for these",
  "lie-reveal": "Tall Tales · Caught Out",
  "truth-reveal": "Tall Tales · The Truth Revealed",
  drawing: "Sketchy Evidence · Artists’ Studio",
  "guess-intro": "Sketchy Evidence · The Gallery",
  "number-reading": "Wild Guess · The Pantry",
  "number-question": "Wild Guess · The Pantry",
  "number-reveal": "Wild Guess · The Pantry Scale",
  hush: "The Hush · Choose in Secret",
  spoiled: "The Hush · Suspicion Board",
  clue: "Evidence Dossier",
  scores: "House Ledger",
  joke: "A Christmas Cracker",
  accusation: "The Final Accusation",
  drumroll: "The Votes Are In",
  "thief-reveal": "The Truth Comes Out · Mistletoe Hall",
  podium: "Prize-Giving · Mistletoe Hall",
  paused: "Intermission · Timers Held",
};
export function stage(s: any, phase: string, fresh: boolean) {
  const guests: Guest[] = s.players,
    d = s.data,
    r = s.round,
    ready: number[] = s.ready;
  const nick = (id: number) => guests.find((x) => x.id === id)!.name;
  function names(parent: HTMLElement, ids: number[]) {
    parent.classList.add("name-list");
    ids.forEach((id, i) => {
      if (i) parent.append(", ");
      nickname(parent, nick(id));
    });
  }
  const scene =
    (
      {
        lobby: "hall",
        secret: "hall",
        story: "hall",
        hush: "hush",
        spoiled: "hush",
        clue: "hush",
        accusation: "accusation",
        drumroll: "accusation",
        paused: "hall",
        "thief-reveal": d.caught ? "caught" : "escaped",
        podium: d.caught ? "caught" : "escaped",
      } as Record<string, string>
    )[phase] || ["hall", "library", "studio", "pantry"][r];
  main.dataset.scene = scene;
  const shell = box(main, "tv-shell");
  const head = tag(shell, "header", "tv-topbar");
  box(
    head,
    "tv-kicker",
    headings[phase] ??
      (phase === "round-intro"
        ? "Chapter " + r
        : "Sketchy Evidence · Exhibit " + d.exhibit + " of " + guests.length),
  );
  const area = box(shell, "action");
  const footer = box(shell, "tv-caption");
  image(footer, -1, "tv-caption__avatar");
  tag(footer, "strong", "tv-caption__speaker", "Mr Figgis");
  const caption = document.querySelector("aside")!;
  footer.append(caption);
  let setShot: ((n: number) => void) | undefined;
  const centre = () => box(area, "centred");
  if (phase === "accusation") {
    const rail = box(head, "tv-clue-rail");
    for (const c of s.clues)
      if (!c.startsWith("I ") && !c.startsWith("The evidence"))
        badge(rail, clueBadge(c));
  }
  if (phase === "lobby")
    badge(head, guests.filter((p) => p.online).length + " / 8 Guests Ready");
  else if (phase === "secret")
    badge(head, ready.length + " / " + guests.length + " Peeked");
  else if (phase === "clue")
    badge(head, s.possible.length + " Suspects Still Match");
  else if (phase === "thief-reveal")
    badge(head, d.right + " of " + d.total + " were right");
  else if (phase === "podium") badge(head, "Leader can tap Play again");
  else if (
    [
      "writing",
      "drawing",
      "drawing-guess",
      "number-question",
      "voting",
      "hush",
      "accusation",
    ].includes(phase)
  )
    tag(head, "time", "tv-timer");
  else badge(head, "Room  " + s.code, "paper");
  switch (phase) {
    case "lobby": {
      const lobby = box(area, "tv-lobby");
      const join = box(lobby, paper + "tv-lobby__join");
      box(join, "tv-label", "Join on your phone");
      box(join, "tv-lobby__code", s.code);
      const qr = tag(join, "canvas", "tv-lobby__qr");
      void QRCode.toCanvas(qr, location.origin + "/j/" + s.code, {
        width: 320,
        margin: 2,
      });
      box(join, "tv-label", location.host);
      roster(
        lobby,
        Array.from(
          { length: 8 },
          (_, id) => guests.find((p) => p.id === id) ?? ({ id } as Guest),
        ),
        s.leader,
      );
      break;
    }
    case "story": {
      const film = box(main, "opening-film");
      film.dataset.shot = "2";
      for (let i = 0; i < 3; i++) box(film, "");
      roster(area, guests);
      setShot = (n) => {
        film.hidden = !n;
        film.dataset.shot = String(n);
      };
      break;
    }
    case "secret": {
      const c = centre();
      title(
        box(c, "parlour-card banner"),
        "Press and hold the wax seal on your phone",
        "md",
      );
      rail(c, guests, ready, true);
      break;
    }
    case "round-intro": {
      const panel = box(centre(), paper + "tv-chapter");
      box(panel, "tv-chapter__num", "Round " + r + " of three");
      title(panel, rounds[r], "xl");
      rule(panel);
      box(panel, "tv-body", s.lines[0].text);
      const rewards = box(panel, "tv-chapter__points");
      badge(
        rewards,
        [
          "",
          "Spot the truth · +1,000",
          "Right title · +500",
          "Closest · +1,000",
        ][r],
        "bottle",
      );
      badge(
        rewards,
        [
          "",
          "Each guest fooled · +500",
          "Artist · +250 per correct title",
          "Exact bonus · +500",
        ][r],
        "claret",
      );
      break;
    }
    case "writing":
    case "drawing":
    case "question":
    case "number-reading":
    case "number-question": {
      const c = centre(),
        panel = box(c, paper + "tv-question-card");
      if (phase === "question") badge(panel, "Strange True Fact");
      if (phase === "number-question")
        badge(
          panel,
          formatGuess(d.min, d.unit) +
            " to " +
            formatGuess(d.max, d.unit) +
            " " +
            d.unit,
          "claret",
        );
      tag(
        panel,
        "h1",
        "tv-question-text" +
          (phase === "writing" ? " tv-question-text--compact" : ""),
        d.prompt || "Draw your secret prompt!",
      );
      if (phase === "drawing")
        box(
          panel,
          "tv-body",
          "Everyone has a different title. Keep your phone hidden. No letters or words!",
        );
      if (!["question", "number-reading"].includes(phase))
        rail(c, guests, ready);
      break;
    }
    case "voting": {
      const c = centre();
      box(c, "parlour-card banner", d.prompt);
      const grid = box(c, "tv-answers-grid");
      d.options.forEach((v: string, i: number) => {
        const row = box(grid, "paper-card tv-answer-slip");
        box(row, "tv-answer-slip__letter", letter(i));
        box(row, "tv-answer-slip__text", v);
      });
      break;
    }
    case "missed-lies": {
      const grid = box(centre(), "tv-answers-grid");
      for (const x of d.missed) {
        const row = box(grid, "paper-card unused-lie");
        box(row, "tv-answer-slip__text", x.lie);
        const by = box(row, "", x.authors.length ? "" : "House decoy");
        names(by, x.authors);
      }
      break;
    }
    case "lie-reveal":
    case "truth-reveal": {
      const c = centre();
      box(c, "parlour-card banner", d.prompt);
      const truth = phase === "truth-reveal";
      const panel = box(
        c,
        (truth ? "parlour-card tv-answer-slip--truth " : paper) +
          "tv-question-card",
      );
      const authors = badge(
        panel,
        truth
          ? "The genuine truth · +1,000 each"
          : d.authors.length
            ? "Written by "
            : "A house decoy",
        truth ? "gold" : "claret",
      );
      if (!truth && d.authors.length) names(authors, d.authors);
      title(panel, truth ? d.answer : d.lie, "xl");
      const fooled = box(
        panel,
        "tv-body",
        truth
          ? d.right + " correct"
          : d.fooled.length
            ? "Fooled "
            : "Nobody fell for it.",
      );
      if (!truth && d.fooled.length) names(fooled, d.fooled);
      if (!truth && d.authors.length && d.fooled.length)
        badge(
          panel,
          "+" +
            points(d.fooled.length * 500) +
            (d.authors.length > 1 ? " each" : "") +
            " · 500 per guest",
        );
      break;
    }
    case "drawing-guess":
    case "drawing-reveal": {
      const layout = box(area, "tv-evidence-layout"),
        sheet = box(layout, "evidence-sheet");
      box(sheet, "evidence-sheet__pin");
      box(sheet, "evidence-sheet__canvas").append(pad(d.art));
      const credit = box(sheet, "evidence-sheet__tag");
      if (d.answer) {
        credit.append("Drawn by ");
        nickname(credit, nick(d.artist));
        credit.append(" · +" + points(d.right * 250));
      } else credit.textContent = "Exhibit " + d.exhibit + " · Artist hidden";
      if (d.correct?.length)
        names(box(sheet, "correct-guests", "Correct · "), d.correct);
      const choices = box(layout, "tv-choice-stack");
      box(
        choices,
        "parlour-card banner",
        d.answer
          ? d.right + " guessed right · +500 each"
          : "What on earth is this?",
      );
      d.options.forEach((v: string, i: number) => {
        const right = v === d.answer;
        const b = box(
          choices,
          "paper-card tv-choice-plaque" +
            (right ? " tv-choice-plaque--correct" : ""),
        );
        box(b, "tv-answer-slip__letter", right ? "✓" : letter(i));
        box(b, "", v);
      });
      break;
    }
    case "number-reveal":
      scale(centre(), d, guests);
      break;
    case "hush":
    case "spoiled": {
      const board = box(area, "suspicion-board"),
        grid = box(board, "suspicion-grid");
      for (const p of guests) {
        const n = s.suspicions[p.id] || 0;
        const pin = box(
          grid,
          "suspicion-pin" +
            (phase === "spoiled" && n > 1 ? " suspicion-pin--hot" : ""),
        );
        image(pin, p.id, "suspicion-pin__img", true);
        nickname(
          box(box(pin, "suspicion-pin__foot"), "suspicion-pin__name"),
          p.name,
        );
        if (phase === "spoiled")
          box(
            pin,
            "suspicion-tally" + (n ? "" : " suspicion-tally--zero"),
            String(n),
          );
      }
      const dossier = box(board, "claret-card spoiled-dossier");
      if (phase === "hush") {
        title(dossier, "The Hush");
        box(dossier, "tv-body", "Choose one guest on your phone.");
        badge(dossier, s.count + " decisions sealed");
      } else if (d.hit !== undefined) {
        box(dossier, "spoiled-dossier__stamp", "Score spoiled");
        image(dossier, d.hit, "spoiled-dossier__thumb");
        nickname(title(dossier, "", "md"), nick(d.hit));
        box(dossier, "tv-body", "Lost half their round points");
        badge(dossier, "−" + points(d.loss));
      } else title(dossier, "No points spoiled", "md");
      break;
    }
    case "clue": {
      const layout = box(area, "clue-stage");
      image(box(layout, "paper-card clue-figgis-card"), -1, "");
      const panel = box(layout, paper + "clue-dossier");
      badge(panel, "Clue " + r + " of 3", "claret");
      const reveal = box(panel, "clue-content");
      title(reveal, s.clues.at(-1), "xl");
      const grid = box(reveal, "clue-strip");
      for (const p of guests) {
        const keep = s.possible.includes(p.id);
        const card = box(
          grid,
          "clue-suspect-pill" + (keep ? "" : " clue-suspect-pill--ruled-out"),
        );
        image(card, p.id, "tv-mini-thumb");
        const text = box(card, "");
        nickname(box(text, "clue-name", keep ? "✓ " : "× "), p.name);
        box(text, "", traits(p.id));
      }
      break;
    }
    case "scores": {
      const ledger = box(centre(), paper + "tv-ledger");
      const all = sorted(guests);
      for (const p of all) {
        const n = rank(all, p);
        const row = box(
          ledger,
          "tv-score-row" + (n === 1 ? " tv-score-row--leader" : ""),
        );
        box(row, "tv-score-rank", String(n));
        image(row, p.id, "tv-status-chip__thumb");
        const text = box(row, "");
        nickname(box(text, "tv-label"), p.name);
        box(text, "", role(p.id) + " · +" + points(p.delta));
        box(row, "tv-score-pts", points(p.score));
      }
      break;
    }
    case "accusation":
      roster(area, guests, undefined, ready, s.possible);
      break;
    case "thief-reveal": {
      const reveal = box(area, "thief-reveal");
      const frame = box(reveal, "paper-card thief-portrait-frame");
      image(frame, d.thief, "", true);
      box(frame, "thief-ribbon", "THE THIEF");
      const panel = box(reveal, paper + "thief-verdict-card");
      badge(
        panel,
        d.absent
          ? "The thief fled the hall"
          : d.caught
            ? "Pudding recovered"
            : "The trail went cold",
        d.caught ? "bottle" : "claret",
      );
      title(
        panel,
        d.caught ? "Caught red-handed!" : "Clean away!",
        "xl",
      ).classList.add("verdict");
      const identity = title(panel, "", "md");
      nickname(identity, nick(d.thief));
      identity.append(" · " + role(d.thief));
      box(
        panel,
        "tv-body",
        d.right +
          " correct accusation" +
          (d.right === 1 ? "" : "s") +
          " · +1,500 each",
      );
      if (!d.absent)
        badge(
          panel,
          "Thief bonus · +" + points(750 * (d.total - d.right)),
          "claret",
        );
      break;
    }
    case "podium":
      podium(area, guests);
      break;
    case "paused": {
      const panel = box(centre(), paper + "pause-panel");
      image(panel, -1, "");
      const text = box(panel, "");
      badge(text, "Tea break");
      title(text, "A brief intermission.");
      box(text, "tv-body", "The leader can resume when everyone is ready.");
      break;
    }
    case "joke": {
      const c = centre(),
        panel = box(c, paper + "tv-question-card");
      const cracker = tag(panel, "section", "cracker");
      box(cracker, "");
      box(cracker, "");
      title(panel, s.lines[0].text, "md");
      title(panel, "").id = "punchline";
      break;
    }
    default:
      title(
        box(centre(), "parlour-card banner"),
        phase === "drumroll"
          ? "The thief was…"
          : phase === "guess-intro"
            ? "Name the picture"
            : "And the truth…",
      );
  }
  if (fresh) {
    if (phase !== "clue" && phase !== "thief-reveal" && phase !== "drumroll")
      fx(
        phase.endsWith("reveal") || phase === "drawing-guess"
          ? "reveal"
          : phase,
      );
    void speak(phase, s.lines, s.elapsed, setShot);
  }
}
