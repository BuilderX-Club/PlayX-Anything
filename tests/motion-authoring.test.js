import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {
  binding,
  buildMotion,
  prompts,
  registration,
} from "../skills/playx-anything/scripts/motion.mjs";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
const code = (name) =>
  fs.readFileSync("skills/playx-anything/assets/" + name + ".js", "utf8");
const tween = vm.runInNewContext(code("tween") + ";tweenKit");
const brief = {
  identity: "pilot",
  style: "ink",
  camera: "side",
  action: "turn",
  root: "shoe",
  poses: [
    { pose: "low", contact: "ground", ticks: 12 },
    { pose: "high", contact: "grip", ticks: 5, hold: true },
    { pose: "rest", contact: "ground", ticks: 6 },
  ],
  loop: true,
};
test("Monotone channels preserve authored knots at nonuniform times and do not overshoot", () => {
  const keys = [
    [0, 52, 2],
    [0.14, -38, 2],
    [0.18, -44, 20],
    [0.33, -11, 0],
    [1, 5, 2],
  ];
  const strip = tween(keys);
  keys.forEach(([t, ...goal]) =>
    assert.deepEqual(Array.from(strip.sample(t)), goal),
  );
  for (let k = 1; k < keys.length; k++)
    for (let j = 1; j < 100; j++) {
      const a = keys[k - 1],
        b = keys[k],
        v = strip.sample(a[0] + (j / 100) * (b[0] - a[0]));
      v.forEach((n, i) =>
        assert(
          n >= Math.min(a[i + 1], b[i + 1]) - 1e-8 &&
            n <= Math.max(a[i + 1], b[i + 1]) + 1e-8,
        ),
      );
    }
  assert.deepEqual(Array.from(strip.sample(-2)), [52, 2]);
  assert.deepEqual(Array.from(strip.sample(2)), [5, 2]);
  for (const r of [
    [],
    [[0, 1]],
    [
      [0, 2],
      [0, 3],
    ],
    [
      [0, 2],
      [1, 3, 2],
    ],
    [
      [0, 1],
      [1, NaN],
    ],
  ])
    assert.throws(() => tween(r));
  assert.doesNotMatch(
    canvasGame("function createGame(){}"),
    /function tweenKit/,
  );
});
test("Prompt stages separate identity, gestures, timing, protected gaps and repair", () => {
  const result = prompts(brief);
  const timeline = JSON.parse(result["timing.json"]);
  assert.equal(timeline.ticks, 23);
  assert.equal(timeline.poses[1].start, 12);
  assert.deepEqual(timeline.hold, [1]);
  assert.match(result["04-between.txt"], /3 → 1/);
  assert.doesNotMatch(result["04-between.txt"], /2 → 3/);
  assert.match(result["05-repair.txt"], /REPAIR 3/);
  assert.throws(() => prompts({ ...brief, root: "" }));
  assert.throws(() => prompts({ ...brief, key: "123" }));
});
test("Fit validates one foreground component per cell and preserves authored roots", () => {
  const t = JSON.parse(prompts(brief)["timing.json"]);
  const scan = {
    width: 200,
    height: 200,
    items: [
      { box: [123, 5, 48, 26] },
      { box: [9, 3, 80, 94] },
      { box: [8, 134, 48, 45] },
    ],
  };
  const valid = registration(t, scan, "poses.webp");
  assert.deepEqual(
    valid.cells.map((c) => c.box),
    [
      [0, 0, 100, 100],
      [100, 0, 100, 100],
      [0, 100, 100, 100],
    ],
  );
  assert.deepEqual(valid.hold, [1]);
  assert.throws(() =>
    registration(t, { ...scan, items: scan.items.slice(1) }, "x"),
  );
  scan.items[0].box = [98, 5, 38, 38];
  assert.throws(() => registration(t, scan, "x"));
});
test("Lost video points stop driving the display rather than snapping back", (t) => {
  fs.mkdirSync("out", { recursive: true });
  const dir = fs.mkdtempSync("out/clip-test-");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const tracks = {
    grip: [
      [0, 0, 1],
      [1, 1, 0],
    ],
    tip: [[0, 0.3, 0.8]],
  };
  fs.writeFileSync(
    dir + "/tracks.json",
    JSON.stringify({ format: "playx/tracks/1", tracks }),
  );
  const { data } = binding(dir);
  const map = vm.runInNewContext(
    code("tween") + "\n" + code("tracks") + ";trackKit()",
    { playxTracks: data },
  );
  assert.deepEqual(Array.from(map.sample("grip", 0.5)), [0.5, 0.5]);
  assert.equal(map.sample("tip", 0.2), null);
  assert.equal(map.sample("grip", 1.1), null);
  assert.match(
    buildMotion(dir, "function createGame(){trackKit()}"),
    /function trackKit/,
  );
  assert.throws(() => buildMotion(dir, "function createGame(){}"));
});
test("Pose skeleton output binds playxPose and inlines skeletonKit cleanly", (t) => {
  fs.mkdirSync("out", { recursive: true });
  const dir = fs.mkdtempSync("out/pose-bind-");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const pose = {
    format: "playx/pose/1",
    fps: 10,
    width: 200,
    height: 200,
    joints: ["root", "neck", "head"],
    bones: [
      ["root", "neck"],
      ["neck", "head"],
    ],
    frames: [
      {
        t: 0,
        joints2d: {
          root: [0.5, 0.6, 0.9],
          neck: [0.5, 0.4, 0.9],
          head: [0.5, 0.3, 0.9],
        },
      },
      {
        t: 0.1,
        joints2d: {
          root: [0.55, 0.6, 0.9],
          neck: [0.55, 0.4, 0.9],
          head: [0.55, 0.3, 0.9],
        },
      },
    ],
  };
  fs.writeFileSync(dir + "/pose.json", JSON.stringify(pose));
  const b = binding(dir);
  assert.equal(b.name, "playxPose");
  assert.equal(b.helper, "skeletonKit");
  const html = buildMotion(dir, "function createGame(){skeletonKit()}");
  assert.match(html, /function skeletonKit/);
  assert.throws(() => buildMotion(dir, "function createGame(){}"));
});
