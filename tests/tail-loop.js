// Check the actual skinned model and player-facing touch gestures in the sealed game.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { readInput, inspect } from "../src/core.js";
import { auditFile, seal } from "../src/offline.js";
const base = "examples/canopy-lock/";
const dir = "out/loop-check/";
fs.mkdirSync(dir, { recursive: true });
const entry = dir + "index.html";
const sealed = seal(
  inspect(readInput("index.html", fs.readFileSync("out/Tail-Loop.html"))),
);
assert(sealed.archive);
const html = Buffer.from(readInput("game.zip", sealed.archive)[0][1]);
const glb = fs.readFileSync(base + "loop/Ruby.glb");
assert(html.includes(glb.toString("base64")));
assert(!html.includes("window.plate"));
const model = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
const joints = model.skins[0].joints.map((i) => model.nodes[i].name);
assert.equal(joints.length, 51);
assert.equal(joints.filter((n) => n.startsWith("scapula.")).length, 2);
assert.equal(joints.filter((n) => n.startsWith("digit_")).length, 20);
assert.deepEqual(model.animations.map((a) => a.name).sort(), [
  "ChameleonWalk",
  "Idle",
  "Reach",
]);
fs.writeFileSync(entry, html);
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  chromiumSandbox: true,
  timeout: 18000,
});
const timer = setTimeout(() => b.close().catch(() => {}), 125000);
try {
  const expect = (text) => ({
    expect: { selector: "body[data-loaded=yes] #state", text },
  });
  const path = (points) => ({
    trail: points.map(([x, z]) => [
      Math.round(195 + 17.35 * x),
      Math.round(422 + 14.51 * (z + 0.48)),
    ]),
  });
  const rectangle = [
    [-3.5, 2.5],
    [3.5, 2.5],
    [3.5, -2.5],
    [-3.5, -2.5],
    [-3.5, 2.5],
  ];
  const { screenshots, steps } = await auditFile(b, entry, [entry], {
    size: [390, 844],
    mobile: true,
    fixedClock: true,
    reducedMotion: false,
    steps: [
      expect("1 0 0 island"),
      { tick: 3 },
      { capture: "map" },
      { tap: "#view" },
      { tick: 28 },
      { capture: "ruby" },
      { swipe: [115, 406, 223, 406] },
      { tick: 3 },
      { capture: "turn" },
      { tap: "#view" },
      { tick: 24 },
      path(rectangle),
      { tick: 70 },
      expect("walk moving"),
      { tick: 268 },
      expect("2 1 1 island"),
      { capture: "blue" },
      { tap: "#clear" },
      path([
        [-4, 2.5],
        [4, 2.5],
        [4, -5],
        [-4, -5],
        [-4, 2.5],
      ]),
      { tick: 350 },
      expect("2 1 1 island thorn"),
      { tap: "#restart" },
      { tick: 3 },
      expect("1 0 0 island start idle -3.5 2.5"),
    ],
  });
  for (const [name, data] of Object.entries(screenshots))
    fs.writeFileSync(dir + name, data);
  const [map, blue, ruby, turn] = ["map", "blue", "ruby", "turn"].map(
    (k) => PNG.sync.read(screenshots[k + ".png"]).data,
  );
  let changed = 0,
    turned = 0;
  for (let y = 290; y < 570; y++)
    for (let x = 20; x < 370; x++) {
      const i = 4 * (y * 390 + x);
      if (map[i + 1] > map[i + 2] + 20 && blue[i + 2] > blue[i] + 30) changed++;
      if (Math.abs(ruby[i + 1] - turn[i + 1]) > 60) turned++;
    }
  assert(changed > 18000, "island should change palette");
  assert(turned > 1600, "drag rotates the model");
  console.log({ steps, changed, turned });
} finally {
  clearTimeout(timer);
  await b.close();
  assert(!b.isConnected());
}
