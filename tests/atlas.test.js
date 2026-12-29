import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import fs from "node:fs";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
function sheet() {
  const image = class {
    naturalWidth = 600;
    naturalHeight = 240;
    decode() {
      return Promise.resolve();
    }
  };
  return vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/backdrop.js", "utf8") +
      ';backdropKit("example")',
    { Image: image, backdropAssets: { example: "sample" } },
  );
}
function stamp() {
  let records = [];
  const c = Object.fromEntries(
    ["save", "restore", "translate", "rotate", "scale", "drawImage"].map(
      (k) => [k, (...args) => records.push([k, ...args])],
    ),
  );
  return { records, c };
}
test("Rigid sprite anchors project to the same point in the caller’s space at any tilt or facing", () => {
  const { c, records } = stamp(),
    img = sheet();
  for (const flip of [true, false]) {
    const pin = img.part(c, [0, 0, 300, 150], [11, 23], 100, {
      pivot: [0.25, 0.6],
      angle: Math.PI / 2,
      flip,
    });
    assert.deepEqual(Array.from(pin(0.25, 0.6)), [11, 23]);
    const [x, y] = pin(0.75, 0.4);
    assert.ok(Math.abs(x - 21) < 1e-6);
    assert.ok(Math.abs(y - (flip ? -27 : 73)) < 1e-6);
    assert.deepEqual(
      records.at(-2).slice(2),
      [0, 0, 300, 150, -25, -30, 100, 50],
    );
    assert.equal(records.at(-1)[0], "restore");
  }
});
test("Invalid frames do not draw. Failed textures cannot leak transforms.", () => {
  const { records, c } = stamp(),
    img = sheet();
  assert.throws(() => img.part(c, [300, 0, 301, 150], [0, 0], 100), /outside/);
  assert.throws(() => img.part(c, [0, 0, 100, 0], [0, 0], 100), /geometry/);
  assert.throws(
    () => img.part(c, [0, 0, 100, 50], [0, 0], 100, { angle: Infinity }),
    /geometry/,
  );
  assert.equal(records.length, 0);
  c.drawImage = () => {
    throw Error("decode failure");
  };
  assert.throws(() => img.part(c, [0, 0, 120, 48], [1, 2], 200));
  assert.equal(records.at(-1)[0], "restore");
});
test("Two unrelated productions ship only their own scene and portrait assets", () => {
  const pairs = [
    ["resonance", "resonance-cast"],
    ["echobells", "echobells-cast"],
  ];
  for (const pair of pairs) {
    const html = canvasGame(
      fs.readFileSync("examples/" + pair[0] + ".js", "utf8"),
    );
    for (const id of pairs.flat()) {
      const url = fs.readFileSync(
        "skills/playx-anything/assets/landscapes/" + id + ".webp",
        "base64",
      );
      assert.equal(html.includes(url), pair.includes(id));
    }
  }
});
