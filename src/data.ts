import { existsSync, readFileSync } from "node:fs";
import type tales from "../test/fixtures/tall-tales.json";
import type numbers from "../test/fixtures/numbers.json";
import type drawings from "../test/fixtures/drawings.json";
const dir = existsSync("content") ? "content" : "test/fixtures";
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
  3,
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
  4,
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
for (const r of read("test/fixtures/lines.json"))
  if (!captions.has(r.id)) throw Error("lines.json missing " + r.id);
for (const r of load(
  "jokes",
  "joke-",
  1,
  (r) => str(r.setup) && str(r.punchline),
))
  captions.set(r.id, r.setup + " " + r.punchline);
for (const r of tt) captions.set(r.id, r.prompt);
for (const r of nu) captions.set(r.id, r.question);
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
    text: captions.get(id)!,
    file: voice[id] ? "/voice/" + id + ".m4a" : undefined,
    ms: Math.min(15000, voice[id]?.ms ?? 2500),
  };
}
