import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const lab = vm.runInNewContext(
  fs.readFileSync("examples/periapsis.js", "utf8") + ";orbitLab()",
);
const near = (a, b, eps = 1e-8) =>
  assert(Math.abs(a - b) < eps, a + " vs " + b);
test("Transfer solver conserves energy and angular momentum, including inward legs", () => {
  for (const { r, R } of lab.jobs)
    for (let k = 0; k < 3; k++) {
      const p = lab.arc(r, R, k);
      near(Math.hypot(...p.position(0)), r);
      near(Math.hypot(...p.position(p.duration)), R);
      if (!k) {
        near(p.turn, Math.PI);
        near(p.radial, 0);
        near(p.duration, Math.PI * Math.pow((r + R) / 2, 1.5));
      }
      for (let j = 1; j < 10; j++) {
        const t = (p.duration * j) / 10,
          h = 1e-5;
        const [x, y] = p.position(t);
        const [a, b] = p.position(t + h),
          [u, v] = p.position(t - h);
        const dx = (a - u) / (2 * h),
          dy = (b - v) / (2 * h);
        near((dx * dx + dy * dy) / 2 - 1 / Math.hypot(x, y), -1 / (2 * p.a));
        near(x * dy - y * dx, Math.sqrt(p.a * (1 - p.e * p.e)));
      }
    }
});
test("Every level has both missed and valid windows; constraints change which burns work", () => {
  const patterns = lab.jobs.map((job) => {
    const valid = [],
      reasons = new Set();
    for (let i = 0; i < 3; i++)
      for (let j = 0; j <= 40; j++) {
        const p = lab.plan(job, j, i);
        if (p.result === "lit") valid.push(i);
        reasons.add(p.result);
      }
    assert(reasons.has("miss") && reasons.has("lit"));
    return [...new Set(valid)];
  });
  assert.deepEqual(Array.from(patterns), [[0], [0, 1], [2], [1]]);
  const j = lab.jobs[2];
  assert.equal(lab.plan(j, 26, 0).result, "late");
  assert.equal(lab.plan(j, 26, 2).result, "lit");
  assert.equal(lab.plan({ ...j, budget: 0.4 }, 26, 2).result, "fuel");
  assert.equal(lab.plan({ ...j, phase: j.phase + 0.5 }, 26, 2).result, "miss");
});
test("Each freight offer permits cargo, but heavier loads can make a window unaffordable", () => {
  let rejected = 0;
  for (let serial = 0; serial < 84; serial++) {
    let j = lab.dispatch(serial),
      possible = false;
    for (let a = 0; a < 3; a++)
      for (let t = 0; t <= 40; t++) {
        const test = (load) =>
          lab.plan({ ...j, budget: j.capacity(load) }, t, a);
        if (test(1).result === "lit") {
          possible = true;
          if (test(4).result === "fuel") rejected++;
        }
      }
    assert.ok(possible);
    assert.ok(j.capacity(2) < j.capacity(1));
  }
  assert.ok(rejected);
});

test("Flight portrait observes direction and cannot celebrate before settlement", () => {
  const pose = vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
      "\n" +
      fs.readFileSync("examples/periapsis.js", "utf8") +
      ";flightPortrait()",
  );
  assert.equal(pose("plot", 100, 0), 0);
  assert.equal(pose("plot", 422, 0), 2);
  assert.equal(pose("coast", 422, -0.1), 2);
  assert.equal(pose("coast", 422, 0.21), 3);
  assert.equal(pose("coast", 422, 2), 2);
  assert.equal(pose("coast", 422, 0.21, true), 2);
  assert.equal(pose("lit", 300, 0.3), 4);
  for (const s of ["late", "fuel", "miss"]) assert.equal(pose(s, 300, 0.3), 5);
});
