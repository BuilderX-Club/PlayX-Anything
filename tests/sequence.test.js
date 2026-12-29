import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import { reviewPlan } from "../src/offline.js";
const { sailTrace, sailRoutes, tidePlan, createGame } = vm.runInNewContext(
  ["pose", "tween"]
    .map((n) =>
      fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
    )
    .join("\n") +
    "\n" +
    fs.readFileSync("examples/sequence.js", "utf8") +
    ";({sailTrace,sailRoutes,tidePlan,createGame})",
  { backdropKit: () => ({ ready: Promise.resolve() }) },
);
test("Three sailing traces sort all 120 five-hull permutations with real, replayable counts", () => {
  function visit(a, b) {
    if (b.length) {
      b.forEach((v, j) =>
        visit(
          [...a, v],
          b.filter((_, k) => k !== j),
        ),
      );
      return;
    }
    for (let method = 0; method < 3; method++) {
      const trace = sailTrace(a, method),
        q = a.slice();
      let tests = 0,
        moves = 0;
      for (const e of trace.events) {
        if (e.kind === "test") {
          assert.equal(e.ok, q[e.i] < q[e.j]);
          tests++;
        } else {
          assert.notEqual(e.i, e.j);
          [q[e.i], q[e.j]] = [q[e.j], q[e.i]];
          moves += 2;
        }
      }
      assert.deepEqual([...q], [1, 2, 3, 4, 5]);
      assert.equal(trace.comparisons, tests);
      assert.equal(trace.moves, moves);
      if (method === 0)
        assert.equal(
          moves,
          2 *
            a.reduce(
              (t, v, i) => t + a.slice(0, i).filter((x) => x > v).length,
              0,
            ),
        );
      if (method === 1) assert.equal(tests, 10);
    }
  }
  visit([], [1, 2, 3, 4, 5]);
});
test("Fleet tariffs, counterfactuals, campaign and restart", () => {
  reviewPlan(JSON.parse(fs.readFileSync("examples/sequence-offline.json")));
  const g = createGame({ input: {} });
  const key = (key) => g.action("key", key);
  const sim = (n) => {
    key("Digit" + n);
    for (let k = 0; k < 900; k++) g.tick(1 / 60);
  };
  sim(2);
  assert.match(g.status(), /^over 1 2 15 2 32/);
  for (const [j, n] of [1, 2, 3, 2, 3].entries()) {
    const p = tidePlan(sailRoutes[j]);
    assert.equal(p.prices[n - 1], p.limit);
    assert.equal(p.prices.filter((v) => v === p.limit).length, 1);
    sim(n);
    assert.match(g.status(), j === 4 ? /^done/ : /^pass/);
    key("Space");
  }
  assert.match(g.status(), /^pick 6/);
  g.reset();
  assert.match(g.status(), /^pick 1/);
});
test("Binary refit preserves exchanges and changes comparisons with the input", () => {
  const delta = (q) => {
    const a = sailTrace(q, 0),
      b = sailTrace(q, 3);
    assert.deepEqual([...a.values], [...b.values]);
    assert.equal(a.moves, b.moves);
    return b.comparisons - a.comparisons;
  };
  assert(delta([1, 2, 3, 4, 5]) > 0);
  assert(delta([5, 4, 3, 2, 1]) < 0);
  const g = createGame({ input: { x: 980, y: 70 } });
  g.action("down");
  g.action("key", "Digit1");
  g.tick(8);
  assert.match(g.status(), /^over 1 1 /);
  g.action("key", "KeyB");
  g.action("key", "Digit1");
  g.tick(8);
  assert.match(g.status(), /^pass 1 1 /);
});

test("sequence · whole-pose timing follows state without altering simulation", () => {
  const sample = vm.runInNewContext(
    ["pose", "tween"]
      .map((n) =>
        fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
      )
      .join("\n") +
      "\n" +
      fs.readFileSync("examples/sequence.js", "utf8") +
      ";sequencePoses()",
  );
  for (let n = 1; n <= 9; n++) {
    const idle = sample(n, "idle", 0),
      move = sample(n, "swap", 0.09);
    assert.equal(idle.pose, 0);
    assert.equal(move.pose, 2);
    assert.equal(move.box[1], idle.box[1]);
    assert.equal(move.pivot[1], idle.pivot[1]);
    assert.equal(sample(n, "compare", 0.04).pose, 1);
  }
});
