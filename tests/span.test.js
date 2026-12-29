import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
const { spanLab, spanJourney, createGame } = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
    fs.readFileSync("examples/span.js", "utf8") +
    ";({spanLab,spanJourney,createGame})",
  { navigator: { language: "en" }, backdropKit: () => ({}) },
);
const lab = spanLab();
test("Cloudline truss equilibrates each free joint and detects a missing diagonal", () => {
  for (const s of lab.stages) {
    const f = lab.make(s);
    assert.equal(f.bars.length, 2 * f.nodes.length - 3);
    for (const x of [0.5, s.n / 2, s.n + 0.5]) {
      const loads = lab.loads(s, x),
        r = lab.solve(f, new Set([0, 4, 6]), loads);
      const residual = f.nodes.map(() => [0, 0]);
      for (const [i, w] of loads) residual[i][1] -= w;
      f.bars.forEach(([i, j], k) => {
        const d = f.nodes[j].map((v, n) => v - f.nodes[i][n]);
        const l = Math.hypot(...d);
        for (const n of [0, 1]) {
          residual[i][n] += (r.forces[k] * d[n]) / l;
          residual[j][n] -= (r.forces[k] * d[n]) / l;
        }
      });
      const reactions = residual.map(([h, v], i) =>
        i === 0 || i === s.n ? [h, 0] : [h, v],
      );
      assert(reactions.flat().every((x) => Math.abs(x) < 1e-8));
      assert(
        Math.abs(
          residual[s.n][1] + loads.reduce((z, [i, w]) => z + (i * w) / s.n, 0),
        ) < 1e-8,
      );
    }
    assert.equal(
      lab.solve({ ...f, bars: f.bars.slice(1) }, new Set(), [[1, 1]]),
      null,
    );
  }
});
test("Changing one reinforcement changes stiffness without hiding a strength failure", () => {
  for (const [i, s] of lab.stages.entries()) {
    const raw = spanJourney(s, new Set(), lab);
    assert.equal(raw.first.reason, "buckle");
    const upgrades = raw.maxima.flatMap((x, j) => (x > 1 ? [j] : []));
    const safer = spanJourney(s, new Set(upgrades), lab);
    assert(safer.sag < raw.sag);
    if (i === 2) {
      assert.equal(safer.first.reason, "sag");
      upgrades.push(15);
    }
    assert(upgrades.length <= s.budget);
    assert(!spanJourney(s, new Set(upgrades), lab).first);
    assert(spanJourney(s, new Set(upgrades.slice(1)), lab).first);
  }
});
test("Cloudline editor prevents overspend and preserves the plan on retry", () => {
  const g = createGame({ input: {}, cue() {} });
  for (const key of ["Digit1", "Digit2", "Digit3", "Digit4", "Space"])
    g.action("key", key);
  g.tick(9);
  assert.match(g.status(), /fail 1 3/);
  g.action("key", "Space");
  assert.match(g.status(), /edit 1 3/);
  g.reset();
  assert.match(g.status(), /edit 1 0/);
});

test("Changing panel depth moves the critical members instead of improving all of them", () => {
  const s = lab.stages[0],
    tall = { ...s, height: s.height * 1.18 };
  for (const [shape, other, bars] of [
    [s, tall, [3, 4]],
    [tall, s, [5, 10]],
  ]) {
    const steel = new Set(bars);
    assert(!spanJourney(shape, steel, lab).first);
    assert(spanJourney(other, steel, lab).first);
  }
});
