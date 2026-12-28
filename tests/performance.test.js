import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { workspace } from "../studio/project.js";
import { catalog, template } from "../studio/build.js";
import { mediaTools } from "../studio/media.js";
import { loadRigby } from "../studio/rigby.js";
import { inspect, bytes } from "../src/core.js";
const tools = mediaTools(loadRigby()),
  api = workspace(catalog);
const rig = JSON.parse(fs.readFileSync("studio/kite.json"));
test("Rigby2D samples a moving hierarchy and strips authoring data", () => {
  const doc = structuredClone(rig);
  doc.skeleton.images = "PRIVATE_SOURCE";
  const m = tools.bake(doc, "spin");
  assert.equal(m.frames.length, 19);
  assert.notDeepEqual(m.frames[0][1], m.frames[5][1]);
  assert(!JSON.stringify(m).includes("PRIVATE_SOURCE"));
  delete doc.playxParts;
  assert.equal(tools.bake(doc).parts.length, doc.bones.length);
  assert.throws(() => tools.bake(doc, "unknown"));
  doc.bones[0].parent = "tail";
  assert.throws(() => tools.bake(doc));
});
test("Earshot PCM works with no Python in the player. Reject broken samples, assets and events", () => {
  const data = fs.readFileSync("studio/pop.wav"),
    sound = tools.sound(data);
  assert(Buffer.from(sound, "base64").length > 4000);
  assert.throws(() => tools.sound(data.subarray(0, 512)));
  const bad = tools.bake(rig);
  bad.frames[0][1][2] = Number.NaN;
  for (const entry of [
    { sound, volume: 101 },
    { sound: "%%%%", volume: 0 },
    { rig: bad },
    { rig: {} },
  ]) {
    assert.throws(() => api.validateMedia({ success: entry }));
  }
  assert.throws(() =>
    api.validate({
      ...api.create("diner"),
      media: { action: { sound, volume: 20 } },
    }),
  );
  assert.throws(() =>
    api.validateMedia({ constructor: { sound, volume: 20 } }, true),
  );
  const html = api.render(
    { ...api.create("rush"), media: { miss: { sound, volume: 60 } } },
    template("rush"),
  );
  assert(!html.includes("loadRigby") && !html.includes("PLAYX_EARSHOT"));
  assert.equal(inspect([["index.html", bytes(html)]]).report.status, "checked");
});
test("Standalone CLI bindings support custom names and never overwrite the source", () => {
  fs.mkdirSync("out", { recursive: true });
  const root = fs.mkdtempSync("out/media-");
  try {
    const run = (...args) =>
      execFileSync(process.execPath, ["cli.js", ...args], { stdio: "pipe" });
    const [a, b, c] = ["source.json", "jump.json", "flight.html"].map((name) =>
      path.join(root, name),
    );
    run("starter", "media", a);
    run(
      "bind",
      a,
      b,
      "double-jump",
      "--wav",
      "studio/wing.wav",
      "--rig",
      "studio/kite.json",
      "--clip",
      "soar",
    );
    assert.deepEqual(JSON.parse(fs.readFileSync(a)).media, {});
    assert.throws(() => run("bind", a, b, "jump", "--wav", "studio/pop.wav"));
    run("perform", b, "examples/kite.js", c);
    const data = fs.readFileSync(c, "utf8");
    assert(data.includes("double-jump"));
    assert.equal(
      inspect([["index.html", bytes(data)]]).report.status,
      "checked",
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
