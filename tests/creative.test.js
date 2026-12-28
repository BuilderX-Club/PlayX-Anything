import { test } from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { reviewPlan, seal } from "../src/offline.js";
import { inspect, readInput, bytes, text } from "../src/core.js";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
const read = (name) => fs.readFileSync("examples/" + name + ".js", "utf8");
function study(name, api = {}) {
  const module = vm.runInNewContext(read(name) + ";({createGame,directions})");
  return module.createGame({ input: {}, cue() {}, ...api });
}
test("Chongqing: every reachable state has a remaining path. A detour changes the last pickup.", () => {
  const { stops, progress, neighbors, shortest } = vm.runInNewContext(
    read("chongqing") + ";({stops,progress,neighbors,shortest})",
  );
  const opt = Array.from(stops, (s) => shortest(s, "00", []).length);
  assert.deepEqual(opt, [5, 5, 7, 6]);
  for (const s of stops) {
    const queue = [{ id: "00", got: [], fresh: -1 }],
      seen = new Set();
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i],
        key = item.id + ":" + item.got.sort() + ":" + item.fresh;
      if (seen.has(key)) continue;
      seen.add(key);
      const route = shortest(s, item.id, item.got, item.fresh);
      if (item.id === "24" && item.got.length === s.items.length) {
        assert.equal(route.length, 0);
        continue;
      }
      assert(route.length > 0);
      for (const next of neighbors(s, item.id))
        queue.push({ id: next, ...progress(s, item, next) });
    }
    assert(seen.size > 5);
  }
  const run = (ids) =>
    ids.reduce((p, id) => progress(stops[3], p, id), { got: [], fresh: -1 });
  assert.equal(run(["13", "10", "20", "24"]).got.includes("13"), true);
  assert.equal(run(["13", "10", "20", "23", "24"]).got.includes("13"), false);
});
test("The meme changes constraints and cannot be solved by always making the circle larger", () => {
  const input = {};
  const g = study("revision", { input });
  function tap(x, y) {
    Object.assign(input, { x, y });
    g.action("down");
    g.action("up");
  }
  tap(356, 562);
  for (let i = 0; i < 12; i++) tap(180, 671);
  assert.match(g.status(), /v2/);
});
test("Subway: always asleep misses the stop, never sleeping fails to rest", () => {
  const g = study("nap");
  g.action("key", "Space");
  for (let i = 0; i < 520; i++) g.tick(1 / 60);
  assert.match(g.status(), /坐过站/);
  g.reset();
  g.action("key", "Space");
  g.action("release", "Space");
  for (let i = 0; i < 730; i++) g.tick(1 / 60);
  g.action("key", "Enter");
  assert.match(g.status(), /很困/);
});
test("Release requires real input and a later assertion. Sealed runtime blocks network by policy.", () => {
  for (const steps of [
    [{ click: "button" }, { wait: 10 }],
    [{ expect: { selector: "#value", text: "ready" } }, { click: "button" }],
    [{ tap: "button" }, { expect: { selector: "#value", text: "x" } }],
  ]) {
    assert.throws(() => reviewPlan({ steps }));
  }
  for (const name of ["chongqing", "stamps", "nap", "revision"]) {
    const result = seal(
      inspect([["index.html", bytes(canvasGame(read(name)))]]),
    );
    const [[, raw]] = readInput("game.zip", result.archive);
    assert.match(text(raw), /connect-src 'none'/);
  }
});

test("Crowd shifts: enumerate every strategy and rewind to the latest decision that can still win", () => {
  const { rushHours, rushRun, recover } = vm.runInNewContext(
    read("rush") + ";({rushHours,rushRun,recover})",
  );
  for (let index = 0; index < rushHours.length; index++) {
    const shift = rushHours[index],
      n = shift.flow.length;
    const paths = Array.from({ length: 2 ** n }, (_, i) =>
      [...i.toString(2).padStart(n, "0")].map(Number),
    );
    const wins = paths.filter((p) => rushRun(shift, p).peak <= shift.limit);
    assert.equal(wins.length, [6, 2, 4][index]);
    assert.equal(
      Math.min(...wins.map((p) => rushRun(shift, p).wait)),
      [0, 13, 49][index],
    );
    const failed = Array(n).fill(0);
    assert(rushRun(shift, failed).peak > shift.limit);
    const hint = recover(shift, failed);
    assert(
      wins.some(
        (w) =>
          w.slice(0, hint.keep + 1).join("") ===
          [...failed.slice(0, hint.keep), hint.lane].join(""),
      ),
    );
    const greedy = [];
    for (const [x, y] of shift.flow) {
      const {
        queue: [a, b],
      } = rushRun(shift, greedy);
      greedy.push(Number(a + x < b + y));
    }
    if (index === 2) assert.equal(rushRun(shift, greedy).peak, 11);
  }
});
