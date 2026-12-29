import * as T from "three";
import geo from "./geo.json" with { type: "json" };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  mix = (a, b, t) => a + (b - a) * t,
  tau = 2 * Math.PI;
let r = 2398;
export function rand() {
  r = (1664525 * r + 1013904223) >>> 0;
  return r / 4294967296;
}
export const range = (a, b) => mix(a, b, rand()),
  choose = (arr) => arr[Math.floor(rand() * arr.length)];
const points = [],
  way = (id) => geo.ways[id];
function add(x, z, h = 0) {
  points.push(V(x, h, z));
}
for (const [x, z] of way(345984427).slice(0, 4)) add(x, z);
add(216, 552, -1);
add(250, 648, -3);
add(270, 717, -9);
add(261, 749, -13);
add(230, 777, -17);
const first = way(831047009);
add(...first[1], -20);
add(...first[2], -22);
for (let id of [672167671, 672167683, 1564776522])
  for (const [x, z] of way(id).slice(1)) {
    if (points.at(-1).x - x < 19) continue;
    if (x < -790) break;
    add(x, z, -22 + clamp((-x - 290) / 510) * 9);
  }
// Fictional elevated chicanes reconnect to the measured river approach.
add(-859, 835, -9);
add(-960, 837, -6);
add(-1024, 815, -4);
add(-1060, 759, -3);
add(-1068, 695, -2);
add(-1102, 649, 0);
add(-1163, 641, 2);
add(-1227, 666, 3);
for (const [x, z] of way(1564776522).slice(-4))
  if (points.at(-1).x - x > 30) add(x, z, 3);
add(-1542, 499, 1);
add(-1640, 491, 0);
add(-1798, 486, 0);
const curve = new T.CatmullRomCurve3(points, false, "centripetal");
// Resolve short bends as well as long bridge spans before sampling once per metre.
curve.arcLengthDivisions = 16000;
const len = curve.getLength();
export const goal = Math.round(len - 180);
const rail = [];
for (let i = 0; i <= Math.floor(len); i++) {
  const p = curve.getPointAt(i / len),
    u = curve.getTangentAt(i / len),
    side = V(-u.z, 0, u.x).normalize();
  rail.push({ p, u, side, angle: Math.atan2(u.x, u.z) });
}
export const base = (i) => rail[clamp(Math.round(i), 0, rail.length - 1)];
export function at(s, off = 0, y = 0) {
  const a = base(Math.floor(s)),
    b = base(Math.floor(s) + 1),
    q =
      s < 0
        ? a.p.clone().addScaledVector(a.u, s)
        : a.p.clone().lerp(b.p, s % 1);
  return q.addScaledVector(a.side, off).add(V(0, y, 0));
}
export const bend = (s) => {
  const a = base(s - 7).u,
    b = base(s + 7).u;
  return (a.x * b.z - a.z * b.x) / 14;
};
export const near = (x, z, d) => {
  for (let i = 0; i < rail.length; i += 8) {
    const p = rail[i].p;
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < d * d) return true;
  }
  return false;
};
export const section = (s) =>
  s < 673 ? 0 : s < 1140 ? 1 : s < 1590 ? 2 : s < 1920 ? 3 : 4;
export { geo };
