import { test } from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { reviewPlan } from "../src/offline.js";
const { pressRules, movableType, pressOrders } = vm.runInNewContext(
  fs.readFileSync("examples/radicals.js", "utf8") +
    ";({pressRules,movableType,pressOrders})",
);
test("The two type rows generate unique entries and all six orders admit a solution exactly at budget", () => {
  assert.equal(
    new Set(movableType.map((q) => q[1] + q[2])).size,
    movableType.length,
  );
  for (let i = 0; i < pressOrders.length; i++) {
    const g = pressRules(i),
      before = g.rows.flat().join("");
    function best() {
      if (g.progress() === 3) return g.history.length;
      let n = Infinity;
      for (let r = 0; r < 2; r++)
        for (let a = 0; a < 2; a++)
          for (let b = a + 1; b < 3; b++)
            if (g.swap(r, a, b)) {
              n = Math.min(n, best());
              g.undo();
            }
      return n;
    }
    assert.equal(best(), g.limit);
    assert.equal(g.rows.flat().join(""), before);
  }
});
test("Semantic-only and sound-only boards forbid equal swaps; incorrect prints can undo", () => {
  const one = pressRules(0);
  assert(!one.swap(1, 0, 1));
  assert(!one.swap(2, 0, 1));
  assert(one.swap(0, 0, 2));
  assert.equal(one.state(), "lost");
  one.undo();
  one.swap(0, 0, 1);
  assert.equal(one.state(), "pass");
  const lake = pressRules(2);
  assert(!lake.swap(0, 0, 1));
  lake.swap(1, 0, 1);
  lake.swap(1, 1, 2);
  assert.equal(lake.state(), "pass");
  reviewPlan(JSON.parse(fs.readFileSync("examples/radicals-offline.json")));
});
test("Binding rows can save a step, spends one seal and is reversible", () => {
  const g = pressRules(5);
  assert(g.swap(2, 0, 1));
  assert(!g.swap(2, 1, 2));
  g.undo();
  assert(!g.linked());
  const queue = [[]];
  const seen = new Set();
  for (const path of queue) {
    const branch = pressRules(5);
    for (const move of path) assert(branch.swap(...move));
    const key = branch.rows.flat().join("") + branch.linked();
    if (seen.has(key)) continue;
    seen.add(key);
    if (branch.state() === "done") {
      assert.equal(path.length, 3);
      return;
    }
    for (let k = 0; k <= 2; k++)
      for (const p of [
        [0, 1],
        [1, 2],
        [0, 2],
      ])
        if (branch.swap(k, ...p)) {
          queue.push([...path, [k, ...p]]);
          branch.undo();
        }
  }
  assert.fail("No linked solution");
});

test("Crane bows at imprint, waits for release, and lifts away on the last order", () => {
  const f = vm.runInNewContext(
    [
      "skills/playx-anything/assets/pose.js",
      "skills/playx-anything/assets/tween.js",
      "examples/radicals.js",
    ]
      .map((p) => fs.readFileSync(p, "utf8"))
      .join("\n") + ";foldingCues()",
  );
  assert.equal(f.seal.sample(0.216)[0], 0);
  assert.equal(f.pose(0, false, true, false), 5);
  assert.equal(f.pose(0.7, true, false, true), 0);
  assert.equal(f.flight.sample(-0.01)[1], 0);
  assert(f.flight.sample(1.2)[1] < -180);
  assert.equal(f.pose(2, false, true, false), 1);
});
