import { test } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { strict as assert } from "node:assert";
import { hosts } from "../src/hosts.js";
function execute(workspace, ...args) {
  return spawnSync(process.execPath, [path.resolve("cli.js"), ...args], {
    encoding: "utf8",
    cwd: workspace,
    timeout: 15000,
  });
}
function fixture(t) {
  const base = fs.mkdtempSync(path.resolve(".test-host-"));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  return base;
}
test("Every host gets its discovery path, all hosts share three copies, changes are explicit", (t) => {
  const dir = fixture(t);
  fs.writeFileSync(path.join(dir, "AGENTS.md"), "private");
  assert.equal(execute(dir, "init", "--all", "--dry-run").status, 0);
  assert.deepEqual(fs.readdirSync(dir), ["AGENTS.md"]);
  for (const op of ["init", "init", "doctor", "update"]) {
    const r = execute(dir, op, "--all");
    assert.equal(r.status, 0, r.stderr);
  }
  for (const [folder] of Object.values(hosts)) {
    assert.match(
      fs.readFileSync(
        path.join(dir, folder, "skills/playx-anything/SKILL.md"),
        "utf8",
      ),
      /^---\nname: playx-anything/,
    );
  }
  const old = path.join(
    dir,
    ".agents/skills/playx-anything/.playx-install.json",
  );
  const m = JSON.parse(fs.readFileSync(old));
  fs.writeFileSync(old, JSON.stringify({ ...m, version: "0.0.1" }));
  assert.notEqual(execute(dir, "init").status, 0);
  assert.equal(execute(dir, "update").status, 0);
  assert.equal(JSON.parse(fs.readFileSync(old)).version, m.version);
  assert.equal(execute(dir, "remove", "--all").status, 0);
  assert(!fs.existsSync(old));
  assert.equal(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8"), "private");
});
test("Doctor without a host finds the Skill where another installer put it", (t) => {
  const dir = fixture(t);
  assert.match(execute(dir, "doctor").stdout, /absent .*\.agents/);
  const copy = path.join(dir, ".claude/skills/playx-anything");
  fs.cpSync("skills/playx-anything", copy, { recursive: true });
  const r = execute(dir, "doctor");
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /external \(matching\) .*\.claude/);
  assert.equal(execute(dir, "init").status, 0);
  assert.match(execute(dir, "doctor").stdout, /current .*\.agents/);
});
test("Detect local edits, unmanaged files and linked discovery paths before modifying any copy", (t) => {
  const dir = fixture(t),
    target = path.join(dir, ".agents/skills/playx-anything");
  assert.equal(execute(dir, "init", "--agent", "pi,codex").status, 0);
  const edit = path.join(target, "SKILL.md");
  fs.writeFileSync(edit, "private changes");
  for (const op of ["init", "update", "remove"]) {
    const r = execute(dir, op, "--all");
    assert.match(r.stderr, /locally modified/);
    assert.equal(fs.readFileSync(edit, "utf8"), "private changes");
    assert(!fs.existsSync(path.join(dir, ".claude")));
  }
  fs.unlinkSync(path.join(target, ".playx-install.json"));
  assert.match(execute(dir, "remove").stderr, /unmanaged/);
  assert.match(execute(dir, "init", "--agent", "typo").stderr, /Unknown agent/);
  if (process.platform !== "win32") {
    fs.symlinkSync(dir, path.join(dir, ".claude"), "dir");
    assert.match(
      execute(dir, "init", "--agent", "claude").stderr,
      /real directory/,
    );
  }
});
test("Installed skill runs standalone from a path containing spaces, also via a symlink", (t) => {
  const dir = fixture(t),
    sub = path.join(dir, "test project");
  fs.mkdirSync(sub);
  fs.writeFileSync(path.join(sub, "package.json"), '{"type":"commonjs"}');
  assert.equal(execute(sub, "init").status, 0);
  const location = path.join(sub, ".agents/skills/playx-anything/scripts");
  const link = path.join(dir, "alias");
  if (process.platform !== "win32") fs.symlinkSync(location, link, "dir");
  const scripts = process.platform === "win32" ? location : link;
  for (const [brief, choice] of [
    ["做一款双客经营游戏", "phaser"],
    ["做一款3D城市漫游游戏", "three"],
    ["用 melonJS 做一款地图游戏", "melonjs"],
  ]) {
    const result = spawnSync(
      process.execPath,
      [path.join(scripts, "quality.mjs"), "route", brief],
      { cwd: sub, encoding: "utf8", timeout: 5000 },
    );
    assert.equal(result.status, 0, result.stderr);
    const hint = JSON.parse(result.stdout);
    assert.equal(hint.engine.choice, choice);
    if (choice === "three") assert.equal(hint.engine.start, "Three.js starter");
    if (hint.engine.start) {
      const guide = fs.readFileSync(
        path.join(location, "..", hint.references[0]),
        "utf8",
      );
      assert.match(guide, new RegExp("^#+ " + hint.engine.start + "$", "m"));
    }
    assert.equal(
      hint.engine.status,
      choice === "melonjs" ? "experiment" : "production",
    );
    for (const ref of hint.references)
      assert(fs.existsSync(path.join(location, "..", ref)), ref);
  }
  const file = path.join(sub, "input.json");
  fs.writeFileSync(
    file,
    JSON.stringify({
      title: "A",
      scene: {
        size: [9, 9],
        start: [0, 3],
        objectives: [
          { id: "a", title: "reach the goal", at: [0, 0], kind: "reach" },
        ],
      },
    }),
  );
  const cmd = spawnSync(
    process.execPath,
    [path.join(scripts, "playx.mjs"), "play", file, "demo.html"],
    { cwd: sub, encoding: "utf8" },
  );
  assert.equal(cmd.status, 0, cmd.stderr);
  assert.match(
    fs.readFileSync(path.join(sub, "demo.html"), "utf8"),
    /reach the goal/,
  );
});
