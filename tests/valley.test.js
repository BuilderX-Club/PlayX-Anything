import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSync } from "esbuild";
const src = buildSync({
  entryPoints: ["examples/canopy-lock/valley/land.ts"],
  bundle: true,
  write: false,
  format: "esm",
}).outputFiles[0].text;
const { Explore, sites, size, terrain, ground, bridge } = await import(
  "data:text/javascript;base64," + Buffer.from(src).toString("base64")
);
test("A continuous route crosses the bridge above the water and reaches the hills", () => {
  const g = new Explore();
  g.x = -1;
  g.z = -12;
  g.yaw = 0;
  for (let i = 0; i < 900; i++) {
    g.tick(1, 0, true, []);
    if (bridge(g.x, g.z)) assert(!g.swim);
  }
  assert(g.x > 50);
  assert(terrain(14, -12) < 0 && ground(14, -12) > 1);
  g.x = 14;
  g.z = -6;
  assert(g.swim);
});
test("Landmarks keep distinct local pigments, distance and bounded travel", () => {
  const g = new Explore();
  sites.forEach((p, i) => {
    g.jump(i);
    assert.equal(g.area, i);
    assert(!g.swim);
    g.dye();
    for (let j = 0; j < 200; j++) g.tick(0, 0, false, []);
    assert.equal(g.tone, i);
    assert.equal(g.wave, 1);
  });
  assert.equal(g.found.size, 6);
  assert.equal(g.travel, 0);
  for (let i = 0; i < 4000; i++) g.tick(-1, 0, true, []);
  assert.equal(Math.max(Math.abs(g.x), Math.abs(g.z)), size);
});
test("Crossing a trail samples colour; walls limit travel and street fruit rolls away", () => {
  const g = new Explore();
  g.yaw = 0;
  for (const [x, y] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ])
    for (let i = 0; i < 80; i++) g.tick(x, y, false, []);
  assert(g.found.has(0));
  assert(g.bumped);
  assert(g.objects[0].roll > 0);
  const wall = { x: 1, z: 3, w: 0.2, h: 2, r: 0 };
  for (let i = 0; i < 80; i++) g.tick(1, 0, true, [wall]);
  assert(g.x < 0.8);
});
