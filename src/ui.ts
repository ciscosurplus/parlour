import { suspects } from "./rules.ts";
export type Guest = {
  name: string;
  id: number;
  score: number;
  online: boolean;
  removed: boolean;
  delta: number;
};
export type Send = (type: string, data?: Record<string, unknown>) => void;
export const main = document.querySelector("main")!;
export function tag<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  kind: K,
  cls = "",
  text = "",
) {
  const n = document.createElement(kind);
  n.className = cls;
  n.textContent = text;
  parent.append(n);
  return n;
}
export const box = (p: HTMLElement, c: string, t = "") => tag(p, "div", c, t);
export const badge = (p: HTMLElement, text: string, colour = "gold") =>
  tag(p, "span", "badge badge--" + colour, text);
export function button(
  p: HTMLElement,
  label: string,
  click: () => void,
  cls = "btn btn--primary btn--full",
) {
  const b = tag(p, "button", cls, label);
  b.type = "button";
  b.onclick = click;
  return b;
}
export function image(p: HTMLElement, id: number, cls: string, full = false) {
  const img = tag(p, "img", cls);
  const slug =
    id < 0 ? "figgis" : "suspects/" + suspects[id][0] + (full ? "" : "-thumb");
  img.alt = id < 0 ? "Mr Figgis" : suspects[id][1];
  img.src = "/art/" + slug + ".webp";
  img.onerror = () => {
    const alt = box(p, "badge badge--paper", img.alt.split(" ").at(-1)![0]);
    img.replaceWith(alt);
  };
  return img;
}
export const role = (id: number) => suspects[id][1];
export const traits = (id: number) =>
  [
    "Hat · Pug",
    "Spectacles · Red",
    "Spectacles · Owl",
    "Hat · Spectacles · Red",
    "Red · Goose",
    "No hat, specs, red or pet",
    "Hat · Red",
    "Hat · Spectacles · Mouse",
  ][id];
export const points = (x: number) => x.toLocaleString("en-GB");
// Calendar years are unitless. Durations (including years) are quantities.
export function formatGuess(value: number, unit: string) {
  return unit === "" ? String(value) : points(value);
}
export const rank = (a: Guest[], p: Guest) =>
  1 + a.filter((x) => x.score > p.score).length;
export const sorted = (a: Guest[]) =>
  a.filter((p) => !p.removed).sort((x, y) => y.score - x.score);
export const letter = (i: number) => String.fromCharCode(i + 65);
export const rounds = ["", "Tall Tales", "Sketchy Evidence", "Wild Guess"];

// Keep a name indivisible, including spaces. Fit only unusually wide labels
// horizontally so the TV type keeps its full height at both resolutions.
export function nickname(parent: HTMLElement, text: string) {
  const slot = tag(parent, "span", "nickname");
  const ink = tag(slot, "span", "", text);
  const fit = () => {
    if (!ink.offsetWidth || !slot.clientWidth) return;
    const scale = Math.min(1, slot.clientWidth / ink.offsetWidth);
    ink.style.transform = scale < 1 ? "scaleX(" + scale + ")" : "";
  };
  const observer = new ResizeObserver(fit);
  observer.observe(slot);
  observer.observe(ink);
}
export function clueBadge(text: string) {
  const phrase = text.replace(/^The thief /, "").replace(/\.$/, "");
  return phrase.charAt(0).toUpperCase() + phrase.slice(1);
}
