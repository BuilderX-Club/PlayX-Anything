import fs from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mediaTools } from "../studio/media.js";
import { loadRigby } from "../studio/rigby.js";
import { workspace } from "../studio/project.js";
import { catalog, template } from "../studio/build.js";
const json = (file) => JSON.parse(fs.readFileSync(file));
const api = workspace(catalog);
test("Each style has a unique ID, named axes, production guidance, palette and actual screenshot", () => {
  const rows = json("skills/playx-anything/assets/styles.json");
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const r of rows) {
    assert.match(r.id, /^[a-z0-9-]{1,48}$/);
    for (const k of [
      "medium",
      "label",
      "camera",
      "space",
      "layout",
      "motion",
      "shape",
      "fx",
      "check",
      "proof",
    ])
      assert(r[k]?.trim());
    assert(
      r.tags.length >= 2 &&
        r.canvas.length === 2 &&
        r.canvas.every((x) => Number.isInteger(x) && x > 0),
    );
    assert(
      r.palette.length >= 3 &&
        r.palette.every((c) => /^#[a-f0-9]{6}$/i.test(c)),
    );
    if (r.sample) {
      for (const suffix of ["", "-en"]) {
        const bytes = fs.readFileSync(
          "docs/images/dispatch/" + r.proof + suffix + ".webp",
        );
        assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
      }
      continue;
    }
    assert(
      fs
        .readFileSync("docs/images/" + r.proof + ".png")
        .subarray(1, 4)
        .toString() === "PNG",
    );
  }
});
test("IK reaches the target and the cloth changes shape independently of the arm", () => {
  const tools = mediaTools(loadRigby()),
    doc = json("studio/lantern.json"),
    rig = tools.bake(doc);
  for (const frame of rig.frames) {
    const [a, b, , , x, y] = frame[2],
      target = frame[3];
    assert(Math.hypot(a * 22 + x - target[4], b * 22 + y - target[5]) < 0.01);
  }
  // Recover the animated mesh corner in hand-local coordinates so pure rotation cannot pass.
  for (const [index, offset] of [
    [0, 0],
    [14, 26 / 27],
    [27, 0],
  ]) {
    const [a, b, c, d, x, y] = rig.frames[index][2];
    const v = rig.meshFrames[index][0][1];
    const u = v[4] - x,
      w = v[5] - y;
    assert(Math.abs(u * a + w * b - (24 + 15 * offset)) < 0.02);
    assert(Math.abs(u * c + w * d - (-29 + 7 * offset)) < 0.02);
  }
  const media = { action: { rig } };
  assert.deepEqual(api.validateMedia(media), media);
  rig.meshFrames[0][0][1][2] = Infinity;
  assert.throws(() => api.validateMedia(media));
});
test("Only selected player data reaches a build", () => {
  const p = {
    ...api.create("grind"),
    artDirection: "garden-pixel",
    selectedEvent: "action",
  };
  assert.deepEqual(api.validate(p), p);
  assert.equal(
    api.render(p, template("grind")),
    api.render(api.create("grind"), template("grind")),
  );
  assert.throws(() => api.validate({ ...p, selectedEvent: "inactive" }));
});
