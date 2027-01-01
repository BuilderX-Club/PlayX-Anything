// Greenwake: two ways up are open to somebody with the breath of a player, and each asks for
// something different. Plays the rules without a page.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { buildSync } from "esbuild";
import { modules, shared } from "../src/phaser.js";

const { outputFiles } = buildSync({
  stdin: {
    contents:
      'export * from "./examples/meadow/rules";\nexport * as place from "./examples/meadow/place";\n',
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "esm",
  alias: Object.fromEntries(
    Object.entries(modules).map(([name, file]) => [name, shared + file]),
  ),
});
const { Journey, place } = await import(
  "data:text/javascript;base64," +
    Buffer.from(outputFiles[0].text).toString("base64")
);
const {
  chimes,
  cliff,
  draught,
  knoll,
  lake,
  lookout,
  pillar,
  rings,
  seed,
  spire,
  summit,
} = place;

// Somebody who looks where they want to go and pushes forward.
function player() {
  const g = new Journey(),
    heard = [];
  let steps = 0;
  const step = (ahead = 0, run = false) => {
    g.step(0, ahead, run);
    heard.push(...g.events);
    steps++;
  };
  const far = (p) => Math.hypot(p.x - g.x, p.z - g.z);
  const face = (p) => void (g.yaw = Math.atan2(p.x - g.x, g.z - p.z));
  const until = (p, done, seconds = 40, run = true) => {
    for (let i = 0; i < seconds * 60; i++) {
      if (done()) return true;
      face(p);
      step(1, run && g.mode === "foot" && g.breath > 30);
    }
    return false;
  };
  return {
    g,
    heard,
    far,
    face,
    step,
    until,
    seconds: () => steps / 60,
    rest: (seconds) => {
      for (let i = 0; i < seconds * 60; i++) step();
    },
    go: (x, z, near = 1.5) =>
      assert(
        until({ x, z }, () => far({ x, z }) < near),
        `to ${x}, ${z}`,
      ),
    climb: (c) =>
      assert(
        until(c, () => g.mode === "foot" && Math.abs(g.y - c.top) < 0.2, 30),
        "up a stone of " + c.top.toFixed(1),
      ),
    // A leap, then the leaf as the leap turns into a fall.
    leap: (p) => {
      face(p);
      g.act();
      for (let i = 0; i < 60 && (g.mode !== "air" || g.vy > 0); i++) step(1);
      g.act();
      assert.equal(g.mode, "glide");
    },
  };
}
function wake() {
  const p = player();
  p.until(seed, () => p.far(seed) < 2);
  p.g.act();
  p.rest(6);
  assert.equal(p.g.phase, "world");
  return p;
}

test("Greenwake: nothing grows until the seed is touched from near", () => {
  const p = player();
  p.g.act();
  p.rest(2);
  assert.equal(p.g.phase, "gray");
  p.until(seed, () => p.far(seed) < 2);
  p.g.act();
  assert.equal(p.g.phase, "turning");
});

test("Greenwake: the ledges alone lead to the top, with a rest on each", () => {
  const p = wake();
  for (const [x, z] of [
    [-2, -20],
    [-10, -52],
    [-22, -64],
    [-44, -66],
  ])
    p.go(x, z);
  for (const c of cliff.slice(0, 5)) {
    p.rest(3.2);
    p.climb(c);
    if (c !== summit) p.until(c, () => p.far(c) < 1, 5, false);
  }
  p.until(summit, () => p.g.phase === "summit", 10, false);
  assert.equal(p.g.phase, "summit");
  assert.deepEqual(p.g.rung, [false, false, false]);
  assert(p.seconds() < 120, String(p.seconds()));
});

test("Greenwake: no one climbs the highest block in a single breath", () => {
  const p = wake();
  p.go(-1, -60);
  p.until(summit, () => p.heard.includes("tired"), 60);
  assert(p.heard.includes("tired"));
  assert(p.g.y < summit.top - 10, String(p.g.y));
});

test("Greenwake: three chimes raise the wind, and the wind reaches over the top", () => {
  const p = wake(),
    { g } = p;
  // The third chime tells a walker why it is silent, once.
  p.go(chimes[2].x, chimes[2].z);
  p.rest(1);
  assert.equal(p.heard.filter((e) => e === "wait").length, 1);
  assert.equal(g.rung[2], false);
  p.go(14, -30);
  p.climb(spire);
  assert.equal(g.rung[0], true);
  p.rest(2);
  p.go(22, -32);
  p.go(knoll.x - 1, knoll.z + 1, 1);
  p.rest(1);
  // One leap from the hill carries through every ring.
  p.leap(rings[1]);
  for (let i = g.ring; i < rings.length; i++)
    assert(
      p.until(rings[i], () => g.ring > i, 6),
      "ring " + i,
    );
  p.until(chimes[2], () => p.far(chimes[2]) < 1);
  g.act();
  p.rest(2.5);
  p.until(chimes[2], () => g.rung[2], 4);
  assert.equal(g.rung[2], true);
  p.go(-3, -26);
  p.go(-14, -27);
  p.climb(lookout);
  p.rest(2);
  p.leap(pillar);
  p.until(pillar, () => p.far(pillar) < 1.4, 20);
  if (g.mode === "glide") g.act();
  p.rest(1.5);
  assert.deepEqual(g.rung, [true, true, true]);
  assert.equal(g.phase, "wind");
  p.leap({ x: -18, z: -56 });
  p.go(-18, -56, 2);
  p.go(-10, -58);
  p.go(draught.x, draught.z, 1);
  p.rest(1);
  p.leap(draught);
  for (let i = 0; i < 1500 && g.y < summit.top + 2; i++) {
    p.face(draught);
    p.step(p.far(draught) > 1.5 ? 1 : 0);
  }
  assert(g.y > summit.top, String(g.y));
  p.until(summit, () => p.far(summit) < 2, 15);
  if (g.mode === "glide") g.act();
  p.rest(1.5);
  assert.equal(g.phase, "summit");
  // R gives back the gray hall and the silent chimes.
  g.reset();
  assert.equal(g.phase, "gray");
  assert.deepEqual(g.rung, [false, false, false]);
});

test("Greenwake: deep water sends a walker back to dry ground", () => {
  const p = wake();
  p.go(-14, -27);
  p.until(lake, () => p.heard.includes("splash"), 20);
  assert(p.heard.includes("splash"));
  p.rest(1);
  assert(p.far(lake) > lake.r * 0.6);
});

test("Greenwake: the traveller is the file that hero/build.py and NOTICE.md describe", () => {
  const raw = fs.readFileSync("examples/meadow/hero/traveller.glb");
  const json = JSON.parse(
    raw.subarray(20, 20 + raw.readUInt32LE(12)).toString(),
  );
  assert.deepEqual(json.animations.map((a) => a.name).sort(), [
    "air",
    "climb",
    "glide",
    "idle",
    "jog",
    "land",
    "sprint",
    "walk",
  ]);
  assert.deepEqual(json.materials.map((m) => m.name).sort(), [
    "cloth",
    "hair",
    "skin",
  ]);
  // Pictures come beside it, and the loader of the player needs no decoder.
  assert(!json.images);
  assert.deepEqual(json.extensionsRequired, ["KHR_mesh_quantization"]);
  const triangles = json.meshes
    .flatMap((m) => m.primitives)
    .reduce((n, p) => n + json.accessors[p.indices].count / 3, 0);
  assert(triangles < 25000, String(triangles));
  assert(raw.length < 1.5e6, String(raw.length));
  const notice = fs.readFileSync("NOTICE.md", "utf8");
  const mark = createHash("sha256").update(raw).digest("hex");
  assert(
    notice.includes(mark.slice(0, 16)),
    "NOTICE.md names " + mark.slice(0, 16),
  );
});
