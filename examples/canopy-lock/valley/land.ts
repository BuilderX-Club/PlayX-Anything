export const size = 160;
export type Point = { x: number; z: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (n: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, n));
export function step(a: number, b: number, n: number) {
  const v = clamp((n - a) / (b - a));
  return v * v * (3 - 2 * v);
}
export const river = (z: number) =>
  14 +
  step(47, 100, Math.abs(z)) *
    (16 * Math.sin(z * 0.049) + 5.8 * Math.sin(z * 0.091));
export const shore = (x: number, z: number) =>
  Math.abs(x - river(z)) -
  (9 +
    step(47, 99, Math.abs(z)) *
      (4 * Math.sin(z * 0.075 + 1) + 7 * Math.exp(-(((z + 90) / 17) ** 2))));
export const path = (x: number, z: number) =>
  Math.abs(x - river(z) + 7.4 + Math.sin(0.31 * z) * 1.5);
function hash(a: number, b: number) {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x: number, z: number) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = step(0, 1, x - i),
    v = step(0, 1, z - j);
  return (
    (1 - v) * ((1 - u) * hash(i, j) + u * hash(i + 1, j)) +
    v * ((1 - u) * hash(i, j + 1) + u * hash(i + 1, j + 1))
  );
}
export const bridge = (x: number, z: number) =>
  x >= 2.9 && x <= 25.1 && Math.abs(z + 12) < 2.35;
export const town = (x: number, z: number) =>
  (x >= -52 && x <= 3) || (x >= 25 && x <= 44);
export const deck = (x: number, z: number) =>
  (town(x, z) && Math.abs(z) < 48) || bridge(x, z);
export const terrain = (x: number, z: number) => {
  const blend = step(46, 68, Math.abs(z));
  const k = step(0, 5, Math.max(x < 14 ? -52 - x : x - 44, 0));
  const a = step(3, 6, x) * (1 - step(22, 25, x));
  const h = 1.14 - 2.5 * a;
  const y = h + (natural(x, z) - h) * Math.max(blend, k);
  if (x > 79 && x < 93 && z < -75 && z > -89)
    return (
      y + (natural(86, -82) - y) * (1 - step(2, 7, Math.hypot(x - 86, z + 82)))
    );
  return y;
};
// Same triangular grid as the rendered ground. Keep the feet in contact on slopes.
export function ground(x: number, z: number) {
  if (deck(x, z)) return 1.168;
  const a = Math.floor(x / 0.8) * 0.8,
    b = Math.floor(z / 0.8) * 0.8,
    u = (x - a) / 0.8,
    v = (z - b) / 0.8;
  const h = terrain(a + 0.8, b),
    k = terrain(a, b + 0.8);
  return u + v < 1
    ? h * u + k * v + terrain(a, b) * (1 - u - v)
    : h * (1 - v) + k * (1 - u) + terrain(a + 0.8, b + 0.8) * (u + v - 1);
}
function natural(x: number, z: number) {
  const d = shore(x, z),
    n = noise(x * 0.026 + 7, z * 0.026),
    f = noise(x * 0.106, z * 0.106 + 21);
  const undulate =
    (noise(x * 0.37, z * 0.37) - 0.5) * 0.16 +
    (noise(x * 0.96, z * 0.96) - 0.5) * 0.048;
  const hill =
    step(1, 49, d) * (2 + 12 * n + 1.5 * f) +
    step(45, 133, d) * (4 + 18 * noise(x * 0.019, z * 0.016 + 3));
  const ridge =
    step(16, 90, d) *
    Math.pow(1 - Math.abs(noise(x * 0.037, z * 0.035) * 2 - 1), 3) *
    1.7;
  return (
    0.19 * Math.min(d, 2) +
    hill +
    ridge +
    undulate +
    (f - 0.5) * (0.19 + step(1, 11, d) * 1.75)
  );
}
export const sites = [
  {
    x: -0.68,
    z: 3.2,
    zh: "杏霞河街",
    en: "Apricot Quay",
    tone: "#ff8123",
    yaw: 0.055,
  },
  {
    x: 13,
    z: -12,
    zh: "铸铁桥",
    en: "Iron Bridge",
    tone: "#38b3cb",
    yaw: 0.57,
  },
  { x: -74, z: 28, zh: "蕨林深处", en: "Fernwood", tone: "#84ae38", yaw: 1.56 },
  {
    x: 86,
    z: -82,
    zh: "紫雾岭",
    en: "Violet Ridge",
    tone: "#995ecb",
    yaw: -1.04,
  },
  {
    x: 40,
    z: 112,
    zh: "红松坡",
    en: "Ember Pines",
    tone: "#ff0020",
    yaw: -0.84,
  },
  {
    x: -22,
    z: 14,
    zh: "旧货巷",
    en: "Salvage Lane",
    tone: "#eb5981",
    yaw: -0.32,
  },
];
export function region(at: Point) {
  let r = 0,
    best = Infinity;
  sites.forEach((s, i) => {
    const d = dist(at, s);
    if (d < best) {
      r = i;
      best = d;
    }
  });
  return r;
}
export const seed = (x: number, z: number) => {
  let a = 1 + Math.floor(hash(x, z) * 2147483645);
  return () => (a = (a * 16807) % 2147483647) / 2147483647;
};
export type Obstacle = Point & { r: number; w?: number; h?: number };
export function pushOut(q: Point, b: Obstacle, r: number) {
  if (b.w && b.h) {
    const x = q.x - b.x,
      z = q.z - b.z,
      dx = b.w + r - Math.abs(x),
      dz = b.h + r - Math.abs(z);
    if (dx <= 0 || dz <= 0) return;
    if (dx < dz) q.x += Math.sign(x || 1) * dx;
    else q.z += Math.sign(z || 1) * dz;
  } else {
    const d = dist(q, b);
    if (d < b.r + r) {
      q.x = b.x + ((q.x - b.x) * (b.r + r)) / (d || 1);
      q.z = b.z + ((q.z - b.z) * (b.r + r)) / (d || 1);
    }
  }
}
export class Explore {
  objects = [
    { x: -0.59, z: 2.32 },
    { x: -0.83, z: 1.72 },
    { x: -1.21, z: 2.63 },
    { x: -1.54, z: 0.74 },
    { x: -0.24, z: -0.73 },
    { x: -0.86, z: -0.62 },
    { x: -0.28, z: -1.63 },
  ].map((a) => ({ ...a, vx: 0, vz: 0, roll: 0 }));
  bumped = 0;
  private kick() {
    for (const item of this.objects) {
      const dx = item.x - this.x,
        dz = item.z - this.z,
        d = Math.hypot(dx, dz);
      if (d < 0.32 && this.speed > 0.03) {
        if (Math.hypot(item.vx, item.vz) < 0.2) this.bumped++;
        const impulse = Math.max(0.9, this.speed * 1.1) / (d || 1);
        item.vx = dx * impulse;
        item.vz = dz * impulse;
      }
      const x = clamp(item.x + item.vx / 60, -1.78, 1.87);
      const z = clamp(item.z + item.vz / 60, -7, 6);
      if (Math.abs(x - item.x) < 0.00001) item.vx *= -0.4;
      if (Math.abs(z - item.z) < 0.00001) item.vz *= -0.4;
      item.roll += Math.hypot(item.x - x, item.z - z) / 0.075;
      item.x = x;
      item.z = z;
      item.vx *= 0.976;
      item.vz *= 0.976;
    }
  }
  x = sites[0].x;
  z = sites[0].z;
  yaw = 0.055;
  pitch = 0.13;
  range = 1.46;
  facing = 1.65;
  travel = 0;
  motion = 0;
  striding = false;
  speed = 0;
  target?: Point;
  tone = 6;
  before = 6;
  wave = 1;
  origin: Point = { x: 0, z: 0 };
  found = new Set<number>();
  visited = new Set<number>([0]);
  route: Point[] = [];
  get area() {
    return region(this);
  }
  get swim() {
    return ground(this.x, this.z) < -0.09;
  }
  get y() {
    return Math.max(-0.085, ground(this.x, this.z));
  }
  get nearest() {
    return dist(this, sites[this.area]);
  }
  jump(i: number) {
    const s = sites[i];
    this.x = s.x;
    this.z = s.z;
    this.yaw = s.yaw;
    this.pitch = 0.19;
    this.facing = 1.61 - s.yaw;
    this.range = 1.48;
    this.visited.add(i);
    this.target = undefined;
    this.route = [];
    this.speed = 0;
  }
  dye() {
    if (this.wave < 0.45) return;
    this.before = this.tone;
    this.tone = this.area;
    this.found.add(this.tone);
    this.wave = 0;
    this.origin = { x: this.x, z: this.z };
  }
  tick(dx: number, dy: number, fast: boolean, solid: Obstacle[]) {
    this.wave = Math.min(1, this.wave + 1 / 190);
    if (dx || dy) this.target = undefined;
    let x = dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw),
      z = dx * Math.sin(this.yaw) - dy * Math.cos(this.yaw);
    if (this.target) {
      x = this.target.x - this.x;
      z = this.target.z - this.z;
      if (Math.hypot(x, z) < 0.065) {
        this.target = undefined;
        x = z = 0;
      }
    }
    const m = Math.hypot(x, z);
    this.speed +=
      (m
        ? (fast ? 4.3 : 1.42) * (this.swim ? 0.66 : 1) - this.speed
        : -this.speed) * 0.25;
    this.striding = false;
    this.kick();
    if (!m) return;
    const a = Math.atan2(x, z) - this.facing;
    this.facing += Math.atan2(Math.sin(a), Math.cos(a)) * 0.29;
    let nx = this.x + (this.speed * x) / m / 60,
      nz = this.z + (this.speed * z) / m / 60;
    const point = { x: nx, z: nz };
    for (const b of solid)
      if (Math.abs(b.x - this.x) < 6 && Math.abs(b.z - this.z) < 6)
        pushOut(point, b, 0.14);
    nx = point.x;
    nz = point.z;
    const old = { x: this.x, z: this.z };
    this.x = clamp(nx, -size, size);
    this.z = clamp(nz, -size, size);
    const delta = dist(old, this);
    this.travel += delta;
    this.striding = delta > 0.0001;
    // Bound gait cadence during the accelerated sandbox run.
    this.motion += Math.min(0.009, delta);
    this.visited.add(this.area);
    if (delta < 0.0001) this.target = undefined;
    if (!this.route.length || dist(this.route.at(-1)!, this) > 0.18) {
      this.route.push({ x: this.x, z: this.z });
      if (this.route.length > 260) this.route.shift();
      for (let i = this.route.length - 16; i >= 0; i--) {
        if (dist(this.route[i], this) > 0.26) continue;
        let area = 0;
        for (let j = i; j < this.route.length - 1; j++) {
          const a = this.route[j],
            b = this.route[j + 1];
          area +=
            (a.x - this.x) * (b.z - this.z) - (a.z - this.z) * (b.x - this.x);
        }
        if (Math.abs(area) > 1.7) {
          this.dye();
          this.route = [];
          break;
        }
      }
    }
  }
}
