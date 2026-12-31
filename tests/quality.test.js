import { test } from "node:test";
import assert from "node:assert/strict";
import {
  compare,
  flight,
  measure,
  report,
  reviewTemplate,
  fingerprint,
} from "../evals/quality.mjs";
const run = { ...measure(), fingerprint };
test("Quality sweep brackets both launch windows and rejects repeated hold", () => {
  assert.deepEqual(run.failures, []);
  assert.deepEqual(run.shared, []);
  for (const c of run.cloud) {
    assert.equal(c.misleading.length, 0);
    assert.equal(c.invalid.length, 0);
    assert.equal(c.cancelStable, true);
    assert.equal(c.idleStable, true);
    const first = c.winTicks[0],
      last = c.winTicks.at(-1);
    assert.equal(flight(c.level, first - 1).phase, "miss");
    assert.equal(flight(c.level, last + 1).phase, "miss");
    assert.equal(flight(c.level, 120).phase, "miss");
  }
  assert.deepEqual(
    run.cloud.map((c) => flight(c.level, 43).won),
    [true, false],
  );
  assert.deepEqual(
    run.cloud.map((c) => flight(c.level, 25).won),
    [false, true],
  );
});
test("Pond hint and one-action recovery agree with independent search for all dead ends", () => {
  for (const p of run.pond) {
    assert.equal(p.recovered, p.deadEnds);
    assert.equal(p.badHints, 0);
    assert.notEqual(p.worst.alternative, p.worst.path[p.worst.lostAt - 1]);
    assert.equal(p.worst.extraChoices + 1, p.worst.undoToViable);
  }
  assert(run.pond.some((p) => p.delayedDeadEnds > 0));
});
test("Color journeys preserve visits across repeats, queues, rest, resets and continued exploration", () => {
  const j = run.journey;
  assert.equal(new Set(j.orders.map((a) => a.join())).size, 6);
  assert(j.orders.every((a) => a[0] === 0 && new Set(a).size === 4));
  assert.equal(Object.keys(j.times).length, 12);
  assert(
    Object.values(j.times).every(
      (n) => n === j.walkTicks + j.bloomTicks && n > 0 && n < 420,
    ),
  );
  assert.deepEqual(j.queuedArrivals, [0, 1, 3]);
  assert.equal(j.continuedChoices, 2);
  assert(j.idleSteps > 420 && j.resetSteps >= 420);
});
test("Paired snapshots identify lost inputs without fabricating independent reviews", () => {
  const old = structuredClone(run);
  old.cloud[0].winTicks.unshift(0);
  old.pond[0].solutions.push([99]);
  old.journey.times["0→1"] += 1;
  const delta = compare(old, run);
  assert(delta.changes.some((row) => row.includes("失败的蓄力步数为 0")));
  assert(delta.changes.some((row) => row.includes("1/2 条")));
  assert(delta.changes.some((row) => row.includes("0→1")));
  assert.throws(() => compare({ ...old, schema: 1 }, run), /metrics/);
  assert.match(report(run, delta), /独立观察/);
  assert.equal(reviewTemplate().play.voluntaryReplay, null);
  assert.equal(reviewTemplate().creation.minutesToPlayable, null);
});
