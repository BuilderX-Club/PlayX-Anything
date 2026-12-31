import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { PNG } from "pngjs";
import {
  analyzeLevel,
  design,
} from "../skills/playx-anything/scripts/design.mjs";
import {
  route,
  assessTrace,
} from "../skills/playx-anything/scripts/routing.mjs";
import { journeyPlan } from "../dist/quality.js";
import {
  directions,
  contactReport,
} from "../skills/playx-anything/scripts/quality.mjs";
import {
  summary,
  releaseEvidence,
  writeProof,
} from "../skills/playx-anything/scripts/evidence.mjs";
import { digest } from "../skills/playx-anything/scripts/project.mjs";
import { reportPage } from "../skills/playx-anything/scripts/quality-report.mjs";
const save = (file, obj) => fs.writeFileSync(file, JSON.stringify(obj));
function temp(t) {
  fs.mkdirSync("out", { recursive: true });
  const dir = fs.mkdtempSync(path.resolve("out", "field test "));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const cli = (cwd, ...args) =>
  spawnSync(process.execPath, [path.resolve("cli.js"), ...args], {
    cwd,
    encoding: "utf8",
  });
test("A moved journal recovers choices, pending release and drift without mixing parent games", (t) => {
  const dir = temp(t),
    root = dir + "/start",
    moved = dir + "/moved";
  fs.mkdirSync(root + "/.playx", { recursive: true });
  fs.mkdirSync(root + "/vault");
  fs.writeFileSync(root + "/vault/game.ts", "export {}");
  save(root + "/vault/offline.json", {});
  fs.writeFileSync(root + "/play.html", "player");
  const pending = {
    revision: 5,
    proposal: {
      stage: "final",
      options: [{ id: "demo", build: "play.html", limits: "local" }],
    },
    files: { "play.html": digest("player") },
  };
  save(root + "/.playx/session.json", {
    stage: "final",
    decisions: ["idea", "rules", "prototype", "art"].map((stage) => ({
      proposal: { stage },
      id: stage,
    })),
    pending,
  });
  fs.renameSync(root, moved);
  const hand = (...args) =>
    cli(moved, "session", "handoff", "vault/game.ts", ...args);
  const out = JSON.parse(hand().stdout);
  assert.equal(out.decisions.length, 4);
  assert.equal(out.pendingRevision, 5);
  assert.equal(out.delivery[0].limits, "local");
  assert.equal(out.files[0].current, true);
  fs.writeFileSync(moved + "/play.html", "edit");
  assert.equal(JSON.parse(hand().stdout).files[0].current, false);
  fs.mkdirSync(moved + "/vault/.playx");
  save(moved + "/vault/.playx/session.json", { decisions: [] });
  assert.match(hand().stderr, /Multiple creative/);
  assert.equal(JSON.parse(hand("--root", ".").stdout).decisions.length, 4);
  assert.equal(JSON.parse(hand("--root", "vault").stdout).decisions.length, 0);
  assert(!fs.existsSync(moved + "/.playx/activity.jsonl"));
});
test("Advisory routing preserves the requested scope, including handoff on read-only review", () => {
  const r = route("调一下手感，保持美术和玩法不变，不要发布");
  assert.deepEqual(r.protect, ["rules", "art", "publish"]);
  assert.equal(r.publicationAuthorized, false);
  const events = ["handoff", "inspect", "report"].map((action) => ({
    action,
    ok: true,
    evidence: "file",
  }));
  assert.deepEqual(assessTrace({ scope: "review", events }).violations, []);
  assert(
    assessTrace({ scope: "review", events: [...events, { action: "build" }] })
      .violations.length,
  );
});
test("Local history records failures and versions but neither briefs nor private paths", (t) => {
  const dir = temp(t);
  assert.equal(cli(dir, "session", "init", "idea", "private-brief").status, 0);
  assert.notEqual(cli(dir, "build", "private-input.ts", "bad.html").status, 0);
  const text = fs.readFileSync(dir + "/.playx/activity.jsonl", "utf8");
  assert(!text.includes(dir) && !text.includes("private-"));
  const rows = text
    .trim()
    .split("\n")
    .map((s) => JSON.parse(s));
  assert.deepEqual(
    rows.map((x) => x.ok),
    [true, false],
  );
  assert(rows.every((x) => x.skillDigest && x.cli && x.ms >= 0));
});
test("Level analysis separates forced moves, shortcuts, dead states and undo cost", () => {
  const g = {
    id: "level",
    start: "s",
    goals: ["g"],
    edges: [
      ["s", "a", "x"],
      ["s", "b", "x"],
      ["x", "unlock", "g"],
      ["x", "misstep", "m"],
      ["m", "loop", "m"],
      ["m", "drop", "n"],
    ],
    required: ["unlock"],
    recovery: [
      ["n", "m"],
      ["m", "x"],
    ],
    shortcut: ["a", "a"],
  };
  const m = analyzeLevel(g);
  assert.deepEqual(
    [m.distance, m.paths, m.trapped, m.recovery.worst, m.shortcut],
    [2, "2", 2, 2, "blocked"],
  );
  assert.deepEqual(m.bypass, []);
  const h = analyzeLevel({
    ...g,
    edges: [...g.edges, ["s", "skip", "g"]],
    shortcut: ["skip", "skip"],
  });
  assert.deepEqual(h.bypass, ["unlock"]);
  assert.equal(h.status, "counterexample");
  assert.equal(h.shortcut, "won");
  assert.equal(analyzeLevel({ ...g, goals: ["missing"] }).distance, null);
  assert.throws(() =>
    analyzeLevel({ ...g, edges: [...g.edges, ["s", "a", "n"]] }),
  );
  assert.throws(() => design({ claim: "duplicate", levels: [g, g] }));
});
test("A contact label must explain the anchor. A sequence must span an input and two later ticks", () => {
  const row = {
    id: "aim",
    size: [320, 568],
    mobile: true,
    contains: "ready",
    action: {
      subject: "frog",
      trigger: "hop",
      cue: "landing",
      frames: ["a", "b", "c"],
    },
  };
  function run(steps) {
    return journeyPlan({
      key: "0".repeat(64),
      claim: "jump",
      cases: [
        {
          ...row,
          steps: [
            { layout: ["canvas"] },
            { capture: "a" },
            ...steps,
            { capture: "b" },
            { tick: 4 },
            { capture: "c" },
          ],
        },
      ],
    });
  }
  assert.throws(() => run([{ tick: 3 }]));
  assert.throws(() => run([{ key: "Space" }]));
  // A film takes its own pictures. It must not pass for the player's input.
  assert.throws(
    () => run([{ film: { name: "f", ticks: 12, shots: 2 } }, { tick: 3 }]),
    /tick and capture/,
  );
  assert.throws(() =>
    run([{ key: "Space" }, { tick: 3 }, { resize: [700, 320] }]),
  );
  assert.equal(
    run([{ key: "Space" }, { tick: 3 }]).cases[0].frameTicks.c.tick,
    7,
  );
  const data = {
    unit: "px",
    tracks: [
      {
        name: "marker",
        samples: [0, 1].map((time) => ({
          point: [1, 2],
          anchor: [1, 2],
          active: true,
          time,
        })),
      },
    ],
  };
  assert.equal(contactReport(data).scope, "coordinates-only");
  assert.throws(() =>
    contactReport({ ...data, action: { subject: "marker" } }),
  );
});
test("A draft comparison requires two material differences, distinct renders and a decision", (t) => {
  const dir = temp(t),
    file = dir + "/drafts.json",
    out = dir + "/compare.html";
  const options = ["a", "b"].map((title, i) => {
    const png = new PNG({ width: 8, height: 8 });
    png.data.fill(255);
    png.data[i] = 0;
    fs.writeFileSync(dir + "/" + title + ".png", PNG.sync.write(png));
    return {
      title,
      preview: title + ".png",
      readability: "watch the door",
      silhouette: title,
    };
  });
  const spec = {
    action: "enter",
    constant: "scale",
    risk: "occlusion",
    options,
  };
  save(file, spec);
  assert.throws(() => directions(file, out), /dimensions/);
  options[0].camera = "side";
  options[1].camera = "top";
  save(file, spec);
  assert.equal(directions(file, out).status, "review-required");
  assert.throws(() => directions(file, out), /EEXIST/);
});
test("Distinct evidence of one type survives aggregation and a failing case dominates", (t) => {
  const dir = temp(t);
  const report = {
    browser: "chrome",
    offline: "passed-for-tested-path",
    networkAttempts: 0,
    mode: "controlled-raf",
    sha256: digest("game"),
    reducedMotion: false,
  };
  const e = releaseEvidence({}, { steps: [] }, { report, screenshots: {} });
  save(dir + "/report.json", { ...report, quality: e });
  fs.writeFileSync(dir + "/game.zip", "game");
  for (const claim of ["early", "late"])
    writeProof(
      dir + "/" + claim,
      e,
      "gameplay",
      { claim },
      {
        status: claim === "late" ? "counterexample" : "supported",
        claim,
        results: [],
      },
    );
  const result = summary(dir, [dir + "/early", dir + "/late"]);
  assert.equal(result.checks.gameplay.status, "counterexample");
  assert.equal(result.checks.gameplay.runs.length, 2);
  assert.match(reportPage([result], "zh"), /<h3>late/);
  assert.throws(
    () => summary(dir, [dir + "/early", dir + "/early"]),
    /Duplicate/,
  );
});
