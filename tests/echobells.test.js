import test from "node:test";
import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
const bell = vm.runInNewContext(
  fs.readFileSync("examples/echobells.js", "utf8") + ";bellTrial",
);
test("The hidden difference is unambiguous, including unchanged trials", () => {
  for (let k = 0; k < 4; k++) {
    const seen = new Set();
    for (let n = 1; n <= 150; n++) {
      const { a, b, slot } = bell(k, n);
      seen.add(slot);
      assert.equal(a.length, k + 3);
      assert.deepEqual(
        Array.from(a, (x, j) => x === b[j]),
        Array.from(b, (_, j) => j !== slot),
      );
    }
    assert.equal(seen.size, k + 4);
  }
});
test("Echo mode checks the replacement pitch or the final pitch after a matched pair", () => {
  const grade = vm.runInNewContext(
    fs.readFileSync("examples/echobells.js", "utf8") + ";bellAnswer",
  );
  for (let seed = 0; seed < 60; seed++) {
    const trial = bell(2, seed),
      i = trial.slot,
      n = trial.b[Math.min(i, trial.b.length - 1)];
    assert.equal(grade(trial, i, null, true), "echo");
    assert.equal(grade(trial, i, n, true), "pass");
    assert.equal(grade(trial, i, (n + 1) % 5, true), "miss");
    assert.equal(grade(trial, (i + 1) % 6, n, true), "miss");
    assert.equal(grade(trial, i, null, false), "pass");
  }
});

test("Ear-only owl never reveals pitch or position, and win and miss have different poses", () => {
  const gaze = vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
      "\n" +
      fs.readFileSync("examples/echobells.js", "utf8") +
      ";owlCues()",
  );
  for (const state of ["play", "echo", "pick", "ready"])
    for (let n = -1; n < 5; n++)
      for (const age of [0, 0.06, 0.4, 1])
        assert.equal(gaze(state, n, false, age, false), 1);
  assert.equal(gaze("play", 0, true, 0.2, false), 0);
  assert.equal(gaze("play", 4, true, 0.2, false), 2);
  for (const reduced of [false, true]) {
    assert.equal(gaze("miss", 1, false, 1, reduced), 5);
    assert.equal(gaze("pass", 1, false, 1, reduced), 4);
  }
});
