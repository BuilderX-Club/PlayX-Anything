import fs from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { reviewPlan } from "../src/offline.js";
const { lampAlphabet, pulseTape, signalRun } = vm.runInNewContext(
  fs.readFileSync("examples/beacon.js", "utf8") +
    ";({lampAlphabet,pulseTape,signalRun})",
);
test("A dot, one-unit gap and three-unit dash are distinct visual intervals", () => {
  assert.deepEqual(JSON.parse(JSON.stringify(pulseTape("A"))), [
    { kind: ".", at: 0, length: 1 },
    { kind: "-", at: 2, length: 3 },
  ]);
  const g = signalRun();
  g.send(0);
  g.tick(0.45);
  assert(g.bright());
  g.tick(0.2);
  assert(!g.bright());
  g.tick(0.2);
  assert(g.bright());
  g.tick(0.5);
  assert(g.bright());
  g.tick(0.21);
  assert(!g.bright());
  assert.equal(new Set(Object.values(lampAlphabet)).size, 12);
});
test("A wrong call or wrong echo does not advance. Replay clears partial input.", () => {
  const g = signalRun();
  g.send(0);
  g.tick(4);
  g.send(2);
  assert.equal(g.s.error, "wrong");
  g.send(0);
  g.tick(4);
  g.send(0);
  g.send(0);
  g.send(3);
  assert.equal(g.s.error, "echo");
  assert.equal(g.s.leg, 0);
  g.send(0);
  g.tick(4);
  g.send(0);
  g.send(0);
  g.replay();
  assert.equal(g.s.echo, "");
  assert.equal(g.s.state, "listen");
});
test("Nine independent Morse letters lead across all buoys and back to shore", () => {
  reviewPlan(JSON.parse(fs.readFileSync("examples/beacon-offline.json")));
  const g = signalRun();
  g.send(0);
  for (let letter of "ANMU RK PFL".replaceAll(" ", "")) {
    g.tick(4);
    assert.equal(g.target(), letter);
    g.send(g.options().indexOf(letter));
    for (let m of lampAlphabet[letter]) g.send(m === "." ? 0 : 1);
    g.send(3);
    assert.equal(g.s.state, "cross");
    g.tick(1.6);
  }
  assert.equal(g.s.state, "done");
  g.send(0);
  assert.equal(g.s.state, "ready");
});
test("Delayed relay receives today's signal while sending the previous one, with a fresh start per group", () => {
  const g = signalRun();
  g.toggle();
  g.send(0);
  let prior;
  for (let j = 0; j < 9; j++) {
    g.tick(6);
    const now = g.target(),
      answer = j % 3 ? prior : now;
    assert.equal(g.reply(), answer);
    g.send(g.options().indexOf(now));
    for (const mark of lampAlphabet[answer]) g.hold(mark === "." ? 0.21 : 0.63);
    assert.equal(g.s.echo, lampAlphabet[answer]);
    g.send(3);
    assert.equal(g.s.state, "cross");
    prior = now;
    g.tick(1.51);
  }
  assert.equal(g.s.state, "done");
  g.reset();
  assert(!g.s.relay);
});

test("beacon · whole-pose timing follows state without altering simulation", () => {
  const sample = vm.runInNewContext(
    ["pose", "tween"]
      .map((n) =>
        fs.readFileSync("skills/playx-anything/assets/" + n + ".js", "utf8"),
      )
      .join("\n") +
      "\n" +
      fs.readFileSync("examples/beacon.js", "utf8") +
      ";beaconPoses()",
  );
  assert.equal(sample("key", 0.5, false, false, false).pose, 2);
  assert.equal(sample("key", 1, true, false, true).pose, 2);
  assert.equal(sample("ready", 0, false, false, false).pose, 0);
  assert.equal(sample("cross", 0.32, false, false, false).lift, -6);
  assert.equal(sample("cross", 1.5, false, false, false).lift, 0);
  assert.equal(sample("done", 2, false, false, true).pose, 5);
});
