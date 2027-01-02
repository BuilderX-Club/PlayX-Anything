import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

fs.mkdirSync("out", { recursive: true });
const dir = path.resolve(fs.mkdtempSync("out/cost-"));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
await build({
  entryPoints: ["evals/cost.ts"],
  platform: "node",
  format: "esm",
  outfile: dir + "/cost.mjs",
  logLevel: "silent",
});
const { addMark, collect, check, report, template, totals } = await import(
  pathToFileURL(dir + "/cost.mjs").href
);
const at = (s) => new Date(Date.UTC(2026, 11, 31, 0, 0, s)).toISOString();
const marks = [
  { phase: "playable", at: at(0) },
  { phase: "production", at: at(30) },
  { phase: "playable", at: at(50) },
  { phase: "stop", at: at(60) },
];
const call = (id, s, usage, model = "model-a") =>
  JSON.stringify({
    type: "assistant",
    timestamp: at(s),
    cwd: "/private/creator",
    message: { id, model, usage, content: [{ type: "text", text: "secret" }] },
  });
const usage = (fresh, write, read, output) => ({
  input_tokens: fresh,
  cache_creation_input_tokens: write,
  cache_read_input_tokens: read,
  output_tokens: output,
});
const log = [
  call("before", -5, usage(9, 9, 9, 9)),
  // One response is logged once per content block. Count it once, with its final usage.
  call("a", 5, usage(10, 100, 1000, 3)),
  call("a", 6, usage(10, 100, 1000, 40)),
  JSON.stringify({
    type: "user",
    timestamp: at(7),
    message: { content: [{ type: "tool_result", content: "四字回传" }] },
  }),
  // A screenshot counts as one image. Its Base64 length is not a text cost.
  JSON.stringify({
    type: "user",
    timestamp: at(8),
    message: {
      content: [
        {
          type: "tool_result",
          content: [
            { type: "text", text: "ok" },
            { type: "image", source: { data: "A".repeat(90000) } },
          ],
        },
      ],
    },
  }),
  call("b", 31, usage(1, 0, 1100, 7)),
  call("c", 55, usage(2, 0, 1200, 5)),
  call("fake", 56, usage(0, 0, 0, 0), "<synthetic>"),
  call("after", 61, usage(9, 9, 9, 9)),
].join("\n");

test("A run is split by phase, repeats are merged and cached input stays inside input", () => {
  const ledger = collect(marks, [log], "blank");
  const { playable, production, rework } = ledger.phases;
  assert.deepEqual(playable, {
    seconds: 40,
    calls: 2,
    input: 2312,
    cachedInput: 2200,
    output: 45,
    toolReturnBytes: 14,
    toolReturnImages: 1,
    mediaCostUSD: null,
  });
  assert.equal(production.calls, 1);
  assert.equal(production.toolReturnBytes, 0);
  assert.equal(rework.calls, 0);
  const t = totals(ledger);
  assert.equal(t.uncachedInput.value, 113);
  assert.equal(t.uncachedPlusOutput.value, 165);
  assert.equal(t.uncachedPlusOutput.partial, false);
  assert.deepEqual(ledger.models, ["model-a"]);
  assert.doesNotMatch(JSON.stringify(ledger), /secret|creator|四字|"a"/);
});
test("Unmeasured values stay visible and are never reported as zero", () => {
  const empty = template("manual");
  assert.equal(totals(empty).output.value, null);
  assert.match(report([empty]), /\|模型调用\|未测\|未测\|未测\|未测\|未测\|/);
  const zero = template("zero");
  for (const row of Object.values(zero.phases)) row.mediaCostUSD = 0;
  assert.match(report([zero]), /\|媒体成本（美元）\|0\|0\|0\|0\|0\|/);
});
test("Impossible ledgers and unfinished runs fail", () => {
  const bad = template();
  Object.assign(bad.phases.playable, { input: 5, cachedInput: 6 });
  assert.throws(() => check(bad), /part of input/);
  bad.phases.playable.cachedInput = null;
  assert.throws(() => check(bad), /part of input/);
  assert.throws(() => collect(marks.slice(0, 2), [log]), /stop/);
  assert.throws(() => collect(marks, [""]), /No model calls/);
  assert.throws(() => addMark([], "delivery"), /playable/);
  assert.throws(() => addMark(marks, "rework"), /stopped/);
  assert.throws(() => addMark(marks.slice(0, 1), "art"), /Phase/);
  assert.equal(addMark([], "playable")[0].phase, "playable");
});
