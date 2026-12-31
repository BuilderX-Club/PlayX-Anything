export type D = "U" | "R" | "D" | "L" | "W";
export const dirs: D[] = ["U", "R", "D", "L", "W"];
export const diff = { U: -7, R: 1, D: 7, L: -1, W: 0 };
export const arrows = { U: "↑", R: "→", D: "↓", L: "←", W: "•" };
export const maps = [
  ["#..#..#", "..a#...", ".S.A.G.", "...#.*.", "#..#..#"],
  ["...#...", "..a#.G.", ".#.#.#.", "S..A!..", "..*#..."],
  ["a.b####", ".#.##*.", "S.A.B.G", "..#.#..", "..#.#.#"],
  ["#..##.G", "#b.#.B#", "#.#A!.*", "#.#.###", "#a.S..#"],
  ["##b.a..", "*.####.", "GA.B.AS", "..##...", "..##..."],
  ["a.b.c##", ".#####*", "S.A!B.C", "..####.", "#..###G"],
];
export const reprise = [
  ["#..#..#", "...#a..", ".G.A...", ".*.#..S", "#..#..#"],
  ["...#..S", ".G.#a..", ".#.#.#.", "..!A...", "...#*.."],
  ["####b.a", ".*##.#.", "G.B.A..", "..#.#..", "#.#.#S."],
  ["G.##..#", "#B.#.b#", "*.!A#.#", "###.#S#", "#....a#"],
  [".Sa.b##", ".####.*", ".A.B.AG", "...##..", "...##.."],
  ["##c.b.a", "*#####S", "C.B!A..", ".####..", "G###..#"],
];
export class Room {
  readonly grid: string;
  readonly home: number;
  readonly prize: number;
  readonly seals: number[];
  constructor(
    readonly n: number,
    readonly encore = false,
  ) {
    this.grid = (encore ? reprise : maps)[n].join("");
    this.home = this.grid.indexOf("S");
    this.prize = this.grid.indexOf("G");
    this.seals = Array.from("abc", (c) => this.grid.indexOf(c));
  }
  move(p: number, d: D) {
    const q = p + diff[d];
    return q < 0 ||
      q >= 35 ||
      Math.abs((p % 7) - (q % 7)) > 1 ||
      this.grid[q] === "#"
      ? -1
      : q;
  }
  trap(p: number, t: number) {
    const c = this.grid[p];
    return c === "!" ? t % 2 === 1 : c === "~" ? t % 2 === 0 : false;
  }
  gate(p: number) {
    return "ABC".indexOf(this.grid[p]);
  }
}
export type State = {
  p: number;
  t: number;
  line: string;
  ghost: number[];
  medal: boolean;
  win: boolean;
  fall: boolean;
};
export const start = (room: Room): State => ({
  p: room.home,
  t: 0,
  line: "",
  ghost: [],
  medal: false,
  win: false,
  fall: false,
});
export const echo = (s: State, k = 0) =>
  s.ghost[Math.min(s.t + k, s.ghost.length - 1)] ?? -1;
export const maxTape = 8;
export function step(r: Room, s: State, d: D | "E") {
  if (s.fall || s.win) return "ended";
  if (d === "E") {
    if (s.ghost.length || !s.line.length) return "unavailable";
    const ghost = [r.home];
    for (const a of s.line) ghost.push(r.move(ghost[ghost.length - 1], a as D));
    return { ...start(r), line: s.line, ghost };
  }
  const q = r.move(s.p, d);
  if (q < 0) return "wall";
  if (r.gate(q) >= 0 && echo(s, 1) !== r.seals[r.gate(q)]) return "locked";
  if (!s.ghost.length && s.line.length >= maxTape) return "full";
  const t = s.t + 1;
  return {
    p: q,
    t,
    line: s.ghost.length ? s.line : s.line + d,
    ghost: s.ghost,
    fall: r.trap(q, t),
    medal: s.medal || r.grid[q] === "*",
    win: q === r.prize,
  };
}
export class Run {
  readonly room: Room;
  state: State;
  history: State[] = [];
  constructor(n = 0, encore = false) {
    this.room = new Room(n, encore);
    this.state = start(this.room);
  }
  act(a: D | "E" | "Z" | "N" | "X") {
    if (a === "N") {
      this.history = [];
      this.state = start(this.room);
      return "reset";
    }
    if (a === "X" && this.state.ghost.length) {
      while (this.history.length && this.state.ghost.length)
        this.state = this.history.pop()!;
      return "back";
    }
    if (a === "Z") {
      const last = this.history.pop();
      if (last) this.state = last;
      return last ? "undo" : "unavailable";
    }
    if (a === "X") return "unavailable";
    const before = this.state,
      next = step(this.room, before, a);
    if (typeof next === "string") return next;
    this.history.push(before);
    this.state = next;
    return next.fall
      ? "alarm"
      : next.win
        ? "win"
        : a === "E"
          ? "rewind"
          : "walk";
  }
  status() {
    const s = this.state;
    return [
      this.room.n + 1,
      s.win ? "won" : s.fall ? "alarm" : s.ghost.length ? "duet" : "record",
      s.p,
      s.t,
      echo(s),
      Number(s.medal),
      s.line || "-",
    ].join(" ");
  }
}
// Search only on explicit hint requests. Every proposed route is replayed by the same rules.
export function guide(r: Room, s: State): string {
  if (s.fall) return "Z";
  if (s.win) return "F";
  const fixed = s.ghost.length > 0;
  let best = "",
    cost = 1e6;
  for (
    let size = Math.max(1, s.line.length);
    size <= (fixed ? s.line.length : maxTape);
    size++
  ) {
    const tape = [r.home];
    for (const a of s.line) tape.push(r.move(tape[tape.length - 1], a as D));
    const time = fixed ? s.t : 0;
    const q = [
      {
        p: fixed ? s.p : r.home,
        e: tape[Math.min(time, tape.length - 1)],
        a: "",
        b: "",
      },
    ];
    const visited = new Set<number>();
    for (let i = 0; i < q.length; i++) {
      const v = q[i],
        t = time + v.b.length;
      if (v.a.length + v.b.length >= cost) continue;
      const id = ((Math.min(t, size) * 2 + (t % 2)) * 35 + v.p) * 35 + v.e;
      if (visited.has(id)) continue;
      visited.add(id);
      if (v.p === r.prize) {
        cost = v.a.length + v.b.length;
        best = v.a + (fixed ? "" : "E") + v.b;
        break;
      }
      const recorded = t < s.line.length,
        choose = t < size && !recorded;
      for (const k of choose ? dirs : ["W" as D]) {
        const e = recorded ? tape[t + 1] : choose ? r.move(v.e, k) : v.e;
        if (e < 0 || r.gate(e) >= 0 || (t < size && r.trap(e, t + 1))) continue;
        for (const d of dirs) {
          const p = r.move(v.p, d);
          if (
            p < 0 ||
            r.trap(p, t + 1) ||
            (r.gate(p) >= 0 && r.seals[r.gate(p)] !== e)
          )
            continue;
          q.push({ p, e, a: choose ? v.a + k : v.a, b: v.b + d });
        }
      }
    }
  }
  return best[0] || "Z";
}
