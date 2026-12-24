export const suspects = [
  ["sprout", "Lady Araminta Sprout", "1001"],
  ["cranberry", "Colonel Cranberry", "0110"],
  ["parsnip", "Professor Parsnip", "0101"],
  ["clementine", "Dame Clementine", "1110"],
  ["butterworth", "Baron Butterworth", "0011"],
  ["thistle", "Miss Holly Thistle", "0000"],
  ["cracker", "Captain Cracker", "1010"],
  ["nutmeg", "Chef Nutmeg", "1101"],
];
export function shuffle<T>(a: T[]) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
export function clue(pool: number[], thief: number) {
  for (const i of shuffle([0, 1, 2, 3])) {
    const bit = suspects[thief][2][i],
      left = pool.filter((p) => suspects[p][2][i] === bit);
    if (left.length >= 2 && left.length < pool.length)
      return {
        left,
        id:
          "clue-" +
          ["hat", "specs", "red", "pet"][i] +
          (bit === "1" ? "-yes" : "-no"),
      };
  }
  return { left: pool, id: "clue-none-1" };
}
export function numberScore(guess: number, all: number[], answer: number) {
  const distance = Math.abs(guess - answer);
  return (
    ([1000, 600, 300][
      all.filter((n) => Math.abs(n - answer) < distance).length
    ] ?? 0) + (distance === 0 ? 500 : 0)
  );
}
export function verdict(right: number, total: number) {
  return { caught: right > total / 2, bonus: (total - right) * 750 };
}
