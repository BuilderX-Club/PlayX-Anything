import test from "node:test";
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { reviewPlan } from "../src/offline.js";
const { tideLevels, tideSolve, tideRound, createGame } = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
    fs.readFileSync("examples/gridlight.js", "utf8") +
    ";({tideLevels,tideSolve,tideRound,createGame})",
  {
    backdropKit: () => ({ ready: Promise.resolve() }),
    location: { hash: "#zh" },
    navigator: { language: "zh-CN" },
  },
);
test("Tideglass · series drops, parallel currents, open branch and instantaneous trip", () => {
  const solve = (route, fuse) =>
    tideSolve({
      loads: [
        [6, 1, 12],
        [3, 1, 12],
        [6, 1, 12],
      ],
      route,
      volts: 12,
      fuse,
    });
  let v = solve([1, 1, 2], 4);
  assert.equal(v.lamps[0].drop, 8);
  assert.equal(v.lamps[1].drop, 4);
  assert.equal(v.lamps[2].current, 2);
  assert(Math.abs(v.peak - 10 / 3) < 1e-9);
  assert(!solve([1, 0, 2], 4).pass);
  assert(!solve([1, 0, 2], 4).blown);
  const trip = solve([1, 1, 2], 3);
  assert(trip.blown && trip.lamps.every((l) => l.power === 0));
  assert.throws(() => solve([1, 3, 0], 2));
});
test("Tideglass · each circuit is solvable, conservation holds and the swell changes the outcome", () => {
  for (const [i, l] of tideLevels.entries()) {
    let wins = 0,
      fail = 0;
    for (let mask = 0; mask < 3 ** l.loads.length; mask++) {
      const route = l.loads.map((_, j) => Math.floor(mask / 3 ** j) % 3);
      for (let dial = 0; dial < l.supply.length; dial++)
        for (let fuse = 1; fuse <= 5; fuse++) {
          const round = tideRound(i, route, dial, fuse);
          if (round.pass) wins++;
          else fail++;
          for (const [v, add] of [
            [round.ebb, 0],
            [round.flood, l.surge],
          ]) {
            const power = v.lamps.reduce((s, l) => s + l.power, 0);
            assert(
              Math.abs(
                power - (v.blown ? 0 : v.peak * (l.supply[dial] + add)),
              ) < 1e-8,
            );
          }
        }
    }
    assert(wins > 0 && fail > wins);
  }
  const r = tideRound(2, [1, 2, 1], 2, 3);
  assert(r.ebb.pass && r.flood.blown && !r.pass);
});
test("Tideglass · retries, full win, bilingual reset and no duplicate farming", () => {
  const g = createGame({ cue: () => {} });
  const key = (k) => g.action("key", k);
  const submit = () => {
    key("Space");
    for (let j = 0; j < 100; j++) g.tick(1 / 60);
  };
  for (const input of [
    ["Digit2"],
    ["Digit2", "Digit2", "KeyV", "KeyF"],
    ["Digit2", "Digit2", "Digit3", "KeyF"],
    ["Digit2", "KeyV", "KeyF"],
  ]) {
    input.forEach(key);
    submit();
    if (!g.status().includes("end")) {
      key("KeyC");
      assert.match(g.status(), /won/);
      key("Space");
    }
  }
  assert.match(g.status(), /end.*12 zh/);
  key("Space");
  key("KeyL");
  assert.match(g.status(), /^1 edit .*0 en/);
  reviewPlan(JSON.parse(fs.readFileSync("examples/gridlight-offline.json")));
});

test("Tideglass · boat tap changes feeder demand and can overload a good string", () => {
  for (const [i, { loads, supply }] of tideLevels.entries()) {
    let solve = false,
      conflict = false;
    for (let mask = 0; mask < 2 ** loads.length; mask++)
      for (const j of supply.keys()) {
        const r = loads.map((_, k) => 1 + ((mask >> k) & 1));
        const [a, b] = [1, 2].map((d) => tideRound(i, r, j, 5, d));
        solve ||= a.pass || b.pass;
        conflict ||= a.pass !== b.pass;
        assert.equal(a.flood.peak, b.flood.peak);
      }
    assert(solve && conflict, "level " + i);
  }
});
