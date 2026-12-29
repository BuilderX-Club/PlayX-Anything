import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import { reviewPlan } from "../src/offline.js";
const { decant, shortestPour, brews } = vm.runInNewContext(
  fs.readFileSync("examples/pour.js", "utf8") +
    ";({decant,shortestPour,brews})",
);
test("Cloud Tea · BFS paths obey full-transfer, bounds and total volume", () => {
  for (const [j, b] of brews.entries()) {
    let v = b.start;
    const path = shortestPour(b.cap, v, b.goal);
    assert.equal(path.length, [2, 6, 7, 9][j]);
    for (const [k, [a, c]] of path.entries()) {
      const next = decant(b.cap, v, a, c);
      assert(next[c] === b.cap[c] || next[a] === 0);
      assert.equal(
        next.reduce((s, n) => s + n, 0),
        b.start[0],
      );
      assert(next.every((n, i) => n >= 0 && n <= b.cap[i]));
      assert.equal(
        shortestPour(b.cap, next, b.goal).length,
        path.length - k - 1,
      );
      v = next;
    }
    assert.equal(v.join(), b.goal.join());
  }
  reviewPlan(JSON.parse(fs.readFileSync("examples/pour-offline.json")));
});
test("Cloud Tea · impossible targets, invalid state and empty move", () => {
  assert.equal(decant([4, 3], [4, 0], 1, 0), null);
  assert.equal(shortestPour([4, 2], [4, 0], [3, 1]), null);
  assert.equal(shortestPour([4, 2], [4, 0], [4, 1]), null);
  assert.throws(() => shortestPour([4, 2], [8, 0], [3, 1]));
});
test("Cloud Tea · independent frontier enumeration excludes shorter solutions", () => {
  for (const b of brews) {
    const d = shortestPour(b.cap, b.start, b.goal).length;
    let layer = new Set([b.start.join()]);
    for (let k = 0; k < d; k++) {
      assert(!layer.has(b.goal.join()));
      const next = new Set();
      for (const state of layer) {
        const v = state.split(",").map(Number);
        for (let i = 0; i < v.length; i++)
          for (let j = 0; j < v.length; j++) {
            if (i === j) continue;
            const out = v.slice(),
              combined = v[i] + v[j];
            out[j] = Math.min(b.cap[j], combined);
            out[i] = combined - out[j];
            next.add(out.join());
          }
      }
      layer = next;
    }
    assert(layer.has(b.goal.join()));
  }
});

test("Cloud Tea · insulated route trades move count for lower heat", () => {
  const { teaHeat, pourCost } = vm.runInNewContext(
    fs.readFileSync("examples/pour.js", "utf8") + ";({teaHeat,pourCost})",
  );
  for (const [j, { cold, goal }] of teaHeat.entries()) {
    const { cap, start } = brews[j];
    const plan = shortestPour(cap, start, goal, cold);
    let v = start,
      used = 0;
    for (const [a, b] of plan) {
      const next = decant(cap, v, a, b);
      used += (v[a] - next[a]) * (a === cold ? 4 : 1);
      v = next;
    }
    assert.equal(used, plan.cost);
    assert.equal(v.join(), goal.join());
    if (j === 0 || j === 3)
      assert(plan.length > shortestPour(cap, start, goal).length);
  }
});

test("Cloud Tea · tilted surface conserves the 2D area in either direction", () => {
  const slope = vm.runInNewContext(
    fs.readFileSync("examples/pour.js", "utf8") + ";teaSlope",
  );
  for (const fill of [0.1, 0.3, 0.5, 0.9])
    for (const t of [-1.4, -0.3, 0, 0.5, 1.28]) {
      const [a, b] = slope(fill, 74, 133, t);
      let air = 0;
      for (let i = 0; i < 500; i++)
        air += Math.min(133, Math.max(0, a + ((b - a) * (i + 0.5)) / 500));
      assert(Math.abs(air / (133 * 500) + fill - 1) < 0.0001);
      assert(Math.abs((a - b) / 74 - Math.tan(t)) < 1e-7);
    }
});

test("pour · whole-pose timing follows state without altering simulation", () => {
  const sample = vm.runInNewContext(
    ["pose", "tween"]
      .map((n) =>
        fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
      )
      .join("\n") +
      "\n" +
      fs.readFileSync("examples/pour.js", "utf8") +
      ";pourPoses()",
  );
  assert.equal(sample("place", 0, false).pose, 1);
  assert.equal(sample("pour", 0.2, false).pose, 2);
  assert.equal(sample("full", 0, false).pose, 3);
  assert.equal(sample("served", 0.5, false).pose, 5);
  assert.equal(sample("served", 1.6, false).pose, 0);
  assert.equal(sample("served", 2, true).pose, 5);
});
