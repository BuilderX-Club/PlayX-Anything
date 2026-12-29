import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
import test from "node:test";
const course = vm.runInNewContext(
  fs.readFileSync("examples/emberline.js", "utf8") + ";emberCourse",
);
function tryPath(k, { margin = 39, light = true } = {}) {
  const { s, action, tick, roofs, near } = course(k);
  action("go");
  for (let i = 0; i < 1200 && s.mode === "run"; i++) {
    const r = roofs[s.ground];
    if (r && r.gap && r.end - s.x <= margin) action("jump");
    if (light && near() >= 0 && Math.abs(s.x - roofs[near()].post) < 20)
      action("light");
    tick(1 / 60);
  }
  return s;
}
test("Three runs admit a range of takeoffs. Reaching the far side without flame still loses", () => {
  for (let k = 0; k < 3; k++) {
    for (const margin of [26, 40, 48]) {
      const s = tryPath(k, { margin });
      assert.equal(s.mode, "win");
      assert.equal(s.lit.length, course(k).roofs.length);
      assert.equal(s.perfect, s.lit.length);
      assert.ok(s.caught.length > 0);
      assert.equal(new Set(s.caught).size, s.caught.length);
    }
    assert.equal(tryPath(k, { light: false }).mode, "dark");
    assert.equal(tryPath(k, { margin: 143 }).mode, "fall");
  }
});
test("A small late takeoff is free. Extra jump spends exactly one spark per flight", () => {
  const { s, action, tick } = course();
  action("go");
  for (let i = 0; i < 138; i++) tick(1 / 60);
  assert.equal(s.ground, -1);
  assert.ok(s.grace > 0);
  assert.equal(action("jump"), "jump");
  assert.equal(s.sparks, 1);
  assert.equal(action("jump"), "boost");
  assert.equal(s.sparks, 0);
  assert.equal(action("jump"), undefined);
});
test("A lamp only pays once and a missed jump is terminal", () => {
  const { s, action, near, tick } = course();
  action("go");
  for (let i = 0; i < 72; i++) tick(1 / 60);
  assert.equal(near(), 0);
  action("light");
  for (let i = 0; i < 18; i++) tick(1 / 60);
  action("light");
  assert.equal(s.lit.length, 1);
  for (let i = 0; i < 160; i++) tick(1 / 60);
  assert.equal(s.mode, "fall");
  const end = JSON.stringify(s);
  action("jump");
  tick(1 / 60);
  assert.equal(JSON.stringify(s), end);
});
