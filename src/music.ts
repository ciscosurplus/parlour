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
export async function speak(
  next: string,
  lines: { ms: number; file?: string; text: string }[],
) {
  const key = ++epoch;
  voice?.stop();
  caption().textContent = "";
  phase = next;
  index = 0;
  bus.gain.value = 0.18;
  for (const l of lines) {
    caption().textContent = l.text;
    await new Promise<void>((resolve) => {
      const fallback = () => setTimeout(resolve, Math.min(l.ms, 2500));
      if (!l.file) return fallback();
      let expired = false;
      const timer = setTimeout(() => {
        expired = true;
        resolve();
      }, l.ms + 300);
      fetch(l.file)
        .then((r) => r.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((buffer) => {
          if (expired || key !== epoch) return;
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.onended = () => {
            clearTimeout(timer);
            resolve();
          };
          voice = source;
          source.start();
        })
        .catch(fallback);
    });
    if (key !== epoch) return;
    voice?.stop();
  }
  bus.gain.value = 1;
}
