import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeAnchors } from "../dist/atlas.js";
import { coverage } from "../skills/playx-anything/scripts/evidence.mjs";
import { run } from "../skills/playx-anything/scripts/quality.mjs";
import { build } from "esbuild";
import { kits } from "../src/phaser.js";
async function moduleFor(name) {
  const b = await build({
    entryPoints: ["runtime/" + name + ".ts"],
    alias: kits(""),
    format: "esm",
    bundle: true,
    write: false,
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(b.outputFiles[0].contents).toString("base64")
  );
}
test("Free clues differ from the objective. Only disclosure and confirmed recovery count", async () => {
  const { guidance, hintCost, freshClue, rewindCost, rank } =
    await moduleFor("coach");
  assert.equal(freshClue("Exit!", ["exit", "Look left"]), "Look left");
  for (const stuck of [true, false]) {
    const clue = guidance("none", stuck);
    assert.equal(rank(6, 6, true, hintCost(clue)), 3);
    assert.equal(rank(6, 6, true, hintCost(guidance(clue, stuck))), 2);
  }
  assert.equal(
    rewindCost([1, 2, 3], 4, (n) => n <= 2),
    2,
  );
});
test("Trim anchors mirror with the sprite. Action interrupts clear buffered poses", async () => {
  const { pose, ActionTrack } = await moduleFor("stagecraft");
  const anchors = normalizeAnchors([[15, 14, 40, 80]], [[25, 94]]);
  const sprite = {
    flipX: true,
    setFrame() {},
    setOrigin(x, y) {
      this.pos = [x, y];
    },
  };
  pose(sprite, 0, anchors);
  assert.deepEqual(sprite.pos, [0.75, 1]);
  assert.throws(() => normalizeAnchors([[15, 14, 40, 80]], [[2, 2]]));
  const a = new ActionTrack("idle", 2);
  a.submit("takeoff", 60);
  a.submit("land", 60);
  assert.equal(a.advance(59), "takeoff");
  assert.equal(a.advance(1), "land");
  a.submit("next", 20);
  a.submit("alarm", 25, "interrupt");
  assert.equal(a.advance(88), "alarm");
  a.submit("reset", 20, "snap");
  assert.equal(a.advance(0), "reset");
});
test("Coverage is bounded by declared assertions and keeps failed versions visible", () => {
  const c = (status) => ({ status, checkpoints: [{ id: "jump" }] });
  assert.deepEqual(
    coverage(
      ["jump", "fly"],
      [{ results: [c("supported"), c("counterexample")] }],
    ).missing,
    ["jump", "fly"],
  );
  assert.equal(
    coverage(["jump"], [{ results: [c("supported")] }]).status,
    "complete",
  );
  assert.equal(coverage([], []).status, "unmeasured");
  assert(run(["lessons", "touch"]).some((x) => x.id === "transfer"));
});

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { zipSync } from "fflate";
import { releaseEvidence } from "../skills/playx-anything/scripts/evidence.mjs";
import { digest } from "../skills/playx-anything/scripts/project.mjs";

test("Registered siblings with identical old plan names keep their own releases after a move", (t) => {
  fs.mkdirSync("out", { recursive: true });
  const base = fs.mkdtempSync(path.resolve("out", "linked-"));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  let root = path.join(base, "before");
  fs.mkdirSync(root);
  const play = (...args) =>
    JSON.parse(
      execFileSync(process.execPath, [path.resolve("cli.js"), ...args], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      }),
    );
  for (const id of ["one", "two"]) {
    const dir = path.join(root, id);
    fs.mkdirSync(dir);
    fs.mkdirSync(path.join(dir, "ship"));
    const plan = { quality: { id: "project", variant: "old" }, steps: [] };
    const write = (name, data) => fs.writeFileSync(path.join(dir, name), data);
    const source = zipSync({
      "game.ts": Buffer.from(id),
      "rules.ts": Buffer.from(id),
    });
    const game = zipSync({ "index.html": Buffer.from(id) });
    const report = {
      sha256: digest(game),
      browser: "chrome",
      mode: "controlled-raf",
      offline: "passed-for-tested-path",
      networkAttempts: 0,
      reducedMotion: false,
    };
    const quality = releaseEvidence({}, plan, {
      report,
      source,
      screenshots: {},
    });
    write("game.ts", id);
    write("rules.ts", id);
    write("offline.json", JSON.stringify(plan));
    write("ship/game.zip", game);
    write("ship/index.html", id);
    write("ship/source.zip", source);
    write("ship/report.json", JSON.stringify({ ...report, quality }));
    if (id === "one") {
      fs.mkdirSync(path.join(root, ".playx"));
      fs.writeFileSync(
        path.join(root, ".playx/session.json"),
        JSON.stringify({
          decisions: [],
          pending: {
            revision: 1,
            proposal: { stage: "final", options: [] },
            files: { "one/ship/index.html": digest("one") },
          },
        }),
      );
    }
    const record = play(
      "project",
      "bind",
      id + "/game.ts",
      id + "/ship",
      id,
      ...(id === "two" ? ["one"] : []),
    );
    assert.equal(record.revision, 1);
  }
  const moved = path.join(base, "moved");
  fs.renameSync(root, moved);
  root = moved;
  const hand = (n) => play("session", "handoff", n + "/game.ts");
  assert.equal(hand("one").pendingRevision, 1);
  assert.equal(hand("two").journal.status, "missing");
  assert.equal(hand("two").delivery[0].build, "two/ship/index.html");
  assert.equal(hand("two").identity.parent, "one");
  fs.appendFileSync(path.join(root, "two/rules.ts"), "edited");
  assert.equal(hand("two").identity.current, false);
  assert.equal(hand("two").delivery, undefined);
  assert.equal(hand("one").identity.current, true);
  assert.throws(() =>
    play("project", "bind", "two/game.ts", "one/ship", "two", "one"),
  );
});
