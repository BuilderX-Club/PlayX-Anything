// Each edge of the puzzle graph is a complete player choice, including any current.
export const levels = [
  {
    name: "初萤",
    en: {
      name: "First light",
      rule: "Tap a glowing pad. Collect every firefly, then reach the lotus. Used pads sink.",
    },
    rule: "点亮圈内的荷叶跳过去。收齐萤火后去莲花，跳过的叶子会沉。",
    rows: ["S..#", ".#*.", ".*..", "##.X"],
  },
  {
    name: "听潮",
    en: {
      name: "Currents",
      rule: "Arrows sweep you to the next pad. You cannot stop on them.",
    },
    rule: "箭头叶会把你推向下一片叶，不能停留。",
    rows: [".#.X", ".*.^", "*.#*", "S>.."],
  },
  {
    name: "花信",
    en: {
      name: "Bloom",
      rule: "Touch the blue drop to raise a pad. Ride the current to collect fireflies.",
    },
    rule: "先踩蓝色水珠升起暗叶，再借水流去采萤。",
    rows: ["S..*", ".b#v", "*..X", "B>*."],
  },
] as const;
export type Position = {
  at: number;
  sunk: number;
  lights: number;
  bridge: boolean;
};
export const has = (bits: number, i: number) => (bits & (1 << i)) !== 0;
export const count = (bits: number) =>
  bits.toString(2).replaceAll("0", "").length;
export const arrows: Record<string, number> = {
  "^": -4,
  ">": 1,
  v: 4,
  "<": -1,
};
export function adjacent(a: number, b: number) {
  return (
    b >= 0 &&
    b < 16 &&
    Math.abs((a % 4) - (b % 4)) +
      Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) ===
      1
  );
}
export class Pond {
  readonly board: string;
  readonly target: number;
  readonly start: Position;
  readonly index: number;
  constructor(index: number) {
    this.index = index;
    this.board = levels[index].rows.join("");
    this.target = this.board.split("*").length - 1;
    this.start = {
      at: this.board.indexOf("S"),
      sunk: 0,
      lights: 0,
      bridge: false,
    };
  }
  status(p: Position) {
    if (this.board[p.at] === "X") return "won";
    return this.choices(p).length ? "play" : "stuck";
  }
  choices(p: Position) {
    return [p.at - 4, p.at + 1, p.at + 4, p.at - 1].filter((i) =>
      this.move(p, i),
    );
  }
  move(start: Position, to: number) {
    if (this.board[start.at] === "X") return null;
    let p = start;
    const path: Position[] = [];
    while (true) {
      const cell = this.board[to];
      if (
        !adjacent(p.at, to) ||
        has(p.sunk, to) ||
        cell === "#" ||
        (cell === "b" && !p.bridge) ||
        (cell === "X" && count(p.lights) < this.target)
      )
        return null;
      p = {
        at: to,
        sunk: p.sunk | (1 << p.at),
        lights: cell === "*" ? p.lights | (1 << to) : p.lights,
        bridge: p.bridge || cell === "B",
      };
      path.push(p);
      const step = arrows[cell];
      if (step === undefined) return path;
      to += step;
    }
  }
  // Search the same transitions used by the player. Hints never alter game state.
  solve(p: Position = this.start): number[] | null {
    if (this.board[p.at] === "X") return [];
    for (const i of this.choices(p)) {
      const after = this.move(p, i)!.slice(-1)[0];
      const rest = this.solve(after);
      if (rest) return [i, ...rest];
    }
    return null;
  }
}

// Return a history index, not a count. History contains whole decisions, including any forced hops.
export function solvableFork(pond: Pond, history: readonly Position[]) {
  for (let i = history.length - 1; i >= 0; i--) {
    const p = history[i];
    if (pond.choices(p).length > 1 && pond.solve(p)) return i;
  }
  return -1;
}
