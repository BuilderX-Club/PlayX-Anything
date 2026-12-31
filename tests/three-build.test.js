import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { unzipSync } from "fflate";
import {
  auditPhaser,
  compileGame,
  createProject,
  sourceArchive,
} from "../dist/author.js";
import { addons, three } from "../src/three.js";
import { bytes, inspect } from "../src/core.js";

const temp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playx-three-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const project = (t, code) => {
  const dir = path.join(temp(t), "place");
  createProject(dir, false, "blank-3d");
  if (code) fs.writeFileSync(path.join(dir, "game.ts"), code);
  return path.join(dir, "game.ts");
};
const page = (html) => inspect([["index.html", bytes(html)]]);
const license = fs.readFileSync("examples/jialing/THREE-LICENSE.txt", "utf8");

test("A Three.js entry builds offline and rebuilds from its moved source", async (t) => {
  const entry = project(t);
  assert.deepEqual(fs.readdirSync(path.join(path.dirname(entry), "types")), [
    "three.d.ts",
  ]);
  const game = await compileGame(entry);
  assert.equal(game.engine, "three");
  assert(page(game.html).archive);
  assert(game.html.includes(license.trim()));
  assert.doesNotMatch(game.html, /Phaser Studio Inc/);
  const files = unzipSync(sourceArchive(game, { steps: [] }));
  assert.deepEqual(Object.keys(files).sort(), [
    "BUILD.txt",
    "assets.d.ts",
    "game.ts",
    "offline.json",
    "shell.html",
    "tsconfig.json",
    "types/three.d.ts",
  ]);
  const moved = path.join(temp(t), "moved");
  for (const [name, data] of Object.entries(files)) {
    const file = path.join(moved, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  }
  const again = await compileGame(path.join(moved, "game.ts"));
  assert.equal(again.html, game.html);
});

test("An imported model reaches the player and the source archive", async (t) => {
  const entry = project(
    t,
    fs.readFileSync("tests/fixtures/lantern.ts", "utf8"),
  );
  const model = fs.readFileSync("examples/tide-lantern.glb");
  fs.writeFileSync(path.join(path.dirname(entry), "lantern.glb"), model);
  const game = await compileGame(entry);
  assert(page(game.html).archive);
  assert(game.html.includes(model.toString("base64").replace(/=+$/, "")));
  const files = unzipSync(sourceArchive(game, { steps: [] }));
  assert(Buffer.from(files["lantern.glb"]).equals(model));
});

test("A finished Three.js place builds through the same command", async (t) => {
  // Apricot Vale has its own build script, which injects its art as two globals.
  const root = temp(t),
    from = "examples/canopy-lock/",
    vale = path.join(root, from, "valley");
  for (const part of ["pose.ts", "ruby.ts", "loop/Ruby.glb", "valley"])
    fs.cpSync(from + part, path.join(root, from, part), { recursive: true });
  fs.cpSync("runtime", path.join(root, "runtime"), { recursive: true });
  const land = path.join(vale, "land.ts"),
    code = fs.readFileSync(land, "utf8"),
    newer = "this.route.at(-1)!";
  assert.equal(code.split(newer).length, 2);
  // Games target ES2021. The place's own configuration allows ES2022.
  fs.writeFileSync(
    land,
    code.replace(newer, "this.route[this.route.length - 1]"),
  );
  const names = fs
    .readdirSync(path.join(vale, "tex"))
    .map((f) => path.basename(f, ".webp"));
  fs.writeFileSync(
    path.join(vale, "art.ts"),
    [
      'import ruby from "../loop/Ruby.glb";',
      ...names.map((n) => `import ${n} from "./tex/${n}.webp";`),
      'let text = "";',
      "for (const byte of ruby) text += String.fromCharCode(byte);",
      `Object.assign(globalThis, { baked: btoa(text), textures: { ${names} } });`,
    ].join("\n"),
  );
  const entry = path.join(vale, "game.ts");
  fs.writeFileSync(entry, 'import "./art";\nimport "./main";\n');
  const { report, archive } = page((await compileGame(entry)).html);
  assert(archive, JSON.stringify(report.issues));
  const shipped = fs.statSync(from + "index.html").size;
  assert(Math.abs(report.size / shipped - 1) < 0.02, String(report.size));
});

test("Mistakes in a Three.js entry name the fix", async (t) => {
  const fails = (code, message) =>
    assert.rejects(compileGame(project(t, code)), message);
  await fails(
    'import { Water } from "three/addons/objects/Water.js";\nnew Water();',
    /no three\/addons\/objects\/Water\.js\. It has three and .*GLTFLoader/,
  );
  await fails('import * as T from "three/webgpu";\nT;', /no three\/webgpu/);
  await fails(
    'import * as T from "three";\nimport P from "phaser";\nnew T.Scene();\nnew P.Game({});',
    /Use Phaser or Three\.js in one game/,
  );
  // The joined declarations are strict types, not any.
  await fails(
    'import * as T from "three";\nnew T.Scene().add(5);',
    /not assignable to parameter of type 'Object3D/,
  );
  await fails(
    'import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";\nnew GLTFLoader().parseAsync(3, "");',
    /not assignable to parameter of type 'string \| ArrayBuffer'/,
  );
  assert.throws(() => auditPhaser(project(t)), /Phaser scene entry/);
  const online = await compileGame(
    project(t, 'import * as T from "three";\nnew T.Scene();\nfetch("a");'),
  );
  assert.match(page(online.html).report.issues[0].detail, /uses fetch/);
});

test("The pinned Three.js needs no package at build time", () => {
  const types = fs.readFileSync(path.join(three, "three.d.ts"), "utf8");
  for (const [, name] of types.matchAll(
    /(?:from|import\()\s*["']([^"']+)["']/g,
  ))
    assert.match(name, /^three($|\/)/);
  assert.deepEqual(
    addons.filter((a) => !types.includes(`"three/addons/${a}"`)),
    [],
  );
  const engine = fs.readFileSync(path.join(three, "engine.js"), "utf8");
  const { report } = page("<canvas></canvas><script>" + engine + "</script>");
  assert.deepEqual(report.issues, []);
});
