import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { activate } from "../platforms/cloudflare/activate.js";
import { cloudflare } from "../src/cloudflare.js";
import { reviewPlan } from "../src/offline.js";
import { moments } from "../src/promo.js";
function temp(t) {
  fs.mkdirSync("out", { recursive: true });
  const folder = fs.mkdtempSync("out/launch-");
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}
test("Promo uses post-input moments and validates selected captures", () => {
  const steps = [
    { key: "x" },
    { expect: { selector: "p", text: "ok" } },
    { capture: "hit" },
  ];
  assert.deepEqual([...moments(steps)], [2]);
  reviewPlan({ steps, promo: { shots: ["hit"] } });
  for (const promo of [
    { shots: ["absent"] },
    { shots: ["hit", "hit"] },
    { lang: "invalid" },
    null,
  ])
    assert.throws(() => reviewPlan({ steps, promo }));
});
test("Reject unverified archives and ambiguous actions before running cf", async (t) => {
  const folder = temp(t);
  fs.writeFileSync(
    path.join(folder, "report.json"),
    '{"offline":"not-tested"}',
  );
  fs.writeFileSync(path.join(folder, "game.zip"), "changed");
  for (const args of [
    [],
    ["--publish", "--dry-run"],
    ["--publish"],
    ["--publish", "--url", "https://other.test.workers.dev"],
    ["--dry-run"],
  ])
    await assert.rejects(
      cloudflare([folder, "demo", ...args]),
      /cloudflare|--url|offline/,
    );
});
function fixture(t) {
  const folder = temp(t);
  const target = {
    mode: "--publish",
    profile: "default",
    name: "demo",
    url: "https://demo.test.workers.dev",
    tag: "playx-test",
  };
  const state = { calls: 0, account: "a", text: "game" };
  const cf = ([, op]) => {
    if (op === "whoami")
      return {
        authenticated: true,
        profile: { name: "default" },
        accounts: [{ id: state.account }],
      };
    if (op === "list") return [];
    if (op === "get")
      return state.id
        ? { name: "demo", subdomain: { url: "https://demo.test.workers.dev" } }
        : null;
    if (op === "deployments")
      return [
        {
          versions: [{ percentage: state.weight ?? 100, version_id: state.id }],
        },
      ];
    if (op === "versions")
      return { id: state.id, annotations: { "workers/tag": state.tag } };
    throw Error(op);
  };
  const deploy = () => {
    state.calls++;
    state.id = crypto.randomUUID();
    state.tag = target.tag;
  };
  const run = () =>
    activate({
      cf,
      deploy,
      target,
      folder,
      index: Buffer.from("game"),
      read: async () => new Response(state.text),
      retries: 1,
    });
  return { state, target, run, folder };
}
test("Cloudflare preflight, pending recovery, idempotency, update and drift", async (t) => {
  const { state, target, run, folder } = fixture(t);
  target.mode = "--remote-check";
  await run();
  assert.deepEqual(fs.readdirSync(folder), []);
  assert.equal(state.calls, 0);
  target.mode = "--publish";
  state.text = "old";
  await assert.rejects(run(), /unverified/);
  state.text = "game";
  const first = await run();
  assert(first.alreadyActive);
  await run();
  assert.equal(state.calls, 1);
  target.tag = "playx-next";
  assert.equal((await run()).previous, first.version);
  assert.equal(state.calls, 2);
  state.account = "b";
  await assert.rejects(run(), /workspace/);
  state.account = "a";
  state.weight = 50;
  await assert.rejects(run(), /active version/);
  state.weight = 100;
  state.id = crypto.randomUUID();
  await assert.rejects(run(), /changed/);
  assert.equal(state.calls, 2);
});
test("Never overwrite an unrelated Worker", async (t) => {
  const { state, run } = fixture(t);
  state.id = crypto.randomUUID();
  await assert.rejects(run(), /workspace/);
  assert.equal(state.calls, 0);
});
test("Cloudflare discovers a suffix during read-only preflight and detects mismatch", async (t) => {
  const { target, state, run } = fixture(t);
  target.mode = "--remote-check";
  await run();
  target.mode = "--publish";
  await run();
  const url = target.url;
  target.mode = "--remote-check";
  delete target.url;
  assert.equal((await run()).url, url);
  target.url = "https://demo.another.workers.dev";
  await assert.rejects(run(), /origin/);
  assert.equal(state.calls, 1);
});
test("Changed ZIP, reserved files and modified cf output fail closed", async (t) => {
  const { createHash } = await import("node:crypto");
  const { zipSync } = await import("fflate");
  const { profile } = await import("../src/profile.js");
  const folder = temp(t);
  const html = Buffer.from("<canvas></canvas>");
  function write(extra = {}, bad = false, kind = profile) {
    const zip = zipSync({ "index.html": html, ...extra });
    fs.writeFileSync(path.join(folder, "game.zip"), zip);
    fs.writeFileSync(
      path.join(folder, "report.json"),
      JSON.stringify({
        profile: kind.id,
        offline: "passed-for-tested-path",
        steps: 2,
        networkAttempts: 0,
        sha256: bad
          ? "changed"
          : createHash("sha256").update(zip).digest("hex"),
      }),
    );
  }
  let builds = 0;
  const dry = () =>
    cloudflare([folder, "demo", "--dry-run"], "en", () => (args, cwd) => {
      builds++;
      assert(args.includes("--dry-run"));
      const root = path.join(cwd, ".cloudflare/output/v1/workers/default");
      fs.mkdirSync(path.join(root, "assets"), { recursive: true });
      fs.writeFileSync(
        path.join(root, "worker.config.json"),
        '{"name":"demo"}',
      );
      fs.writeFileSync(path.join(root, "assets/index.html"), "different");
    });
  write({}, true);
  await assert.rejects(dry(), /offline/);
  write({ _headers: html });
  await assert.rejects(dry(), /reserved/);
  write();
  await assert.rejects(dry(), /differs/);
  assert.equal(builds, 1);
  // A larger scene release is accepted only when its page declares one.
  write({}, false, profile.scene);
  await assert.rejects(dry(), /Invalid/);
  assert.equal(builds, 1);
  write(
    { "index.html": Buffer.from(profile.scene.mark + html) },
    false,
    profile.scene,
  );
  await assert.rejects(dry(), /differs/);
  assert.equal(builds, 2);
});
test("Failed output leaves no partial delivery and retries preserve existing files", async (t) => {
  const { writeRelease } = await import("../src/release.js");
  const folder = temp(t),
    dest = path.join(folder, "delivery");
  const draft = { archive: Buffer.from("archive"), manifest: {} };
  assert.throws(() =>
    writeRelease(dest, draft, {}, { screenshots: { "bad.png": null } }),
  );
  assert.deepEqual(fs.readdirSync(folder), []);
  writeRelease(dest, draft, {}, {});
  assert.throws(() => writeRelease(dest, draft, {}, {}), { code: "EEXIST" });
  assert.deepEqual(fs.readdirSync(folder), ["delivery"]);
  assert.equal(fs.readFileSync(path.join(dest, "game.zip"), "utf8"), "archive");
});
test("All gallery games have a validated plan and distinct entry", async () => {
  const { catalog, validateCatalog } = await import("../examples/catalog.js");
  for (const row of catalog) {
    if (row.kind === "game") reviewPlan(JSON.parse(fs.readFileSync(row.plan)));
  }
  const a = catalog[0];
  assert.throws(() => validateCatalog([a, a]), /duplicate/);
  assert.throws(() => validateCatalog([{ ...a, plan: null }]), /plan/);
  assert.throws(
    () => validateCatalog([{ ...a, card: { ...a.card, en: [] } }]),
    /card/,
  );
  assert.throws(
    () => validateCatalog([{ ...a, entry: "out/../game.html" }]),
    /build/,
  );
});
test("Edit points stay in order and never claim a pause or a pre-input animation", async () => {
  const { edits, recorder } = await import("../src/trailer.js");
  const check = (text) => ({ expect: { selector: "#state", text } });
  const action = { key: "x" };
  const steps = [
    { tick: 20 },
    check("title"),
    action,
    { tick: 45 },
    check("pause"),
    action,
    { tick: 190 },
    check("lost"),
    action,
    { tick: 182 },
    check("retry"),
    action,
    { tick: 220 },
    check("level 2"),
    action,
    { tick: 230 },
    check("won"),
  ];
  const cuts = edits(steps);
  assert.equal(cuts.length, 3);
  assert.equal(cuts[0].from, 75);
  assert.equal(cuts[2].step, steps.length);
  assert(
    cuts.every(
      (c, i) => c.to - c.from <= 180 && (!i || cuts[i - 1].to <= c.from),
    ),
  );
  assert.deepEqual(edits([{ tick: 120 }, check("title")]), []);
  assert.equal(
    recorder({ steps, fixedClock: true, promo: { trailer: false } }),
    undefined,
  );
  assert.equal(recorder({ steps }), undefined);
  assert.throws(() =>
    reviewPlan({ steps, fixedClock: true, promo: { trailer: "maybe" } }),
  );
});

test("Study metadata is bilingual, references a known group and matches the release title", async () => {
  const { catalog, validateCatalog } = await import("../examples/catalog.js");
  const games = catalog.filter((g) => g.study);
  for (const g of games) {
    const plan = JSON.parse(fs.readFileSync(g.plan));
    assert.equal(g.study[plan.promo.lang][0], plan.promo.title);
  }
  const [item] = games;
  for (const change of [
    { en: ["Missing prompt"] },
    { zh: ["", ""] },
    { group: "unknown" },
  ])
    assert.throws(
      () => validateCatalog([{ ...item, study: { ...item.study, ...change } }]),
      /Incomplete study/,
    );
});
test("The canvas builder ships just the requested environment once, independently of the topic", async () => {
  const { canvasGame } =
    await import("../skills/playx-anything/scripts/stage.mjs");
  const source = (ref) => "function createGame(){" + ref + "}";
  const plate = (id) =>
    fs.readFileSync(
      "skills/playx-anything/assets/landscapes/" + id + ".webp",
      "base64",
    );
  assert.ok(!canvasGame(source("")).includes("backdropAssets"));
  for (const [one, two] of [
    ["marsh", "moonhouse"],
    ["moonhouse", "marsh"],
  ]) {
    const html = canvasGame(source(('backdropKit("' + one + '");').repeat(2)));
    assert.equal(html.split(plate(one)).length, 2);
    assert.ok(!html.includes(plate(two)));
  }
  assert.throws(
    () => canvasGame(source('backdropKit("missing-plate")')),
    /ENOENT/,
  );
});
test("A recorded shot that never changes is told apart from a pause", async () => {
  const { lively, recorder } = await import("../src/trailer.js");
  // The screen moves until tick 30, rests to 90, moves once more, then stays still.
  const screen = (tick) => (tick <= 30 ? tick : tick <= 90 ? 30 : 91);
  let tick = 0;
  const page = { screenshot: async () => Buffer.from([screen(tick)]) };
  const cuts = [
    { from: 0, to: 120, step: 1 },
    { from: 120, to: 180, step: 2 },
  ];
  const reel = recorder({ fixedClock: true, steps: [] }, { cuts });
  for (const n of [100, 80])
    await reel.advance(n, async (more) => void (tick += more), page);
  assert.deepEqual(reel.shots, [
    { moves: 10, still: 60, frames: 48 },
    { moves: 0, still: 57, frames: 28 },
  ]);
  const film = lively(reel);
  assert.deepEqual(film.cuts, [cuts[0]]);
  assert.deepEqual(film.frames, reel.frames.slice(0, 48));
  // With nothing better the film stays, and playx verify reports it.
  const still = { cuts: [cuts[1]], shots: [reel.shots[1]], frames: [1] };
  assert.deepEqual(lively(still), still);
});
