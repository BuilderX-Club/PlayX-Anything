import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
const make = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/ribbon.js", "utf8") +
    ";ribbonKit",
);
test("Stroke sampling is independent of pointer density and bounded on hairpins", () => {
  const { sample } = make(null);
  assert.deepEqual(
    sample([
      [0, 0],
      [24, 0],
    ]),
    sample([
      [0, 0],
      [0, 0],
      [2, 0],
      [19, 0],
      [24, 0],
    ]),
  );
  assert.equal(
    sample([
      [0, 0],
      [0, 0],
    ]).length,
    0,
  );
  const turn = sample(
    [
      [3, 3],
      [80, 3],
      [3, 3],
    ],
    1,
    13,
  );
  assert.equal(turn.length, 13);
  assert.ok(
    turn.every(({ nx, ny }) => Math.abs(Math.hypot(nx, ny) - 1) < 1e-8),
  );
  assert.throws(() => sample([[Infinity, 2]]));
  assert.throws(() => sample([], 0));
});
test("Variable width and lateral offset work in local units without game-specific state", () => {
  let vertices = [];
  const ctx = {
    beginPath() {},
    lineTo(x, y) {
      vertices.push([x, y]);
    },
    closePath() {},
    fill() {},
  };
  const r = make(ctx),
    path = r.sample(
      [
        [0, 0],
        [4, 0],
      ],
      2,
    );
  r.paint(path, "gold", (u) => u * 4, 1);
  assert.deepEqual(vertices, [
    [0, 1],
    [2, 2],
    [4, 3],
    [4, -1],
    [2, 0],
    [0, 1],
  ]);
  assert.throws(() => r.paint(path, "red", -2));
  for (const id of ["pigment", "lagoon", "periapsis", "resonance"]) {
    const code = canvasGame(fs.readFileSync("examples/" + id + ".js", "utf8"));
    assert.equal(code.includes("function ribbonKit("), id !== "resonance");
  }
});
