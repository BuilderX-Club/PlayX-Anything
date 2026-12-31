export type Point = { x: number; z: number };
export const p = (x: number, z: number): Point => ({ x, z });
export const len = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const limit = 7.45;
export function clamp(a: Point) {
  const f = Math.max(1, Math.hypot(a.x, a.z) / limit);
  return p(a.x / f, a.z / f);
}
export const levels = [
  {
    buds: [p(0, 0)],
    thorns: [],
    hint: [p(-3.5, 2.5), p(3.5, 2.5), p(3.5, -2.5), p(-3.5, -2.5)],
  },
  {
    buds: [p(-2, -0.8), p(2, 0.8)],
    thorns: [p(0, -3.9)],
    hint: [p(-4, 2.5), p(4, 2.5), p(4, -2.5), p(-4, -2.5)],
  },
  {
    buds: [p(-3, -1.6), p(3, -1.6), p(0, 3)],
    thorns: [p(0, 0)],
    hint: [
      p(-5, -3.5),
      p(-1.5, -3.5),
      p(0, 1.4),
      p(1.5, -3.5),
      p(5, -3.5),
      p(4, 4.5),
      p(-4, 4.5),
    ],
  },
];
export function inside(path: Point[], q: Point) {
  let bit = false;
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const a = path[j],
      b = path[i];
    if (
      a.z > q.z !== b.z > q.z &&
      q.x < ((b.x - a.x) * (q.z - a.z)) / (b.z - a.z) + a.x
    )
      bit = !bit;
  }
  return bit;
}
export function judge(level: number, path: Point[]) {
  const { buds, thorns } = levels[level];
  if (thorns.some((k) => inside(path, k))) return "thorn";
  const n = buds.filter((k) => inside(path, k)).length;
  return n === buds.length ? "bloom" : n ? "together" : "empty";
}
type Result = ReturnType<typeof judge> | "start" | "walk" | "clear" | "finish";
export class Walk {
  at = p(-3.5, 2.5);
  direction = Math.PI / 2;
  distance = 0;
  line: Point[] = [this.at];
  route: Point[] = [];
  level = 0;
  hue = 0;
  lastHue = 0;
  wave = 1;
  center = this.at;
  result: Result = "start";
  notice = 0;
  walking = false;
  completed = false;
  showHint = false;
  revision = 0;
  loop: Point[] = [];
  petals = 0;
  get board() {
    return levels[this.level];
  }
  clear() {
    this.route = [];
    this.line = [this.at];
    this.loop = [];
    this.revision++;
    this.notice = 50;
    this.result = "clear";
  }
  aim(pos: Point, append = false) {
    if (!append) this.route = [];
    const q = clamp(pos);
    const prev = this.route.at(-1) ?? this.at;
    if (len(prev, q) > 0.09 && this.route.length < 500) this.route.push(q);
  }
  private close(index: number) {
    const polygon = this.line.slice(index);
    this.result = judge(this.level, polygon);
    this.notice = 92;
    this.loop = polygon;
    this.line = [this.at];
    this.revision++;
    this.route = [];
    if (this.result !== "bloom") return;
    this.lastHue = this.hue;
    this.hue = this.level + 1;
    this.wave = 0;
    this.center = this.at;
    this.petals += this.board.buds.length;
    this.level = (this.level + 1) % levels.length;
    this.showHint = false;
    if (!this.level) {
      this.completed = true;
      this.result = "finish";
      this.notice = 148;
    }
  }
  step(x = 0, z = 0) {
    if (this.notice > 0) this.notice--;
    this.wave = Math.min(1, this.wave + 1 / 85);
    this.walking = false;
    if (x || z) this.route = [];
    let target = this.route[0];
    if (target) {
      x = target.x - this.at.x;
      z = target.z - this.at.z;
    }
    const size = Math.hypot(x, z);
    if (!size) {
      if (target) this.route.shift();
      return;
    }
    const speed = target ? Math.min(0.1, size) : 0.1;
    const next = clamp(
      p(this.at.x + (speed * x) / size, this.at.z + (speed * z) / size),
    );
    if (target && size <= 0.10001) this.route.shift();
    const moved = len(next, this.at);
    if (moved < 0.00001) return;
    this.walking = true;
    const yaw =
      Math.atan2(next.x - this.at.x, next.z - this.at.z) - this.direction;
    this.direction += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * 0.34;
    this.distance += moved;
    this.at = next;
    if (!this.notice) this.result = "walk";
    if (len(this.line.at(-1)!, next) < 0.143) return;
    this.line.push(next);
    this.revision++;
    if (this.line.length > 640) this.line.shift();
    // Allow imperfect finger paths, but ignore backtracking along the same line.
    let distance = 0;
    for (let i = this.line.length - 2; i >= 0; i--) {
      distance += len(this.line[i], this.line[i + 1]);
      if (distance < 3.3 || len(next, this.line[i]) > 0.46) continue;
      let area = 0;
      for (let j = i; j < this.line.length - 1; j++) {
        const a = this.line[j],
          b = this.line[j + 1];
        area +=
          (a.x - next.x) * (b.z - next.z) - (a.z - next.z) * (b.x - next.x);
      }
      if (Math.abs(area) > 1.8) {
        this.close(i);
        break;
      }
    }
  }
}
