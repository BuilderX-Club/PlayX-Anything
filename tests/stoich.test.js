import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { reviewPlan } from "../src/offline.js";
const { dies, assay, createGame } = vm.runInNewContext(
  ["pose", "tween"]
    .map((n) =>
      fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
    )
    .join("\n") +
    "\n" +
    fs.readFileSync("examples/stoich.js", "utf8") +
    ";({dies,assay,createGame})",
  {
    backdropKit: () => ({ ready: Promise.resolve() }),
    location: { hash: "#zh" },
    navigator: { language: "zh-CN" },
  },
);
test("Stardust · all legal coefficient and replenishment combinations have one win per order", () => {
  for (const die of dies) {
    let wins = 0;
    for (let x = 1; x <= 6; x++)
      for (let y = 1; y <= 6; y++)
        for (let z = 1; z <= 6; z++)
          for (let add = 0; add < 3; add++) {
            const r = assay(die, [x, y, z], add);
            if (r.balanced && r.primitive) {
              for (const k of [0, 1])
                assert.equal(
                  die.parts[0][k] * (r.bins[0] - r.left[0]) +
                    die.parts[1][k] * (r.bins[1] - r.left[1]),
                  die.parts[2][k] * r.yieldCount,
                );
              assert(r.left[0] < x || r.left[1] < y);
            }
            if (r.pass) {
              wins++;
              assert(add !== 0);
            }
          }
    assert.equal(wins, 1);
  }
});
test("Stardust · excess is not an extra batch and scaled ratios cannot bypass the order", () => {
  const short = assay(dies[0], [1, 2, 2], 1);
  assert.equal(short.yieldCount, 2);
  assert.equal(short.left.join(","), "3,1");
  const double = assay(dies[0], [2, 4, 4], 2);
  assert(double.balanced && !double.primitive && !double.pass);
  assert.throws(() => assay(dies[0], [0, 1, 1], 0));
  reviewPlan(JSON.parse(fs.readFileSync("examples/stoich-offline.json")));
});
test("Stardust · no duplicate rewards during casting, new run clears score", () => {
  const g = createGame({ cue() {} });
  const key = (k) => g.action("key", k);
  for (const [x, y, z, k] of [
    [1, 2, 2, 2],
    [4, 1, 2, 1],
    [2, 1, 4, 1],
    [6, 1, 4, 2],
  ]) {
    [x, y, z].forEach((n, i) => {
      for (let j = 1; j < n; j++) key("Digit" + (i + 1));
    });
    key(k === 1 ? "KeyA" : "KeyB");
    key("Space");
    key("Digit2");
    key("Space");
    for (let j = 0; j < 90; j++) g.tick(1 / 60);
    if (!g.status().includes("end")) key("Space");
  }
  assert.equal(g.status(), "4 end 614 2 8 zh");
  key("Space");
  assert.equal(g.status(), "1 edit 111 0 0 zh");
});

test("Stardust · side orders share stock and force a mix choice", () => {
  const recipes = [
      [1, 2, 2],
      [4, 1, 2],
      [2, 1, 4],
      [6, 1, 4],
    ],
    stock = [
      [4, 5],
      [5, 4],
      [3, 6],
      [6, 3],
    ];
  dies.forEach((d, i) => {
    const options = [1, 2, 3, 4].map((m) =>
      assay(d, recipes[i], [2, 1, 1, 2][i], m, stock[i]),
    );
    assert(options.some((a) => a.pass) && options.some((a) => !a.pass));
    options.forEach((r, j) => {
      assert.equal(
        r.bins[0],
        d.bins[0] + stock[i][0] + Number(i === 1 || i === 2) - 3 - j,
      );
    });
  });
});

test("stoich · whole-pose timing follows state without altering simulation", () => {
  const sample = vm.runInNewContext(
    ["pose", "tween"]
      .map((n) =>
        fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
      )
      .join("\n") +
      "\n" +
      fs.readFileSync("examples/stoich.js", "utf8") +
      ";stoichPoses()",
  );
  assert.equal(sample("edit", -1, 0, false).pose, 1);
  assert.equal(sample("edit", 1, 0, false).pose, 2);
  assert.equal(sample("short", 0, 0.3, false).pose, 3);
  assert.equal(sample("cast", 0, 0.34, false).dy, -11);
  assert.equal(sample("cast", 0, 1.32, false).dy, 0);
  assert.equal(sample("seal", 0, 2, true).pose, 5);
});
