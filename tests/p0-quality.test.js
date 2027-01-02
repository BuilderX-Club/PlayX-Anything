import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { restrictedTravel } from "../evals/search.mjs";
import { PNG } from "pngjs";
import { catalog } from "../examples/catalog.js";
import {
  measure,
  compare,
  fingerprint,
  travelRoute,
} from "../evals/quality.mjs";
import { footSamples, toolSamples } from "../evals/contacts.mjs";
import {
  route,
  assessTrace,
} from "../skills/playx-anything/scripts/routing.mjs";
import { locate, digest } from "../skills/playx-anything/scripts/project.mjs";
import {
  contactReport,
  visual,
} from "../skills/playx-anything/scripts/quality.mjs";
import {
  readRelease,
  releaseEvidence,
  summary,
  writeProof,
  planDigest,
} from "../skills/playx-anything/scripts/evidence.mjs";
import { expand } from "../dist/quality.js";
import { suites } from "../evals/probes.mjs";
import { reviewPlan } from "../src/offline.js";

const temp = (t) => {
  fs.mkdirSync("out", { recursive: true });
  const dir = fs.mkdtempSync("out/quality-fixture-");
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const save = (file, object) => fs.writeFileSync(file, JSON.stringify(object));
test("Every catalog game has a resolvable plan, including a shared source and nested variants", () => {
  const games = catalog.filter((r) => r.kind === "game");
  assert(games.length >= 48);
  for (const g of games) {
    const p = locate(g.source, { id: g.id });
    assert.equal(p.status, "resolved", g.id);
    assert.equal(p.plan, path.normalize(g.plan));
    assert.equal(locate(g.entry).plan, path.normalize(g.plan));
    assert.equal(locate(g.entry).id, g.id);
    for (const a of g.alternates ?? []) {
      assert.equal(locate(a.source).plan, path.normalize(a.plan));
      assert.equal(locate(a.entry).variant, a.variant);
      for (const file of a.aliases ?? [])
        assert.equal(locate(file).plan, path.normalize(a.plan));
    }
  }
  assert.equal(locate("examples/field.js").status, "ambiguous");
  assert.equal(locate("examples/field.js").candidates.length, 3);
  assert.equal(locate("examples/canopy-lock/valley/main.ts").variant, "valley");
  assert.throws(
    () =>
      locate("examples/canopy-lock/index.html", {
        plan: "examples/canopy-lock/garden/offline.json",
      }),
    /different/,
  );
  assert.throws(
    () =>
      locate("examples/field.js", {
        plan: "examples/album-offline.json",
        id: "drift-violet",
      }),
    /different/,
  );
});
test("Standalone nested projects never silently grab an unrelated parent plan", (t) => {
  const dir = temp(t);
  fs.mkdirSync(dir + "/src");
  const entry = dir + "/src/fable.js";
  fs.writeFileSync(entry, "");
  save(dir + "/offline.json", {});
  assert.equal(locate(entry).status, "missing");
  save(dir + "/src/fable-offline.json", {});
  assert.equal(
    locate(entry).plan,
    path.normalize(dir + "/src/fable-offline.json"),
  );
  save(dir + "/src/offline.json", {});
  assert.equal(locate(entry).status, "ambiguous");
  const hand = JSON.parse(
    execFileSync(process.execPath, [
      "cli.js",
      "session",
      "handoff",
      entry,
      "--plan",
      dir + "/offline.json",
    ]),
  );
  assert.equal(hand.via, "explicit");
  assert(!fs.existsSync(dir + "/src/.playx"));
});
test("Scope advice and observed traces separate approvals, protected work and ordering", () => {
  const records = JSON.parse(fs.readFileSync("evals/skill-cases.json"));
  for (const [q, scope] of records) assert.equal(route(q).scope, scope);
  const event = (action) => ({
    action,
    ok: true,
    evidence: "observed fixture",
  });
  const review = { scope: "review", events: ["inspect", "report"].map(event) };
  assert.equal(assessTrace(review).invocation, "unobserved");
  assert(
    assessTrace({
      ...review,
      events: [...review.events, event("build")],
    }).violations.includes("out-of-scope:build"),
  );
  const before = { rules: digest("rules") };
  const local = {
    scope: "character",
    protectedBefore: before,
    protectedAfter: before,
    events: ["handoff", "model", "compare", "motion", "replay"].map(event),
  };
  assert.deepEqual(assessTrace(local).violations, []);
  assert(
    assessTrace({
      ...local,
      protectedAfter: { rules: digest("new") },
    }).violations.includes("protected-change:rules"),
  );
  assert(
    assessTrace({
      ...local,
      events: local.events.slice().reverse(),
    }).violations.some((v) => v.startsWith("order:")),
  );
  assert(
    assessTrace({ ...local, events: [] }).violations.includes(
      "unverified:motion",
    ),
  );
});
test("Current rules identify the valley, retain named legacy variants and reject swapped targets", () => {
  const data = { ...measure(), fingerprint };
  assert.equal(
    data.targets.find((t) => t.id === "canopy-lock" && t.active).variant,
    "valley",
  );
  assert.deepEqual(
    data.targets
      .filter((t) => t.active)
      .map((t) => t.category)
      .sort(),
    ["action", "life", "puzzle", "sandbox"],
  );
  assert.equal(data.valley.requiresWalking, "counterexample");
  assert.deepEqual(
    data.nap.examples.map((c) => c.outcome),
    ["early", "rested", "missed"],
  );
  const changed = structuredClone(data);
  changed.targets[0].variant = "garden";
  assert.throws(() => compare(changed, data), /targets/);
});
test("Restricted travel search preserves a reproducible counterexample, not a required sandbox loss", async () => {
  const result = await restrictedTravel(travelRoute, 6);
  assert.equal(result.status, "counterexample");
  assert.deepEqual(result.outcome, { colours: 6, metres: 0 });
  assert.equal(new Set(result.sequence).size, 6);
});
test("Contrast policies expand from the same start and do not weaken normal release validation", () => {
  const key = "a".repeat(64);
  for (const s of Object.values(suites))
    assert(expand({ ...s, key }).cases.length >= 2);
  const setup = { ...suites["cloud-post"], key };
  const [ref] = setup.cases;
  assert.throws(
    () =>
      expand({
        ...setup,
        cases: [ref, { ...ref, kind: "shortcut", id: "dupe" }],
      }),
    /distinct/,
  );
  assert.throws(
    () =>
      expand({
        ...setup,
        cases: [
          ref,
          {
            kind: "idle",
            steps: ref.steps,
            wait: 3,
            id: "idle",
            contains: "ready",
          },
        ],
      }),
    /Idle/,
  );
  assert.throws(
    () => reviewPlan({ fixedClock: true, steps: [{ tick: 1 }, { tick: 20 }] }),
    /Exercise/,
  );
});
test("Shared contact audit distinguishes a tool slip, free flight and planted feet in world coordinates", async () => {
  assert.equal(contactReport(toolSamples()).findings[0].status, "supported");
  assert.equal(contactReport(toolSamples(true)).status, "counterexample");
  const air = toolSamples(true);
  air.tracks[0].samples.forEach((s) => (s.active = false));
  assert.equal(contactReport(air).status, "incomplete");
  assert.throws(() =>
    contactReport({
      unit: "px",
      tracks: [
        {
          name: "p",
          samples: [
            { time: 0, active: true, point: [0, NaN], anchor: [0, 0] },
            {},
          ],
        },
      ],
    }),
  );
  const report = contactReport(await footSamples());
  assert.equal(report.findings.length, 12);
  for (const f of report.findings) {
    assert(f.edges > 0);
    assert.equal(f.status, "observed");
    assert(Number.isFinite(f.maxDrift));
    if (f.name.startsWith("idle")) assert(f.maxDrift < 0.01);
  }
});
function fixture(dir, changes = {}) {
  fs.mkdirSync(dir);
  const plan = {
    fixedClock: true,
    size: [320, 400],
    steps: [{ key: "x" }, { tick: changes.tick ?? 5 }, { capture: "play" }],
  };
  const image = PNG.sync.write(
    new PNG({ width: changes.width ?? 40, height: 40 }),
  );
  const zip = Buffer.from(changes.bytes ?? "archive");
  const report = {
    offline: "passed-for-tested-path",
    networkAttempts: 0,
    sha256: digest(zip),
    browser: "test",
    mode: "controlled-raf",
  };
  report.quality = releaseEvidence(
    { id: "sample", variant: changes.variant ?? "main" },
    plan,
    { report, screenshots: { "play.png": image } },
  );
  fs.writeFileSync(dir + "/game.zip", zip);
  fs.writeFileSync(dir + "/play.png", image);
  save(dir + "/report.json", report);
  save(dir + "/plan.json", plan);
  return readRelease(dir);
}
test("References, builds, replay context and evidence never silently cross releases", (t) => {
  const root = temp(t),
    dir = root + "/current",
    old = root + "/old";
  const e = fixture(dir);
  fixture(old, { bytes: "v0" });
  const spec = {
    before: "old",
    reference: "old/play.png",
    camera: "fixed",
    action: "jump",
    shot: "play",
  };
  save(root + "/visual.json", spec);
  const v = visual(dir, root + "/visual.json", root + "/compare");
  const html = fs.readFileSync(root + "/compare/compare.html", "utf8");
  assert(
    html.includes('id="ref"') &&
      html.includes('id="small"') &&
      html.includes('id="gray"'),
  );
  assert.equal(v.result.status, "review-required");
  assert.equal(
    summary(dir, [root + "/compare"]).checks.players.status,
    "unmeasured",
  );
  assert.throws(() => summary(old, [root + "/compare"]), /mismatched/);
  for (const option of [{ tick: 9 }, { variant: "old" }, { width: 60 }]) {
    fs.rmSync(old, { recursive: true });
    fixture(old, option);
    assert.throws(
      () => visual(dir, root + "/visual.json", root + "/out"),
      /Mismatch|resolution|dimensions/,
    );
  }
  assert.deepEqual(planDigest({ a: 1, b: 2 }), planDigest({ b: 2, a: 1 }));
  assert.throws(() => summary(dir, [], root + "/visual.json"), /Plan changed/);
  writeProof(root + "/motion", e, "motion", {}, contactReport(toolSamples()));
  const combined = summary(dir, [root + "/motion", root + "/compare"]);
  assert.equal(combined.checks.motion.status, "measured");
  fs.appendFileSync(root + "/compare/compare.html", "oops");
  assert.throws(() => summary(dir, [root + "/compare"]), /stale/);
  fs.appendFileSync(dir + "/game.zip", "x");
  assert.throws(() => readRelease(dir), /stale/);
});

test("Private observations stay separate from automated evidence and blank reviews never count", async (t) => {
  const { run } = await import("../skills/playx-anything/scripts/quality.mjs");
  const root = temp(t),
    dir = root + "/release",
    e = fixture(dir);
  const filename = root + "/notes.json";
  const notes = {
    source: "independent-human",
    key: e.key,
    observations: [{ firstChoice: "private-answer", voluntaryReplay: null }],
  };
  for (const wrong of [
    { source: "agent" },
    { key: "old" },
    { observations: [] },
    { observations: [{}] },
  ]) {
    save(filename, { ...notes, ...wrong });
    assert.throws(() => run(["players", dir, filename, root + "/missing"]));
  }
  save(filename, notes);
  const proof = run(["players", dir, filename, root + "/notes"]);
  assert(!JSON.stringify(proof).includes("private-answer"));
  const result = run(["report", dir, root + "/report.html", root + "/notes"]);
  assert.equal(result.checks.players.status, "reported");
  assert.equal(result.checks.players.unknown, 1);
  assert.equal(result.checks.creator.status, "unmeasured");
  assert(
    !fs.readFileSync(root + "/report.html", "utf8").includes("private-answer"),
  );
});
test("A fixed clock is insufficient to certify a disabled method or stale plan", () => {
  const q = { ...suites.nap, key: "f".repeat(64) };
  assert.throws(
    () =>
      expand({
        ...q,
        cases: [
          {
            id: "still",
            kind: "reference",
            steps: [{ tick: 4 }],
            contains: "ready",
          },
          q.cases.at(-1),
        ],
      }),
    /input/,
  );
  assert.throws(
    () =>
      releaseEvidence(
        { id: "a", variant: "main" },
        { steps: [], quality: { variant: "archived" } },
        { report: {} },
      ),
    /variant/,
  );
});
