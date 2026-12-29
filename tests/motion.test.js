import test from "node:test";
import assert from "node:assert/strict";
import { motionKit } from "../skills/playx-anything/assets/motion.js";
import { puppetKit } from "../skills/playx-anything/assets/puppet.js";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import fs from "node:fs";
const m = motionKit({ seed: 17 });
const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + " != " + b);
const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
test("IK keeps unequal lengths, mirrored elbows and inner and outer limits", () => {
  for (const sizes of [
    [12, 20],
    [23, 7],
    [0.5, 0.5],
    [137, 91],
  ])
    for (const r of [0, 0.001, 8, 29, 120, 590])
      for (const dir of [-1, 1]) {
        const base = [4, -15],
          goal = [4 + r * 0.6, -15 + r * 0.8],
          [a, b] = sizes;
        const arm = m.chain(base, goal, sizes, dir);
        near(length(base, arm.joint), a);
        near(length(arm.joint, arm.tip), b);
        near(length(base, arm.tip), m.clip(r, Math.abs(a - b), a + b));
        if (arm.reachable) near(length(goal, arm.tip), 0);
      }
  assert.throws(() => m.chain([0, 0], [1, 2], [-1, 4]));
});
test("Distance-driven stance and authored grip follow multiple rigs without a game clock", () => {
  const skin = puppetKit(null, m);
  for (let stride of [27, 48, 101]) {
    const steps = [0, 0.12, 0.32, 0.5].map(
      (f) => m.plant(f * stride, { stride, lift: 6 }).x + f * stride,
    );
    for (let x of steps) near(x, steps[0]);
  }
  for (const [height, body, arms, legs] of [
    [58, 0.6, [8, 12], [10, 10]],
    [220, 1.2, [23, 31], [13, 20]],
    [130, 1, [17, 18], [21, 24]],
  ]) {
    for (const dir of [-1, 1]) {
      const o = {
        height,
        body,
        arms,
        legs,
        dir,
        x: 183,
        y: 421,
        time: 1.1,
        reach: 1,
      };
      const start = skin.pose(o).shoulder;
      const goal = [start[0] + dir * height * 0.16, start[1] + height * 0.07];
      near(length(skin.pose({ ...o, aim: goal }).hand, goal), 0);
    }
  }
});
test("Clips interrupt per channel and have explicit release, reset, and reduced motion behavior", () => {
  const tl = m.timeline({
    wind: { contact: 0.21, hold: 0.16, end: 1 },
    dive: { contact: 0.3, hold: 0.1, end: 2 },
  });
  tl.start("fin", "wind", 0);
  tl.start("jaw", "dive", 0);
  assert(tl.sample("fin", 0.21).holding);
  assert(!tl.sample("fin", 0.39).holding);
  assert(tl.sample("fin", 0.45).afterRelease > 0);
  tl.start("fin", "dive", 0.48);
  assert.equal(tl.sample("jaw", 0.5).age, 0.5);
  near(tl.sample("fin", 0.5).age, 0.02);
  tl.clear();
  assert.equal(tl.sample("fin", 0.9), null);
  assert.deepEqual(
    m.drift(9, 2, { bounds: [0, 0, 10, 10], velocity: [1, 5] }),
    m.drift(9, 2, { bounds: [0, 0, 10, 10], velocity: [1, 5] }),
  );
  const low = motionKit({ reduced: true });
  assert.deepEqual(low.flight([0, 0], [10, 0], 0.5, 16), [5, 0]);
  assert.equal(low.beat(0.27).reach, 1);
});
test("An unrelated procedural reef uses only motion primitives, no sample art or biped dependency", () => {
  const html = canvasGame(fs.readFileSync("examples/reef.js", "utf8"));
  assert(html.includes("function motionKit"));
  for (const k of [
    "function puppetKit",
    "dispatchRules",
    "dispatchLife",
    "data:image/webp",
  ])
    assert(!html.includes(k));
});
test("Tool attachments follow rotation, translation and scale", () => {
  const [x, y] = m.socket([80, 9], [10, 15], Math.PI * 0.5, 2);
  near(x, 50);
  near(y, 29);
});
test("Grips reach the authored work surfaces at contact across the breathing cycle", () => {
  const cast = puppetKit(null, m);
  for (const [x, y, height, dir, aim, arms] of [
    [455, 391, 208, -1, [397, 307]],
    [262, 494, 287, 1, [383, 322]],
    [195, 470, 253, 1, [294, 275], [19, 19]],
    [709, 508, 337, -1, [552, 261], [21, 21]],
    [712, 496, 323, -1, [576, 306], [18, 18]],
  ]) {
    for (let time = 0; time <= 4; time += 0.1) {
      const { hand } = cast.pose({
        x,
        y,
        height,
        dir,
        aim,
        arms,
        time,
        reach: 1,
        mood: 1,
      });
      near(length(hand, aim), 0);
    }
  }
});

test("Free arms follow the opposite leg without using tray offsets or folding at the elbow", () => {
  const cast = puppetKit(null, m);
  for (const arms of [
    [12.5, 11.5],
    [20, 19],
    [13, 16],
  ]) {
    for (const dir of [-1, 1]) {
      const input = {
        x: 0,
        y: 100,
        height: 100,
        arms,
        dir,
        step: true,
        profileView: true,
        rest: [
          [11, 10],
          [14, 12],
        ],
        stride: 32,
      };
      for (let travel = 0; travel < 32; travel += 0.25) {
        const { bones } = cast.pose({ ...input, travel });
        for (const { arm } of bones) {
          near(length(arm.base, arm.joint), arms[0]);
          near(length(arm.joint, arm.tip), arms[1]);
          assert(arm.base[1] < arm.joint[1] && arm.joint[1] < arm.tip[1]);
          assert(arm.tip[1] - arm.base[1] > 0.73 * (arms[0] + arms[1]));
        }
      }
      for (const travel of [0, 16]) {
        const { bones } = cast.pose({ ...input, travel });
        for (const { arm, leg } of bones)
          assert(leg.tip[0] * (arm.tip[0] - arm.base[0]) < 0);
      }
    }
  }
});
test("A walking actor can reach a fixed handle while the opposite arm remains free", () => {
  const rig = puppetKit(null, m);
  for (let travel = 0; travel < 32; travel++) {
    const aim = [26, 52];
    const pose = rig.pose({ x: 0, y: 100, step: true, travel, reach: 1, aim });
    near(length(pose.hand, aim), 0);
    assert(pose.bones[0].arm.tip[1] > pose.bones[0].arm.base[1] + 21);
  }
});
test("A rotated prop keeps its grip in either facing and under changing scale", () => {
  for (const angle of [-0.5, 0, 0.9])
    for (const size of [0.54, 1, 1.6]) {
      const hand = [328, 243],
        grip = [18, 7];
      const prop = m.attach(hand, grip, angle, size);
      near(length(prop.at(grip), hand), 0);
      near(length(prop.at([18, 67]), hand), 60 * size);
    }
});
test("Handoffs release from a snapshot, track the receiver and allow interruption", () => {
  const relay = m.transfer();
  const start = [20, 30];
  relay.release(start, 1, 1, 10);
  start[0] = 200;
  assert.deepEqual(relay.sample([80, 30], 1), [20, 30]);
  assert.deepEqual(relay.sample([80, 30], 1.5), [50, 20]);
  relay.release(relay.sample([80, 30], 1.5), 1.5, 0.2);
  assert.deepEqual(relay.sample([5, 2], 1.5), [50, 20]);
  assert.deepEqual(relay.sample([70, 29], 1.7), [70, 29]);
  relay.reset();
  assert.deepEqual(relay.sample([7, 5], 1), [7, 5]);
});
test("Supports stabilize the actual solved feet through direction changes", async () => {
  const { actingKit } =
    await import("../skills/playx-anything/assets/acting.js");
  function run(pinned) {
    const rig = puppetKit(null, m),
      acting = actingKit(m),
      support = pinned ? m.support() : undefined;
    let max = 0,
      steps = 0,
      previous = [];
    for (let k = 0; k < 600; k++) {
      const t = k / 60,
        a = t * 0.54 + 0.47,
        u = (1 - Math.cos(a)) / 2;
      const x = 140 + 124 * u,
        travel =
          124 * (Math.floor(a / Math.PI) + (Math.sin(a) >= 0 ? u : 1 - u));
      const opts = {
        x,
        y: 426,
        dir: Math.sin(a) >= 0 ? 1 : -1,
        height: 93,
        legs: [16, 16],
        time: t,
        step: true,
        travel,
        stride: 29,
        lift: 5,
      };
      const turn = acting.sample(1, opts);
      const pose = rig.pose({ ...opts, turn, dir: turn.bodyDir, support });
      for (let j = 0; j < 2; j++) {
        const stance = m.plant(travel / 0.93, {
          stride: 29,
          lift: 5,
          offset: j / 2,
        }).grounded;
        const wx = x + pose.bones[j].leg.tip[0] * 0.93 * turn.bodyDir;
        if (!stance) previous[j] = undefined;
        else if (previous[j] === undefined) {
          steps++;
          previous[j] = wx;
        } else max = Math.max(max, Math.abs(wx - previous[j]));
      }
    }
    return { steps, max };
  }
  const before = run(false),
    after = run(true);
  assert.equal(after.steps, 18);
  assert(after.max < 1.1 && after.max < before.max * 0.15);
});
test("Looping actors remain inside the stage through seam crossings and direction reversals", () => {
  const point = (t) => m.ovalTrack([480, 264], [306, 55], t);
  for (let k = -360; k <= 360; k++) {
    const a = point(k / 360),
      b = point((k + 1) / 360);
    assert(a.x >= 174 && a.x <= 786 && a.y >= 209 && a.y <= 319);
    near(point(k / 360 + 0.5).x + a.x, 960);
    assert(Math.hypot(a.x - b.x, a.y - b.y) < 5.4);
  }
});
test("A quick second pass starts from the existing letter and settles onto the new hand", () => {
  const relay = m.transfer({ ease: true });
  relay.release([10, 50], 0, 0.32, 48);
  const mid = relay.sample([450, 50], 0.24);
  relay.release(mid, 0.24, 0.32, 48);
  near(length(mid, relay.sample([520, 50], 0.24)), 0);
  near(length([110, 68], relay.sample([110, 68], 0.56)), 0);
  const at = relay.sample([110, 68], 0.5599);
  assert(length(at, [110, 68]) < 0.001);
});
