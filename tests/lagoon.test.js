import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const lab = vm.runInNewContext(
  fs.readFileSync("examples/lagoon.js", "utf8") + ";estuary()",
);
function route(i, path) {
  let s = lab.initial(i);
  for (let c of path) s = lab.step(s, +c);
  return s;
}
test("Eight-season plans differ in reserve pressure, admit multiple wins and keep failure terminal", () => {
  for (const [i, path] of ["00001112", "00111123", "00011312"].entries()) {
    const s = route(i, path);
    assert.equal(s.phase, "balanced");
    assert.equal(s.season, 8);
    assert.equal(lab.step(s, 1), s);
    assert.notEqual(route(i, "00000000").phase, "balanced");
  }
  assert.equal(route(0, "33330").phase, "crash");
  assert.equal(route(2, "22222222").phase, "gone");
  assert.notEqual(route(1, "00001112").phase, "balanced");
});
test("Protection preserves prey at cost to birds, restoration affects capacity, no overdraft", () => {
  const s = lab.initial(0),
    base = lab.step(s, 0),
    refuge = lab.step(s, 2);
  assert(
    refuge.caught < base.caught &&
      refuge.birds < base.birds &&
      refuge.fish > base.fish,
  );
  assert(lab.step(s, 1).capacity > base.capacity);
  assert(Math.abs(s.fish + base.born - base.caught - base.fish) < 1e-8);
  const poor = { ...s, funds: 0 };
  assert.equal(lab.step(poor, 2), poor);
});
test("Nurseries reduce immediate capacity and restore the marsh only on the third season", () => {
  const s = route(0, "4");
  assert.ok(s.capacity < route(0, "0").capacity);
  assert.equal(lab.step(s, 4), s);
  assert.equal(route(0, "40").grass, route(0, "00").grass);
  assert.equal(route(0, "400").grass, route(0, "000").grass + 22);
  const last = route(1, "000111");
  assert.equal(lab.step(last, 4), last);
});

test("Egret strikes once and only after a strong modeled catch; ripples follow contact", () => {
  const watch = vm.runInNewContext(
    fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
      "\n" +
      fs.readFileSync("examples/lagoon.js", "utf8") +
      ";egretCues()",
  );
  const observed = lab.step(lab.initial(0), 0);
  assert(observed.caught > 4);
  assert.equal(watch(true, 0.3, 0.3, false).ripple, 0);
  assert.equal(watch(true, 0.46, 0.46, false).id, 3);
  assert(watch(true, 0.65, 0.65, false).ripple > 0);
  for (const [feast, age, reduced] of [
    [false, 0.46, false],
    [true, 0.46, true],
    [true, 2, false],
  ]) {
    const q = watch(feast, age, age, reduced);
    assert.notEqual(q.id, 3);
    assert.equal(q.ripple, 0);
  }
});
