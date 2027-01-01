// Makes breakdown films of two unrelated games in moved copies: a flat board with rules,
// and one solid thing in space. Then asks for films that would show nothing true.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";

fs.mkdirSync("out", { recursive: true });
const root = fs.mkdtempSync(path.resolve("out", "breakdown-"));
const copy = (id) => {
  const dir = path.join(root, id);
  fs.cpSync("dist/phaser/starters/" + id, dir, { recursive: true });
  return dir;
};
const run = (dir, args, env) =>
  spawnSync(process.execPath, [path.resolve("cli.js"), "breakdown", ...args], {
    cwd: dir,
    encoding: "utf8",
    timeout: 400000,
    env: { ...process.env, ...env },
  });
const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const write = (dir, list) =>
  fs.writeFileSync(path.join(dir, "breakdown.json"), JSON.stringify(list));
const passes = (result) =>
  assert.equal(result.status, 0, result.stderr + result.stdout);
const stops = (dir, list, reason) => {
  write(dir, list);
  const result = run(dir, ["game.ts", "never", "--quick"]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, reason);
  assert(!fs.existsSync(path.join(dir, "never")));
  assert(!fs.readdirSync(dir).some((f) => f.startsWith(".playx-check-")));
};

try {
  // The whole film of the pond, in one language and at three seconds a shot.
  const pond = copy("pond-lights");
  for (const f of ["breakdown.ts", "breakdown.json"])
    fs.copyFileSync("examples/pond-lights/" + f, path.join(pond, f));
  const list = json(path.join(pond, "breakdown.json"));
  const [reach, lotus, reveal] = list.shots;
  write(pond, {
    shots: [
      { ...reach, seconds: 3 },
      { ...lotus, seconds: 3 },
      { ...reveal, reveal: { from: "leap", to: "light" } },
    ],
  });
  passes(run(pond, ["game.ts", "film"], { PLAYX_PLAYER_LANG: "en" }));
  assert.deepEqual(fs.readdirSync(path.join(pond, "film")).sort(), [
    "breakdown-en.mp4",
    "manifest.json",
    "sheet.png",
  ]);
  const made = json(path.join(pond, "film/manifest.json"));
  assert.deepEqual(
    made.shots.slice(0, 2).map((s) => s.source),
    ["rules.ts:52", "paint.ts:265"],
  );
  assert.equal(made.shots[0].builds, 3);
  assert(made.shots[1].builds > 20);
  const seconds = made.shots.reduce((n, s) => n + s.seconds, 0);
  const probe = JSON.parse(
    execFileSync(
      "ffprobe",
      ["-v", "error", "-show_streams", "-of", "json", "film/breakdown-en.mp4"],
      { cwd: pond, encoding: "utf8" },
    ),
  ).streams;
  assert.equal(probe.length, 1, "The film is silent");
  assert.deepEqual([probe[0].width, probe[0].height], [1080, 1920]);
  assert.equal(probe[0].r_frame_rate, "30/1");
  assert(Math.abs(Number(probe[0].nb_frames) - seconds * 30) < 4);
  // The film names the very player it was made from.
  passes(
    spawnSync(
      process.execPath,
      [path.resolve("cli.js"), "build", "game.ts", "index.html"],
      { cwd: pond, encoding: "utf8" },
    ),
  );
  passes(
    spawnSync(
      process.execPath,
      [path.resolve("cli.js"), "pack", "index.html", "sealed"],
      { cwd: pond, encoding: "utf8" },
    ),
  );
  const zip = fs.readFileSync(path.join(pond, "sealed/game.zip"));
  assert.equal(made.sha256, createHash("sha256").update(zip).digest("hex"));

  // The unfinished lotus never reads the other number, so moving that one is a lie.
  stops(
    pond,
    { shots: [{ ...lotus, number: { text: "1", from: 1, to: 2 } }] },
    /shot 1: moving 1 from 1 to 2 changes nothing you can see in part lotus/,
  );
  stops(
    pond,
    { shots: [{ ...lotus, mark: { kind: "slider", at: "petal" } }] },
    /marks has no "petal"\. It has reach, lotus/,
  );
  stops(
    pond,
    { shots: [{ ...lotus, mark: { kind: "plane", at: "lotus" } }] },
    /A plane needs 3 places or more\. marks\.lotus gave 1/,
  );
  stops(
    pond,
    { shots: [{ ...lotus, part: "frog" }] },
    /frog[\s\S]*reach, lotus/,
  );

  // One solid thing, in the wide shape, with the marks the pond does not use.
  const yard = copy("blank-3d");
  fs.writeFileSync(
    path.join(yard, "tower.ts"),
    `import * as THREE from "three";
export const high = 1.5;
export const tower = () =>
  new THREE.Mesh(new THREE.BoxGeometry(1, high, 1), new THREE.MeshLambertMaterial({ color: "#d98a4b" }));
`,
  );
  fs.writeFileSync(
    path.join(yard, "breakdown.ts"),
    `import * as THREE from "three";
import type { Parts } from "playx/breakdown";
import { turntable } from "playx/breakdown/three";
import { high, tower } from "./tower";
export const parts: Parts = {
  tower(stage) {
    const room = turntable(stage, new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 3, 1)));
    const it = tower();
    it.position.y = high / 2;
    it.castShadow = true;
    room.scene.add(it);
    const top = (x: number, z: number) => room.spot(x / 2, high, z / 2);
    return room.part({
      up: () => [room.spot(0, 0, 0), room.spot(0, high, 0)],
      roof: () => [top(-1, -1), top(1, -1), top(1, 1), top(-1, 1)],
      edge: () => [room.spot(0.5, 0, 0.5), top(1, 1)],
    });
  },
};
`,
  );
  const tower = (kind, at) => ({
    part: "tower",
    file: "tower.ts",
    code: ["export const high = 1.5;"],
    number: { text: "1.5", from: 0.4, to: 2.6 },
    mark: { kind, at },
    caption: { en: "How high it stands" },
  });
  write(yard, {
    size: "wide",
    shots: [
      tower("arrow", "up"),
      tower("plane", "roof"),
      tower("curve", "edge"),
    ],
  });
  passes(run(yard, ["game.ts", "look", "--quick"]));
  const look = json(path.join(yard, "look/manifest.json"));
  assert.deepEqual(look.size, [1920, 1080]);
  assert.equal(look.films, "skipped");
  for (const shot of look.shots)
    assert(shot.change > 0.01, JSON.stringify(shot));
  const stills = fs
    .readdirSync(path.join(yard, "look"))
    .filter((f) => f.endsWith(".jpg"));
  assert.equal(stills.length, 9);
  assert(stills.every((f) => f.startsWith("en-")));
  assert(
    PNG.sync.read(fs.readFileSync(path.join(yard, "look/sheet.png"))).width >
      900,
  );
  console.log("Breakdown films", {
    pond: made.shots.map((s) => s.change ?? s.seconds),
    tower: look.shots.map((s) => s.change),
  });
  if (!process.env.PLAYX_KEEP) fs.rmSync(root, { recursive: true });
} catch (e) {
  console.error("Kept for a look:", root);
  throw e;
}
