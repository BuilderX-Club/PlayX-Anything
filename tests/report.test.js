import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { summary, record, failureLine } from "../dist/report.js";

const root = path.resolve(".");
function temp(t) {
  fs.mkdirSync("out", { recursive: true });
  const dir = path.resolve(fs.mkdtempSync("out/report-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const node = (cwd, script, ...args) =>
  spawnSync(process.execPath, [path.join(root, script), ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, PLAYX_LANG: "en" },
  });
const session = "skills/playx-anything/scripts/session.mjs";

test("A large folder prints a bounded summary and --full keeps every detail", (t) => {
  const dir = temp(t),
    game = path.join(dir, "game");
  fs.mkdirSync(game);
  fs.writeFileSync(path.join(game, "index.html"), "<canvas></canvas>");
  for (let i = 0; i < 120; i++)
    fs.writeFileSync(path.join(game, `m${i}.js`), 'fetch("a")\nfetch("b")');
  const short = node(dir, "cli.js", "check", "game");
  const full = node(dir, "cli.js", "check", "game", "--full");
  assert.equal(short.status, 1);
  assert.equal(full.status, 1);
  const a = JSON.parse(short.stdout),
    b = JSON.parse(full.stdout);
  assert.equal(a.status, b.status);
  assert.deepEqual(a.issues, b.issues.slice(0, 5));
  assert.equal(a.moreIssues, b.issues.length - 5);
  assert.equal(b.assets.length, 121);
  assert(short.stdout.length < 1000, "summary " + short.stdout.length);
  assert(full.stdout.length > 20 * short.stdout.length);
  const pack = node(dir, "cli.js", "pack", "game/index.html", "draft");
  assert.equal(pack.status, 0, pack.stderr);
  const packed = JSON.parse(pack.stdout);
  assert.equal(packed.full, path.join("draft", "report.json"));
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(dir, packed.full))).packed,
    packed.packed,
  );
});
test("One mistake repeated in a bundle takes one line and names the call", (t) => {
  const dir = temp(t);
  fs.writeFileSync(
    path.join(dir, "index.html"),
    "<canvas></canvas><script>class Game{open(){}go(){this.open(1);this.open(2);this.open(3)}};fetch('a')</script>",
  );
  const run = node(dir, "cli.js", "check", "index.html");
  assert.equal(run.status, 1);
  const { issues, moreIssues } = JSON.parse(run.stdout);
  assert.equal(moreIssues, undefined);
  const own = issues.filter((i) => i.code === "navigation");
  assert.equal(own.length, 1);
  assert.equal(own[0].times, 3);
  assert.match(own[0].detail, /this\.open\. Rename it/);
  assert.equal(issues.find((i) => i.code === "network").times, undefined);
});
test("The summary keeps field names that scripts already read", () => {
  const report = {
    status: "checked",
    issues: [],
    notes: ["n"],
    assets: [{}],
    count: 1,
    offline: "passed-for-tested-path",
    promo: { hero: "jump" },
    quality: { key: "k", captures: { "a.png": {} } },
  };
  const s = summary(report, "v1/report.json");
  assert.equal(s.quality.key, report.quality.key);
  assert.equal(s.promo.hero, report.promo.hero);
  assert.equal(s.offline, report.offline);
  assert.equal(JSON.stringify(s).includes("captures"), false);
});
test("A failed run reaches a fresh task with its action, and a pass clears it", (t) => {
  const dir = temp(t);
  const cli = node(dir, "cli.js", "create", "story");
  assert.equal(cli.status, 0, cli.stderr);
  const handoff = (...args) => {
    const r = node(dir, session, "handoff", "story/game.ts", ...args);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  const failure = {
    step: 4,
    lastInput: { touch: [195, 422] },
    at: { "steps[3]": { expect: { selector: "#state", text: "count 1" } } },
    expected: "count 1",
    actual: "count 0",
    events: ["a private log line"],
  };
  const play = path.join(dir, ".playx");
  const run = { input: "story/game.ts", plan: "story/offline.json" };
  const saved = record(
    { ...run, status: "failed", ...failure },
    Buffer.from("png"),
    play,
  );
  assert(fs.existsSync(saved.screenshot));
  assert.match(
    failureLine(failure, saved),
    /"lastInput":\{"touch":\[195,422\]\}/,
  );
  const brief = handoff("--brief", "--goal", "Tap the lamp");
  assert.match(brief, /^Goal: Tap the lamp$/m);
  assert.match(brief, /Current failure: .*195,422.*count 1.*count 0/);
  // Checking a moved copy keeps this entry's own record.
  record({ status: "passed", input: "moved/game.ts", plan: "p" }, null, play);
  assert.equal(JSON.parse(handoff()).run.status, "failed");
  assert.match(brief, /Verify: playx verify story\/game\.ts.*playx release story\/game\.ts/);
  assert.match(brief, /API: .*#state/);
  assert.doesNotMatch(brief, /private log/);
  // Another entry never inherits this failure.
  assert.match(
    node(dir, session, "handoff", "other/game.ts", "--brief", "--goal", "x")
      .stdout,
    /Run playx create other[\s\S]*Current failure: none known/,
  );
  const next = record({ ...run, status: "passed" }, null, play);
  assert.equal(next.screenshot, undefined);
  assert(!fs.existsSync(saved.screenshot));
  assert.equal(JSON.parse(handoff()).run.status, "passed");
  const missing = node(dir, session, "handoff", "story/game.ts", "--brief");
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /--goal/);
});
test("The brief carries settled choices and stays small after a long history", (t) => {
  const dir = temp(t);
  const options = ["ferry", "bridge", "tunnel"].map((id) => ({
    id,
    title: id + " title",
    verb: id + " verb",
    signal: "signal",
    choice: id + " choice " + "long ".repeat(200),
    consequence: id + " consequence",
    risk: id + " risk",
  }));
  fs.writeFileSync(
    path.join(dir, "ideas.json"),
    JSON.stringify({ stage: "idea", options }),
  );
  const act = (...args) => {
    const r = node(dir, session, ...args);
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  act("init", "idea", "Cross the bay before low tide");
  for (let i = 1; i <= 12; i++) {
    act("offer", "ideas.json");
    act("choose", String(i), i === 12 ? "ferry" : "tunnel", "Take it");
    if (i < 12) act("rewind", "idea", "REJECTED " + i);
  }
  const brief = act("handoff", "game.ts", "--brief");
  assert.match(brief, /^Goal: Cross the bay/);
  assert.match(brief, /- idea: title: ferry title\. verb: ferry verb/);
  assert.match(brief, /Open stage: rules/);
  assert.doesNotMatch(brief, /tunnel|bridge|REJECTED|risk/);
  assert(Buffer.byteLength(brief) < 2400, "brief " + Buffer.byteLength(brief));
  const journal = fs.statSync(path.join(dir, ".playx/session.json")).size;
  assert(journal > 10 * Buffer.byteLength(brief));
});
