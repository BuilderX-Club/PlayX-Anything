import { test } from "node:test";
import assert from "node:assert/strict";
import { actingKit } from "../skills/playx-anything/assets/acting.js";
import { motionKit } from "../skills/playx-anything/assets/motion.js";
import { dispatchKit } from "../skills/playx-anything/scripts/dispatch.mjs";
const sampleRun = (fps, options, fn) => {
  const actor = actingKit(motionKit({ seed: 4 }));
  return Array.from({ length: 2 * fps + 1 }, (_, k) =>
    actor.sample("role", { ...options, time: k / fps, ...fn(k / fps) }),
  );
};
const turn = (t) => ({ dir: t > 0 ? -1 : 1 });
test("Gaze, head, shoulders and hips lead in sequence, with a front pose and settling", () => {
  const frames = sampleRun(60, {}, turn);
  const order = ["eyes", "yaw", "torso", "hip"].map((k) =>
    frames.findIndex((s) => s[k] < 0),
  );
  assert(
    order.every((n, j) => n > 0 && (!j || n > order[j - 1])),
    order.join(),
  );
  assert(frames.some((s) => s.front && s.pivot > 0));
  assert(frames.at(-1).hip < -0.999);
  assert(frames.at(-1).pivot < 0.001);
  assert(frames.some((s) => Math.abs(s.tail - s.tip) > 0.12));
});
test("Secondary motion reacts to a stop, has a material response and survives variable frame rates", () => {
  const run = (t) => ({
    x: Math.min(t, 0.5) * 146,
    wind: 0,
    reach: t > 0.4 && t < 0.8 ? 1 : 0,
  });
  const cloth = {
    design: { acting: { swing: 1, stiffness: 10, damping: 0.7 } },
  };
  const a = sampleRun(60, cloth, run),
    b = sampleRun(30, cloth, run);
  assert(a[30].hem < -0.3);
  assert(a.slice(31, 65).some((s) => s.bag > 0.1));
  for (const frame of [12, 20, 28, 45, 60])
    assert(Math.abs(b[frame].hem - a[frame * 2].hem) < 0.12);
  const hard = sampleRun(60, { design: { acting: { swing: 0 } } }, run);
  assert(hard.every((s) => !s.bag && !s.hem && !s.tip && !s.sleeve));
});
test("Independent IDs, interruption, pause and reset preserve a bounded response", () => {
  const dyn = actingKit(motionKit());
  for (let i = 0; i < 180; i++) {
    const frame = {
      time: i / 60,
      dir: i % 18 < 9 ? 1 : -1,
      talk: i % 2,
      mood: Math.sin(i),
    };
    const s = dyn.sample("a", frame);
    assert(!Object.values(s).some(Number.isNaN));
    assert.deepEqual(dyn.sample("a", frame), s);
    assert.equal(dyn.sample("b", { time: frame.time, dir: 1 }).yaw, 1);
    assert(Math.abs(s.yaw) <= 1 && Math.abs(s.hip) <= 1);
  }
  dyn.reset("a");
  assert.equal(dyn.sample("a", { time: 3, dir: -1 }).yaw, -1);
  const low = actingKit(motionKit({ reduced: true }));
  const frame = low.sample("role", { dir: -1, talk: 1, mood: 1, wind: 20 });
  assert.equal(frame.yaw, -1);
  assert.equal(frame.tip, 0);
  assert.equal(frame.blink, 0);
  assert(frame.jaw > 0);
});
test("A new observer can direct gaze independently of an anchored tool", () => {
  const frames = sampleRun(60, { reach: 1, dir: 1 }, (t) => ({
    headFacing: t > 0.4 ? 0 : 1,
    mood: t > 0.4 ? -1 : 0,
    talk: t > 0.4 ? 0.8 : 0,
  }));
  assert(frames.at(-1).front);
  assert.equal(frames.at(-1).torso, 1);
  assert(frames.at(-1).jaw > 0.45 && frames.at(-1).excitement < -0.4);
});
test("Every starter includes only its own front view, plus calibrated style behavior", () => {
  const kit = dispatchKit();
  assert.equal(Object.keys(kit.fronts).length, 20);
  for (const { id, figure } of kit.cards) {
    const { fronts } = dispatchKit(new Set([id]));
    assert.deepEqual(Object.keys(fronts), [figure.portrait]);
    assert.notEqual(fronts[figure.portrait], kit.portraits[figure.portrait]);
    const sequence = sampleRun(60, { design: figure }, turn);
    assert(
      sequence.some((p) => p.front),
      id,
    );
    assert(
      sequence.every((p) => Number.isFinite(p.tip)),
      id,
    );
  }
});
