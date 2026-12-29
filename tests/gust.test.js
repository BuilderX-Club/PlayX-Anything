import { test } from "node:test";
import vm from "node:vm";
import assert from "node:assert/strict";
import fs from "node:fs";
const lab = vm.runInNewContext(
  fs.readFileSync("examples/gust.js", "utf8") + ";gustLab",
);
test("Paper wing responds to side wind and lands at the ground intersection", () => {
  const a = lab();
  const flight = a.trace(32, 0),
    control = a.trace(32, 0, true);
  assert.equal(control.y, 0);
  assert(flight.y > 5);
  assert(flight.dots.slice(0, -1).every((p) => p[2] > 0));
  assert.equal(flight.dots.at(-1)[2], 0);
  assert.equal(flight.hit, false);
});
test("All islands permit several legal hits; converged landing point is stable on the tested throws", () => {
  for (const [i, [a, b]] of [
    [32, -6],
    [20, 3],
    [44, -15],
  ].entries()) {
    const game = lab(i);
    const solution = game.trace(a, b),
      other = game.trace(a, b, false, 1 / 180);
    assert(solution.hit && other.hit);
    assert(Math.hypot(solution.x - other.x, solution.y - other.y) < 0.5);
    assert(!game.trace(32, 0).hit);
    assert(game.trace(a + 3, b).hit || game.trace(a - 3, b).hit);
  }
});

test("Opening the brake changes future motion only and deployment timing changes the landing", () => {
  const g = lab(),
    a = g.trace(47, -9),
    b = g.trace(47, -9, false, 1 / 90, 80),
    c = g.trace(47, -9, false, 1 / 90, 220);
  assert.deepEqual(a.dots.slice(0, 81), b.dots.slice(0, 81));
  assert(b.x < c.x && c.x < a.x);
  assert(b.y > c.y);
});

test("Folded Tides tensions the lines before the canopy fills, with bounded extension", () => {
  const build = vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/tween.js", "utf8") +
      ";tweenKit",
  );
  let canopy;
  const setup = vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
      "\n" +
      fs.readFileSync("examples/gust.js", "utf8") +
      ";createGame",
    {
      location: { hash: "#zh" },
      backdropKit: () => ({}),
      tweenKit(rows) {
        canopy = build(rows);
        return canopy;
      },
    },
  );
  setup({});
  let last = [0, 0];
  for (let i = 0; i <= 45; i++) {
    const current = canopy.sample(i / 180);
    for (let j = 0; j < 2; j++)
      assert(last[j] <= current[j] && current[j] <= 1);
    if (i === 8) {
      assert(current[0] > 0.8);
      assert.equal(current[1], 0);
    }
    last = current;
  }
  assert.deepEqual([...last], [1, 1]);
});
