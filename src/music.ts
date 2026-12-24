let ctx: AudioContext,
  bus: GainNode,
  phase = "",
  index = 0,
  epoch = 0,
  voice: AudioBufferSourceNode | undefined;
const caption = () => document.querySelector("aside")!;
function tone(
  note: number,
  duration: number,
  delay = 0,
  volume = 0.08,
  music = false,
) {
  if (!ctx) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay;
  o.frequency.value = 440 * 2 ** ((note - 69) / 12);
  o.type = music ? "sine" : "triangle";
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(music ? bus : ctx.destination);
  o.start(t);
  o.stop(t + duration);
}
// Deck the Hall, in quavers
const tune = [
  79, 0, 0, 77, 76, 0, 74, 0, 72, 0, 74, 0, 76, 0, 72, 0, 74, 76, 77, 74, 76, 0,
  0, 74, 72, 0, 71, 0, 72, 0, 0, 0,
];
export function unlock() {
  ctx = new AudioContext();
  bus = ctx.createGain();
  bus.connect(ctx.destination);
  void ctx.resume();
  setInterval(() => {
    if (!phase || phase === "paused") return;
    if (phase === "lobby" || phase === "podium") {
      const note = tune[index % 32];
      if (note) {
        tone(note, 1, 0, 0.13, true);
        tone(note + 12, 0.36, 0, 0.04, true);
      }
      if (index % 8 === 0)
        tone([48, 53, 55, 48][(index / 8) % 4], 2, 0, 0.1, true);
    } else if (index % 4 === 0) {
      const n = [45, 52, 48, 47][(index / 4) % 4];
      tone(n, 2.6, 0, 0.11, true);
      tone(n + 12, 1.5, 0.25, 0.035, true);
    }
    index++;
  }, 235);
}
const sounds: Record<string, number[]> = {
  join: [72, 76, 79],
  tap: [84],
  ten: [81, 69],
  reveal: [60, 67, 72],
  spoiled: [59, 55, 52, 47],
  clue: [72, 73, 79],
  drumroll: Array.from({ length: 32 }, (_, i) => 38 + (i % 3)),
  caught: [60, 64, 67, 72, 79],
  escaped: [72, 71, 67, 64, 60],
};
export function fx(id: string) {
  sounds[id]?.forEach((n, i) =>
    tone(
      n,
      id === "drumroll" ? 0.13 : 0.48,
      i * (id === "drumroll" ? 0.077 : 0.125),
    ),
  );
}
type Cue = {
  id: string;
  ms: number;
  file?: string;
  text: string;
  punchline?: string;
  punchAt?: number;
};
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function decode(l: Cue) {
  if (!l.file) return;
  try {
    const res = await fetch(l.file);
    if (res.ok) return await ctx.decodeAudioData(await res.arrayBuffer());
  } catch {
    /* Captions and the server clock still run. */
  }
}
export function cancelVoice() {
  epoch++;
  voice?.stop();
  voice = undefined;
  caption().textContent = "";
  if (bus) bus.gain.value = 1;
}
export async function speak(
  next: string,
  lines: Cue[],
  elapsed = 0,
  shot?: (n: number) => void,
) {
  cancelVoice();
  const key = epoch;
  phase = next;
  index = 0;
  const buffers = lines.map(decode);
  const start = performance.now() - elapsed;
  let at = 0;
  for (const [i, l] of lines.entries()) {
    const due = start + at;
    at += l.ms + 350;
    if (i + 1 < lines.length && performance.now() >= start + at) continue;
    if (performance.now() < due) await sleep(due - performance.now());
    if (key !== epoch) return;
    const buffer = await Promise.race([buffers[i], sleep(650)]);
    if (key !== epoch) return;
    // Rejoin the running line after a refresh. Ordinary transitions start
    // at sample zero so decoding time cannot swallow the first syllable.
    const offset =
      elapsed > at - l.ms - 350 + 120
        ? Math.max(0, performance.now() - due)
        : 0;
    const show = (ms: number, fn: () => void) => {
      if (offset >= ms) fn();
      else
        setTimeout(() => {
          if (key === epoch) fn();
        }, ms - offset);
    };
    document.querySelector("main")!.dataset.cue = l.id;
    if (l.id === "drumroll" || l.id === "caught" || l.id === "escaped")
      fx(l.id);
    if (next === "clue" && i === 1) fx("clue");
    caption().textContent = l.text;
    if (l.id === "story-1") {
      caption().textContent = l.text.replace(/has vanished[.]$/, "…");
      shot?.(2);
      show(10240, () => shot?.(3));
      show(10610, () => (caption().textContent = l.text));
    } else if (l.id === "story-2") shot?.(1);
    else if (l.id === "story-3") shot?.(0);
    if (l.punchline)
      show((l.punchAt ?? l.ms) + 80, () => {
        caption().textContent = l.punchline!;
        const punch = document.querySelector("#punchline");
        if (punch) punch.textContent = l.punchline!;
      });
    if (!buffer || offset >= buffer.duration * 1000) continue;
    bus.gain.value = 0.18;
    const source = ctx.createBufferSource();
    voice = source;
    source.buffer = buffer;
    source.connect(ctx.destination);
    await new Promise<void>((resolve) => {
      const cap = setTimeout(
        () => {
          source.stop();
          resolve();
        },
        l.ms - offset + 300,
      );
      source.onended = () => {
        clearTimeout(cap);
        resolve();
      };
      source.start(0, offset / 1000);
    });
    if (key !== epoch) return;
    caption().textContent = "";
    voice = undefined;
    bus.gain.value = 1;
  }
}
