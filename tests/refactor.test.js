import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { unzipSync } from "fflate";
import * as fc from "fast-check";
import { compileGame, createProject, sourceArchive } from "../dist/author.js";
import { reviewPlan } from "../src/offline.js";
import { validatePromo, validateGestures } from "../src/plan.js";
import { heroFor } from "../src/promo.js";
import { releaseProject, writePost } from "../src/cloudflare.js";
import { inspect, bytes } from "../src/core.js";
import { replaceOnce } from "../scripts/three-offline.mjs";
import { catalog } from "../examples/catalog.js";
import {
  gaitFrame,
  eventsCrossed,
  HitStopClock,
} from "../runtime/forge-runtime.mjs";

function temp(t) {
  fs.mkdirSync("out", { recursive: true });
  const dir = fs.mkdtempSync(path.resolve("out/test-project-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("TS build enforces the real host boundary and ships only editable inputs", async (t) => {
  const base = temp(t),
    dir = path.join(base, "creative work"),
    file = path.join(dir, "game.ts");
  createProject(dir, true);
  assert.throws(() => createProject(dir), /EEXIST/);
  const old = fs.readFileSync(file, "utf8");
  fs.writeFileSync(file, "export function createGame(){return {status:()=>1}}");
  await assert.rejects(compileGame(file), /Factory|reset/);
  fs.writeFileSync(file, old);
  const result = await compileGame(file);
  const plan = JSON.parse(fs.readFileSync(path.join(dir, "offline.json")));
  reviewPlan(plan);
  fs.writeFileSync(path.join(dir, "private.txt"), "not part of the game");
  const list = unzipSync(sourceArchive(result, plan));
  assert(list["assets/boat.svg"]);
  assert(!list["private.txt"]);
  assert(result.html.includes("data:image/svg+xml"));
  assert(!result.html.includes(dir));
  fs.writeFileSync(path.join(base, "external.ts"), "export const test=5");
  fs.writeFileSync(file, 'import "../external";\n' + old);
  const outside = await compileGame(file);
  assert.throws(() => sourceArchive(outside, plan), /local source/);
});
test("Held touch actions require matching termination and cannot overlap", async () => {
  const down = { touchDown: "#fire" },
    move = { touchMove: [12, 15] },
    up = { touchUp: true },
    cancel = { touchCancel: true };
  for (const steps of [
    [down],
    [up],
    [move],
    [down, down, up],
    [down, { tap: "canvas" }, up],
    [down, { touchUp: 2 }],
    [{ touchDown: [] }, up],
    [down, up, cancel],
  ])
    assert.throws(() => validateGestures(steps, true));
  assert.throws(() => validateGestures([down, cancel], false));
  await fc.assert(
    fc.property(
      fc.array(fc.tuple(fc.boolean(), fc.integer({ min: 0, max: 5 })), {
        maxLength: 10,
      }),
      (items) => {
        const plan = items.flatMap(([aborted, n]) => [
          down,
          ...Array(n).fill(move),
          aborted ? cancel : up,
        ]);
        validateGestures(plan, true);
        if (plan.length)
          assert.throws(() => validateGestures(plan.slice(0, -1), true));
      },
    ),
    { seed: 41, numRuns: 100 },
  );
});
test("Choose gameplay over overlays and reject invalid or ambiguous hero references", () => {
  const steps = [
    { capture: "cover" },
    { key: "Space" },
    { capture: "strike" },
    { capture: "win" },
  ];
  assert.equal(heroFor(["cover", "strike", "win"], { steps }), "strike");
  assert.equal(
    heroFor(["cover", "win"], { steps, promo: { hero: "win" } }),
    "win",
  );
  for (const promo of [
    { hero: "absent" },
    { hero: "strike", shots: ["win"] },
    { shots: ["strike", "strike"] },
    { hero: 1 },
    { hero: "win", url: "example" },
  ])
    assert(!validatePromo({ steps, promo }));
  assert(
    !validatePromo({
      steps: [...steps, { capture: "win" }],
      promo: { hero: "win" },
    }),
  );
  for (const row of catalog.filter((g) => g.kind === "game"))
    reviewPlan(JSON.parse(fs.readFileSync(row.plan)));
});
test("Cloudflare receipt belongs to a stable author root across releases and working directories", (t) => {
  const base = temp(t);
  for (const root of ["out", "releases"]) {
    for (const v of ["v1", "v2"]) {
      const dir = path.join(base, root, v);
      fs.mkdirSync(dir, { recursive: true });
      assert.equal(releaseProject(dir), base);
      const mod = new URL("../src/cloudflare.js", import.meta.url).href;
      const run = (cwd) =>
        execFileSync(
          process.execPath,
          [
            "--input-type=module",
            "-e",
            "import {releaseProject} from " +
              JSON.stringify(mod) +
              ";console.log(releaseProject(process.argv[1]))",
            dir,
          ],
          { cwd, encoding: "utf8" },
        ).trim();
      assert.equal(run(dir), run(base));
    }
  }
  assert.equal(releaseProject(base, base), base);
});
test("Post publication never rewrites local copy or unrelated versions", (t) => {
  const dir = temp(t),
    promo = path.join(dir, "promo");
  fs.mkdirSync(promo);
  fs.writeFileSync(path.join(promo, "post.txt"), "Play now");
  fs.writeFileSync(
    path.join(promo, "manifest.json"),
    JSON.stringify({ sha256: "v1" }),
  );
  assert.throws(
    () => writePost(dir, "demo", "https://demo.example", "v2"),
    /mismatch/,
  );
  const final = writePost(dir, "demo", "https://demo.example", "v1");
  assert(fs.readFileSync(final, "utf8").includes("https://demo.example"));
  fs.writeFileSync(final, "owner copy");
  writePost(dir, "demo", "https://demo.example", "v1");
  assert.equal(fs.readFileSync(final, "utf8"), "owner copy");
  assert.equal(
    fs.readFileSync(path.join(promo, "post.txt"), "utf8"),
    "Play now",
  );
});
test("Loader patch must match once and private references block player packaging", () => {
  assert.throws(() => replaceOnce("aa", "a", "x"));
  assert.throws(() => replaceOnce("b", "a", "x"));
  assert.equal(replaceOnce("cb", "b", "d"), "cd");
  for (const v of [
    "file:///private/source.webp",
    "/Users/example/Desktop/x",
    "C:\\Users\\test\\games",
    ".playx/session.json",
    "window.__canopyLockDebug={}",
  ]) {
    assert(
      inspect([
        ["index.html", bytes("<canvas></canvas>" + v)],
      ]).report.issues.some((i) => i.code === "private"),
    );
  }
});
test("Forge gait follows distance and a frame edge triggers one stamp despite hit-stop", () => {
  assert.equal(gaitFrame(24, 48, 8).frame, 4);
  const event = {
    duration_ms: [70, 150],
    loop: false,
    events_ms: [{ name: "seal", at_ms: 70 }],
  };
  const ticks = new HitStopClock();
  ticks.hitStop(2);
  assert.deepEqual(
    [ticks.tick(), ticks.tick(), ticks.tick()],
    [false, false, true],
  );
  assert.equal(
    eventsCrossed(event, 0, 70).length + eventsCrossed(event, 70, 190).length,
    1,
  );
});

test("Handoff follows a moved project, never writes a private journal", (t) => {
  const work = temp(t);
  createProject(path.join(work, "game"));
  const cli = path.resolve("skills/playx-anything/scripts/session.mjs");
  execFileSync(
    process.execPath,
    [cli, "init", "project", "Deliver one letter"],
    { cwd: path.join(work, "game") },
  );
  fs.renameSync(path.join(work, "game"), path.join(work, "moved"));
  const data = JSON.parse(
    execFileSync(process.execPath, [cli, "handoff", "moved/game.ts"], {
      cwd: work,
    }),
  );
  assert.equal(data.stage, "idea");
  assert.equal(data.plan, path.join("moved", "offline.json"));
  assert.ok(data.entryHash);
  assert(!fs.existsSync(path.join(work, ".playx")));
});

test("The default project is a blank scene that rebuilds after moving", async (t) => {
  const root = temp(t),
    first = path.join(root, "first"),
    moved = path.join(root, "elsewhere", "moved");
  createProject(first);
  assert.deepEqual(fs.readdirSync(first).sort(), [
    "assets.d.ts",
    "game.ts",
    "offline.json",
    "shell.html",
    "tsconfig.json",
    "types",
  ]);
  const entry = path.join(first, "game.ts");
  const game = await compileGame(entry);
  assert.equal(game.scene, true);
  // Nothing from an example game reaches a new author, in source or in the player.
  const authored = ["game.ts", "shell.html", "offline.json"]
    .map((f) => fs.readFileSync(path.join(first, f), "utf8"))
    .join("\n");
  assert.doesNotMatch(
    authored,
    /cloud|post|courier|pond|邮差|苔灯|信|Route|playx\//i,
  );
  assert.match(game.html, /Phaser Studio Inc/);
  assert.doesNotMatch(game.html, /0x0funky|GameFactory-3A/);
  assert(inspect([["index.html", bytes(game.html)]]).archive);
  reviewPlan(JSON.parse(fs.readFileSync(path.join(first, "offline.json"))));
  // At zoom 1 Phaser's resize leaves the canvas at its old page size until setZoom.
  assert.match(authored, /scale\.resize\([^)]*\)\.setZoom\(1 \/ density\)/);
  // The entry alone is enough to change the game.
  fs.writeFileSync(
    entry,
    fs
      .readFileSync(entry, "utf8")
      .replace('"Untitled"', '"Nine Lamps"')
      .replace("this.count += 1", "this.count += 3"),
  );
  const edited = await compileGame(entry);
  assert.match(edited.html, /Nine Lamps/);
  assert.notEqual(edited.html, game.html);
  fs.mkdirSync(path.dirname(moved));
  fs.renameSync(first, moved);
  const rebuilt = await compileGame(path.join(moved, "game.ts"));
  assert(rebuilt.html === edited.html);
});

test("The Cloud Post template is offline Phaser and its editable snapshot reproduces the player", async (t) => {
  const root = temp(t),
    project = path.join(root, "post");
  createProject(project, false, "cloud-post");
  const game = await compileGame(path.join(project, "game.ts"));
  assert.equal(game.scene, true);
  const result = inspect([["index.html", bytes(game.html)]]);
  assert(result.archive, JSON.stringify(result.report.issues));
  assert.match(game.html, /Phaser Studio Inc/);
  assert.match(game.html, /0x0funky/);
  assert.match(game.html, /GameFactory-3A/);
  const plan = JSON.parse(fs.readFileSync(path.join(project, "offline.json")));
  reviewPlan(plan);
  const data = unzipSync(sourceArchive(game, plan));
  const clone = path.join(root, "reopened");
  for (const [file, buf] of Object.entries(data)) {
    fs.mkdirSync(path.dirname(path.join(clone, file)), { recursive: true });
    fs.writeFileSync(path.join(clone, file), buf);
  }
  const reopened = await compileGame(path.join(clone, "game.ts"));
  assert.equal(reopened.html.length, game.html.length);
  assert(reopened.html === game.html);
  for (const expr of [
    'new Worker("other.js")',
    'location="https://example.invalid"',
    "new XMLHttpRequest()",
    'window.open("/")',
    'fetch("/external")',
  ]) {
    const altered = game.html + "<script>" + expr + "</script>";
    assert(!inspect([["index.html", bytes(altered)]]).archive, expr);
  }
});

test("Nested scenes are portable and do not pull the courier or local notes into the archive", async (t) => {
  const dir = temp(t),
    pond = path.join(dir, "pond");
  assert.throws(
    () => createProject(path.join(dir, "bad"), false, "../other"),
    /Unknown game starter/,
  );
  assert(!fs.existsSync(path.join(dir, "bad")));
  createProject(pond, false, "pond-lights");
  fs.writeFileSync(
    path.join(pond, "memo.ts"),
    'throw Error("not a game dependency")',
  );
  const play = await compileGame(path.join(pond, "game.ts"));
  assert(play.scene);
  const plan = JSON.parse(fs.readFileSync(path.join(pond, "offline.json")));
  const snapshot = unzipSync(sourceArchive(play, plan));
  for (const n of [
    "scene.ts",
    "paint.ts",
    "rules.ts",
    "vendor/playx/forge-runtime.mjs",
    "vendor/playx/forge-runtime.d.mts",
    "vendor/playx/effects.ts",
    "vendor/playx/NOTICE-GameFactory-3A.md",
    "vendor/playx/LICENSE-Forge.txt",
  ])
    assert(snapshot[n], n);
  for (const n of ["feel.ts", "memo.ts", "route.ts", "control.ts"])
    assert(!snapshot[n]);
  const clone = path.join(dir, "reopened");
  for (const [name, body] of Object.entries(snapshot)) {
    const dst = path.join(clone, name);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, body);
  }
  const rebuilt = await compileGame(path.join(clone, "game.ts"));
  assert(play.html === rebuilt.html);
  assert.throws(
    () => reviewPlan({ ...plan, reducedMotion: "no" }),
    /reducedMotion/,
  );
});
