import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const rules = vm.runInNewContext(
  fs.readFileSync("examples/lift.js", "utf8") + ";liftRules",
);
function run(level, at = {}, speed = 2) {
  const { state: s, tick, command } = rules(level);
  s.target = speed;
  command("launch");
  for (let k = 0; k < 2200 && s.phase === "fly"; k++) {
    if (at[k]) command(at[k]);
    tick(1 / 60);
  }
  return s;
}
test("Polar distinguishes minimum sink, speed penalty, stall and recovery", () => {
  const g = rules();
  assert(g.polar(48) < g.polar(76) && g.polar(76) < g.polar(108));
  assert.equal(run(0, {}, 0).phase, "stall");
  assert.equal(run(0, { 24: "faster", 40: "faster" }, 0).phase, "win");
  assert.equal(run(0, {}, 3).phase, "water");
});
test("Whalewind route needs lift, yet climbing too long loses the deadline", () => {
  assert.equal(run(0).phase, "win");
  assert.equal(run(1).phase, "water");
  assert.equal(run(1, {}, 1).phase, "fog");
  assert.equal(run(1, { 195: "turn", 302: "turn" }).phase, "win");
  assert.equal(
    run(2, { 275: "turn", 395: "turn", 933: "turn", 1023: "turn" }).phase,
    "win",
  );
  assert.equal(
    run(2, { 275: "turn", 395: "turn", 933: "turn", 1113: "turn" }).phase,
    "fog",
  );
});
test("Thermals have a continuous profile. Circling spends time at fixed distance.", () => {
  const g = rules(2),
    s = g.state;
  const x = g.route.columns[0][0];
  assert(g.air(x, 65) > g.air(x + 70, 65));
  assert(g.air(x, 65) > g.air(x, 215));
  assert(g.air(g.route.lee, 94) < 0);
  s.x = x;
  g.command("turn");
  for (let j = 0; j < 60; j++) g.tick(1 / 60);
  assert(s.h > g.route.height && s.seconds < g.route.time);
  assert.equal(s.x, x);
});

test("Water ballast increases cruise speed but costs climb and cannot refill aloft", () => {
  const light = rules(1),
    wet = rules(1);
  wet.command("water");
  for (const g of [light, wet]) {
    g.command("launch");
    for (let k = 0; k < 45; k++) g.tick(1 / 60);
  }
  assert(wet.state.x > light.state.x);
  for (const g of [light, wet]) {
    Object.assign(g.state, {
      h: 80,
      x: 201,
      target: 1,
      v: g.state.wet ? 57.6 : 48,
      circle: true,
    });
    g.tick(0.1);
  }
  assert(wet.state.vertical < light.state.vertical);
  wet.command("water");
  wet.command("water");
  assert.equal(wet.state.wet, false);
});
