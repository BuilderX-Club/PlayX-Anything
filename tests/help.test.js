import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { help, documented } from "../dist/help.js";
import { verifyGame } from "../dist/verify.js";
import { modules, runtime } from "../src/phaser.js";
import { usage } from "../src/hosts.js";
import { inputOps, sceneOps } from "../src/plan.js";
import { proofs, reviewPlan } from "../src/offline.js";

const cli = path.resolve("cli.js");
function empty(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playx-help-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const run = (cwd, ...args) =>
  spawnSync(process.execPath, [cli, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 14000,
  });

test("Asking any command for help explains it and creates nothing", (t) => {
  const dir = empty(t);
  const commands = new Set(
    [...usage().matchAll(/^ {2}playx (\S+)/gm)]
      .flatMap((m) => m[1].split("|"))
      .filter((name) => !name.startsWith("<")),
  );
  for (const name of documented) assert(commands.has(name), name);
  for (const name of commands)
    assert.match(help(name), new RegExp("playx .*" + name), name);
  // create and studio used to make a folder and a file called --help.
  for (const args of [
    ["create", "--help"],
    ["studio", "-h"],
    ["verify", "--help"],
    ["help", "plan"],
    ["unknown", "--help"],
  ]) {
    const result = run(dir, ...args);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /playx/);
  }
  assert.equal(run(dir, "help", "plan").stdout.trim(), help("plan").trim());
  assert.deepEqual(fs.readdirSync(dir), []);
  assert.equal(run(dir, "create", "--typo").status, 2);
  assert(!fs.existsSync(path.join(dir, "--typo")));
});

test("Help covers every replay step, module and starter, and its example is valid", () => {
  const plan = help("plan");
  for (const op of [
    ...inputOps,
    ...Object.keys(sceneOps),
    "tick",
    "wait",
    "expect",
    "capture",
    "resize",
    "layout",
    ...proofs,
  ])
    assert.match(plan, new RegExp("\\b" + op + "\\b"), op);
  const example = JSON.parse(plan.match(/^ {2}(\{"size"[\s\S]*?\]\})$/m)[1]);
  const [promo] = plan.match(/\{"lang".*\}/);
  reviewPlan({ ...example, promo: JSON.parse(promo) });
  for (const name of Object.keys(modules))
    assert(help("build").includes(name), name);
  for (const id of fs.readdirSync(path.join(runtime, "starters")))
    assert(help("create").includes(id), id);
});

test("Common replay and release mistakes say what to do instead", async (t) => {
  const seen = { selector: "#state", text: "1" };
  assert.throws(
    () =>
      reviewPlan({
        steps: [{ key: "a" }, { expect: seen, proves: "success" }],
      }),
    /Put "proves" inside expect/,
  );
  const release = path.join(empty(t), "release-v1");
  await assert.rejects(
    verifyGame(
      "story/game.ts",
      { steps: [{ key: "a" }, { expect: seen }] },
      { full: true, release },
    ),
    /compares an existing one\. Make it first: playx release story\/game\.ts/,
  );
});
