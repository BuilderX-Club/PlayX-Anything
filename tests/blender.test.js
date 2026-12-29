import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { plan, run } from "../skills/playx-anything/scripts/blender.mjs";
import { linkedForm } from "../skills/playx-anything/scripts/playx.mjs";
import { makeForm, point } from "../skills/playx-anything/assets/forms.js";
import { glb } from "../skills/playx-anything/assets/glb.js";
const look = { materials: { brass: "#be6731", copper: "#a95726" } };
const models = {
  hub: [
    { ref: "blade", at: [1, 0, 0], rot: [25, 9, 13], orbit: 90, repeat: 4 },
    { socket: "axle", at: [0, 1, 0] },
  ],
  blade: [{ shape: "box", mat: "brass", size: [0.23, 0.44, 0.68] }],
};
function read(buf) {
  const data = Buffer.from(buf),
    end = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.subarray(20, end).toString());
  function positions(node) {
    const index = doc.meshes[node.mesh].primitives[0].attributes.POSITION;
    const a = doc.accessors[index],
      start = end + 8 + doc.bufferViews[a.bufferView].byteOffset;
    return Array.from({ length: a.count }, (_, i) => {
      const p = [0, 4, 8].map((j) => data.readFloatLE(start + i * 12 + j));
      return node.matrix ? point(node.matrix, p) : p;
    }).flat();
  }
  return {
    doc,
    world: doc.nodes.filter((n) => n.mesh !== undefined).flatMap(positions),
  };
}
test("Linked GLB retains rotated world positions, node names, sockets and material boundaries", () => {
  const flat = glb(makeForm(models, "hub", look)),
    small = glb(linkedForm(models, "hub", look));
  const a = read(flat),
    b = read(small);
  assert(small.length < flat.length);
  assert.equal(b.doc.meshes.length, 1);
  assert.deepEqual(
    a.doc.nodes.map((n) => n.name),
    b.doc.nodes.map((n) => n.name),
  );
  assert.deepEqual(b.doc.nodes.at(-1), a.doc.nodes.at(-1));
  assert.equal(a.world.length, b.world.length);
  assert(a.world.every((v, i) => Math.abs(v - b.world[i]) < 1e-6));
  const mixed = {
    part: [{ mat: "brass", repeat: 2, step: [0, 0, 2] }, { mat: "copper" }],
  };
  assert.equal(read(glb(linkedForm(mixed, "part", look))).doc.meshes.length, 2);
});
test("No instance overhead for distinct shapes or transforms with shear", () => {
  for (const m of [
    { root: [{ mat: "brass" }, { mat: "copper" }] },
    {
      root: [{ ref: "arm", scale: [2, 1, 1], step: [0, 3, 0], repeat: 2 }],
      arm: [{ mat: "brass", rot: [0, 0, 17] }],
    },
  ]) {
    assert.deepEqual(
      glb(linkedForm(m, "root", look)),
      glb(makeForm(m, "root", look)),
    );
  }
});
test("Blender reviews bound the shot count, crop, resource choices and destinations", () => {
  assert.deepEqual(plan({ frames: [2, 3] }).frames, [2, 3]);
  for (const p of [
    { views: ["unlisted"] },
    { views: ["play", "play"] },
    { frames: [] },
    { frames: [1.5] },
    { frames: Array.from({ length: 9 }, (_, i) => i) },
    { crop: [0, 0.8, 1, 0.4] },
    { width: 4096 },
    { limits: { speed: 0 } },
    { engine: "custom" },
    { autopublish: true },
  ])
    assert.throws(() => plan(p));
  assert.throws(() => run(["examples/firefly.json", "out"]), /playx blender/);
});
test(
  "Opt-in background Blender renders, reopens, reports budgets and rejects an invalid shot",
  { skip: process.env.PLAYX_TEST_BLENDER !== "1", timeout: 120000 },
  () => {
    fs.mkdirSync("out", { recursive: true });
    const dir = fs.mkdtempSync("out/blender-test-"),
      base = path.resolve(dir);
    const invoke = (...args) =>
      spawnSync(process.execPath, ["cli.js", "blender", ...args], {
        cwd: process.cwd(),
        encoding: "utf8",
        timeout: 40000,
      });
    try {
      const asset = path.join(base, "ring.glb"),
        output = path.join(base, "proof"),
        brief = path.join(base, "brief.json");
      const bytes = glb(linkedForm(models, "hub", look));
      fs.writeFileSync(asset, bytes);
      fs.writeFileSync(
        brief,
        JSON.stringify({
          threads: 2,
          views: ["play"],
          width: 160,
          samples: 2,
          limits: { triangles: 10 },
        }),
      );
      const a = invoke(asset, output, brief);
      assert.equal(a.status, 0, a.stderr);
      const r = JSON.parse(fs.readFileSync(path.join(output, "report.json")));
      assert(r.reopened);
      assert.equal(r.metrics.uniqueMeshes, 1);
      assert.equal(r.metrics.triangles, 48);
      assert(r.warnings.some((w) => w.includes("triangles")));
      assert.equal(r.views.length, 1);
      assert(fs.statSync(path.join(output, r.views[0].file)).size > 100);
      assert.notEqual(invoke(asset, output, brief).status, 0);
      fs.writeFileSync(brief, JSON.stringify({ views: ["camera"] }));
      const blocked = path.join(base, "bad");
      assert.notEqual(
        invoke(path.join(output, "editable.blend"), blocked, brief).status,
        0,
      );
      assert.equal(
        JSON.parse(fs.readFileSync(path.join(blocked, "report.json"))).status,
        "blocked",
      );
      assert.deepEqual(fs.readFileSync(asset), Buffer.from(bytes));
    } finally {
      fs.rmSync(base, { force: true, recursive: true });
    }
  },
);

test("Tide Lantern viewer and downloadable GLB use the same named recipe", async () => {
  const { compile, resolve } =
    await import("../skills/playx-anything/scripts/playx.mjs");
  const recipe = resolve(
    JSON.parse(fs.readFileSync("examples/tide-lantern.json")),
  );
  const look = recipe.looks.find((s) => s.id === "copper");
  const viewer = compile(recipe, { review: true, model: "lantern" });
  assert(viewer === fs.readFileSync("examples/tide-lantern.html", "utf8"));
  const linked = glb(linkedForm(recipe.models, "lantern", look), "lantern");
  const flat = glb(makeForm(recipe.models, "lantern", look), "lantern");
  assert(
    Buffer.from(linked).equals(fs.readFileSync("examples/tide-lantern.glb")),
  );
  const { doc, world } = read(linked);
  assert.equal(doc.meshes.length, 23);
  assert.equal(doc.nodes.filter((n) => n.mesh !== undefined).length, 97);
  assert.equal(world.length / 9, 2652);
  assert(linked.length < flat.length);
  const original = read(flat).world;
  assert.equal(original.length, world.length);
  assert(world.every((v, i) => Math.abs(v - original[i]) < 1e-6));
});
