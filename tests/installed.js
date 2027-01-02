// Run through the host browser wrapper. Use a fresh sibling of the checkout in CI.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { unzipSync } from "fflate";
const here = process.cwd();
const dir = fs.mkdtempSync(
  path.resolve(process.env.PLAYX_TEST_PARENT || "out", "playx installed "),
);
const opts = { timeout: 190000, encoding: "utf8", maxBuffer: 8e6 };
const archive = JSON.parse(
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      ...["pack", "--json", "--ignore-scripts", "--pack-destination", dir],
    ],
    opts,
  ),
)[0];
const tgz = path.join(dir, archive.filename);
const digest = (file) =>
  createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const pkg = JSON.parse(fs.readFileSync("package.json"));
const work = path.join(dir, "creator");
fs.mkdirSync(work);
const run = (cmd, ...args) =>
  execFileSync(cmd, args, {
    ...opts,
    cwd: work,
    env: { ...process.env, HOME: dir, DISABLE_TELEMETRY: "1", CI: "1" },
  });
const cli = path.join(work, ".agents/skills/playx-anything/scripts/tools.mjs");
const play = (...args) => run(process.execPath, cli, ...args);
try {
  const skills =
    process.env.PLAYX_SKILLS_CLI ||
    path.resolve("node_modules/skills/bin/cli.mjs");
  run(
    process.execPath,
    skills,
    "add",
    path.join(here, "skills/playx-anything"),
    "-a",
    "codex",
    "-y",
    "--no-telemetry",
  );
  assert(fs.existsSync(cli));
  const phaserStandalone = (...args) =>
    run(process.execPath, path.join(path.dirname(cli), "phaser.mjs"), ...args);
  assert.equal(JSON.parse(phaserStandalone("list")).topics.length, 33);
  assert.match(phaserStandalone("read", "tilemaps", "Gotchas"), /## Gotchas/);
  assert(
    JSON.parse(phaserStandalone("route", "横版跳跃 镜头跟随")).topics.some(
      (t) => t.id === "cameras",
    ),
  );
  console.log("skills add installed local candidate");
  const standalone = (...args) =>
    JSON.parse(
      run(
        process.execPath,
        path.join(path.dirname(cli), "quality.mjs"),
        ...args,
      ),
    );
  assert.equal(
    standalone("route", "只评审这个游戏，不要改代码").scope,
    "review",
  );
  assert.throws(() => play("quality", "route", "review only"), /not installed/);
  play("setup", tgz, digest(tgz));
  play("setup", tgz, digest(tgz), "--offline");
  const tool = path.join(
    work,
    ".playx/tools/cli-" + pkg.version,
    "node_modules/playx-anything",
  );
  assert(fs.existsSync(path.join(tool, "dist/author.js")));
  assert.match(play("doctor", "--require-browser"), /external \(matching\)/);
  play("create", "blank");
  assert.equal(
    JSON.parse(play("verify", "blank/game.ts", "--quick")).status,
    "passed",
  );
  assert.equal(JSON.parse(play("assets", "blank/game.ts")).found, 0);
  assert.equal(
    JSON.parse(play("plan", "blank/game.ts", "blank/draft.json")).replayed,
    "passed",
  );
  const blank = JSON.parse(play("release", "blank/game.ts", "blank-v1"));
  assert.equal(blank.offline, "passed-for-tested-path");
  assert.equal(blank.networkAttempts, 0);
  assert.equal(blank.full, path.join("blank-v1", "report.json"));
  // The installed tools carry Three.js themselves. The project has no node_modules.
  assert(!fs.existsSync(path.join(tool, "node_modules/three")));
  play("create", "place", "--template", "blank-3d");
  assert.equal(
    JSON.parse(play("verify", "place/game.ts", "--quick")).firstInput.to,
    "count 1",
  );
  assert.equal(
    JSON.parse(play("release", "place/game.ts", "place-v1")).networkAttempts,
    0,
  );
  play("create", "night", "--template", "moonbloom");
  assert.equal(
    JSON.parse(play("verify", "night/game.ts", "--quick")).firstInput.to,
    "far camp",
  );
  play("create", "post", "--template", "cloud-post");
  play("build", "post/game.ts", "phaser.html");
  assert.equal(JSON.parse(play("check", "phaser.html")).status, "checked");
  play("create", "pond", "--template", "pond-lights");
  const pondEntry = path.join(work, "pond/scene.ts");
  assert(fs.existsSync(pondEntry));
  assert(!fs.existsSync(path.join(work, "pond/feel.ts")));
  for (const entry of ["post/game.ts", "pond/game.ts"]) {
    const result = JSON.parse(play("phaser", "audit", entry));
    assert.deepEqual(result.errors, []);
    assert(!result.findings.some((f) => f.level === "excluded"));
  }
  assert.equal(JSON.parse(play("phaser", "list")).topics.length, 33);
  play("build", "pond/game.ts", "pond.html");
  assert.equal(JSON.parse(play("check", "pond.html")).status, "checked");
  play("session", "handoff", "pond/game.ts");
  // Exercise the installed parser and template graph in a fresh project without the monorepo.
  const release = JSON.parse(play("release", "pond/game.ts", "pond-v1"));
  assert.equal(release.offline, "passed-for-tested-path");
  assert.equal(release.promo.hero, "leap");
  const saveLocal = (name, body) =>
    fs.writeFileSync(path.join(work, name), JSON.stringify(body));
  const key = release.quality.key;
  const env = JSON.parse(play("project", "env", "pond/game.ts"));
  assert.equal(env.matching, true);
  assert.equal(env.cli, pkg.version);

  assert.equal(standalone("check", "pond-v1").key, key);
  assert.equal(
    JSON.parse(play("quality", "check", "pond-v1", "--entry", "pond/game.ts"))
      .currentEntry,
    "matched",
  );
  saveLocal("cases.json", {
    key,
    category: "puzzle",
    claim: "A legal hop moves the player; idle keeps the starting square",
    cases: [
      {
        id: "hop",
        kind: "reference",
        steps: [{ tap: "#pad4" }, { tick: 30 }],
        contains: "1 play 4",
      },
      { id: "wait", kind: "idle", wait: 30, contains: "1 play 0" },
    ],
  });
  const probe = JSON.parse(
    play("quality", "probe", "pond-v1", "cases.json", "paths"),
  );
  assert.equal(probe.result.status, "supported");
  saveLocal("touch.json", {
    key,
    claim: "Touch hop survives resizing",
    cases: [
      {
        id: "hop",
        size: [390, 844],
        mobile: true,
        steps: [
          { tick: 10 },
          { layout: ["#hint", "#pad4"] },
          { tap: "#pad4" },
          { tick: 30 },
          { resize: [844, 390] },
          { tick: 10 },
          { layout: ["#hint", "#undo"] },
        ],
        contains: "1 play 4",
      },
    ],
  });
  const journey = JSON.parse(
    play("quality", "journey", "pond-v1", "touch.json", "touch-evidence"),
  );
  assert.equal(journey.result.status, "supported");
  assert.equal(
    standalone("check", "pond-v1", "paths", "touch-evidence").checks.journey
      .status,
    "supported",
  );
  const badLayout = JSON.parse(
    fs.readFileSync(path.join(work, "touch.json"), "utf8"),
  );
  badLayout.cases[0].steps[1] = { layout: ["#not-on-this-screen"] };
  saveLocal("hidden.json", badLayout);
  const failure = JSON.parse(
    play("quality", "journey", "pond-v1", "hidden.json", "hidden-evidence"),
  );
  assert.equal(failure.result.status, "counterexample");
  assert(fs.existsSync(path.join(work, "hidden-evidence/case-0-layout-2.png")));
  assert.equal(
    standalone("check", "pond-v1", "hidden-evidence", "touch-evidence").checks
      .journey.status,
    "counterexample",
  );
  const single = path.join(work, "pond-v1/index.html"),
    bytes = fs.readFileSync(single);
  fs.appendFileSync(single, "stale");
  assert.throws(
    () => play("quality", "check", "pond-v1", "--entry", "pond/game.ts"),
    /Standalone HTML/,
  );
  fs.writeFileSync(single, bytes);
  const log = fs
    .readFileSync(path.join(work, ".playx/activity.jsonl"), "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x));
  assert(
    log.some((row) => row.op === "release" && row.artifact === release.sha256),
  );
  assert(log.some((row) => row.op === "quality.journey" && row.ok));
  const testTrace = {
    key,
    unit: "px",
    tracks: [
      {
        name: "fixture",
        samples: [
          { time: 0, point: [0, 0], anchor: [0, 0], active: true },
          { time: 1, point: [1, 1], anchor: [1, 1], active: true },
        ],
      },
    ],
  };
  saveLocal("contacts.json", testTrace);
  assert.equal(
    standalone("motion", "pond-v1", "contacts.json", "contacts").result.status,
    "measured",
  );
  // Same-frame control verifies the standalone viewer with no assumed art approval.
  saveLocal("visual.json", {
    shot: "leap",
    before: "pond-v1",
    reference: "pond-v1/leap.png",
    action: "jump",
    camera: "fixed",
  });
  assert.equal(
    standalone("visual", "pond-v1", "visual.json", "view").result.identical,
    true,
  );
  const combined = JSON.parse(
    play("quality", "check", "pond-v1", "contacts", "paths", "view"),
  );
  assert.equal(combined.checks.players.status, "unmeasured");
  const page = standalone(
    "report",
    "pond-v1",
    "review.html",
    "view",
    "contacts",
    "paths",
  );
  assert.equal(page.key, key);
  assert(fs.readFileSync(path.join(work, "review.html"), "utf8").includes(key));
  assert.throws(() => standalone("report", "pond-v1", "review.html"), /EEXIST/);
  assert.equal(combined.checks.visual.status, "review-required");
  assert.equal(combined.checks.gameplay.status, "supported");
  fs.renameSync(path.join(work, "pond"), path.join(work, "moved-pond"));
  const changed = path.join(work, "moved-pond/rules.ts");
  const original = fs.readFileSync(changed);
  fs.appendFileSync(changed, "\n// author change\n");
  assert.throws(
    () => play("quality", "check", "pond-v1", "--entry", "moved-pond/game.ts"),
    /Source bundle changed/,
  );
  fs.writeFileSync(changed, original);
  assert.equal(
    JSON.parse(
      play("quality", "check", "pond-v1", "--entry", "moved-pond/game.ts"),
    ).currentEntry,
    "matched",
  );
  console.log(
    "PASS: standalone routing and proof tools, installed player contrast and moved dependency checks",
  );
  const portable = unzipSync(
    fs.readFileSync(path.join(work, "pond-v1/source.zip")),
  );
  assert(
    portable["vendor/playx/effects.ts"] &&
      portable["vendor/playx/forge-runtime.mjs"],
  );
  assert(!portable["feel.ts"]);
  for (const [id, filename] of [
    ["cloud-post", "phaser.html"],
    ["pond-lights", "pond.html"],
  ]) {
    assert.equal(
      digest(path.join(work, filename)),
      digest(path.join(here, "out", id + ".html")),
      id + " must be identical across installed and checkout builds",
    );
  }
  assert.equal(digest(path.join(work, "pond-v1/game.zip")), release.sha256);
  play("create", "story", "--canvas");
  play("build", "story/game.ts", "preview.html", "--proofs");
  assert.match(
    fs.readFileSync(path.join(work, "preview.html"), "utf8"),
    /proofs/,
  );
  fs.renameSync(path.join(work, "story"), path.join(work, "renamed"));
  const handoff = JSON.parse(play("session", "handoff", "renamed/game.ts"));
  assert.equal(handoff.plan, path.join("renamed", "offline.json"));
  assert.equal(handoff.entryHash, digest(path.join(work, "renamed/game.ts")));
  const rules = path.join(work, "renamed/rules.ts");
  fs.writeFileSync(rules, fs.readFileSync(rules, "utf8").replace("234", "230"));
  play("build", "renamed/game.ts", "game.html");
  assert(
    fs
      .readFileSync(path.join(work, "game.html"), "utf8")
      .includes("data:image/svg+xml"),
  );
  play("pack", "game.html", "draft");
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(work, "draft/report.json"))).offline,
    "not-tested",
  );
  fs.mkdirSync(path.join(work, "releases"));
  const result = JSON.parse(play("release", "renamed/game.ts", "releases/v1"));
  const output = path.join(work, "releases/v1");
  const sources = unzipSync(fs.readFileSync(path.join(output, "source.zip")));
  assert(sources["rules.ts"] && sources["assets/boat.svg"]);
  assert(!Object.keys(sources).some((k) => k.startsWith(".")));
  const clone = path.join(work, "reopened");
  fs.mkdirSync(clone);
  for (const [name, data] of Object.entries(sources)) {
    fs.mkdirSync(path.dirname(path.join(clone, name)), { recursive: true });
    fs.writeFileSync(path.join(clone, name), data);
  }
  play("build", "reopened/game.ts", "reopened.html");
  assert.equal(
    digest(path.join(work, "game.html")),
    digest(path.join(work, "reopened.html")),
  );
  assert.equal(result.offline, "passed-for-tested-path");
  assert.equal(result.promo.cards, "ready");
  const manifest = JSON.parse(
    fs.readFileSync(path.join(output, "promo/manifest.json")),
  );
  assert.equal(manifest.sha256, digest(path.join(output, "game.zip")));
  assert.equal(manifest.hero, "wind");
  assert(
    !fs
      .readFileSync(path.join(output, "promo/post.txt"), "utf8")
      .includes("{{URL}}"),
  );
  for (const f of ["share.png", "story.png"])
    assert(fs.statSync(path.join(output, "promo", f)).size > 1000);
  assert.deepEqual(
    Object.keys(unzipSync(fs.readFileSync(path.join(output, "game.zip")))),
    ["index.html"],
  );
  play("cloudflare", "--setup");
  const target = JSON.parse(
    play("cloudflare", "releases/v1", "playx-tide-check", "--dry-run"),
  );
  assert.equal(target.sha256, manifest.sha256);
  assert(!fs.existsSync(path.join(work, ".playx/cloudflare")));
  assert.match(play("doctor"), /cf 1.0.0/);
  const managed = path.join(dir, "managed");
  fs.mkdirSync(managed);
  play("init", managed);
  assert.match(play("doctor", managed), /current/);
  const input = path.join(managed, "art.js");
  const asset = path.join(managed, "assets/landscapes");
  fs.mkdirSync(asset, { recursive: true });
  const image = fs.readFileSync(
    path.join(tool, "skills/playx-anything/assets/landscapes/moonhouse.webp"),
  );
  fs.writeFileSync(path.join(asset, "marsh.webp"), image);
  fs.writeFileSync(input, 'function createGame(){backdropKit("marsh")}');
  const built = path.join(managed, "art.html");
  play("canvas", input, built);
  assert(fs.readFileSync(built, "utf8").includes(image.toString("base64")));
  play("update", managed);
  assert.match(play("doctor", managed), /current/);
  assert(fs.readFileSync(path.join(asset, "marsh.webp")).equals(image));
  console.log(
    "PASS: external and managed installs, proofs, moved source, touch, release, promo and local cf",
    target.tag,
  );
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
