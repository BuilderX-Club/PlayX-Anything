import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { reviewPlan } from "../src/offline.js";
const path = vm.runInNewContext(
  fs.readFileSync("examples/pigment.js", "utf8") + ";strokeMap",
);
test("Ink is spent by distance, short paths win, detours dry up, release breaks a stroke", () => {
  for (let i = 0; i < 3; i++) {
    const a = path(i),
      b = path(i),
      c = path(i);
    for (const p of a.stops) a.add(...p);
    assert.equal(a.s.phase, "print");
    b.add(...b.stops[0]);
    b.release();
    assert.equal(b.s.phase, "lifted");
    c.add(...c.stops[0]);
    c.add(0.99, 0.99);
    c.add(0.02, 0.05);
    c.add(0.8, 0.8);
    assert.equal(c.s.phase, "dry");
  }
});
test("Continuous touch plans validate point count, shape and device", () => {
  const make = (trail) => ({
    mobile: true,
    steps: [{ trail }, { expect: { selector: "p", text: "ok" } }],
  });
  for (const v of [
    [],
    [[1, 2]],
    [1, 2],
    [
      [1, 2],
      [3, Infinity],
    ],
    Array(37).fill([1, 1]),
  ])
    assert.throws(() => reviewPlan(make(v)));
  const p = make([
    [1, 2],
    [3, 4],
  ]);
  reviewPlan(p);
  assert.throws(() => reviewPlan({ ...p, mobile: false }));
});
test("A continuous route must visit each requested dye first in all three mixing scenes", () => {
  for (let k = 0; k < 3; k++) {
    const wrong = path(k, true),
      map = path(k, true);
    wrong.add(...wrong.stops[0]);
    wrong.add(...wrong.wells(1).find((w) => w[2] !== wrong.target(1)));
    wrong.add(...wrong.stops[1]);
    assert.equal(wrong.s.next, 1);
    for (const [i, p] of map.stops.entries()) {
      if (i) map.add(...map.wells(i).find((w) => w[2] === map.target(i)));
      map.add(...p);
    }
    assert.equal(map.s.phase, "print");
  }
});

test("Swallow flight has different takes, a glide when contact breaks and a finite departure", () => {
  const flight = vm.runInNewContext(
    [
      "skills/playx-anything/assets/pose.js",
      "skills/playx-anything/assets/tween.js",
      "examples/pigment.js",
    ]
      .map((x) => fs.readFileSync(x, "utf8"))
      .join("\n") + ";swallowCues()",
  );
  const seen = new Set();
  for (let k = 0; k < 60; k++)
    seen.add(flight("paint", k / 60, k / 60, false).id);
  assert.equal(seen.size, 6);
  assert.equal(flight("lifted", 3, 3, false).id, 2);
  assert.equal(flight("dry", 2, 2, false).id, 2);
  assert.equal(flight("paint", 2, 2, true).dx, 0);
  assert.equal(flight("print", 3, 3, false).dx, 240);
});
