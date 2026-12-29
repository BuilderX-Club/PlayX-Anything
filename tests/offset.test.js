import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import { reviewPlan } from "../src/offline.js";
const { avenueMaps, avenueGreen, avenueRun, avenueDefault, createGame } =
  vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
      fs.readFileSync("examples/offset.js", "utf8") +
      ";({avenueMaps,avenueGreen,avenueRun,avenueDefault,createGame})",
    {
      backdropKit: () => ({ ready: Promise.resolve() }),
      location: { hash: "#en" },
      navigator: { language: "en" },
    },
  );
test("Citrus Avenue · every offset wraps correctly and preserves the green split", () => {
  for (let start = 0; start < 8; start++)
    for (let span = 3; span <= 5; span++) {
      const green = (t) => avenueGreen({ start, span }, t);
      assert(green(start) && green(start + span - 1) && !green(start + span));
      assert.equal(
        Array.from({ length: 8 }, (_, t) => green(t)).filter(Boolean).length,
        span,
      );
    }
});
test("Citrus Avenue · recompute conservation including in-flight vehicles, delays and full clearing", () => {
  const expected = [0, 0, 35, 101];
  const winning = ["025444", "035555", "024333", "047544"];
  for (const [index, map] of avenueMaps.entries()) {
    const plan = winning[index]
      .slice(0, 3)
      .split("")
      .map((n, i) => ({ start: +n, span: +winning[index][i + 3] }));
    const result = avenueRun(map, plan);
    assert.equal(result.score, expected[index]);
    assert(result.score <= map.limit);
    assert(avenueRun(map, avenueDefault()).score > map.limit);
    let wait = 0;
    for (const f of result.frames) {
      const left = f.queues.concat(f.cross).reduce((s, n) => s + n, 0);
      wait += left;
      assert.equal(left + f.travel.length + f.exits, f.arrivals);
      assert(f.passed.every((flag, j) => !flag || !f.sidePassed[j]));
    }
    assert.equal(result.score, wait);
    assert.equal(result.exits, result.arrivals);
  }
  const rush = avenueMaps[2],
    test = (span) =>
      avenueRun(
        rush,
        [0, 2, 4].map((start) => ({ start, span })),
      ).score;
  assert(test(5) > test(4) && test(4) > test(3));
  assert.throws(() => avenueRun(rush, [{ start: 0, span: 8 }]));
});
test("Citrus Avenue · fast forward agrees with simulation and preserves prior result", () => {
  const g = createGame({ cue() {} });
  const tap = (...ks) => ks.forEach((k) => g.action("key", k));
  tap("Space", "Space");
  assert.equal(g.status(), "1 slow 000 444 42 42 en");
  tap("KeyA", "Space");
  for (let j = 0; j < 230; j++) g.tick(1 / 60);
  assert.equal(g.status(), "1 won 025 444 0 42 en");
  g.reset();
  assert.match(g.status(), /^1 edit/);
  reviewPlan(JSON.parse(fs.readFileSync("examples/offset-offline.json")));
});

test("Citrus Avenue · changing bus dispatch changes queues without losing a rider", () => {
  const p = [0, 2, 5].map((start) => ({ start, span: 4 }));
  const runs = Array.from({ length: 8 }, (_, i) =>
    avenueRun(avenueMaps[0], p, true, i),
  );
  for (const run of runs) {
    assert.equal(run.arrivals, avenueRun(avenueMaps[0], p).arrivals + 1);
    assert.equal(run.exits, run.arrivals);
    assert.equal(
      run.busWait,
      run.frames.filter((f) => f.busPosition?.rank >= 0).length,
    );
  }
  assert(
    runs.some((r) => r.busWait > 1) &&
      runs.some((r) => r.busWait <= 1 && r.score <= 15),
  );
});

test("Citrus Avenue · each optional bus contract has a feasible joint timetable", () => {
  for (const [j, setting] of [
    "0254443",
    "0355557",
    "0244440",
    "0475442",
  ].entries()) {
    const map = avenueMaps[j];
    const plan = [0, 1, 2].map((i) => ({
      start: Number(setting[i]),
      span: Number(setting[i + 3]),
    }));
    const r = avenueRun(map, plan, true, Number(setting[6]));
    assert(r.busWait <= 1 && r.score <= map.limit + 9);
    for (const f of r.frames) {
      const waiting = f.queues.concat(f.cross).reduce((s, n) => s + n, 0);
      assert.equal(f.arrivals, waiting + f.travel.length + f.exits);
    }
  }
});
