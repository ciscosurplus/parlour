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
export function clue(pool: number[], thief: number, used: string[] = []) {
  const choices = shuffle(
    ["hat", "specs", "red", "pet"].map((name, i) => {
      const bit = suspects[thief][2][i];
      return {
        id: "clue-" + name + (bit === "1" ? "-yes" : "-no"),
        left: pool.filter((p) => suspects[p][2][i] === bit),
      };
    }),
  ).filter((c) => !used.includes(c.id));
  return (
    choices.find((c) => c.left.length >= 2 && c.left.length < pool.length) ??
    choices.find((c) => c.left.length === pool.length) ?? {
      left: pool,
      id: ["clue-none-1", "clue-none-2", "clue-none-3"].find(
        (id) => !used.includes(id),
      )!,
    }
  );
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
