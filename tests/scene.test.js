// Scene checks without a browser: what a plan may say, what counts as a bad picture,
// and where showSights says a landmark is. tests/workflow-browser.js walks for real.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { buildSync } from "esbuild";
import * as THREE from "three";
import { framing, views } from "../dist/scene.js";
import { gaps, turned } from "../dist/verify.js";
import { modules, shared } from "../src/phaser.js";
import { reviewPlan } from "../src/offline.js";
import { captureCuts, edits } from "../src/trailer.js";
import { moments } from "../src/promo.js";
import {
  pictures,
  played,
  releaseEvidence,
} from "../skills/playx-anything/scripts/evidence.mjs";

const say = (text, proves) => ({
  expect: { selector: "#state", text, ...(proves ? { proves } : {}) },
});
const base = { size: [390, 844], mobile: true, fixedClock: true };
const visit = [
  { view: { name: "gate", shows: ["arch", "moon"] } },
  { walk: { to: "arch" } },
  say("near"),
  { touch: [195, 400] },
  { film: { name: "bloom", ticks: 300, shots: 3 } },
  say("open", "success"),
];

test("A plan may name views, walks and films, and says what is wrong with one", () => {
  reviewPlan({ ...base, steps: visit });
  const bad = (step, reason, more = {}) =>
    assert.throws(
      () => reviewPlan({ ...base, ...more, steps: [...visit, step] }),
      reason,
    );
  bad({ view: { name: "two", shows: [] } }, /view\.shows/);
  bad({ view: { name: "../up", shows: ["arch"] } }, /view\.name/);
  bad({ view: { name: "two", shows: ["arch"], leest: 1 } }, /leest/);
  bad({ walk: { to: "arch", within: 0 } }, /walk\.within/);
  bad({ film: { name: "two", ticks: 100, shots: 3 } }, /divides by shots/);
  bad({ view: { name: "bloom-2", shows: ["arch"] } }, /called bloom-2/);
  bad({ capture: "gate" }, /called gate/);
  assert.throws(
    () => reviewPlan({ ...base, steps: [{ capture: "gate" }, ...visit] }),
    /called gate/,
  );
  bad(say("open"), /walk requires "fixedClock":true/, { fixedClock: false });
  // One finger cannot hold a button and walk.
  assert.throws(
    () =>
      reviewPlan({
        ...base,
        steps: [{ touchDown: [9, 9] }, { walk: { to: "arch" } }, { touchUp: true }, say("1")],
      }),
    /Finish touch/,
  );
});
test("Views and films are pictures for the promo, the clip and the release record", () => {
  assert.deepEqual(visit.flatMap(pictures), ["gate", "bloom-1", "bloom-2", "bloom-3"]);
  assert.equal(visit.reduce((n, s) => n + played(s), 0), 300);
  const promo = { title: "Gate", hook: "h", controls: "c", hero: "bloom-2", shots: ["gate", "bloom-2"] };
  reviewPlan({ ...base, steps: visit, promo });
  assert.throws(() => reviewPlan({ ...base, steps: visit, promo: { ...promo, hero: "bloom-4", shots: ["bloom-4"] } }), /capture/);
  assert.deepEqual(captureCuts(visit, ["bloom-3"]), [
    { from: 120, to: 300, step: 5, moment: "bloom-3" },
  ]);
  assert.equal(edits(visit).at(-1).to, 300);
  assert(moments(visit).size);
  // The replay counted the walk. Every picture knows the tick it was taken on.
  const image = Buffer.from("png");
  const { captures } = releaseEvidence(
    { id: "gate", variant: "main" },
    { ...base, steps: visit },
    {
      report: { scene: { walks: { 2: { to: "arch", ticks: 430 } } } },
      source: Buffer.from("zip"),
      screenshots: Object.fromEntries(visit.flatMap(pictures).map((k) => [k + ".png", image])),
    },
  );
  assert.deepEqual(
    Object.entries(captures).map(([k, c]) => [k, c.tick]),
    [["gate.png", 0], ["bloom-1.png", 530], ["bloom-2.png", 630], ["bloom-3.png", 730]],
  );
});
test("A place needs a view, and plays again on the other screen", () => {
  const plan = { ...base, steps: [{ touch: [9, 9] }, say("1", "success"), say("2", "contrast"), say("0", "reset")] };
  assert.deepEqual(gaps(plan), []);
  assert.deepEqual(gaps(plan, true), ["view"]);
  assert.deepEqual(gaps({ ...plan, without: { view: "One dark room" } }, true), []);
  assert.deepEqual(gaps({ ...plan, steps: [...plan.steps, visit[0]] }, true), []);
  // A walk is made with a finger on a phone and with keys elsewhere.
  const walked = { ...base, steps: [visit[1], ...plan.steps.slice(1)] };
  assert.deepEqual(gaps(walked), []);
  assert.deepEqual(gaps({ ...walked, mobile: false }), ["touch"]);
  const other = turned(
    { ...base, promo: { lang: "zh", title: "Gate" }, steps: [...visit, { resize: [844, 390] }] },
    views[1],
  );
  assert.deepEqual(other.size, [844, 390]);
  assert.deepEqual(other.promo, { lang: "zh" });
  assert.deepEqual(other.steps, [...visit, { tick: 2 }]);
});
test("A picture is at fault when its subject is cut off, tiny, hidden or covered", () => {
  const phone = views[0];
  const see = (box, more = {}, covered = 0) =>
    framing("moon", { box, turn: 0, metres: 9, ...more }, phone, covered).faults;
  assert.deepEqual(see([0.3, 0.2, 0.7, 0.4]), []);
  assert.deepEqual(see([0.75, 0.2, 1.15, 0.4]), []);
  assert.deepEqual(see([0.8, 0.2, 1.3, 0.4]), [
    "only 40% of moon is in the picture, 117px past the right",
  ]);
  assert.match(see([1.2, 0.2, 1.6, 0.4])[0], /only 0%/);
  assert.match(see([-900, 0.2, 0.2, 0.4])[0], /far past the left/);
  assert.deepEqual(see(undefined), ["moon is behind the camera"]);
  assert.match(see([0.5, 0.5, 0.53, 0.52])[0], /12×17px, too small/);
  assert.match(see([0.3, 0.2, 0.7, 0.4], { clear: 2 / 9 })[0], /ground hides 78%/);
  assert.match(see([0.3, 0.2, 0.7, 0.4], {}, 0.7)[0], /buttons cover 70%/);
  // A landmark that surrounds the camera fills the picture. That is no fault.
  const huge = framing("hall", { box: [-9, -9, 9, 9], turn: 0, metres: 0 }, phone, 0);
  assert.deepEqual(huge, { faults: [], seen: "larger than the picture, 100% inside" });
});
test("The 3D guide names every shared call as it is, and its plan steps are valid", () => {
  const guide = fs.readFileSync("skills/playx-anything/references/three.md", "utf8");
  for (const name of ["walk", "vista"]) {
    const source = fs.readFileSync(`runtime/${name}.ts`, "utf8");
    const calls = [...source.matchAll(/^export (?:const|function|class) (\w+)/gm)].map((m) => m[1]);
    const table = guide.split(`|playx/${name}|`)[1].split("\n\n")[0];
    for (const call of calls) assert.match(table, new RegExp("\\b" + call + "\\b"), call);
    // A name in the first column exists, with at most the arguments it takes.
    for (const [, row] of table.matchAll(/^\|(`[^|]+)\|/gm))
      for (const [, call, args = ""] of row.matchAll(/`(\w+)(?:\((.*?)\))?`/g)) {
        assert(calls.includes(call) || source.includes(`export type ${call} `), call);
        for (const key of args.match(/\{(.*)\}/)?.[1].split(",") ?? [])
          assert.match(source, new RegExp(`\\b${key}\\??:`), call + "." + key);
      }
  }
  for (const word of ["steer", "advance", "fit", "paint", "follow", "sync", "waveAge", "waveEdge"])
    assert(guide.includes(word), word);
  const steps = [...guide.matchAll(/^ {4}(\{".*\})$/gm)].map((m) => JSON.parse(m[1]));
  assert.deepEqual(steps.map((s) => Object.keys(s)[0]), ["view", "walk", "expect", "film"]);
  reviewPlan({ ...base, steps });
  for (const [, id] of guide.matchAll(/--template (\S+)/g))
    assert(fs.existsSync(`examples/${id}/game.ts`), id);
});
test("A handoff carries the rules of the engine a game really uses", () => {
  const api = (id) =>
    spawnSync(
      process.execPath,
      ["skills/playx-anything/scripts/session.mjs", "handoff", `examples/${id}/game.ts`, "--brief", "--goal", "x"],
      { encoding: "utf8" },
    ).stdout.match(/^API: (.*)$/m)[1];
  // Moonbloom's entry imports three only through its view.
  for (const id of ["moonbloom", "blank-3d"]) assert.match(api(id), /<canvas>/, id);
  for (const id of ["blank", "pond-lights"]) assert.match(api(id), /Phaser/, id);
});
test("showSights says where a landmark is, on the picture and on the ground", async () => {
  const { text } = buildSync({
    entryPoints: ["runtime/vista.ts"],
    bundle: true,
    write: false,
    format: "esm",
    alias: Object.fromEntries(Object.entries(modules).map(([k, f]) => [k, shared + f])),
  }).outputFiles[0];
  const { showSights } = await import(
    "data:text/javascript;base64," + Buffer.from(text).toString("base64")
  );
  const canvas = {},
    walker = { x: 0, z: 0 };
  const camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 100);
  camera.rotation.order = "YXZ";
  camera.position.y = 1.6;
  const cube = (x, z, y = 1.6) =>
    new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z), new THREE.Vector3(2, 2, 2));
  let hill = -1;
  showSights(
    canvas,
    camera,
    walker,
    { ahead: cube(0, -10), right: cube(10, 0), behind: cube(0, 10), around: () => cube(walker.x, walker.z) },
    (x, z) => (z < -3 && z > -5 ? hill : 0),
  );
  const near = (a, b) => assert(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
  let { ahead, right, behind, around } = canvas.sights();
  // Nine metres to the front face, which is two metres wide.
  const half = 1 / 9 / Math.tan(Math.PI / 6);
  near(ahead.box[0], 0.5 - half);
  near(ahead.box[2], 0.5 + half);
  near(ahead.box[1], 0.5 - half / 2);
  near(ahead.metres, 9);
  near(ahead.turn, 0);
  near(right.turn, 90);
  near(Math.abs(behind.turn), 180);
  assert.equal(behind.box, undefined);
  assert.equal(around.metres, 0);
  assert(around.box[0] < 0 && around.box[2] > 1 && around.box.every(Number.isFinite));
  assert.equal(ahead.clear, 1);
  hill = 9;
  assert.equal(canvas.sights().ahead.clear, 0);
  // It answers for this moment, and nothing can be moved through it.
  camera.rotation.y = -Math.PI / 2;
  near(canvas.sights().right.turn, 0);
  near(canvas.sights().ahead.turn, -90);
  canvas.sights().ahead.metres = 0;
  near(canvas.sights().ahead.metres, 9);
});
