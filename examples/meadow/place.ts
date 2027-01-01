// The little world, as plain numbers: the lie of the land, what stands where and what can
// be climbed. No engine, so rules and pictures read the same place.
import { dist, noise, random, smooth, type Point } from "playx/walk";

export const start: Point = { x: 0.6, z: 9.5 };
export const seed: Point = { x: 0, z: -2 };
// Half the width of the gray hall. The ground is level a little farther than that.
export const HALL = 21;
export const LEVEL = 24;
// The world ends where the wind turns you round.
export const middle: Point = { x: -4, z: -38 };
export const EDGE = 66;

// Still water: a lake to cross in the air, and a pool to wade in under the waterfall.
export const lake = { x: -36, z: -40, r: 13, level: -0.5, bed: -3 };
export const pool = { x: -13, z: -74, r: 4.2, level: 2.7, bed: 2.1 };
export const knoll = { x: 33, z: -30, high: 8.5 };
export const cliffAt: Point = { x: -14, z: -84 };
export const FOOT = 3;

// The middle of the path. Sines only: paint.ts says the same to the shaders, and two kinds
// of noise would not agree.
export const trail = (z: number) =>
  1.9 * Math.sin(z * 0.11 + 1.1) + 0.7 * Math.sin(z * 0.26 + 0.4) - 0.9;
export function hill(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < LEVEL) return 0;
  const vale = 0.16 + 0.84 * smooth(4, 21, Math.abs(x - trail(z)));
  const roll =
    2.5 +
    1.5 * Math.sin(x * 0.073 + z * 0.031 + 0.4) +
    1.2 * Math.sin(z * 0.084 - x * 0.043 + 2.1);
  const high =
    9 +
    4.5 * Math.sin(x * 0.027 + 1.2) * Math.cos(z * 0.019 + 0.5) +
    2.4 * Math.sin(x * 0.061 - z * 0.047);
  // High ground closes the view on all sides.
  const out = Math.hypot(x - middle.x, z - middle.z);
  let h =
    smooth(LEVEL, 46, r) * roll * vale +
    smooth(EDGE - 12, EDGE + 60, out) * high * 1.5;
  h += knoll.high * Math.exp(-((x - knoll.x) ** 2 + (z - knoll.z) ** 2) / 130);
  const foot = Math.hypot((x - cliffAt.x) * 0.55, z - cliffAt.z);
  h += (FOOT - h) * (1 - smooth(13, 27, foot));
  for (const w of [lake, pool]) {
    const wet = 1 - smooth(w.r * 0.6, w.r * 1.45, Math.hypot(x - w.x, z - w.z));
    h += (w.bed - h) * wet;
  }
  return h;
}

export type Kind = "round" | "tall" | "pine";
export type Tree = Point & {
  size: number;
  turn: number;
  kind: Kind;
  gold: boolean;
};
// Anything with a level top: you can stand on it and climb its sides.
export type Crag = Point & { r: number; top: number };
export type Rock = Crag & { turn: number };
export type Bush = Point & { size: number; turn: number };

const tree = (
  x: number,
  z: number,
  size: number,
  turn: number,
  kind: Kind = "round",
  gold = false,
): Tree => ({ x, z, size, turn, kind, gold });
// In the hall, set by hand for the first view. The first tree is the landmark.
export const grove: Tree[] = [
  tree(5.4, -13.2, 1.1, 0.5),
  tree(-8.2, -16.8, 1, 2.1, "tall", true),
  tree(-16.5, -9.5, 1.05, 4),
  tree(15.8, -15.6, 1.18, 1.3),
  tree(17.5, 1.8, 1, 2.9, "tall"),
  tree(-17.2, 5.4, 1.15, 0.2, "pine"),
  tree(13.6, 15.6, 1.05, 3.6),
  tree(-11.8, 16.8, 0.95, 5.1, "tall", true),
];
const rock = (
  x: number,
  z: number,
  r: number,
  top: number,
  turn: number,
): Rock => ({
  x,
  z,
  r,
  top,
  turn,
});
export const rocks: Rock[] = [
  rock(8.8, -5.2, 1.3, 0.95, 0.6),
  rock(11.4, -7.2, 1.9, 1.75, 2.4),
  rock(-7.6, -4.4, 1.25, 0.8, 4.2),
  rock(-13, -14.6, 2, 1.6, 1.2),
  rock(-9.8, 7.8, 1.5, 0.9, 3.1),
  rock(9.6, 8.4, 1.15, 0.85, 5.5),
];
export const bushes: Bush[] = [
  { x: -5.2, z: -14, size: 1, turn: 1 },
  { x: 9.2, z: -14.6, size: 1.15, turn: 2 },
  { x: 13.2, z: -4.4, size: 1.05, turn: 3 },
  { x: -10.6, z: -6.4, size: 1.1, turn: 4 },
  { x: -14.4, z: -1.2, size: 1.3, turn: 5 },
  { x: 14.8, z: 6.6, size: 1.2, turn: 6 },
  { x: -7, z: 13.8, size: 1, turn: 2.5 },
  { x: 6.8, z: 15.8, size: 1.1, turn: 0.7 },
];

// Outside: a tall stone in the open, a lookout by the lake and a pillar in the water.
const stand = (x: number, z: number, r: number, high: number, turn: number) =>
  rock(x, z, r, hill(x, z) + high, turn);
export const spire = stand(15, -38, 2.3, 8.5, 0.4);
export const lookout = stand(-19.5, -32, 2.6, 8, 1.9);
export const pillar = rock(lake.x, lake.z, 2.4, 2.2, 3.3);
export const boulders: Rock[] = [
  spire,
  lookout,
  pillar,
  stand(18.9, -36.6, 1.3, 1.5, 2),
  stand(-22.8, -29.6, 1.5, 2.2, 5),
  stand(6.4, -52, 2, 1.7, 1),
  stand(-9.5, -57, 1.6, 1.3, 4),
];
// The cliff is a stair of blocks for those who have the breath. The path of a climber goes
// up from the left, one rest on each top. The waterfall runs beside the highest.
const step = (along: number, out: number, r: number, top: number): Rock =>
  rock(cliffAt.x + along, cliffAt.z + out, r, top, along);
export const cliff: Rock[] = [
  step(-32, 7, 5, 9.5),
  step(-24, 2.5, 6.4, 19),
  step(-14.5, -0.5, 7, 30),
  step(-5.6, -3, 6, 39),
  step(6.4, -1, 6.8, 44),
  step(16.5, 1, 7.4, 34),
  step(26.5, -2, 7, 25),
  step(35, 3, 5.4, 13),
];
export const summit = cliff[4];
export const crags: Crag[] = [...rocks, ...boulders, ...cliff];

// Three wind chimes. Where one hangs says how to get there: climb, glide, or ride the rings.
export const chimes = [
  { x: spire.x, z: spire.z, y: spire.top },
  { x: pillar.x, z: pillar.z, y: pillar.top },
  { x: 8.5, z: -24.5, y: hill(8.5, -24.5) },
];
// Rings of petals in the air from the knoll to above the third chime. They sink as a glider
// does, a fifth of a metre for each metre, so one leap carries through them all.
export const rings = [0, 1, 2, 3, 4].map((i) => {
  const t = i / 4,
    x = knoll.x - 1 + (11.5 - knoll.x) * t,
    z = knoll.z + 1 + (-25.5 - knoll.z) * t + Math.sin(t * Math.PI) * 4;
  return { x, z, y: hill(knoll.x, knoll.z) + 1.7 - 4.6 * t };
});
// Warm air before the cliff. It rises once all three have sounded.
export const draught = { x: pool.x + 0.5, z: pool.z + 2, r: 4.5, top: 52 };

// Beyond the hall the same wood goes on, in groups of one kind.
const special: [Point, number][] = [
  [spire, 9],
  [lookout, 8],
  [lake, lake.r + 5],
  [knoll, 11],
  [draught, 11],
  ...cliff.map((c): [Point, number] => [c, c.r + 5]),
  ...chimes.map((c): [Point, number] => [c, 6]),
  ...rings.map((c): [Point, number] => [c, 6]),
  ...boulders.map((c): [Point, number] => [c, c.r + 3.5]),
  // The way the lookout's glider flies.
  [{ x: -27, z: -36 }, 7],
];
function beyond(count: number) {
  const r = random(23, 9);
  const more: Tree[] = [];
  for (let i = 0; i < 6000 && more.length < count; i++) {
    const a = r() * Math.PI * 2,
      far = 30 + 62 * r();
    const at = {
      x: middle.x * 0.6 + Math.cos(a) * far,
      z: middle.z * 0.6 + Math.sin(a) * far,
    };
    const mood = noise(at.x * 0.045 + 7, at.z * 0.045 + 3) + (r() - 0.5) * 0.25;
    const kind = mood < 0.34 ? "pine" : mood < 0.62 ? "round" : "tall";
    const size = 0.75 + r() * 0.6;
    if (
      Math.hypot(at.x, at.z) > 29 &&
      Math.abs(at.x - trail(at.z)) > (at.z < 0 ? 11 : 8) &&
      special.every(([p, wide]) => dist(p, at) > wide) &&
      // On the rim of the walk a tree would trap somebody.
      Math.abs(dist(at, middle) - EDGE) > 2 &&
      more.every((t) => dist(t, at) > (t.size + size) * 2.1)
    )
      more.push(
        tree(at.x, at.z, size, r() * 6.3, kind, kind === "tall" && mood > 0.72),
      );
  }
  return more;
}
export const wood = beyond(92);
export const girth = (t: Tree) => t.size * (t.kind === "round" ? 0.42 : 0.32);

// Metres to the nearest stone side, for the camera and for plants.
export const openness = (x: number, z: number) =>
  Math.min(...crags.map((c) => dist(c, { x, z }) - c.r));
export const inside = (x: number, z: number, y: number) =>
  crags.some((c) => y < c.top && dist(c, { x, z }) < c.r);
