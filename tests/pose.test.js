import fs from "node:fs";
import vm from "node:vm";
import test from "node:test";
import assert from "node:assert/strict";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
const kit = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") + ";poseKit",
);
const frames = [
  { ticks: 7, weight: 1 },
  { ticks: 2, contact: true },
  { ticks: 21 },
];
test("Variable exposures end precisely at contact and do not change the owner’s clock", () => {
  const clip = kit(frames, { loop: false });
  assert.equal(clip.duration, 0.5);
  assert.equal(clip.sample(6 / 60).frame, frames[0]);
  assert.equal(clip.sample(7 / 60).frame, frames[1]);
  assert.equal(clip.sample(8 / 60).u, 0.5);
  assert.equal(clip.sample(9 / 60).index, 2);
  assert.equal(clip.sample(0.5).done, true);
  assert.equal(clip.sample(20).u, 1);
  assert.equal(clip.sample(-1).index, 0);
  assert.equal(clip.sample(7 / 60).frame.contact, true);
});
test("Distance sampling preserves stance over a loop, independent of rendering rate", () => {
  const clip = kit(frames);
  assert.equal(clip.distance(7, 30).index, 1);
  assert.equal(clip.distance(30, 30).index, 0);
  assert.equal(clip.distance(-68, 30).index, 1);
  assert.equal(clip.sample(0.5).done, false);
  assert.throws(() => clip.sample(NaN));
  assert.throws(() => clip.distance(0, 0));
  for (const ticks of [0, -1, 0.5, Infinity, "4"])
    assert.throws(() => kit([{ ticks }]));
  assert.throws(() => kit([]));
  assert.throws(() => kit(frames, { hz: 0 }));
});
test("Exposure helpers ship only in games that request them", () => {
  assert.doesNotMatch(
    canvasGame("function createGame(){}"),
    /function poseKit/,
  );
  assert.equal(
    canvasGame("function createGame(){poseKit([]);poseKit([])}").split(
      "function poseKit",
    ).length,
    2,
  );
});
test("Alpha analysis keeps diagonals, reports clipped figures and excludes specks without modifying the source", async () => {
  const { islands } =
    await import("../skills/playx-anything/scripts/atlas.mjs");
  const data = Uint8Array.from([
    200, 0, 0, 0, 0, 0, 0, 80, 0, 90, 90, 0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0,
    0,
  ]);
  const before = data.slice();
  const result = islands(data, 6, 4, { minArea: 2 });
  assert.deepEqual(
    result.items.map((c) => c.box),
    [
      [0, 0, 2, 2],
      [3, 1, 2, 1],
    ],
  );
  assert.equal(result.items[0].edge, true);
  assert.equal(result.items[1].edge, false);
  assert.equal(result.noise, 1);
  assert.deepEqual(data, before);
  assert.throws(() => islands(data, 6, 12));
});
