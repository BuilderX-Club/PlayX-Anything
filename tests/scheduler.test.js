import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
const cpu = vm.runInNewContext(
  fs.readFileSync("examples/scheduler.js", "utf8") + ";cpuShift",
);
test("Starport only admits runnable jobs and places new arrivals before the preempted job", () => {
  const g = cpu(2);
  assert.throws(() => g.replay([1]), /not ready/i);
  const s = g.replay([0]);
  assert.deepEqual([...s.queue], [1, 0]);
  assert.equal(g.choose(s, "rr"), 1);
  assert.throws(() => cpu(0).replay([1, 1]), /not ready/i);
});
test("Starport separates response and turnaround and checks the deadline boundary", () => {
  const g = cpu(0),
    s = g.replay([0, 1]);
  assert.equal(s.mode, "ready");
  assert.equal(s.tasks[1].start, 1);
  assert.equal(s.tasks[1].end, 2);
  assert.equal(s.mean, 2);
  assert.equal(g.replay([0, 0]).late.id, 1);
  const next = cpu(1).replay([1, 2, 1]);
  assert.equal(next.failed.id, 0);
  assert.equal(next.late, undefined);
});
test("Starport compares two policies and checks stable schedules using every tick exactly once", () => {
  for (const [i, line] of [
    "2334441111",
    "1324422111",
    "1233242441111",
  ].entries()) {
    const g = cpu(i),
      trace = [];
    for (const digit of line) {
      assert.equal(g.replay(trace).mode, "ready");
      trace.push(Number(digit) - 1);
    }
    const s = g.replay(trace);
    assert.equal(s.mode, "won");
    assert.equal(s.time, g.length);
    assert.equal(s.mean, [5, 5.25, 6.5][i]);
    for (const p of ["rr", "short"]) {
      let path = [],
        state = g.replay(path);
      while (state.mode === "ready") {
        path.push(g.choose(state, p));
        state = g.replay(path);
      }
      assert.equal(state.mode, p === "short" && i === 0 ? "won" : "late");
    }
  }
});
test("Starport blocks A and B on I/O then wakes them at ticks 5 and 4", () => {
  const g = cpu(3);
  assert.throws(() => g.replay([0, 1, 0]), /not ready/i);
  assert.deepEqual([...g.replay([0, 1]).queue], [2, 3]);
  assert.deepEqual([...g.replay([0, 1, 2, 2]).queue], [3, 1]);
  assert.deepEqual([...g.replay([0, 1, 2, 2, 3]).queue], [1, 0, 3]);
  const s = g.replay([0, 1, 2, 2, 3, 1, 1, 0, 0, 0, 3, 3]);
  assert.equal(s.mode, "won");
  assert.equal(s.mean, 7.75);
});
test("A reserved slot spares the pinned task during I/O, completed occupants are free to replace", () => {
  const g = cpu(3),
    trace = [0, 1, 2, 2, 3, 1, 1, 0, 0, 0, 3, 3];
  const a = g.replay(trace, 0);
  assert.equal(a.swaps, 2);
  assert.equal(a.mode, "won");
  assert.equal(g.replay(trace.slice(0, 6), 2).memory, true);
  assert.equal(g.replay(trace.slice(0, 5), 2).swaps, 2);
  assert.equal(cpu(0).replay([1, 2, 2, 3], 0).swaps, 0);
});

test("scheduler · whole-pose timing follows state without altering simulation", () => {
  const sample = vm.runInNewContext(
    ["pose", "tween"]
      .map((n) =>
        fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
      )
      .join("\n") +
      "\n" +
      fs.readFileSync("examples/scheduler.js", "utf8") +
      ";schedulerPoses()",
  );
  for (let i = 0; i < 4; i++) {
    const parked = sample(i, false, 1),
      ready = sample(i, true, 1),
      burn = sample(i, false, 0.2);
    assert.equal(parked.frame, 0);
    assert.equal(ready.frame, 1);
    assert.equal(burn.frame, 2);
    assert.equal(ready.pivot[1], burn.pivot[1]);
    assert.equal(burn.lift, -10);
    assert(sample(i, true, 0.04).lift > 0);
  }
});
