import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { figureKit } from "../skills/playx-anything/assets/figure.js";
import { motionKit } from "../skills/playx-anything/assets/motion.js";
import {
  dispatchKit,
  sceneStarter,
} from "../skills/playx-anything/scripts/dispatch.mjs";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
const rows = JSON.parse(
  fs.readFileSync("skills/playx-anything/assets/styles.json"),
).filter((r) => r.figure);
test("Visual profiles survive export and include just the chosen portrait", () => {
  const kit = dispatchKit();
  assert.equal(new Set(rows.map((c) => c.figure.portrait)).size, 16);
  for (const card of rows) {
    const bundle = dispatchKit(new Set([card.id]));
    assert.deepEqual(bundle.cards[0].figure, card.figure);
    assert.deepEqual(Object.keys(bundle.portraits), [card.figure.portrait]);
    assert.match(card.zh.character, /\p{Script=Han}/u);
    assert.doesNotMatch(card.character, /\p{Script=Han}/u);
    assert.equal(
      bundle.portraits[card.figure.portrait],
      kit.portraits[card.figure.portrait],
    );
  }
  const page = canvasGame(sceneStarter(rows[2]));
  assert.equal(
    Object.values(kit.portraits).filter((uri) => page.includes(uri)).length,
    1,
  );
});
test("A new cast can supply its own art and change proportions at the same target, with no anthology data", () => {
  const source = fs.readFileSync("examples/skywatch.js", "utf8");
  const html = canvasGame(source);
  assert(
    !html.includes("data:image/webp") &&
      !html.includes("dispatchLife") &&
      !html.includes("sceneAssets"),
  );
});
test("Profile-specific wrists maintain contact under breathing, facing, time quantization and costume changes", () => {
  // Replace all three painters with probes. Check actual wrist geometry used by figureKit.
  const ctx = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
  };
  const cast = figureKit(ctx, motionKit());
  const samples = [
    ["maple", 455, 391, 208, -1, [397, 307]],
    ["scholar", 262, 494, 287, 1, [383, 322]],
    ["gardener", 195, 470, 253, 1, [294, 275]],
    [
      "traveler",
      709,
      508,
      337,
      -1,
      [552, 261],
      { shoulder: 16, arms: [21, 21] },
    ],
    ["inventor", 712, 496, 323, -1, [576, 306]],
  ];
  for (const [name, x, y, height, dir, aim, override] of samples) {
    const design = {
      ...rows.find((r) => r.figure.portrait === name).figure,
      ...override,
    };
    for (let k = 0; k < 50; k++) {
      let hands = 0;
      const model = cast.paint({
        design,
        x,
        y,
        height,
        dir,
        aim,
        reach: 1,
        time: k / 12,
        mood: Math.sin(k),
        shadow: false,
        drawHead() {},
        drawSuit() {},
        drawLimb(c, { near, arm }) {
          if (near && arm) hands++;
        },
      });
      assert.equal(hands, 1);
      assert(
        Math.hypot(model.hand[0] - aim[0], model.hand[1] - aim[1]) < 1e-6,
        name,
      );
    }
  }
});
