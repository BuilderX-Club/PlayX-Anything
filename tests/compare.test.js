import { test } from "node:test";
import assert from "node:assert/strict";
import { template, compare, median } from "../evals/compare.mjs";
function sample(model) {
  const s = template();
  Object.assign(s, {
    host: "mock",
    model,
    budget: "fixture",
    skillCommit: "fixture",
    device: "test",
  });
  for (const r of s.runs)
    Object.assign(r, {
      plays: true,
      offline: true,
      creatorControl: true,
      sourceRule: true,
      visualRead: true,
      minutes: 2,
      evidence: "synthetic test fixture",
    });
  return s;
}
test("Matched model trials: offline or creator-control loss blocks promotion", () => {
  const a = sample("a"),
    b = sample("b");
  assert.equal(compare(a, b).pairs, 24);
  b.runs[0].offline = false;
  assert.equal(compare(a, b).decision, "block");
  b.runs[0].offline = true;
  b.runs[2].visualRead = false;
  assert.equal(compare(a, b).decision, "investigate");
  b.runs[0].creatorControl = false;
  assert.equal(compare(a, b).decision, "block");
});
test("Cannot publish a comparison with cherry-picked runs or confounded settings", () => {
  const a = sample("a"),
    b = sample("b");
  b.runs.pop();
  assert.throws(() => compare(a, b), /every run/);
  assert.throws(
    () => compare(a, { ...sample("b"), skillCommit: "different" }),
    /exactly one/,
  );
  assert.throws(
    () => compare(a, { ...sample("b"), device: "different" }),
    /Unmatched/,
  );
  assert.throws(() => compare(a, template()), /Missing/);
  const free = sample("a");
  free.runs.forEach((row) => (row.mode = "free"));
  assert.equal(compare(a, free).changed, "mode");
});
test("V2 reports paired play evidence and refuses inferred or missing observations", () => {
  function trial(model) {
    const set = sample(model);
    set.protocol = 2;
    for (const row of set.runs)
      Object.assign(row, {
        artDirection: true,
        inputFeedback: true,
        replayChoice: true,
        observations: {
          art: "synthetic silhouette",
          action: "synthetic cue",
          replay: "synthetic second move",
        },
      });
    return set;
  }
  const a = trial("one"),
    b = trial("two");
  b.runs[0].inputFeedback = false;
  b.runs[1].replayChoice = false;
  b.runs[2].artDirection = false;
  const report = compare(a, b);
  assert.equal(report.decision, "investigate");
  assert.equal(report.review.length, 3);
  assert.deepEqual(report.metrics.replayChoice.losses, ["humor#2"]);
  assert.throws(() => compare(sample("one"), b), /protocol/);
  b.runs[0].plays = false;
  assert.throws(() => compare(a, b), /Unplayable/);
  b.runs[0].replayChoice = false;
  b.runs[0].observations.art = " ";
  assert.throws(() => compare(a, b), /observation/);
  assert.equal(template(2).runs[0].replayChoice, null);
});

test("Motion reviews escape labels, keep both recordings inline, and reject invalid frame rates", async () => {
  const { motionReview } =
    await import("../skills/playx-anything/scripts/compare.mjs");
  const clip = Buffer.from("000000206674797069736f6d00000000", "hex");
  const rows = [
    { name: "</script><em>Injected</em>", before: clip, after: clip },
  ];
  const page = motionReview(rows, {
    fps: 20,
    lang: "zh",
    title: "Light & shadow",
  });
  assert.ok(page.includes("Light &amp; shadow"));
  assert.ok(!page.includes("<em>Injected"));
  assert.ok(page.includes("media-src data:"));
  assert.equal(page.split(clip.toString("base64")).length, 3);
  for (const fps of [-1, 0, Infinity, undefined])
    assert.throws(() => motionReview(rows, { fps }));
  assert.throws(
    () => motionReview([{ ...rows[0], before: "file.mp4" }], { fps: 24 }),
    /MP4/,
  );
});

test("Median handles odd and even sample counts", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
});
