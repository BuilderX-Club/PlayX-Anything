import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const m = vm.runInNewContext(
  fs.readFileSync("examples/resonance.js", "utf8") + ";harmonicLab()",
);
test("Every chord puzzle admits a solution and requires a resolution on I", () => {
  for (const [j, chart] of m.charts.entries()) {
    chart.notes.forEach((n, k) =>
      assert(m.triads.some((t, i) => m.check(j, k, i, 0) === "hit")),
    );
    assert.equal(m.check(j, chart.notes.length - 1, 4, 0), "role");
  }
});
test("Pitch, function and timing are distinct failures", () => {
  assert.equal(m.check(0, 1, 1, 0), "hit");
  assert.equal(m.check(0, 1, 0, 0), "role");
  assert.equal(m.check(1, 1, 2, 0), "pitch");
  assert.equal(m.check(0, 0, 0, -0.33), "early");
  assert.equal(m.check(0, 0, 0, 0.33), "late");
});
test("Voicing can remove a parallel fifth. Each exercise still admits a path", () => {
  assert.equal(m.parallel(m.voices(0, 0), m.voices(2, 0)), true);
  assert.equal(m.parallel(m.voices(0, 0), m.voices(2, 1)), false);
  for (let k = 0; k < m.charts.length; k++) {
    let previous = [null];
    for (let j = 0; j < m.charts[k].notes.length; j++) {
      const next = [];
      for (let id = 0; id < 5; id++)
        if (m.check(k, j, id, 0) === "hit")
          for (let n = 0; n < 3; n++) {
            let v = m.voices(id, n);
            if (previous.some((p) => !m.parallel(p, v))) next.push(v);
          }
      assert.ok(next.length);
      previous = next;
    }
  }
});
