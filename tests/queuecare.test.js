import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { reviewPlan } from "../src/offline.js";
const { robotYard } = vm.runInNewContext(
  fs.readFileSync("examples/queuecare.js", "utf8") + ";({robotYard})",
);
function replay(level, seq) {
  const yard = robotYard(level);
  for (let entry of seq) {
    if (!yard.pick(+entry.at(-1), entry.startsWith("+"))) return null;
    while (yard.s.phase === "work") yard.pulse();
  }
  return yard;
}
test("A busy workbench blocks additional jobs and future arrivals do not drain", () => {
  const y = robotYard(2);
  assert(!y.pick(2));
  assert(y.pick(0));
  assert(!y.pick(3));
  y.pulse();
  assert.equal(y.units[2].reserve, 2);
  assert.equal(y.units[1].reserve, 4);
  y.pulse();
  assert(y.pick(2));
  assert.equal(y.units[2].reserve, 2);
  assert.equal(replay(0, ["2"]).s.phase, "stop");
});
test("An early cell extends the safe wait by three, and cannot repeat", () => {
  const y = robotYard(4);
  assert(!y.pick(0, true));
  assert(y.pick(1, true));
  assert.equal(y.units[1].reserve, 6);
  assert(!y.pick(1, true));
  assert.equal(y.s.time, 0);
});
test("Enumerate every legal order. Later shifts need a spare, earlier ones reward lower costs.", () => {
  reviewPlan(JSON.parse(fs.readFileSync("examples/queuecare-offline.json")));
  for (let i = 0; i < 5; i++) {
    const solutions = [];
    function visit(seq) {
      const y = replay(i, seq);
      if (!y || y.s.phase === "stop") return;
      if (y.s.phase !== "choose") {
        solutions.push(y.s.bill);
        assert.equal(y.s.cell, 0);
        return;
      }
      for (const unit of y.units) {
        visit([...seq, "" + unit.id]);
        if (y.s.cell) visit([...seq, "+" + unit.id]);
      }
    }
    visit([]);
    assert.equal(Math.min(...solutions), [4, 10, 7, 10, 21][i]);
  }
});
test("Split protects a waiting unit for one tick and resumes its remaining work only", () => {
  const y = robotYard(0);
  assert(y.split());
  assert(!y.pick(1));
  assert(y.pick(0));
  y.pulse();
  assert.equal(y.units[0].length, 1);
  assert.equal(y.units[0].reserve, 2);
  assert.equal(y.s.phase, "choose");
  assert(!y.split());
  for (const id of [1, 0, 2]) {
    assert(y.pick(id));
    while (y.s.phase === "work") y.pulse();
  }
  assert.equal(y.s.phase, "pass");
  assert.equal(y.s.time, 5);
  assert.equal(y.s.moves.join(""), "~0102");
  const z = robotYard(0);
  z.split();
  z.pick(0);
  z.pulse();
  z.pick(2);
  z.pulse();
  z.pulse();
  assert.equal(z.s.broken, 0);
});

test("Welding linkage maintains both segment lengths throughout a full stroke", () => {
  const hinge = vm.runInNewContext(
    fs.readFileSync("examples/queuecare.js", "utf8") + ";repairHinge",
  );
  for (const mobile of [true, false])
    for (const side of [-1, 1])
      for (let i = 0; i < 100; i++) {
        const t = (i * Math.PI) / 50,
          ax = side * (mobile ? 78 : 91),
          ay = mobile ? -136 : -102,
          x = side * (28 + 4 * Math.sin(t)),
          y = -58 + 17 * Math.cos(t);
        const [ex, ey] = hinge(ax, ay, x, y, side);
        for (const [a, b] of [
          [x, y],
          [ax, ay],
        ])
          assert(Math.abs(Math.hypot(a - ex, b - ey) - 60) < 1e-6);
      }
});

test("queuecare · whole-pose timing follows state without altering simulation", () => {
  const sample = vm.runInNewContext(
    ["pose", "tween"]
      .map((n) =>
        fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
      )
      .join("\n") +
      "\n" +
      fs.readFileSync("examples/queuecare.js", "utf8") +
      ";queuecarePoses()",
  );
  for (let id = 0; id < 5; id++) {
    const normal = sample(id, "idle", 0, false),
      weld = sample(id, "work", 0.25, false),
      off = sample(id, "stop", 0, true);
    assert.equal(normal.pose, 0);
    assert.equal(weld.pose, 1);
    assert.equal(off.pose, 2);
    assert.equal(weld.pivot[1], off.pivot[1]);
    assert.equal(sample(id, "work", 0.54, false).pose, 0);
    assert.equal(sample(id, "done", 0.54, true).pose, 1);
  }
});
