// Exercise a portrait touch tour on the actual offline build. Optionally test a local plate.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { inspect, readInput } from "../src/core.js";
import { auditFile, seal } from "../src/offline.js";
const root = "examples/canopy-lock/";
const dir = path.resolve("out/tea-check");
fs.mkdirSync(dir, { recursive: true });
const game = seal(
  inspect(
    readInput(
      "index.html",
      fs.readFileSync(process.argv[2] || "out/tea-garden.html"),
    ),
  ),
);
assert(game.archive, JSON.stringify(game.report.issues));
const entry = path.join(dir, "index.html");
const html = readInput("game.zip", game.archive)[0][1];
fs.writeFileSync(entry, html);
assert(!Buffer.from(html).includes("__canopyLockDebug"));
const plan = JSON.parse(fs.readFileSync(root + "garden/offline.json"));
plan.size = [390, 844];
const start = plan.steps.findIndex((s) => s.tap === "#tone1");
plan.steps.splice(
  start,
  1,
  { tap: "#view" },
  { tick: 24 },
  { capture: "redmap" },
  { touch: [285, 402] }, // blue cup on the island itself
);
const drag = plan.steps.findIndex((s) => s.drag);
plan.steps.splice(
  drag,
  1,
  { capture: "bluemap" },
  { swipe: [142, 365, 243, 352] },
  { tick: 15 },
  { capture: "orbit" },
);
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  chromiumSandbox: true,
  timeout: 20000,
});
const timer = setTimeout(() => b.close().catch(() => {}), 150000);
try {
  const { screenshots, steps } = await auditFile(b, entry, [entry], plan);
  for (const [name, png] of Object.entries(screenshots))
    fs.writeFileSync(path.join(dir, name), png);
  const frame = (name) => PNG.sync.read(screenshots[name + ".png"]);
  const red = frame("redmap"),
    blue = frame("bluemap"),
    orbit = frame("orbit");
  // Ignore the sky, labels and tea buttons. Sample both halves of the island.
  const halves = [0, 0];
  let moved = 0;
  for (let y = 230; y < 590; y++)
    for (let x = 12; x < 378; x++) {
      const i = (y * red.width + x) * 4;
      if (
        red.data[i] - red.data[i + 2] > 32 &&
        blue.data[i + 2] - blue.data[i] > 32
      )
        halves[Number(x >= 195)]++;
      if (Math.abs(blue.data[i] - orbit.data[i]) > 40) moved++;
    }
  console.log({ steps, halves, moved });
  assert(
    halves.every((n) => n > 2000),
    "recolour both halves of the island",
  );
  assert(moved > 1250, "swipe must rotate the garden");
} finally {
  clearTimeout(timer);
  await b.close();
}
