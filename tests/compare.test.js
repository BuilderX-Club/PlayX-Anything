import { test } from "node:test";
import assert from "node:assert/strict";
import { template, compare } from "../evals/compare.mjs";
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
