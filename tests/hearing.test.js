import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { reviewPlan } from "../src/offline.js";
const { clerk } = vm.runInNewContext(
  fs.readFileSync("examples/hearing.js", "utf8") + ";({clerk})",
);
test("Bell accepts matches but never relayed claims, and zero time is final", () => {
  const g = clerk();
  g.next();
  g.tick(14);
  assert.equal(g.s.mode, "marked");
  g.next();
  g.tick(14);
  assert.equal(g.s.mode, "failed");
  assert.equal(g.s.issue, "timeout");
  g.decide("source");
  assert.equal(g.s.mode, "failed");
  g.next();
  assert.equal(g.s.score, 0);
});
test("A challenge needs the right log. A rumor takes precedence over content.", () => {
  const g = clerk();
  g.start(1);
  g.next();
  g.decide("clash");
  assert.equal(g.s.mode, "cite");
  g.decide("log1");
  assert.equal(g.s.issue, "wrongLog");
  g.start(2);
  g.next();
  g.decide("clash");
  assert.equal(g.s.issue, "source");
  g.start(1);
  g.next();
  g.tick(11.9);
  g.decide("clash");
  assert.equal(g.s.left, 5);
  g.tick(5);
  assert.equal(g.s.mode, "failed");
});
test("All 12 statements form a complete record and can be replayed", () => {
  reviewPlan(JSON.parse(fs.readFileSync("examples/hearing-offline.json")));
  const g = clerk();
  for (const board of [
    ["accept", "source", "log1"],
    ["log0", "accept", "source", "accept"],
    ["source", "log1", "accept", "log0", "accept"],
  ]) {
    if (g.s.mode === "cleared") g.next();
    for (const action of board) {
      g.next();
      if (action.startsWith("log")) g.decide("clash");
      g.decide(action);
    }
    assert.equal(g.s.notes.length, board.length);
  }
  assert.equal(g.s.mode, "done");
  g.next();
  assert.equal(g.s.mode, "brief");
});
test("Sealed charter binds each claim to a single disclosure", () => {
  const g = clerk();
  g.toggle();
  g.next();
  assert.equal(g.active()[0], 1);
  g.inspect(1);
  g.decide("source");
  assert.equal(g.s.issue, "leak");
  g.next();
  g.next();
  g.decide("source");
  g.next();
  assert(g.inspect(1));
  assert(!g.inspect(0));
  g.decide("clash");
  g.decide("log1");
  g.next();
  g.decide("accept");
  assert.equal(g.s.issue, "seal");
  g.next();
  g.next();
  g.decide("source");
  g.next();
  g.inspect(1);
  g.decide("clash");
  g.decide("log1");
  g.next();
  g.inspect(0);
  g.tick(14);
  assert.equal(g.s.mode, "cleared");
});

const { witnessCues, witnessFrame } = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/pose.js", "utf8") +
    "\n" +
    fs.readFileSync("examples/hearing.js", "utf8") +
    ";({witnessCues,witnessFrame})",
);
test("Hearing: independent exposure timing, no result spoilers and stable outcomes", () => {
  const cue = witnessCues();
  for (let seat = 0; seat < 3; seat++) {
    assert.equal(cue(seat, -1, "brief", 0.2), 0);
    assert.equal(cue(seat, seat, "hearing", 0), 1);
    assert.equal(cue(seat, seat, "hearing", 0.4), 2);
    assert.equal(cue(seat, seat, "cite", 1), 0);
    assert.equal(cue(seat, seat, "failed", 1), 3);
    assert.equal(cue(seat, seat, "marked", 1), 4);
    assert.equal(cue(seat, (seat + 1) % 3, "marked", 2), 0);
    assert.equal(cue(seat, (seat + 1) % 3, "done", 2), 4);
    for (let frame = 0; frame < 14 * 60; frame++) {
      const at = frame / 60;
      assert(cue(seat, seat, "hearing", at) <= 2);
      assert.equal(cue(seat, (seat + 2) % 3, "hearing", at), 0);
      assert.equal(cue(seat, seat, "hearing", at, true), 2);
    }
  }
  assert.equal(cue(1, 0, "marked", 0.55), 4);
  assert.equal(cue(2, 0, "marked", 0.55), 0);
  assert.notEqual(cue(0, 0, "hearing", 0.2), cue(1, 1, "hearing", 0.2));
});
test("Hearing: all fifteen authored poses register to the desk on a transparent atlas", () => {
  const webp = fs.readFileSync(
    "skills/playx-anything/assets/landscapes/hearing-cast.webp",
  );
  assert.equal(webp.toString("ascii", 12, 16), "VP8X");
  assert(webp[20] & 16);
  const width = webp.readUIntLE(24, 3) + 1,
    height = webp.readUIntLE(27, 3) + 1;
  for (let s = 0; s < 3; s++) {
    const root = new Set();
    for (let n = 0; n < 5; n++) {
      const {
        box: [x, y, w, h],
        pivot: [u, v],
      } = witnessFrame(s, n);
      assert(
        x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height,
      );
      assert(u > 0 && u < 1 && v > 0 && v <= 1);
      root.add(Math.round(y + h * v));
    }
    assert.equal(root.size, 1);
  }
});
