// Reproducible local performance harness. Run from the repo: node evals/perf.mjs [--json]
// It measures in-process work plus two cold CLI paths; timings are medians of repeated runs.
import { performance } from "node:perf_hooks";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { inspect, bytes } from "../src/core.js";
import { compile } from "../skills/playx-anything/scripts/playx.mjs";
import { studioBuild, catalog } from "../studio/build.js";
import { generate } from "../skills/playx-anything/scripts/art.mjs";
import { mediaTools } from "../studio/media.js";
import { loadRigby } from "../studio/rigby.js";
import { workspace } from "../studio/project.js";
import { field } from "../examples/field.js";
import { createWorld, layout } from "../skills/playx-anything/assets/world.js";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const rows = [];
const record = (label, times) => {
  times.sort((a, b) => a - b);
  const row = {
    label,
    median: +times[Math.floor(times.length / 2)].toFixed(2),
    min: +times[0].toFixed(2),
    max: +times.at(-1).toFixed(2),
    runs: times.length,
  };
  rows.push(row);
  console.log(
    label.padEnd(40),
    `${row.median} ms`.padStart(12),
    ` [${row.min}–${row.max}]`,
  );
};
async function bench(label, fn, runs = 5) {
  await fn();
  const times = [];
  for (let i = 0; i < runs; i++) {
    const t = performance.now();
    await fn();
    times.push(performance.now() - t);
  }
  record(label, times);
}
function benchSpawn(label, makeArgs, runs = 3) {
  const times = [];
  for (let i = 0; i < runs; i++) {
    const { args, cleanup } = makeArgs(i);
    const t = performance.now();
    const r = spawnSync(process.execPath, ["cli.js", ...args], {
      encoding: "utf8",
    });
    times.push(performance.now() - t);
    cleanup?.();
    if (r.error) throw r.error;
    if (r.status === 2) throw Error(r.stderr.slice(0, 300));
  }
  record(label, times);
}

for (const file of [
  "examples/mistweaver/index.html",
  "examples/jialing/index.html",
  "studio/index.html",
  "examples/arcade.html",
]) {
  const data = fs.readFileSync(file);
  await bench("inspect " + file, () => inspect([["index.html", bytes(data)]]), 5);
}
const recipe = field();
await bench(
  "compile(field) full",
  () => compile(recipe, { style: recipe.looks[0].id }),
  5,
);
const tide = JSON.parse(fs.readFileSync("examples/tide-lantern.json", "utf8"));
await bench(
  "compile(tide) review",
  () => compile(tide, { review: true, model: "lantern" }),
  5,
);
await bench("studioBuild()", () => studioBuild(), 3);
const boat = JSON.parse(fs.readFileSync("examples/harbor/boat.json", "utf8"));
await bench("art.generate(boat)", () => generate(boat), 3);
const tools = mediaTools(loadRigby());
const kite = JSON.parse(fs.readFileSync("studio/kite.json", "utf8"));
await bench("media.bake(kite, soar)", () => tools.bake(kite, "soar"), 5);
{
  const api = workspace(catalog);
  const draft = api.create("grind");
  draft.media = {
    action: {
      rig: tools.bake(kite, "soar"),
      sound: tools.sound(fs.readFileSync("studio/wing.wav")),
      volume: 45,
    },
  };
  await bench(
    "project.validate x50 (Studio edits)",
    () => {
      let current = api.validate(draft);
      for (let i = 0; i < 50; i++)
        current = api.validate({ ...current, title: "T" + i });
    },
    4,
  );
}
await bench("layout(field scene)", () => layout(recipe.scene), 9);
await bench("createWorld(field scene)", () => createWorld(recipe.scene), 7);
{
  const sim = createWorld(recipe.scene);
  await bench(
    "world tick x3000 (field, active input)",
    () => {
      sim.reset();
      for (let i = 0; i < 3000; i++)
        sim.tick({ forward: 1, fire: i % 3 === 0, use: i % 7 === 0 });
    },
    4,
  );
}
benchSpawn("cli check mistweaver.html", () => ({
  args: ["check", "examples/mistweaver/index.html"],
}));
benchSpawn("cli pack mistweaver.html", (i) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playx-perf-"));
  const dest = path.join(dir, "out-" + i);
  return {
    args: ["pack", "examples/mistweaver/index.html", dest],
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
});
if (process.argv.includes("--json")) console.log(JSON.stringify(rows, null, 2));
