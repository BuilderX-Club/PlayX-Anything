// The shared walking and scenery modules, checked without a page. Two unrelated places use
// them: Apricot Vale (tests/valley.test.js) and Moonbloom, whose rules run here.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { buildSync } from "esbuild";
import { unzipSync } from "fflate";
import { compileGame, createProject, sourceArchive } from "../dist/author.js";
import { modules, shared } from "../src/phaser.js";

const load = (entry) => {
  const { text } = buildSync({
    ...(entry.includes("\n")
      ? { stdin: { contents: entry, resolveDir: process.cwd() } }
      : { entryPoints: [entry] }),
    bundle: true,
    write: false,
    format: "esm",
    alias: Object.fromEntries(
      Object.entries(modules).map(([name, file]) => [name, shared + file]),
    ),
  }).outputFiles[0];
  return import(
    "data:text/javascript;base64," + Buffer.from(text).toString("base64")
  );
};
const walk = await load("runtime/walk.ts");
const { Clock, STEP, Walker, Wave, dist, keepOut, onMesh, random } = walk;
const near = (a, b, by = 1e-9) => assert(Math.abs(a - b) <= by, `${a} ≠ ${b}`);
const free = () => {};
const go = (w, aside, ahead, steps, solids = [], bound = free) => {
  for (let i = 0; i < steps; i++) {
    const way = w.steer(aside, ahead, 3);
    if (way) w.advance(way, solids, 0.3, bound);
  }
};

test("Forward follows the view, and letting go stops within a third of a second", () => {
  for (const [yaw, x, z] of [
    [0, 0, -1],
    [Math.PI / 2, 1, 0],
    [Math.PI, 0, 1],
  ]) {
    const w = new Walker();
    w.yaw = yaw;
    go(w, 0, 1, 60);
    const far = dist(w, { x: 0, z: 0 });
    assert(far > 2.7 && far <= 3);
    near(w.x / far, x);
    near(w.z / far, z);
    go(w, 0, 0, 20);
    assert(w.speed < 0.02);
  }
  // A diagonal is no faster.
  const straight = new Walker(),
    slanted = new Walker();
  go(straight, 0, 1, 60);
  go(slanted, 1, 1, 60);
  near(dist(slanted, { x: 0, z: 0 }), dist(straight, { x: 0, z: 0 }));
});

test("A tapped spot is reached once, a key cancels it and a wall gives up", () => {
  const w = new Walker();
  w.target = { x: 2, z: 1 };
  go(w, 0, 0, 200);
  assert.equal(w.target, undefined);
  assert(dist(w, { x: 2, z: 1 }) < 0.07);
  w.target = { x: -9, z: 0 };
  go(w, 0, 1, 1);
  assert.equal(w.target, undefined);
  const wall = { x: 5, z: w.z, r: 0, w: 0.5, h: 3 };
  w.target = { x: 9, z: w.z };
  go(w, 0, 0, 300, [wall]);
  assert.equal(w.target, undefined);
  near(w.x, 4.2, 1e-6);
});

test("Nobody ends a step inside a solid thing, and walls let you slide", () => {
  const solids = [];
  const r = random(4, 9);
  for (let i = 0; i < 160; i++) {
    const at = { x: (r() - 0.5) * 60, z: (r() - 0.5) * 60 };
    // Apart, so that leaving one never means entering the next.
    if (dist(at, { x: 0, z: 0 }) < 2 || solids.some((s) => dist(s, at) < 4.6))
      continue;
    solids.push(
      i % 2
        ? { ...at, r: 0.2 + r() }
        : { ...at, r: 0, w: 0.2 + r(), h: 0.2 + r() },
    );
  }
  assert(solids.length > 60);
  const w = new Walker();
  let blocked = 0;
  for (let i = 0; i < 20000; i++) {
    if (i % 90 === 0) w.yaw = r() * 6.3;
    const way = w.steer(0, 1, 4.6);
    const walked = w.advance(way, solids, 0.3, (at) => {
      at.x = Math.max(-34, Math.min(34, at.x));
      at.z = Math.max(-34, Math.min(34, at.z));
    });
    if (walked < 0.02) blocked++;
    for (const s of solids)
      if (s.w)
        assert(
          Math.abs(w.x - s.x) > s.w + 0.299 ||
            Math.abs(w.z - s.z) > s.h + 0.299,
        );
      else assert(dist(w, s) > s.r + 0.299);
  }
  assert(blocked > 100);
  const slider = new Walker();
  go(slider, 1, 1, 120, [{ x: 2, z: 0, r: 0, w: 1, h: 50 }]);
  near(slider.x, 0.7);
  assert(slider.z < -3);
  // Standing exactly in the middle of a thing still leads out of it.
  const middle = { x: 1, z: 1 };
  keepOut(middle, { x: 1, z: 1, r: 0.5 }, 0.3);
  near(dist(middle, { x: 1, z: 1 }), 0.8);
});

test("Feet use the drawn triangles", () => {
  const hill = (x, z) => Math.sin(x) * 2 + z * z * 0.1;
  const feet = onMesh(hill, 0.5);
  for (const [x, z] of [
    [1, 2],
    [-3.5, 0.5],
    [0, -4],
  ])
    near(feet(x, z), hill(x, z));
  // Halfway along the shared edge of a cell.
  near(feet(0.25, 0.25), (hill(0.5, 0) + hill(0, 0.5)) / 2);
  near(feet(-0.25, -0.25), (hill(0, -0.5) + hill(-0.5, 0)) / 2);
});

test("One clock takes the same steps at any refresh rate and never leaps", () => {
  const count = (rate, seconds = 10) => {
    const clock = new Clock();
    let steps = 0;
    for (let i = 0; i <= rate * seconds; i++)
      clock.run(1000 + (i * 1000) / rate, () => steps++);
    near(clock.time, steps * STEP, 1e-6);
    return steps;
  };
  for (const rate of [30, 60, 90, 120, 144])
    assert(Math.abs(count(rate) - 600) <= 1, String(rate));
  const clock = new Clock();
  let steps = 0;
  const step = () => steps++;
  clock.run(1000, step);
  clock.run(9000, step);
  assert.equal(steps, 6);
  clock.pause();
  clock.run(60000, step);
  assert.equal(steps, 6);
});

test("Everything agrees on how long ago the wave passed", () => {
  const wave = new Wave(60, 6.5);
  const at = (d) => ({ x: 3 + d, z: -2 });
  assert.equal(wave.age(at(0)), -1);
  assert.equal(wave.progress, 1);
  wave.step();
  assert.equal(wave.time, -1);
  wave.start({ x: 3, z: -2 });
  assert.equal(wave.progress, 0);
  const passed = new Map();
  let last = 0;
  for (let i = 1; i <= 390; i++) {
    wave.step();
    assert(wave.radius > last);
    last = wave.radius;
    for (const d of [0, 1, 5, 20, 45, 59])
      if (!passed.has(d) && wave.age(at(d)) >= 0) {
        passed.set(d, wave.time);
        assert(wave.radius >= d);
      }
  }
  near(wave.radius, 60, 1e-6);
  near(wave.progress, 1);
  const times = [...passed.values()];
  assert.equal(times.length, 6);
  assert.deepEqual(
    times,
    [...times].sort((a, b) => a - b),
  );
  near(wave.age(at(20)), wave.time - passed.get(20), STEP);
  // An hour later the radius is still a number a shader can compare.
  for (let i = 0; i < 216000; i++) wave.step();
  assert.equal(wave.radius, 1e4);
  wave.reset();
  assert.equal(wave.age(at(0)), -1);
});

test("Moonbloom: a far touch does nothing, the way to the stone is clear, R is night again", async () => {
  const { Night, solids, stone, arch, cacti, rocks, EDGE, ground, dune, CELL } =
    await load("examples/moonbloom/dunes.ts");
  const night = new Night();
  assert.equal(night.touch(), false);
  assert.equal(night.phase, "far");
  // Coming within reach ends "too far" at once.
  const { x, z } = night;
  Object.assign(night, { x: stone.x, z: stone.z + 1.5 });
  assert.equal(night.phase, "night");
  Object.assign(night, { x, z });
  let steps = 0;
  while (!night.close && steps++ < 900) night.step(0, 1, false);
  assert(steps > 200 && steps < 500, String(steps));
  assert.equal(night.phase, "night");
  assert.equal(night.touch(), true);
  assert.equal(night.touch(), false);
  assert.equal(night.phase, "opening");
  for (let i = 0; i < 391; i++) night.step(0, 0, false);
  assert.equal(night.phase, "bloom");
  // Around the stone, through the arch and out on the other side.
  for (const target of [
    { x: -1.4, z: -1.6 },
    { x: -0.2, z: arch.z },
    { x: 0, z: arch.z - 4 },
  ]) {
    night.target = target;
    for (let i = 0; i < 400 && night.target; i++) night.step(0, 0, false);
    assert(
      dist(night, target) < 0.1,
      JSON.stringify([target, night.x, night.z]),
    );
  }
  // Walk off in every direction. The place ends, softly, at its edge.
  for (let turn = 0; turn < 12; turn++) {
    night.yaw = turn * 0.52;
    for (let i = 0; i < 1500; i++) night.step(0, 1, true);
    assert(Math.hypot(night.x, night.z) <= EDGE + 1e-6);
    for (const s of solids) if (!s.w) assert(dist(night, s) > s.r + 0.29);
  }
  night.reset();
  assert.equal(night.phase, "night");
  assert(dist(night, stone) > 14);
  assert(cacti.length > 30 && rocks.length > 60);
  near(ground(CELL * 3, CELL * -7), dune(CELL * 3, CELL * -7));
  // Built twice, the same desert.
  const again = await load("examples/moonbloom/dunes.ts");
  assert.deepEqual(again.cacti, cacti);
});

test("Plants stay within their number and move only with the walker", async () => {
  const { Scatter, carpet, overlay, shareWave, NOISE, THREE } = await load(
    'export * from "./runtime/vista";\nexport * as THREE from "three";\n',
  );
  const grass = new Scatter(
    new THREE.PlaneGeometry(),
    new THREE.MeshLambertMaterial(),
    40,
  );
  let calls = 0;
  const tend = carpet(4, 1, [grass], (i, j) => {
    calls++;
    for (let n = 0; n < 4; n++) grass.put([i * 4 + n, 0, j * 4], [1, 2, 1]);
  });
  tend({ x: 0, z: 0 });
  assert.equal(calls, 9);
  assert.equal(grass.mesh.count, 36);
  const first = grass.mesh.instanceMatrix.array.slice();
  tend({ x: 1.9, z: -1.9 });
  assert.equal(calls, 9);
  tend({ x: 30, z: 0 });
  assert.equal(calls, 18);
  tend({ x: 0.5, z: 0 });
  assert.deepEqual(grass.mesh.instanceMatrix.array, first);
  for (let i = 0; i < 90; i++) grass.put([0, 0, 0], [1, 1, 1]);
  assert.equal(grass.done().count, 40);

  // One layer over every lit surface. A material keeps the patch it had, a shared
  // material is patched once, and unlit ones are left alone.
  const scene = new THREE.Scene();
  const own = new THREE.MeshLambertMaterial();
  own.onBeforeCompile = (s) => (s.fragmentShader = NOISE + s.fragmentShader);
  const flat = new THREE.MeshBasicMaterial();
  const skipped = new THREE.MeshStandardMaterial();
  for (const m of [own, own, flat, skipped])
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), m));
  const wave = shareWave(new Wave(60, 6.5));
  const before = [flat, skipped].map((m) => m.customProgramCacheKey());
  overlay(
    scene,
    {
      name: "test",
      uniforms: wave.uniforms,
      head: NOISE + wave.glsl,
      body: "//b",
    },
    (mesh) => mesh.material === skipped,
  );
  assert.deepEqual(
    [flat, skipped].map((m) => m.customProgramCacheKey()),
    before,
  );
  const shader = {
    uniforms: {},
    vertexShader: "",
    fragmentShader: "#define A\n#include <fog_fragment>",
  };
  own.onBeforeCompile(shader);
  const code = shader.fragmentShader;
  assert.equal(code.split("//b").length, 2);
  assert.equal(code.split("#include <fog_fragment>").length, 2);
  assert.equal(shader.uniforms.waveTime, wave.uniforms.waveTime);
  // Both brought the noise. The guard lets it through once.
  assert.equal(code.split("#define PLAYX_NOISE").length, 3);
  assert.equal(code.split("#ifndef PLAYX_NOISE").length, 3);
  assert.match(code, /^#define A$/m);
});

test("The walking template and its modules rebuild from a moved source archive", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playx-walk-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  createProject(path.join(dir, "night"), false, "moonbloom");
  const game = await compileGame(path.join(dir, "night/game.ts"));
  const files = unzipSync(sourceArchive(game, { steps: [] }));
  for (const name of ["walk", "vista", "language", "soundscape"])
    assert(files[`vendor/playx/${name}.ts`], name);
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(dir, "moved", name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  }
  const again = await compileGame(path.join(dir, "moved/game.ts"));
  assert.equal(again.html, game.html);
  // vista only borrows types from walk. The archive still needs them.
  const only = path.join(dir, "only");
  createProject(only, false, "blank-3d");
  fs.writeFileSync(
    path.join(only, "game.ts"),
    'import { openView } from "playx/vista";\nopenView(document.querySelector("canvas")!);\n',
  );
  const small = await compileGame(path.join(only, "game.ts"));
  const kept = unzipSync(sourceArchive(small, { steps: [] }));
  assert(kept["vendor/playx/walk.ts"]);
});
