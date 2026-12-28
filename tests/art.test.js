import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { decodePng, encodePng } from "ply2d/importers";
import { generate } from "../skills/playx-anything/scripts/art.mjs";
const recipe = (name) =>
  JSON.parse(fs.readFileSync("examples/harbor/" + name + ".json"));
test("Turns stay centred and unclipped. Strip round-trips to the same pixels", async () => {
  const a = await generate(recipe("boat")),
    m = a.manifest;
  assert.equal(m.count, 16);
  for (const [l, t, r, b] of m.bounds) {
    assert(l > 1 && t > 1 && r < m.width - 2 && b < m.height - 2);
    assert(Math.abs((l + r) / 2 - m.width / 2) < 4);
  }
  const tmp = fs.mkdtempSync("test-strip-");
  try {
    fs.writeFileSync(tmp + "/in.png", a.strip);
    const b = await generate({ file: "in.png", slices: m.slices }, tmp);
    assert.deepEqual(b.png, a.png);
  } finally {
    fs.rmSync(tmp, { recursive: true });
  }
});
test("Four transparent orthographic views, reject incompatible dimensions", async () => {
  const dir = fs.mkdtempSync("test-views-");
  try {
    const views = {};
    for (const [name, w, h] of [
      ["top", 8, 12],
      ["side", 12, 9],
      ["front", 8, 9],
      ["back", 8, 9],
    ]) {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 1; y < h - 1; y++)
        for (let x = 1; x < w - 1; x++)
          data.set([255, 71, 45, 255], 4 * (y * w + x));
      views[name] = name + ".png";
      fs.writeFileSync(
        dir + "/" + views[name],
        await encodePng({ width: w, height: h, data }),
      );
    }
    const a = await generate({ views }, dir);
    assert.equal(a.manifest.slices, 9);
    views.side = views.front;
    await assert.rejects(generate({ views }, dir), /aligned/);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
test("Flat animation validates palette, frames, timings and transparency", async () => {
  const spec = recipe("glint"),
    a = await generate(spec),
    img = await decodePng(a.png);
  assert.equal(img.width, 28);
  assert.equal(img.data[3], 0);
  assert.equal(a.manifest.ms[0], 160);
  await assert.rejects(generate({ ...spec, ms: [0] }));
  await assert.rejects(generate({ ...spec, palette: {} }));
  await assert.rejects(generate({ ...spec, frames: [["..."]] }), /Empty/);
});
test("Independent images are packed in order and retain timing", async () => {
  const dir = fs.mkdtempSync("test-images-");
  try {
    const dot = (color) =>
      encodePng({ data: Uint8ClampedArray.from(color), width: 1, height: 1 });
    fs.writeFileSync(dir + "/red.png", await dot([255, 0, 0, 255]));
    fs.writeFileSync(dir + "/blue.png", await dot([0, 0, 255, 255]));
    const result = await generate(
      { images: ["blue.png", "red.png"], ms: [200, 80] },
      dir,
    );
    assert.deepEqual(
      [...(await decodePng(result.png)).data],
      [0, 0, 255, 255, 255, 0, 0, 255],
    );
    assert.deepEqual(result.manifest.edgeContactFrames, [0, 1]);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
