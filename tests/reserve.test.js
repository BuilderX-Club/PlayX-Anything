import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { reviewPlan } from "../src/offline.js";
const { tides, fade, lightPath, createGame } = vm.runInNewContext(
  ["pose", "tween"]
    .map((n) =>
      fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
    )
    .join("\n") +
    "\n" +
    fs.readFileSync("examples/reserve.js", "utf8") +
    ";({tides,fade,lightPath,createGame})",
  {
    backdropKit: () => ({ ready: Promise.resolve() }),
    location: { hash: "#zh" },
    navigator: { language: "zh-CN" },
  },
);
test("Glowkeeper · decay composes and reaches its exact half-life", () => {
  for (const half of [2, 3, 8]) {
    assert.equal(fade(12, half, half), 6);
    assert(
      Math.abs(fade(fade(20, 0.4, half), 0.6, half) - fade(20, 1, half)) < 1e-9,
    );
  }
  const empty = lightPath(tides[0], 0);
  assert.equal(empty.fault.kind, "dark");
  assert(Math.abs(empty.fault.at - 2 * Math.log2(8 / 3)) < 1e-9);
  assert.equal(lightPath(tides[0], 3).fault.kind, "flare");
});
test("Glowkeeper · sum each pulse independently and verify all schedules and energy targets", () => {
  for (const cfg of tides) {
    let best = 9;
    const [initial, lo, hi, H, target, pulses] = cfg;
    for (let bits = 0; bits < 256; bits++) {
      const r = lightPath(cfg, bits);
      let expected = true;
      for (let k = 0; k < 8; k++) {
        let peak = fade(initial, k, H);
        for (let j = 0; j <= k; j++)
          if ((bits >> j) & 1) peak += fade(pulses[j], k - j, H);
        assert(Math.abs(peak - r.value(k)) < 1e-8);
        expected &&= peak <= hi + 1e-8 && fade(peak, 1, H) >= lo - 1e-8;
      }
      assert.equal(r.pass, expected);
      if (r.pass) best = Math.min(best, r.spent);
    }
    assert.equal(best, target);
  }
  assert.throws(() => lightPath(tides[0], 256));
});
test("Glowkeeper · fail, clear, replay, switch language", () => {
  const g = createGame({ cue() {} });
  const key = (k) => g.action("key", k);
  key("Space");
  g.tick(4);
  assert.match(g.status(), /dark/);
  key("KeyC");
  key("KeyL");
  assert.equal(g.status(), "1 edit 0 0 0 en");
  reviewPlan(JSON.parse(fs.readFileSync("examples/reserve-offline.json")));
});

test("Glowkeeper · one switch drives two independent decay curves", () => {
  const { twinPath } = vm.runInNewContext(
    fs.readFileSync("examples/reserve.js", "utf8") + ";({twinPath})",
  );
  for (const [i, [a, b]] of [
    [50, 68],
    [74, 52],
    [72, 52],
    [86, 168],
  ].entries()) {
    const t = tides[i],
      v = twinPath(t, a, b);
    assert(v.pass);
    assert(!twinPath(t, a, 0).pass);
    assert.throws(() => twinPath(t, a, a));
    assert.equal(v.second.records[0].entry, t[2] - 1);
    assert.equal(v.second.records[0].exit, fade(t[2] - 1, 1, 2.5));
  }
});

test("Glowkeeper · the pulse animation samples only the intended lantern", () => {
  const { bellPulse } = vm.runInNewContext(
    fs.readFileSync("examples/reserve.js", "utf8") + ";({bellPulse})",
  );
  const records = [{ add: 0 }, { add: 4 }, { add: 0 }];
  assert.equal(bellPulse(records, 0.5), 0);
  assert.equal(bellPulse(records, 1.5), 1);
  assert.equal(bellPulse(records, 2.5), 0);
  assert.equal(bellPulse(records, 8), 0);
});

test("reserve · whole-pose timing follows state without altering simulation", () => {
  const sample = vm.runInNewContext(
    ["pose", "tween"]
      .map((n) =>
        fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
      )
      .join("\n") +
      "\n" +
      fs.readFileSync("examples/reserve.js", "utf8") +
      ";reservePoses()",
  );
  for (const b of [true, false]) {
    const rest = sample(b, 0, 0, false, false),
      swim = sample(b, 0, 0.36, true, false);
    assert.equal(rest.pose, 0);
    assert.equal(swim.pose, 2);
    assert.equal(sample(b, 0, 0.94, true, false).pose, 0);
    assert.equal(swim.box[1], rest.box[1]);
    assert(swim.pivot.every((x) => x > 0 && x < 1));
  }
  assert.notEqual(
    sample(false, 0, 0, false, false).box[1],
    sample(true, 0, 0, false, false).box[1],
  );
});
