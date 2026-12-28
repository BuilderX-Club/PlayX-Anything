import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { stylebookBuild } from "../studio/tools.js";
import { bytes, inspect } from "../src/core.js";
const read = (file) => fs.readFileSync(file, "utf8");

test("The standalone game and art library match their distributable builds", () => {
  const html = read("examples/mistweaver/index.html");
  assert.equal(inspect([["index.html", bytes(html)]]).report.status, "checked");
  assert(html.includes(read("examples/mistweaver/game.js")));
  assert(
    read("examples/arcade.html").includes(Buffer.from(html).toString("base64")),
  );
  assert(read("examples/stylebook.html") === stylebookBuild());
});

test("All 64 spell permutations can be learned and countered", () => {
  // Expose a small inspection surface only in this local test, never in the distributed player.
  const marker = "  return {\n    title,\n    hint:";
  const source = read("examples/mistweaver/game.js");
  assert.equal(source.split(marker).length, 2);
  const harness = source.replace(
    marker,
    `  return {
    exercise(a){
      start();
      loadout[0]=a;
      for(let n=0;n<5;n++)cast();
      if(thief) throw Error("Enemy learned too early");
      cast();
      const captured=thief.stolen.slice(),before=thief.hp;
      attack(thief,40,a,true);
      const resisted=before-thief.hp;
      const counter=[(a[0]+1)%4,...a.slice(1)];
      attack(thief,40,counter,true);
      const unresisted=before-resisted-thief.hp;
      volley(thief,P,captured,true);
      for(let n=0;n<100;n++)updateShots(1/60);
      return [captured.join(""),resisted,unresisted,F.every(e=>Number.isFinite(e.hp+e.x+e.y))];
    },
    totalPages:()=>Object.keys(vault.pages).length,
    title,
    hint:`,
  );
  const game = vm.runInNewContext(
    harness + "\ncreateGame({ctx:{},input:{keys:new Set()},sound(){}})",
    { localStorage: { getItem: () => null, setItem() {} } },
  );
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++) {
        const a = [i, j, k];
        assert.deepEqual(Array.from(game.exercise(a)), [
          a.join(""),
          14,
          40,
          true,
        ]);
      }
  assert.equal(game.totalPages(), 64);
});
