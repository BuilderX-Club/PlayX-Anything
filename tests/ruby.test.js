import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { load } from "../evals/ruby.mjs";
test("Ruby stays upright at rest, including repeated subframes and high refresh rates", async (t) => {
  const { animate, sample } = await load();
  let worst = 0,
    low = 1;
  for (const fps of [30, 60, 90, 120, 144, 240]) {
    for (let frame = 0; frame <= fps * 12; frame++) {
      const clock = Math.floor((frame * 60) / fps) / 60;
      animate(clock, 0, false, 0);
      const s = sample();
      worst = Math.max(worst, s.rotation);
      low = Math.min(low, s.tip.y);
      assert(
        s.tip.z > s.head.z + 0.06 && s.tip.y > s.head.y,
        JSON.stringify(s),
      );
    }
  }
  t.diagnostic(
    "peak head rotation " +
      worst.toFixed(2) +
      " deg; minimum muzzle height " +
      low.toFixed(4) +
      " m",
  );
  assert(worst < 6 && low > 0.19);
  const rest = sample();
  for (let i = 0; i < 2000; i++) animate(12, 0, false, 0);
  assert(sample().tip.distanceTo(rest.tip) < 1e-6);
});
test("Ruby does not invert or pop while alternating between walking, standing and reaching", async (t) => {
  const { animate, sample, animations } = await load();
  assert.equal(animations.length, 3);
  let prior,
    max = 0,
    lowest = 1;
  for (let i = 0; i < 1800; i++) {
    const f = i % 180;
    animate(i / 60, i / 23, f < 68, f >= 90 && f < 151 ? 1 : 0);
    const s = sample();
    assert(
      s.rotation < 12 && s.tip.z > s.head.z + 0.065 && s.tip.y > s.joint.y,
      JSON.stringify(s),
    );
    lowest = Math.min(lowest, s.tip.y);
    if (prior) max = Math.max(max, prior.tip.distanceTo(s.tip));
    prior = s;
  }
  t.diagnostic(
    "maximum inter-frame muzzle travel " +
      (max * 1000).toFixed(2) +
      " mm; minimum height " +
      lowest.toFixed(4) +
      " m",
  );
  assert(max < 0.025 && lowest > 0.18);
});

test("Ruby III shoulders glide and each weighted digit closes and releases during a stride", async (t) => {
  const { scene, skin, animate, meshes } = await load();
  const joints = skin.skeleton.bones;
  const digits = joints.filter((j) => j.name.startsWith("digit_"));
  const shoulders = joints.filter((j) => j.name.startsWith("scapula"));
  assert.equal(digits.length, 20);
  assert.equal(shoulders.length, 2);
  const tracked = [...digits, ...shoulders];
  const influence = new Map(tracked.map((b) => [b, []]));
  const samples = [];
  for (const mesh of meshes) {
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      let strongest;
      for (let j = 0; j < 4; j++) {
        const w = skinWeight.getComponent(i, j);
        const b = mesh.skeleton.bones[skinIndex.getComponent(i, j)];
        if (w > 0.5 && influence.has(b)) strongest = b;
      }
      if (!strongest) continue;
      influence.get(strongest).push(i);
      if (strongest.name.startsWith("digit_") && position.getY(i) < 0.002)
        samples.push([mesh, i, strongest.name.slice(6, 8)]);
    }
  }
  for (const [b, v] of influence)
    assert(v.length > 10, b.name + " lacks skin weights");
  const offsets = tracked.map((j) => j.quaternion.clone());
  const changes = tracked.map(() => 0);
  const floors = { RF: [], LF: [], RH: [], LH: [] };
  const vert = new Vector3();
  for (let f = 0; f <= 72; f++) {
    animate(f / 24, f / 72, true, 0);
    scene.updateMatrixWorld(true);
    tracked.forEach(
      (j, i) =>
        (changes[i] = Math.max(changes[i], offsets[i].angleTo(j.quaternion))),
    );
    const foot = { RF: Infinity, LF: Infinity, RH: Infinity, LH: Infinity };
    for (const [mesh, i, k] of samples) {
      mesh.getVertexPosition(i, vert).applyMatrix4(mesh.matrixWorld);
      foot[k] = Math.min(foot[k], vert.y);
    }
    for (const k of Object.keys(foot)) floors[k].push(foot[k]);
  }
  for (const [i, b] of tracked.entries())
    assert(changes[i] > 0.04, b.name + " not moving");
  for (const [name, values] of Object.entries(floors)) {
    const low = Math.min(...values),
      high = Math.max(...values);
    const planted = values.filter((y) => Math.abs(y) < 0.0001).length;
    t.diagnostic(
      name +
        " planted frames " +
        planted +
        ", min/max height in mm " +
        [low, high].map((n) => (n * 1000).toFixed(3)),
    );
    assert(low > -0.0001 && high > 0.008 && planted >= 38 && planted <= 53);
    assert(Math.abs(values.at(-1) - values[0]) < 0.00001);
  }
});
