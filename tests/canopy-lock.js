// Check the actual skinned model and player-facing touch gestures in the sealed game.
import fs from "node:fs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { readInput, inspect } from "../src/core.js";
import { auditFile, seal } from "../src/offline.js";
const base = "examples/canopy-lock/";
const dir = "out/valley-check/";
fs.mkdirSync(dir, { recursive: true });
const entry = dir + "index.html";
const sealed = seal(
  inspect(readInput("index.html", fs.readFileSync(base + "index.html"))),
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
const timer = setTimeout(() => b.close().catch(() => {}), 240000);
try {
  const expect = (text) => ({
    expect: { selector: "body[data-loaded=yes] #state", text },
  });

  // A static Walk sample used to let render-time Euler edits accumulate.
  // At 1.5s the old muzzle fell into the forelegs. Inspect the rendered skin
  // as well as the isolated animation tracks exercised in ruby.test.js.
  const pause = await auditFile(b, entry, [entry], {
    size: [960, 590],
    fixedClock: true,
    reducedMotion: false,
    steps: [
      expect("0 0 roam land idle"),
      { key: "KeyW" },
      { tick: 2 },
      { capture: "spawn" },
      { tick: 88 },
      { capture: "idle" },
      { tick: 90 },
      { capture: "held" },
      expect("0 0 roam land idle"),
    ],
  });
  for (const [file, raw] of Object.entries(pause.screenshots)) {
    fs.writeFileSync(dir + file, raw);
    const { width, data } = PNG.sync.read(raw);
    let red = 0;
    for (let y = 195; y < 278; y++)
      for (let x = 561; x < 687; x++) {
        const i = 4 * (width * y + x);
        if (
          data[i] > 85 &&
          data[i] > 2.4 * data[i + 1] &&
          data[i] > 1.85 * data[i + 2]
        )
          red++;
      }
    console.log(file, red);
    assert(red > 1050, "Raised muzzle missing in " + file);
  }
  const { screenshots, steps } = await auditFile(b, entry, [entry], {
    size: [390, 844],
    mobile: true,
    fixedClock: true,
    reducedMotion: false,
    steps: [
      expect("0 0 roam land idle"),
      { tick: 3 },
      { capture: "start" },
      { touchDown: [95, 607] },
      { touchMove: [95, 539] },
      { tick: 45 },
      expect("roam land moving"),
      { touchCancel: true },
      { tick: 18 },
      expect("idle 1"),
      expect("bumped"),
      { capture: "push" },
      { tap: "#view" },
      { tick: 24 },
      { capture: "front" },
      { swipe: [105, 405, 210, 405] },
      { tick: 3 },
      { capture: "turn" },
      { tap: "#view" },
      { tap: "#map" },
      { capture: "map" },
      { tap: "#place1" },
      { tick: 3 },
      expect("1 0 roam land idle"),
      { capture: "before" },
      { tap: "#dye" },
      { tick: 55 },
      expect("1 1 roam land idle"),
      { capture: "after" },
      { tap: "#map" },
      { tap: "#place4" },
      { tick: 2 },
      expect("4 1 roam land idle"),
      { capture: "pine" },
    ],
  });
  for (const [name, data] of Object.entries(screenshots))
    fs.writeFileSync(dir + name, data);
  const [front, turn, before, after] = ["front", "turn", "before", "after"].map(
    (k) => PNG.sync.read(screenshots[k + ".png"]).data,
  );
  let changed = 0,
    turned = 0;
  for (let y = 155; y < 657; y++)
    for (let x = 5; x < 385; x++) {
      const i = 4 * (y * 390 + x);
      if (Math.abs(front[i] - turn[i]) > 45) turned++;
      if (after[i + 2] - after[i] > before[i + 2] - before[i] + 20) changed++;
    }
  console.log({ steps, changed, turned });
  assert(turned > 3500);
  assert(changed > 8000);

  // The scene steps on a second subject: along the quay to the bridge and over the
  // river. A straight line to its middle swims under it, which only the state tells.
  const look = (name, ...shows) => ({ view: { name, shows } });
  const cross = await auditFile(b, entry, [entry], {
    size: [390, 844],
    mobile: true,
    fixedClock: true,
    reducedMotion: false,
    steps: [
      expect("0 0 roam land idle"),
      { tick: 3 },
      look("quay", "ruby"),
      { walk: { to: "landing", within: 1 } },
      expect("roam land"),
      { walk: { to: "bank", within: 1 } },
      expect("roam land"),
      look("crossed", "ruby"),
      { tap: "#map" },
      { tap: "#place1" },
      { tick: 4 },
      look("river", "ruby", "bridge"),
      { tap: "#dye" },
      { film: { name: "dye", ticks: 60, shots: 2 } },
      expect("1 1 roam land"),
      { tap: "#map" },
      { tap: "#place0" },
      { tick: 4 },
      { walk: { to: "bridge" } },
      expect("roam swim"),
    ],
  });
  for (const [name, data] of Object.entries(cross.screenshots))
    fs.writeFileSync(dir + name, data);
  const [landing, bank] = Object.values(cross.scene.walks);
  console.log(cross.scene);
  assert(landing.seconds < 20 && bank.seconds < 25);
} finally {
  clearTimeout(timer);
  await b.close();
  assert(!b.isConnected());
}
