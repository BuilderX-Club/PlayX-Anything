import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
const code = buildSync({
  entryPoints: ["examples/canopy-lock/loop/rules.ts"],
  format: "esm",
  write: false,
}).outputFiles[0].text;
const { Walk, p, levels, judge, limit } = await import(
  "data:text/javascript," + encodeURIComponent(code)
);
test("Tail Loop: the displayed paths are solvable in both directions", () => {
  for (const [level, { hint }] of levels.entries()) {
    for (const path of [hint, [...hint].reverse()]) {
      assert.equal(judge(level, path), "bloom");
      const g = new Walk();
      g.level = level;
      g.at = path[0];
      g.clear();
      for (const q of [...path.slice(1), path[0]]) g.aim(q, true);
      for (let i = 0; i < 800 && g.route.length; i++) g.step();
      assert.equal(g.petals, level + 1);
      assert.equal(g.hue, level + 1);
      assert.equal(g.completed, level === 2);
    }
  }
});
test("Tail Loop: a thorn invalidates a complete loop; a smaller one can miss a flower", () => {
  const box = [p(-4, -5), p(4, -5), p(4, 5), p(-4, 5)];
  assert.equal(judge(1, box), "thorn");
  assert.equal(judge(2, box), "thorn");
  assert.equal(judge(1, [p(0, -2), p(4, -2), p(4, 2), p(0, 2)]), "together");
  assert.equal(judge(0, [p(0, -2), p(4, -2), p(4, -1)]), "empty");
});
test("Tail Loop: out-of-bounds drag, retrace and erase do not score or leave queued input", () => {
  const g = new Walk();
  g.aim(p(200, 200));
  for (let i = 0; i < 200; i++) g.step();
  assert(Math.abs(Math.hypot(g.at.x, g.at.z) - limit) < 0.001);
  g.aim(p(-2, 0));
  g.clear();
  assert.equal(g.route.length, 0);
  for (const dx of [-1, 1]) for (let i = 0; i < 45; i++) g.step(dx, 0);
  assert.equal(g.petals, 0);
  assert.equal(g.level, 0);
  assert.equal(g.result, "walk");
});
