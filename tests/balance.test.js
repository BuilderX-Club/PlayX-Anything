import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
const rules = vm.runInNewContext(
  fs.readFileSync("examples/balance.js", "utf8") + ";stackRules",
);
test("Pocket Circus recomputes the weight of the entire stack only below a removal", () => {
  const { inspect } = rules();
  const before = inspect(new Set()).levels,
    after = inspect(new Set([6])).levels;
  assert.equal(before[0].center, (2.5 * 0.25) / (2.5 + 0.65));
  assert.equal(before[0].center, after[0].center);
  assert.ok(
    before[1].center < after[1].center && before[2].center < after[2].center,
  );
});
test("Pocket Circus detects both a missing tier and an overhanging load on a single block", () => {
  const { inspect } = rules();
  assert.equal(inspect(new Set([0, 1, 2])).fail.gap, -Infinity);
  const f = inspect(new Set([0, 1])).fail;
  assert.equal(f.r, 0);
  assert.ok(f.center < f.low && Number.isFinite(f.gap));
  assert.equal(inspect(new Set([0])).fail, undefined);
});
test("Pocket Circus allows multiple stable finishes and a sequence of increasing difficulty", () => {
  for (const [j, count] of [32, 13, 3].entries()) {
    const { inspect, level } = rules(j),
      seen = new Set();
    function countWins(path) {
      const key = [...path].sort().join("");
      if (seen.has(key)) return 0;
      seen.add(key);
      const { fail, score } = inspect(path);
      if (fail) return 0;
      if (score >= level.goal) return 1;
      let total = 0;
      for (let i = 0; i < 9; i++)
        if (!path.has(i)) total += countWins(new Set([...path, i]));
      return total;
    }
    assert.equal(countWins(new Set()), count);
  }
});

test("A cat hop can save one layout and tip another, with no changes to block weights", () => {
  const g = rules();
  const support = new Set([6, 8]);
  assert.equal(g.inspect(support).fail, undefined);
  assert.equal(g.inspect(support, 0.55).fail.r, 2);
  assert.equal(g.inspect(support, -0.55).fail, undefined);
  const right = new Set([6, 7]);
  assert.equal(g.inspect(right).fail.r, 2);
  assert.equal(g.inspect(right, 0.55).fail, undefined);
});

test("Pocket Circus keeps both paw contacts on the shelf and never overshoots the landing", () => {
  const paths = [],
    clips = [];
  const { tweenKit, poseKit } = vm.runInNewContext(
    [
      "skills/playx-anything/assets/tween.js",
      "skills/playx-anything/assets/pose.js",
    ]
      .map((p) => fs.readFileSync(p, "utf8"))
      .join("\n") + ";({tweenKit,poseKit})",
  );
  const setup = vm.runInNewContext(
    fs.readFileSync("examples/balance.js", "utf8") + ";createGame",
    {
      location: { hash: "#zh" },
      backdropKit: () => ({}),
      tweenKit(rows) {
        const p = tweenKit(rows);
        paths.push(p);
        return p;
      },
      poseKit(rows, params) {
        const s = poseKit(rows, params);
        clips.push(s);
        return s;
      },
    },
  );
  setup({});
  const [jump] = paths,
    [leap] = clips;
  for (let i = 0; i <= 28; i++) {
    const time = i / 60,
      [x, y] = jump.sample(time),
      id = leap.sample(time).frame.id;
    assert(x >= 0 && x <= 1);
    assert(y <= 0 && y >= -17);
    if (i < 5 || i >= 20) assert.equal(y, 0);
    if (i > 5 && i < 20) {
      assert(y < 0);
      assert.equal(id, 2);
    }
  }
  assert.equal(jump.sample(1)[0], 1);
});
