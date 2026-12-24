import { suspects } from "./rules.ts";
import { existsSync, readFileSync } from "node:fs";
import type tales from "../content/tall-tales.json";
import type numbers from "../content/numbers.json";
import type drawings from "../content/drawings.json";
const dir = "content";
function read(file: string) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    throw Error(file + " " + e);
  }
}
const ids = new Set<string>();
const str = (v: unknown) => typeof v === "string" && !!v.trim();
function load(
  name: string,
  prefix: string,
  min: number,
  check: (r: any) => boolean,
) {
  const file = dir + "/" + name + ".json",
    rows = read(file);
  if (!Array.isArray(rows) || rows.length < min)
    throw Error(file + " requires at least " + min + " records");
  rows.forEach((r, i) => {
    if (
      !r ||
      !str(r.id) ||
      !new RegExp("^" + prefix + "[a-z0-9-]+$").test(r.id) ||
      ids.has(r.id) ||
      !check(r)
    )
      throw Error(
        file + " invalid or duplicate record " + (i + 1) + " (" + r?.id + ")",
      );
    ids.add(r.id);
  });
  return rows;
}
function options(r: any, a: string) {
  return (
    str(a) &&
    Array.isArray(r.decoys) &&
    r.decoys.length === 3 &&
    r.decoys.every(str) &&
    new Set([a, ...r.decoys].map((x) => x.trim().toLowerCase())).size === 4
  );
}
const source = (r: any) =>
  typeof r.sourceUrl === "string" && /^https?:\/\//.test(r.sourceUrl);
export const tt: typeof tales = load(
  "tall-tales",
  "tt-",
  4,
  (r) =>
    str(r.prompt) &&
    r.prompt.includes("____") &&
    options(r, r.answer) &&
    Array.isArray(r.alsoAccept) &&
    r.alsoAccept.every(str) &&
    r.kidFriendly === true &&
    source(r),
);
export const dr: typeof drawings = load("drawings", "dr-", 8, (r) =>
  options(r, r.title),
);
export const nu: typeof numbers = load(
  "numbers",
  "nu-",
  5,
  (r) =>
    str(r.question) &&
    typeof r.unit === "string" &&
    str(r.reveal) &&
    source(r) &&
    [r.min, r.max, r.answer, r.step].every(Number.isFinite) &&
    r.min <= r.answer &&
    r.answer <= r.max &&
    r.step > 0,
);
export const captions = new Map<string, string>();
for (const r of load(
  "lines",
  "",
  1,
  (r) => str(r.text) && (r.spoken === undefined || str(r.spoken)),
))
  captions.set(r.id, r.text);
const fixed =
  "welcome secret tales-intro draw-intro numbers-intro ten-seconds times-up write-now vote-now truth nobody-knew everybody-knew draw-now guess-drawing closest exact clue-none-1 clue-none-2 clue-none-3 accuse accuse-locked drumroll caught escaped winner-tie again goodbye paused".split(
    " ",
  );
for (const n of [1, 2, 3])
  for (const key of [
    "lobby",
    "story",
    "hush",
    "spoiled",
    "clue-intro",
    "scores",
  ])
    fixed.push(key + "-" + n);
for (const trait of ["hat", "specs", "red", "pet"])
  for (const v of ["yes", "no"]) fixed.push("clue-" + trait + "-" + v);
for (const [slug] of suspects) fixed.push("winner-" + slug, "thief-" + slug);
for (const id of fixed)
  if (!captions.has(id)) throw Error("lines.json missing " + id);
export const jokes: { id: string; setup: string; punchline: string }[] = load(
  "jokes",
  "joke-",
  2,
  (r) => str(r.setup) && str(r.punchline),
);
for (const r of jokes) captions.set(r.id, r.setup);
// First speech after the 650 ms pause, detected at -40 dB and rounded up.
const punchAt: Record<string, number> = {
  "joke-01": 4844,
  "joke-02": 3840,
  "joke-03": 3642,
  "joke-04": 3218,
  "joke-05": 3427,
  "joke-06": 3948,
  "joke-07": 3635,
  "joke-08": 3707,
  "joke-09": 3449,
  "joke-10": 2931,
  "joke-11": 3822,
  "joke-12": 3185,
  "joke-13": 3319,
  "joke-14": 3632,
  "joke-15": 3285,
  "joke-16": 3411,
  "joke-17": 3156,
  "joke-18": 4399,
  "joke-19": 3453,
  "joke-20": 3488,
};
for (const r of tt) captions.set(r.id, r.prompt);
for (const r of nu) {
  r.question = r.question.replace("V and A museum", "V&A Museum");
  captions.set(r.id, r.question);
}
const path = "public/voice/manifest.json";
const voice = existsSync(path) ? read(path) : {};
if (!voice || Array.isArray(voice) || typeof voice !== "object")
  throw Error("Invalid " + path);
for (const [id, r] of Object.entries<any>(voice))
  if (
    !r ||
    !Number.isFinite(r.ms) ||
    r.ms <= 0 ||
    typeof r.file !== "string" ||
    r.file.split("/").pop() !== id + ".m4a"
  )
    throw Error(path + " invalid " + id);
export function line(id: string) {
  return {
    id,
    text: captions.get(id)!,
    punchline: jokes.find((j) => j.id === id)?.punchline,
    punchAt: punchAt[id],
    file: voice[id] ? "/voice/" + id + ".m4a" : undefined,
    ms: Math.min(15000, voice[id]?.ms ?? 2500),
  };
}
