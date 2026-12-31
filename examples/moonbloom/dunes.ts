// The place and its one rule: walk up to the seed stone, touch it, and the desert
// flowers. No engine here, so the rules run in a test without a page.
import {
  STEP,
  Walker,
  Wave,
  clamp,
  dist,
  noise,
  onMesh,
  random,
  smooth,
  type Point,
  type Solid,
} from "playx/walk";

export const EYE = 1.55;
export const CELL = 1.25;
export const EDGE = 56;
export const start: Point = { x: 2.6, z: 15 };
export const arch: Point = { x: 0, z: -4 };
export const stone: Point = { x: 0.15, z: -1.8 };

// Long dunes with one steep side, a rise that carries the arch and a hollow to start in.
function shape(x: number, z: number) {
  const across = x * 0.034 + z * 0.052 + noise(x * 0.017, z * 0.017) * 2.6;
  const turn = across - Math.floor(across);
  const crest = smooth(0, 0.72, turn) * (1 - smooth(0.72, 1, turn));
  const near = Math.exp(-((x - arch.x) ** 2 + (z - arch.z) ** 2) / 210);
  const far = smooth(EDGE - 14, EDGE + 40, Math.hypot(x, z));
  return (
    crest * (1.9 * (1 - near) + far * 7) +
    near * 2.5 +
    (noise(x * 0.13, z * 0.13) - 0.5) * 0.5
  );
}
// The place is level around the arch, so its feet do not hang in the air.
export const dune = (x: number, z: number) => {
  const flat = 1 - smooth(2.6, 6.5, Math.hypot(x - arch.x, z - arch.z));
  const h = shape(x, z);
  return h + (shape(arch.x, arch.z) - h) * flat;
};
export const ground = onMesh(dune, CELL);

// The same cacti and rocks every time. None of them stands on the way to the arch.
export type Thing = Point & { size: number; turn: number };
const near = (p: Point) => {
  const way = clamp((start.z - p.z) / (start.z - arch.z));
  return dist(p, {
    x: start.x + (arch.x - start.x) * way,
    z: start.z + (arch.z - start.z) * way,
  });
};
function place(count: number, key: number, apart: number, least: number) {
  const r = random(key, 5);
  const things: Thing[] = [];
  for (let i = 0; i < 4000 && things.length < count; i++) {
    const at = { x: (r() - 0.5) * 120, z: (r() - 0.5) * 120 };
    const thing = { ...at, size: least + r() * (1 - least), turn: r() * 6.3 };
    const out = Math.hypot(at.x, at.z) - EDGE;
    // Beyond the edge they are scenery. On it they would trap somebody.
    if (
      out < 6 &&
      Math.abs(out) > 1.6 &&
      near(at) > apart &&
      things.every((t) => dist(t, at) > apart)
    )
      things.push(thing);
  }
  return things;
}
export const cacti: Thing[] = [
  { x: -5.6, z: 3.2, size: 0.92, turn: 0.4 },
  { x: 8.4, z: -1.6, size: 0.7, turn: 2.2 },
  ...place(44, 17, 5.2, 0.45),
];
export const rocks = place(90, 41, 2.9, 0.16);
export const pillars: Solid[] = [-1, 1].map((side) => ({
  x: arch.x + side * 2,
  z: arch.z,
  r: 0,
  w: 0.62,
  h: 0.62,
}));
export const solids: Solid[] = [
  ...pillars,
  // Wider than it looks, so it never fills the view.
  { ...stone, r: 0.8 },
  ...cacti.map((c) => ({ x: c.x, z: c.z, r: c.size * 0.36 })),
  ...rocks.map((c) => ({ x: c.x, z: c.z, r: c.size * 0.72 })),
];

export class Night extends Walker {
  pitch = 0.07;
  // Metres walked. The view bobs with it, never with time.
  walked = 0;
  // The bloom crosses the desert in 6.5 seconds.
  readonly bloom = new Wave(60, 6.5);
  // Seconds left of "too far".
  far = 0;
  constructor() {
    super();
    this.reset();
  }
  reset() {
    this.x = start.x;
    this.z = start.z;
    this.yaw = Math.atan2(stone.x - start.x, start.z - stone.z);
    this.pitch = 0.07;
    this.speed = this.walked = this.far = 0;
    this.target = undefined;
    this.bloom.reset();
  }
  get close() {
    return dist(this, stone) < 2.3;
  }
  get phase() {
    if (this.bloom.time < 0)
      return this.far > 0 && !this.close ? "far" : "night";
    return this.bloom.progress < 1 ? "opening" : "bloom";
  }
  // Returns true when the stone answers.
  touch() {
    if (this.bloom.time >= 0) return false;
    if (!this.close) {
      this.far = 2.4;
      return false;
    }
    this.far = 0;
    this.bloom.start(stone);
    return true;
  }
  step(aside: number, ahead: number, run: boolean) {
    this.bloom.step();
    this.far = Math.max(0, this.far - STEP);
    const way = this.steer(aside, ahead, run ? 4.6 : 2.3);
    if (!way) return;
    this.walked += this.advance(way, solids, 0.3, (at) => {
      const d = Math.hypot(at.x, at.z);
      if (d > EDGE) {
        at.x *= EDGE / d;
        at.z *= EDGE / d;
      }
    });
  }
}
