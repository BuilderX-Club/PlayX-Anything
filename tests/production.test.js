import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { cells } from "../dist/atlas.js";
import { validatePromo } from "../src/plan.js";
import { captureCuts } from "../src/trailer.js";
import { kits } from "../src/phaser.js";
async function runtime(name) {
  const {
    outputFiles: [f],
  } = await build({
    entryPoints: ["runtime/" + name + ".ts"],
    alias: kits(""),
    format: "esm",
    bundle: true,
    write: false,
  });
  return import(
    "data:text/javascript;base64," + Buffer.from(f.contents).toString("base64")
  );
}
test("Uneven cells trim local gutters and reject a missing frame", () => {
  const raw = new Uint8Array(5 * 3 * 4);
  raw[3] = 255;
  raw[4 * 14 + 3] = 255;
  assert.deepEqual(cells(raw, 5, 3, 2, 1), [
    [0, 0, 1, 1],
    [4, 2, 1, 1],
  ]);
  assert.throws(() => cells(raw, 5, 3, 3, 1), /Empty frame/);
});
test("Forge cues survive skipped frames and reset for a second action", async () => {
  const { PerformanceClip } = await runtime("stagecraft");
  const act = new PerformanceClip([2, 1, 0], {
    duration_ms: [45, 42, 130],
    loop: false,
    events_ms: [{ name: "land", at_ms: 90 }],
  });
  const events = [];
  for (const t of [0, 40, 500, 15]) act.advance(t, (x) => events.push(x));
  assert.deepEqual(events, ["land"]);
  act.restart();
  assert.equal(
    act.advance(0, () => {}),
    2,
  );
  act.advance(145, (x) => events.push(x));
  assert.deepEqual(events, ["land", "land"]);
});
test("Coach finds last viable branch without altering play history and protects past best", async () => {
  const { rewindCost, rank, recordRun } = await runtime("coach");
  const history = Object.freeze([1, 2, 3, 4]);
  assert.equal(
    rewindCost(history, 5, (i) => i < 4),
    2,
  );
  assert.equal(
    rewindCost(history, 5, () => false),
    null,
  );
  assert.equal(rank(8, 8, true, true), 2);
  assert.deepEqual(recordRun({ best: 3, stars: 3 }, 6, 1), {
    best: 3,
    stars: 3,
  });
});
test("Authored cuts bound clip length and enforce capture order", () => {
  const steps = [
    { tick: 35 },
    { capture: "takeoff" },
    { tick: 265 },
    { capture: "water" },
  ];
  const promo = {
    theme: { ink: "#000000", accent: "#ffee88", artwork: true },
    moments: ["takeoff", "water"],
  };
  assert(validatePromo({ steps, fixedClock: true, promo }));
  assert.deepEqual(
    captureCuts(steps, promo.moments).map(({ from, to }) => [from, to]),
    [
      [0, 35],
      [120, 300],
    ],
  );
  assert(
    !validatePromo({
      steps,
      fixedClock: true,
      promo: { ...promo, moments: ["water", "takeoff"] },
    }),
  );
  assert(!validatePromo({ steps, promo }));
});
