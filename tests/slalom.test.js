import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import { reviewPlan } from "../src/offline.js";
const { passes, carState, drive, curvature, createGame } = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
    fs.readFileSync("examples/slalom.js", "utf8") +
    ";({passes,carState,drive,curvature,createGame})",
  {
    backdropKit: () => ({ ready: Promise.resolve() }),
    location: { hash: "#zh" },
    navigator: { language: "zh-CN" },
  },
);
const steer = (course, s) => Math.sign(curvature(course, s));
function run(course, pace, turn = steer) {
  const a = carState();
  a.mode = "race";
  for (let i = 0; i < 3600 && a.mode === "race"; i++)
    drive(course, a, turn(course, a.s), pace(a.s), 1 / 60);
  assert.equal(a.s, course.length);
  return a;
}
test("Copper Pass · every course can be cleared cleanly, boost timing beats cruise", () => {
  for (const p of passes) {
    const cruise = run(p, () => 0);
    assert.equal(cruise.mode, "clear");
    assert.equal(cruise.hits, 0);
    const [start, length] = p.curves.at(-1);
    const sprint = run(p, (s) => (s < 18 || s > start + length ? 1 : 0));
    assert.equal(sprint.hits, 0);
    assert(sprint.time < cruise.time);
    const straight = run(
      p,
      () => 1,
      () => 0,
    );
    assert.equal(straight.mode, "late");
    assert.equal(straight.penalty, straight.hits * 2.5);
  }
  reviewPlan(JSON.parse(fs.readFileSync("examples/slalom-offline.json")));
});
test("Copper Pass · cornering load responds to pace, walls have recovery time", () => {
  const p = passes[2];
  const corner = (pace) => {
    const a = { ...carState(), mode: "race", s: 66 };
    for (let i = 0; i < 30; i++) drive(p, a, 1, pace, 1 / 60);
    return a;
  };
  const boost = corner(1),
    brake = corner(-1);
  assert(boost.skid > brake.skid && boost.x < brake.x);
  const a = { ...carState(), mode: "race", x: 3.799, dx: 4 };
  drive(p, a, 1, 0, 1 / 60);
  assert.equal(a.hits, 1);
  assert(a.dx < 0 && a.v < 24);
  a.dx = 10;
  drive(p, a, 1, 0, 1 / 60);
  assert.equal(a.hits, 1);
});
test("Copper Pass · held touch, release, lost focus, retry and replay", () => {
  const input = { x: 433, y: 785 };
  const game = createGame({ cue() {}, input });
  game.layout(480, 850);
  const advance = (n) => {
    for (let i = 0; i < n; i++) game.tick(1 / 60);
  };
  game.action("down");
  game.action("up");
  game.action("down");
  advance(80);
  game.action("up");
  assert.match(game.status(), /^1 race 1/);
  game.action("cancel");
  const paused = game.status();
  advance(1600);
  assert.equal(game.status(), paused);
  assert.match(paused, /pause/);
  game.action("key", "KeyP");
  advance(1600);
  assert.match(game.status(), /late/);
  game.action("key", "Space");
  assert.equal(game.status(), "1 race 0 0 zh");
  game.reset();
  assert.equal(game.status(), "1 ready 0 0 zh");
});

test("Copper Pass · green gates require line choice, ahead of each turn", () => {
  const { curvature } = vm.runInNewContext(
    fs.readFileSync("examples/slalom.js", "utf8") + ";({curvature})",
  );
  for (const p of passes) {
    const a = { ...carState(true), mode: "race" };
    for (let tick = 0; tick < 1400 && a.mode === "race"; tick++) {
      const next = p.curves.find(([s, len]) => s + len > a.s);
      const target = next && a.s > next[0] - 16 ? Math.sign(next[2]) * 1.6 : 0;
      const steering =
        (curvature(p, a.s) * 10.85 + (target - a.x) * 6 - 1.6 * a.dx) /
        (p.grip * 12.5);
      drive(p, a, Math.round(Math.max(-1, Math.min(1, steering))), 0, 1 / 60);
    }
    assert.equal(a.passed, p.curves.length);
    assert.equal(a.mode, "clear");
    const b = { ...carState(true), mode: "race" };
    for (let tick = 0; tick < 1400 && b.mode === "race"; tick++)
      drive(p, b, steer(p, b.s), 0, 1 / 60);
    assert.equal(b.mode, "late");
    assert(b.missed > 0);
  }
});
