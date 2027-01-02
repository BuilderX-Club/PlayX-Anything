import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
import { catalog } from "../examples/catalog.js";

fs.mkdirSync("out", { recursive: true });
const dir = path.resolve(fs.mkdtempSync("out/local-check-"));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
await build({
  entryPoints: ["scripts/check.ts"],
  platform: "node",
  format: "esm",
  outfile: dir + "/check.mjs",
  logLevel: "silent",
});
const { groups, mark, scope, select } = await import(
  pathToFileURL(dir + "/check.mjs").href
);
const touched = (...files) => scope(files, catalog, catalog);
const commands = (what) =>
  Object.values(select(what)).flatMap((checks) => checks.flatMap((c) => c.run));

test("CI draws every group, and looks for the mark the local run leaves", () => {
  const yml = fs.readFileSync(".github/workflows/verify.yml", "utf8");
  const named = [...yml.matchAll(/- group: (.+)/g)].map((m) => m[1]);
  assert.deepEqual(["quick", ...named].sort(), Object.keys(groups).sort());
  assert.match(yml, /npm run check -- quick/);
  assert(yml.includes(`.context == "${mark}"`));
});

test("Every named work and script of a check exists", () => {
  const { scripts } = JSON.parse(fs.readFileSync("package.json"));
  const ids = new Set([...catalog.map((row) => row.id), "arcade", "*"]);
  for (const { run, games = [] } of Object.values(groups).flat()) {
    for (const id of games) assert(ids.has(id), id);
    for (const command of run) {
      const script = /^npm run (\S+)/.exec(command)?.[1];
      if (script) assert(scripts[script], command);
    }
  }
});

test("Text, studies and Node tests draw nothing", () => {
  assert.deepEqual(
    touched(
      "README.md",
      "docs/images/a.webp",
      "labs/x/y.mjs",
      "tests/a.test.js",
    ),
    [],
  );
  assert.deepEqual(select([]), {});
});

test("A change to one work plays that work and the checks about it", () => {
  const what = touched("examples/pond-lights/rules.ts", "examples/reef.js");
  assert.deepEqual(what, ["pond-lights", "reef"]);
  const run = commands(what);
  assert(run.includes("npm run verify -- pond-lights reef"));
  assert(run.includes("npm run verify:pond"));
  assert(run.includes("npm run verify:installed"));
  for (const other of ["verify:canopy", "verify:workflow", "verify -- 2/2"])
    assert(!run.some((command) => command.includes(other)), other);
});

test("Tools, the runtime and code that works share run everything", () => {
  for (const file of [
    "src/offline.js",
    "runtime/language.ts",
    "examples/field.js",
    "examples/field-offline.json",
    "examples/kite.js",
    "tests/verify.js",
    "package-lock.json",
  ])
    assert.equal(touched("README.md", file), "all", file);
  assert.equal(select("all"), groups);
});

test("A new or edited catalog row runs that work and the arcade", () => {
  const before = catalog
    .filter((row) => row.id !== "reef")
    .map((row) => (row.id === "nap" ? { ...row, card: undefined } : row));
  assert.deepEqual(scope(["examples/catalog.json"], catalog, before).sort(), [
    "arcade",
    "nap",
    "reef",
  ]);
});
