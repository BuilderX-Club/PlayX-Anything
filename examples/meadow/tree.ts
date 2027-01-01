// Trees: a crown made of round masses, and a trunk that sends a limb into each of them.
// Three kinds: broad and round, upright like an egg, and a pine in tiers.
import * as THREE from "three";
import { random } from "playx/walk";
import {
  bushes,
  girth,
  grove,
  hill,
  seed,
  summit,
  wood,
  type Kind,
  type Tree,
} from "./place";
import { ledges } from "./cliff";
import { Leaves, type Mass } from "./leaf";
import { caster, coat, lit, type Air, type Coat } from "./paint";

const greens = ["#4f9a3f", "#479347", "#5aa03a", "#3b8745", "#6aa63a"];
const golds = ["#d3a521", "#d69a1c", "#cfae28"];
const pines = ["#2c7355", "#326f4b", "#276a5b"];

// Masses at size 1, in metres from the foot. The first is the heart.
function crown(kind: Kind, r: () => number): Mass[] {
  const list: Mass[] = [];
  const ring = (
    many: number,
    out: number,
    y: number,
    wide: number,
    high: number,
  ) => {
    const from = r() * 6.28;
    for (let i = 0; i < many; i++) {
      const a = from + ((i + (r() - 0.5) * 0.4) / many) * Math.PI * 2,
        far = out * (0.88 + r() * 0.24),
        k = 0.88 + r() * 0.24;
      list.push({
        x: Math.cos(a) * far,
        y: y + (r() - 0.5) * 0.5,
        z: Math.sin(a) * far,
        r: wide * k,
        h: high * k,
      });
    }
  };
  if (kind === "round") {
    list.push({ x: 0, y: 5.7, z: 0, r: 2, h: 1.6 });
    ring(6, 2.45, 4.75, 1.5, 1.05);
    ring(4, 1.45, 6.3, 1.4, 1.1);
    ring(1, 0.2, 7.3, 1.3, 0.95);
  } else if (kind === "tall") {
    list.push({ x: 0, y: 5.3, z: 0, r: 1.5, h: 2 });
    ring(5, 1.05, 3.95, 1.12, 0.92);
    ring(5, 1.1, 5.35, 1.12, 1.02);
    ring(3, 0.6, 6.7, 0.95, 0.95);
    ring(1, 0, 7.8, 0.68, 0.9);
  } else
    for (let i = 0; i < 7; i++) {
      const t = i / 6,
        y = 2.9 + 6.2 * t ** 0.94,
        wide = 1.15 - 0.88 * t;
      list.push({ x: 0, y, z: 0, r: wide, h: 0.5 + 0.35 * t });
      if (i < 6) ring(i < 2 ? 7 : 5, wide * 1.4, y - 0.4, wide * 0.6, 0.27);
    }
  return list;
}

// Tubes along curves, in one list. Each vertex knows the foot it grows from.
class Timber {
  private at: number[] = [];
  private foot: number[] = [];
  private color: number[] = [];
  private faces: number[] = [];
  tube(
    foot: Tree,
    y: number,
    line: THREE.Vector3[],
    thick: (t: number) => number,
    sides: number,
    paint: THREE.Color,
  ) {
    const curve = new THREE.CatmullRomCurve3(line),
      steps = line.length * 3;
    const along = new THREE.Vector3(),
      side = new THREE.Vector3(),
      front = new THREE.Vector3(),
      p = new THREE.Vector3();
    const first = this.at.length / 3;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      curve.getPoint(t, p);
      curve.getTangent(t, along);
      side.set(0.31, 0.02, 1).cross(along).normalize();
      front.crossVectors(along, side);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2,
          // Ridges run down into the roots.
          ridge = 1 + 0.16 * (1 - t) ** 3 * Math.sin(a * 3 + foot.turn),
          w = thick(t) * ridge;
        this.at.push(
          foot.x + p.x + (side.x * Math.cos(a) + front.x * Math.sin(a)) * w,
          y + p.y + (side.y * Math.cos(a) + front.y * Math.sin(a)) * w,
          foot.z + p.z + (side.z * Math.cos(a) + front.z * Math.sin(a)) * w,
        );
        this.foot.push(foot.x, y, foot.z);
        this.color.push(paint.r, paint.g, paint.b);
      }
    }
    for (let i = 0; i < steps; i++)
      for (let k = 0; k < sides; k++) {
        const a = first + i * sides + k,
          b = first + i * sides + ((k + 1) % sides);
        this.faces.push(a, a + sides, b, b, a + sides, b + sides);
      }
  }
  done(air: Air) {
    const g = new THREE.BufferGeometry();
    for (const [name, list] of Object.entries({
      position: this.at,
      foot: this.foot,
      color: this.color,
    }))
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    const own: Coat = {
      vertexHead: "attribute vec3 foot;\n",
      head: "varying vec3 bark;",
      // It climbs out of the ground ahead of its leaves.
      shape: `
float age=turned(foot.xz);vec3 up=position-foot;bark=up;
transformed=age>0.?vec3(foot.x,foot.y*lifted(age),foot.z)+up*vec3(1.,1.,1.)*spring(age*1.3)*vec3(.6+.4*smoothstep(0.,.5,age),1.,.6+.4*smoothstep(0.,.5,age)):vec3(0.,-1000.,0.);
transformed.xz+=(wind(foot.xz)+vec2(sin(time*.9+foot.x),cos(time*.7+foot.z))*.06*windy)*up.y*up.y*.0045;`,
    };
    const mesh = new THREE.Mesh(
      g,
      coat(lit(), "bark", air, {
        ...own,
        finish: "c=paint*mix(vec3(.34,.36,.44),vec3(1.1,1.,.86),light);",
        color: `
float turn=atan(bark.z,bark.x);
float streak=noise2(vec2(turn*3.5,bark.y*.7+turn))*.6+noise2(vec2(turn*9.,bark.y*1.6))*.4;
diffuseColor.rgb*=.72+.6*smoothstep(.25,.75,streak);
// Dark under the leaves, and moss where the foot meets the grass.
diffuseColor.rgb*=1.-.3*smoothstep(1.8,4.4,bark.y);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.22,.05),smoothstep(.7,0.,bark.y)*.6);`,
      }),
    );
    mesh.customDepthMaterial = caster("bark", air, own);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// near is a tree to stand under. Far ones get fewer, larger cards and no limbs.
function grow(
  t: Tree,
  near: boolean,
  key: number,
  leaves: Leaves,
  timber: Timber,
  y = hill(t.x, t.z),
) {
  const r = random(key, 43),
    s = t.size;
  const masses = crown(t.kind, r).map((m) => ({
    x: m.x * s,
    y: m.y * s,
    z: m.z * s,
    r: m.r * s,
    h: m.h * s,
  }));
  const leafy = [...masses];
  // Small masses on the shoulders of the large ones break up the outline.
  if (near && t.kind !== "pine")
    for (const m of masses)
      for (let i = 0; i < 3; i++) {
        const a = r() * 6.28,
          up = r() * 1.1 - 0.25,
          flat = Math.sqrt(1 - Math.min(1, up * up)) * 0.74,
          k = 0.4 + r() * 0.16;
        leafy.push({
          x: m.x + Math.cos(a) * flat * m.r,
          y: m.y + up * 0.74 * m.h,
          z: m.z + Math.sin(a) * flat * m.r,
          r: m.r * k,
          h: m.h * k * 1.1,
        });
      }
  const far = Math.hypot(t.x, t.z);
  const list = t.gold ? golds : t.kind === "pine" ? pines : greens;
  const tint = new THREE.Color(list[Math.floor(r() * list.length)]);
  leaves.add(
    {
      ...t,
      y,
      masses: leafy,
      tint: tint.multiplyScalar(0.94 + r() * 0.16),
      cards: near ? 2000 : far < 60 ? 380 : 220,
      size: s * (near ? (t.kind === "round" ? 1.15 : 1) : far < 60 ? 1.9 : 2.5),
      deep: s * (t.kind === "round" ? 3.2 : 2.4),
      wait: 0.45,
    },
    key,
  );
  const paint = new THREE.Color(t.kind === "round" ? "#a5836a" : "#a48a78");
  const thick = girth(t);
  if (t.kind === "pine") {
    timber.tube(
      t,
      y,
      [v(0, -0.4, 0), v(0.06, 3 * s, 0), v(0, 6 * s, 0.05), v(0, 9 * s, 0)],
      (k) => thick * (1 - k) ** 0.85 + 0.01,
      near ? 12 : 6,
      paint,
    );
    return;
  }
  const fork = v(
    (r() - 0.5) * 0.5,
    t.kind === "round" ? 2.7 : 2.3,
    (r() - 0.5) * 0.5,
  );
  fork.multiplyScalar(s);
  const heart = masses[0];
  timber.tube(
    t,
    y,
    [
      v(0, -0.4, 0),
      v(fork.x * 0.2 + (r() - 0.5) * 0.14, fork.y * 0.45, fork.z * 0.2),
      fork,
      v(heart.x, heart.y, heart.z),
    ],
    // Wide at the root, slim in the crown.
    (k) => thick * (0.62 + 0.9 * Math.exp(-k * 9) - 0.5 * k),
    near ? 14 : 6,
    paint,
  );
  if (near)
    masses.slice(1).forEach((m, i) => {
      const low = m.y < heart.y,
        from = fork.clone().multiplyScalar(low ? 0.72 + r() * 0.28 : 1),
        end = v(m.x * 0.92, m.y - m.h * 0.2, m.z * 0.92),
        bend = from.clone().lerp(end, 0.5);
      bend.y -= (end.y - from.y) * 0.16;
      bend.x += (end.x - from.x) * 0.12;
      bend.z += (end.z - from.z) * 0.12;
      const w = thick * (low ? (i % 2 ? 0.34 : 0.5) : 0.28);
      timber.tube(t, y, [from, bend, end], (k) => w * (1 - 0.78 * k), 7, paint);
    });
}

export function trees(air: Air) {
  const leaves = new Leaves(air),
    timber = new Timber();
  grove.forEach((t, i) => grow(t, true, i + 1, leaves, timber));
  wood.forEach((t, i) => grow(t, false, i + 100, leaves, timber));
  const extra = (x: number, z: number, size: number, gold: boolean): Tree => ({
    x,
    z,
    size,
    turn: 1,
    kind: "round",
    gold,
  });
  // The seed you touched is a sapling now. And one old golden tree waits at the top.
  grow(extra(seed.x, seed.z, 0.11, false), true, 77, leaves, timber);
  grow(
    extra(summit.x + 1.6, summit.z - 3.6, 0.72, true),
    true,
    78,
    leaves,
    timber,
    summit.top,
  );
  ledges(leaves);
  // A bush is a crown that sits on the ground.
  bushes.forEach((b, i) => {
    const r = random(i, 71),
      masses: Mass[] = [];
    for (let k = 0; k < 7; k++) {
      const a = b.turn + k * 2.4,
        out = k ? 0.55 + r() * 0.55 : 0,
        wide = (k ? 0.55 + r() * 0.25 : 0.85) * b.size;
      masses.push({
        x: Math.cos(a) * out * 1.3 * b.size,
        y: wide * 0.5,
        z: Math.sin(a) * out * b.size,
        r: wide,
        h: wide * 0.85,
      });
    }
    const tint = new THREE.Color(i % 3 === 1 ? "#7fa83a" : greens[i % 5]);
    leaves.add(
      {
        ...b,
        y: 0,
        masses,
        tint,
        cards: 420,
        size: 0.52,
        deep: 1.1,
        wait: 0.2,
        floor: true,
      },
      i + 300,
    );
  });
  return [timber.done(air), leaves.done()];
}
