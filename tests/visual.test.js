import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  comparison,
  stats,
} from "../skills/playx-anything/scripts/compare.mjs";
import { readInput, inspect } from "../src/core.js";
import { at, goal, bend } from "../examples/jialing/track.js";
const a = "docs/images/tide-before.png",
  b = "docs/images/tide-back.png";
test("Frame review is portable, escapes descriptions and rejects inconsistent evidence", () => {
  const html = comparison(a, b, {
    title: "<untrusted>",
    action: "Look behind the beacon",
  });
  assert(!html.includes("<untrusted>"));
  assert(html.includes("&lt;untrusted&gt;"));
  assert.equal(html.match(/data:image\/png;base64,/g).length, 2);
  assert(!html.includes("docs/images"));
  assert.throws(() => comparison(a, "docs/images/studio.png"));
  assert.throws(() => comparison(a, "docs/images/jialing.jpg"));
  const timing = {
    mode: "fixed",
    device: "demo",
    budgetMs: 20,
    before: [20],
    after: [20],
  };
  assert.throws(() => comparison(a, b, { timing }));
  timing.mode = "realtime";
  timing.after = [20, 20];
  assert.throws(() => comparison(a, b, { timing }));
  timing.before = [19, 24];
  assert(comparison(a, b, { timing }).includes("P95 ms"));
});
test("Real-time frame summaries use nearest ranks and count slow frames only", () => {
  assert.deepEqual(stats([24, 8, 16, 9, 17], 16), {
    n: 5,
    median: 16,
    p95: 24,
    over: 2,
  });
  for (const sample of [[], [0], [Infinity], [NaN], [-1], ["20"]])
    assert.throws(() => stats(sample, 16));
});
test("Jialing is a continuous offline standalone build with data credits and byte-identical arcade copy", () => {
  const player = fs.readFileSync("examples/jialing/index.html");
  assert(inspect(readInput("index.html", player)).archive);
  assert(player.includes("OpenStreetMap contributors"));
  assert(player.includes("ODbL 1.0"));
  assert(
    player.includes(
      fs.readFileSync("examples/jialing/THREE-LICENSE.txt", "utf8").trim(),
    ),
  );
  assert(
    fs
      .readFileSync("examples/arcade.html", "utf8")
      .includes(player.toString("base64")),
  );
  assert.equal(goal, 2884);
  for (let s = 0; s < goal; s++) {
    const delta = at(s + 1).distanceTo(at(s));
    assert(delta > 0.92 && delta < 1.08, "bad route sample " + s);
    assert(Number.isFinite(bend(s)));
  }
});
