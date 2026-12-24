import "../design/theme.css";
import "./style.css";
import { main, box, button, tag } from "./ui.ts";
import { stage, doors } from "./stage.ts";
import { phone, join, pick, reconnecting, refreshControls } from "./phone.ts";
import { unlock, cancelVoice, fx, speak } from "./music.ts";
const tv = location.pathname === "/tv",
  key = tv ? "stage" : "seat";
document.body.className = tv ? "surface-tv" : "surface-phone";
main.className = tv ? "tv-stage" : "phone-stage";
const captions = document.querySelector("aside")!;
let state: any,
  socket: WebSocket,
  deadline = 0,
  opened = false;
let code = location.pathname.split("/")[2]?.toUpperCase() || "",
  name = "";
function send(type: string, data = {}) {
  if (socket.readyState === WebSocket.CLOSED && !state) {
    connect(() => send(type, data));
    return;
  }
  if (socket.readyState === 1)
    socket.send(JSON.stringify({ type, serial: state?.serial, ...data }));
}
function entry(error = "") {
  join(
    code,
    name,
    (c, n) => {
      name = n;
      code = c;
      send("check", { code });
    },
    error,
  );
}
function restore() {
  const saved = JSON.parse(localStorage.getItem(key) || "null");
  if (saved && (!code || saved.code === code)) send("resume", saved);
  else if (tv) send("create");
  else entry();
}
function connect(onOpen: () => void = restore) {
  const ws = (socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/socket",
  ));
  ws.onopen = onOpen;
  ws.onmessage = (e) => {
    const v = JSON.parse(e.data);
    if (v.retry) {
      if (v.serial === state?.serial) {
        const alert = main.querySelector(".retry");
        if (alert) alert.textContent = v.retry;
        main.querySelector("input")?.select();
      }
      return;
    }
    if (v.error) {
      if (v.error.includes("expired") || v.error.includes("not found"))
        localStorage.removeItem(key);
      if (tv) {
        main.replaceChildren();
        const c = box(main, "tv-doors");
        const p = box(c, "tv-doors__plaque", v.error);
        button(p, "Try again", restore);
        button(p, "Return to doors", () => location.reload(), "btn btn--paper");
      } else entry(v.error);
      return;
    }
    if (v.taken)
      return pick(
        v.taken,
        name,
        (id) => send("join", { code, name, id }),
        () => entry(),
      );
    localStorage.setItem(key, JSON.stringify({ code: v.code, token: v.token }));
    const fresh =
      !state ||
      state.serial !== v.serial ||
      state.paused !== v.paused ||
      state.waiting !== v.waiting;
    const previous = state;
    state = v;
    deadline = Date.now() + v.remaining;
    const phase = v.paused ? "paused" : v.phase;
    if (tv) {
      if (previous?.players.length < v.players.length) fx("join");
      if (!fresh && previous.count < v.count) fx("tap");
      if (v.warning) {
        fx("ten");
        void speak(phase, [v.warning]);
      }
      if (
        !fresh &&
        ![
          "lobby",
          "secret",
          "writing",
          "drawing",
          "number-question",
          "hush",
          "accusation",
        ].includes(phase)
      )
        return;
    } else if (!fresh && phase !== "lobby" && v.can === previous.can) {
      if (phase !== "podium") refreshControls(v, send);
      else if (v.leader !== previous.leader) {
        main.replaceChildren();
        phone(v, phase, send);
      }
      return;
    }
    document.body.append(captions);
    main.replaceChildren();
    main.dataset.phase = phase;
    main.dataset.serial = String(v.serial);
    if (fresh) {
      main.dataset.cue = "";
      window.scrollTo(0, 0);
    }
    if (tv) {
      stage(v, phase, fresh);
      if (v.needsAck && !v.paused) {
        // Wait for the actual TV cue, then two paints before releasing phone results.
        const shown = () => {
          if (state?.serial !== v.serial || state.paused) return;
          const cue = main.dataset.cue || "";
          if (
            (phase === "clue" && (!cue || cue.startsWith("clue-intro"))) ||
            (phase === "thief-reveal" && !["caught", "escaped"].includes(cue))
          ) {
            setTimeout(shown, 60);
            return;
          }
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              setTimeout(
                () => {
                  if (state?.serial === v.serial && !state.paused)
                    send("presented");
                },
                phase === "podium" ? 1100 : 500,
              ),
            ),
          );
        };
        shown();
      }
    } else phone(v, phase, send);
    tick();
  };
  ws.onclose = (e) => {
    if (socket !== ws) return;
    // Retain a half-filled join form or suspect picker until the next action.
    if (e.code === 4009 && !state) return;
    if (tv) cancelVoice();
    state = null;
    document.body.append(captions);
    main.replaceChildren();
    if (e.code === 4011) {
      localStorage.removeItem(key);
      const p = tv
        ? box(box(main, "tv-doors"), "tv-doors__plaque")
        : box(main, "paper-card panel");
      tag(
        p,
        "h1",
        tv ? "tv-title tv-title--md" : "phone-heading",
        "This room closed because of a game error. Please start a new room.",
      );
      button(p, "Return", () => location.assign(tv ? "/tv" : "/"));
      return;
    }
    if (e.code === 4001 || e.code === 4002) {
      main.dataset.phase = "departed";
      if (!tv) tag(main, "header", "phone-header", "Parlour · Mistletoe Hall");
      if (e.code === 4001) localStorage.removeItem(key);
      const p = box(
        main,
        "paper-card panel",
        e.code === 4002
          ? "This seat is open elsewhere."
          : "Your visit has ended.",
      );
      button(p, "Return", () => location.assign(tv ? "/tv" : "/"));
      return;
    }
    if (tv) {
      main.dataset.phase = "reconnecting";
      box(box(main, "tv-doors"), "tv-doors__plaque", "Reconnecting…");
    } else reconnecting(code);
    setTimeout(connect, 1200);
  };
}
function tick() {
  const time = document.querySelector("time");
  if (!time) return;
  const n = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  time.textContent = n + "s";
  time.classList.toggle("tv-timer--urgent", tv && n <= 10);
}
setInterval(tick, 200);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && tv && opened)
    void navigator.wakeLock?.request("screen").catch(() => {});
});
if (tv) {
  const film = tag(document.head, "link");
  film.rel = "stylesheet";
  film.href = "/film/story.css";
  doors((roomCode?: string) => {
    if (opened) return;
    opened = true;
    unlock();
    fx("tap");
    void document.documentElement.requestFullscreen?.().catch(() => {});
    void navigator.wakeLock?.request("screen").catch(() => {});
    connect(roomCode ? () => send("tv-join", { code: roomCode }) : restore);
  });
} else {
  const viewport = window.visualViewport;
  function sizePhone() {
    if (!viewport) return;
    main.style.setProperty("--visible", viewport.height + "px");
    main.classList.toggle("compact-entry", viewport.height < 475);
    const active = document.activeElement;
    if (
      viewport.height < 475 &&
      active instanceof HTMLInputElement &&
      active.form
    ) {
      requestAnimationFrame(() =>
        active.form
          ?.querySelector("button")
          ?.scrollIntoView({ block: "nearest" }),
      );
    }
  }
  viewport?.addEventListener("resize", sizePhone);
  sizePhone();
  connect();
}
