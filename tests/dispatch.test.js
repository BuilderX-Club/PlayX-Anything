import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import { dispatchRules } from "../skills/playx-anything/assets/dispatch.js";
import {
  dispatchKit,
  sceneStarter,
} from "../skills/playx-anything/scripts/dispatch.mjs";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { bytes, inspect } from "../src/core.js";
const rows = JSON.parse(
  fs.readFileSync("skills/playx-anything/assets/styles.json"),
)
  .filter((r) => r.sample?.collection === "dispatch")
  .sort((a, b) => a.sample.station - b.sample.station);
test("Dispatch has 16 independent winning paths, stable terminal states and fresh replays", () => {
  const solutions = [
    "2010",
    "122",
    "012",
    "001",
    "01",
    "110",
    "121",
    "1301231",
    "1001",
    "02",
    "000",
    "0011",
    "202",
    "0212",
    "10110",
    "010",
  ];
  assert.equal(rows.length, solutions.length);
  solutions.forEach((inputs, i) => {
    const { act, s } = dispatchRules(i);
    for (const a of inputs) act(+a, i === 10 ? [0.48, 0.72, 0.32][s.step] : 0);
    assert.equal(s.result, "sent", rows[i].id);
    const saved = structuredClone(s);
    act(0);
    assert.deepEqual(s, saved);
    assert.equal(dispatchRules(i).s.step, 0);
  });
  for (const [i, input] of [
    [0, 0],
    [2, 1],
    [7, 0],
    [8, 0],
    [10, 0],
    [12, 1],
    [13, 1],
    [14, 0],
  ]) {
    const { act, s } = dispatchRules(i);
    act(input);
    assert.equal(s.result, "miss", rows[i].id);
  }
});
test("Canvas starters reuse only referenced sheets and omit sample game rules", () => {
  const kit = dispatchKit();
  for (const [i, row] of rows.entries()) {
    const code = sceneStarter(row, "en");
    const page = canvasGame(code);
    assert(inspect([["index.html", bytes(page)]]).archive);
    assert(!page.includes("dispatchRules"));
    assert.equal(kit.cards[i].id, row.id);
    assert.equal(kit.images.filter((uri) => page.includes(uri)).length, 1);
    assert(page.includes(kit.images[kit.cards[i].sheet]));
  }
  assert.throws(
    () => canvasGame("function createGame(){sceneKit('not-known')}"),
    /literal/,
  );
});
