import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createWorld,
  castBox,
  layout,
  STEP,
} from "../skills/playx-anything/assets/world.js";
import { glb } from "../skills/playx-anything/assets/glb.js";
import { makeForm, validateForm } from "../skills/playx-anything/assets/forms.js";
import { compile, resolve } from "../skills/playx-anything/scripts/playx.mjs";
import { field } from "../examples/field.js";
import { bytes, inspect } from "../src/core.js";
const tick = (g, n, input = {}) => {
  for (let i = 0; i < n; i++) g.tick(input);
};
const base = (patch = {}) => ({
  size: [14, 14],
  start: [0, 4],
  objectives: [{ id: "go", title: "Go", kind: "reach", at: [5, -5] }],
  ...patch,
});
function combat(extra = {}) {
  return createWorld(
    base({
      actors: { a: { fly: 0.77, passive: true } },
      points: [[0, 0]],
      initial: ["a"],
      ...extra,
    }),
  );
}
test("Walls stop movement, traces and through-wall interaction", () => {
  const barrier = { at: [0, 0, 3.4], block: [3, 3, 0.25] };
  const g = combat({
    objects: [barrier],
    objectives: [
      {
        title: "switch",
        id: "check",
        kind: "hold",
        at: [0, 2.5],
        seconds: 0.25,
      },
    ],
  });
  tick(g, 65, { use: true, forward: 1, fire: true });
  assert.equal(g.s.hits, 0);
  assert.equal(g.s.objectives[0].progress, 0);
  assert(g.s.p[2] > 3.8);
  const wall = g.s.grid.boxes[0];
  assert.equal(castBox([0, 1.5, 4], [0, 0, -1], wall), 0.4750000000000001);
  assert.equal(castBox([0, 1.5, 4], [1, 0, 0], wall), Infinity);
});
test("Unreachable targets, cyclic prerequisites and impossible score return actionable failures", () => {
  const wall = { at: [0, 0, 0], block: [14, 4, 0.8] };
  assert.throws(() => layout(base({ objects: [wall] })), /Unreachable/);
  const o = { id: "go", title: "Go", kind: "score", count: 2 };
  assert.throws(() => layout(base({ objectives: [o] })), /enough actors/);
  assert.throws(
    () => layout(base({ objectives: [{ ...o, requires: ["go"] }] })),
    /Prerequisites/,
  );
  assert.throws(() => layout(base({ points: [[20, -12]] })), /Blocked/);
});
test("Different verbs, hold decay, defend and restart", () => {
  const a = {
    title: "start",
    id: "open",
    kind: "hold",
    at: [0, 2.9],
    seconds: 1,
  };
  const b = {
    title: "defend",
    id: "last",
    kind: "defend",
    at: [0, 4],
    seconds: 0.5,
    requires: ["open"],
  };
  const g = createWorld(base({ objectives: [a, b] }));
  tick(g, 30, { use: true });
  tick(g, 12);
  assert(g.s.objectives[0].progress < 0.5 && g.s.objectives[0].progress > 0.3);
  assert.equal(g.s.objectives[1].progress, 0);
  tick(g, 45, { use: true });
  tick(g, 35);
  assert.equal(g.s.status, "won");
  g.reset();
  assert.deepEqual(
    g.s.objectives.map((o) => o.progress),
    [0, 0],
  );
  assert.equal(g.s.t, 0);
  assert.equal(g.s.status, "playing");
});
test("Offline observation has no projectile, firing, or combat requirement", () => {
  const g = createWorld(
    base({
      tool: { mode: "observe" },
      objectives: [{ title: "photo", id: "a", kind: "scan", at: [0, 0] }],
    }),
  );
  tick(g, 62, { fire: true });
  assert.equal(g.s.shots, 0);
  assert.equal(g.s.status, "won");
});
test("Same held input at 30 / 60 / 144 Hz yields the same count and position", () => {
  function replay(rate) {
    const g = createWorld(
      base({ tool: { capacity: 25, interval: 0.135, range: 24 } }),
    );
    let acc = 0;
    for (let i = 0; i < 2 * rate; i++) {
      acc += 1 / rate;
      while (acc >= STEP - 1e-10) {
        g.tick({ fire: true, right: 0.2 });
        acc -= STEP;
      }
    }
    return [g.s.shots, g.s.p, g.s.aim, g.s.ammo];
  }
  assert.deepEqual(replay(30), replay(144));
  assert.deepEqual(replay(30), replay(60));
});
test("Hitscan, ammunition and near action use real positions", () => {
  const g = combat({
    tool: { capacity: 1, power: 3, reload: 0.6, reserve: 4, interval: 0.1 },
  });
  g.tick({ fire: true });
  assert.equal(g.s.score, 1);
  assert.equal(g.s.ammo, 0);
  tick(g, 55);
  assert.equal(g.s.ammo, 1);
  assert.equal(g.s.reserve, 3);
  const close = combat({ points: [[0, 2.8]] });
  close.tick({ melee: true });
  assert.equal(close.s.score, 1);
  assert.equal(close.s.ammo, 12);
});
test("Enemy perception distinguishes hearing, seeing and obstruction. Attacker and spawn budgets hold.", () => {
  const g = combat({
    objects: [{ at: [0, 0, 2], block: [3, 3, 0.2] }],
    actors: { a: { speed: 0, range: 10 } },
  });
  tick(g, 5);
  assert.equal(g.s.actors[0].state, "patrol");
  tick(g, 3, { fire: true });
  assert.equal(g.s.actors[0].state, "search");
  tick(g, 200);
  assert.equal(g.s.actors[0].state, "patrol");
  const group = combat({
    actors: { a: { range: 12 } },
    initial: ["a", "a", "a", "a"],
    points: [
      [-1, 0],
      [1, 0],
      [2, 0],
      [3, 0],
    ],
    cap: 3,
    attackers: 1,
  });
  for (let i = 0; i < 320; i++) {
    group.tick();
    assert(group.s.actors.length <= 3);
    assert(group.s.actors.filter((e) => e.wind > 0).length <= 1);
  }
  assert(group.s.hp < 100);
  group.reset();
  assert.equal(group.s.hp, 100);
  assert.equal(group.s.orbs.length, 0);
});
test("Both evasion and combat are viable but holding forward alone is not", () => {
  for (const fire of [true, false]) {
    const g = createWorld(field().scene);
    tick(g, 98, { forward: 1, fire });
    tick(g, 100, { use: true });
    tick(g, 145, { forward: 1 });
    assert.equal(g.s.status, "playing");
    tick(g, 98, { right: 1 });
    assert.equal(g.s.status, "won");
    assert(g.s.actors.length > 0);
    assert.equal(g.s.score > 0, fire);
  }
});
test("Procedural modelling exports triangles and sockets to GLB, no hard-wired mesh names", () => {
  const models = {
    rotor: [
      { shape: "ring", size: [1, 1, 1], mat: "band" },
      {
        mat: "band",
        at: [1, 0, 0],
        orbit: 90,
        repeat: 4,
        size: [0.6, 0.4, 0.8],
      },
      { socket: "mount", at: [0, 1, 0] },
    ],
  };
  const f = makeForm(models, "rotor", { materials: { band: "#ff2148" } });
  assert.equal(f.groups.length, 5);
  assert.deepEqual(f.sockets.mount, [0, 1, 0]);
  const b = Buffer.from(glb(f, "rotor"));
  assert.equal(b.readUInt32LE(0), 0x46546c67);
  assert.equal(b.readUInt32LE(8), b.byteLength);
  const doc = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  assert.equal(doc.meshes.length, 5);
  assert.equal(doc.materials.length, 1);
  assert.equal(doc.nodes.at(-1).name, "socket:mount");
  assert.throws(
    () => makeForm({ a: [{ ref: "a" }] }, "a", { materials: {} }),
    /Recursive/,
  );
});
test("Build from minimal input and prune unselected geometry", () => {
  const spec = {
    title: "Notice </script> angle",
    scene: base({ objects: [{ at: [3, 0, 0], block: [1, 2, 1] }] }),
  };
  const html = compile(spec);
  assert(html.includes("beacon"));
  assert.equal((html.match(/<\/script>/g) || []).length, 1);
  assert.equal(inspect([["index.html", bytes(html)]]).report.status, "checked");
  const sample = field();
  assert.throws(() => compile(sample), /Choose/);
  const output = compile(sample, { style: "violet" });
  assert(!output.includes("日轮观测站"));
  assert(!output.includes("萤火山院"));
  assert(!output.includes("field.js"));
  assert.equal(resolve(spec).scene.objects[0].model, "wall0");
});
test("Validation-only compile keeps full-build errors and vertex counts", () => {
  const sample = field();
  const used = Object.values(sample.models)
    .flat()
    .find((p) => p.mat).mat;
  const badMaterial = structuredClone(sample);
  delete badMaterial.looks[1].materials[used];
  assert.throws(
    () => compile(badMaterial, { style: badMaterial.looks[0].id }),
    /Use #rrggbb/,
  );
  const badColor = structuredClone(sample);
  badColor.looks[1].materials[used] = { color: "not-a-color" };
  assert.throws(
    () => compile(badColor, { style: badColor.looks[0].id }),
    /Use #rrggbb/,
  );
  const badObject = structuredClone(sample);
  badObject.scene.objects[0].rot = [0, "x", 0];
  assert.throws(
    () => compile(badObject, { style: badObject.looks[0].id }),
    /Expected XYZ rot at/,
  );
  const tiny = structuredClone(sample);
  tiny.scene.objects[2].scale = 1e-20;
  assert.throws(
    () => compile(tiny, { style: tiny.looks[0].id }),
    /Empty part/,
  );
  const models = {
    rotor: [{ shape: "ring", size: [1, 1, 1], mat: "band" }],
  };
  const look = { materials: { band: "#ff2148" } };
  assert.equal(
    validateForm(models, "rotor", look).count,
    makeForm(models, "rotor", look).vertices.length / 13,
  );
});
