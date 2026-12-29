import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const rules = vm.runInNewContext(
  fs.readFileSync("examples/fronts.js", "utf8") + ";brineRules",
);
test("Noon readings can coincide while afternoon pressure and wind diverge", () => {
  const a = rules(2),
    b = rules(5);
  a.action("sample");
  b.action("sample");
  assert.deepEqual(a.project(), b.project());
  a.action("sample");
  b.action("sample");
  assert.equal(a.outcome(a.project()), "gale");
  assert.equal(b.outcome(b.project()), "fair");
});
test("Observations cost salt. Opening beds changes crop and the wind pump can lose stock.", () => {
  const a = rules(2),
    b = rules(2);
  a.action("sample");
  a.action("pump");
  a.action("send");
  b.action("beds");
  b.action("beds");
  b.action("send");
  assert.equal(a.state.report.pump, -6);
  assert.equal(a.state.report.fee, 1);
  assert.equal(b.state.report.crop, 3);
  assert(a.state.total < b.state.total);
});
test("A policy using two observations wins every shift order. Leaving everything open loses.", () => {
  for (let k = 0; k < 6; k++)
    for (let strategy of [true, false]) {
      const g = rules(k),
        s = g.state;
      for (let day = 0; day < 6; day++) {
        if (strategy) {
          g.action("sample");
          g.action("sample");
          const a = g.project();
          while (s.beds !== (g.outcome(a) === "fair" ? 3 : 0)) g.action("beds");
          if (s.pump !== (a.wind >= 6 && a.wind < 10)) g.action("pump");
        } else if (!day) g.action("beds");
        g.action("send");
        if (day < 5) g.action("send");
      }
      assert.equal(s.phase, strategy ? "won" : "lost");
    }
});

test("Carried brine survives covered rainy beds but only exposed batches mature", () => {
  const a = rules(),
    b = rules();
  for (const g of [a, b]) {
    g.action("store");
    g.action("send");
    assert.equal(g.state.brine, 2);
    assert.equal(g.state.report.crop, 5);
    g.action("send");
  }
  a.action("beds");
  a.action("beds");
  a.action("send");
  b.action("send");
  assert.equal(a.state.brine, 2);
  assert.equal(b.state.brine, 0);
  a.action("send");
  a.action("send");
  a.action("send");
  a.action("beds");
  a.action("send");
  assert.equal(a.state.brine, 1);
  assert.equal(a.state.report.crop, 10);
});

const staging = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
    "\n" +
    fs.readFileSync("examples/fronts.js", "utf8") +
    ";saltPerformance()",
);
test("Brine Bay uses the unscaled action envelope and registered boots for all nine drawings", () => {
  const webp = fs.readFileSync(
    "skills/playx-anything/assets/landscapes/fronts-cast.webp",
  );
  assert.equal(webp.toString("ascii", 12, 16), "VP8X");
  assert.ok(webp[20] & 16, "WebP needs an alpha channel");
  const w = webp.readUIntLE(24, 3) + 1,
    h = webp.readUIntLE(27, 3) + 1;
  assert.deepEqual([w, h], [1254, 1254]);
  assert.equal(staging.cels.length, 9);
  for (const {
    id,
    box: [x, y, width, height],
    pivot: [u, v],
    blade,
  } of staging.cels) {
    assert(x >= 0 && x + width <= w && y >= 0 && y + height <= h);
    assert(u > 0 && u < 1 && v > 0.89 && v < 1);
    assert(blade[0] > u && blade[0] < 1 && blade[1] === v);
    assert(
      Math.abs(y + height * v - [405, 809, 1239][Math.floor(id / 3)]) < 0.1,
    );
    for (const {
      id: other,
      box: [a, b, c, d],
    } of staging.cels) {
      if (other !== id)
        assert(x + width <= a || a + c <= x || y + height <= b || b + d <= y);
    }
  }
});
test("Reading and work use different contacts. Terminal reactions hold and reduced motion keeps the meaning", () => {
  const cue = (name, ticks, reduced = false) =>
    staging.sample(name, ticks / 60, reduced).frame.id;
  assert.deepEqual(
    [0, 7, 8, 49, 50, 60, 73].map((i) => cue("read", i)),
    [1, 1, 2, 2, 1, 0, 0],
  );
  assert.deepEqual(
    [0, 8, 21, 26, 38].map((i) => cue("work", i)),
    [3, 4, 3, 5, 0],
  );
  assert.equal(cue("read", 1, true), 2);
  for (const [report, frame] of [
    [{ weather: "gale", net: 3 }, 7],
    [{ weather: "fair", net: 5 }, 6],
    [{ weather: "rain", net: -2 }, 8],
    [{ weather: "rain", net: 0 }, 0],
  ]) {
    const name = staging.select("send", { phase: "report", report });
    assert.equal(cue(name, 500), frame);
    assert.equal(cue(name, 0, true), frame);
  }
  assert.equal(
    staging.select("send", { phase: "won", report: { weather: "gale" } }),
    "gain",
  );
  assert.equal(
    staging.select("send", { phase: "lost", report: { net: 1 } }),
    "loss",
  );
});
