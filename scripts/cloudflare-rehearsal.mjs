// No cloud profile or network reads: use the real local cf build, then simulate
// the remote control plane and homepage using only bytes in the two tested ZIPs.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { unzipSync } from "fflate";
import { activate } from "../platforms/cloudflare/activate.js";
import { cloudflare } from "../src/cloudflare.js";
const [first, next, output] = process.argv.slice(2);
if (!output)
  throw Error("node scripts/cloudflare-rehearsal.mjs <v1> <v2> <new-output>");
fs.mkdirSync(output);
const name = "playx-cloud-post-drill";
const builds = [];
for (const dir of [first, next]) {
  const report = await cloudflare([dir, name, "--dry-run"]);
  const index = unzipSync(fs.readFileSync(path.join(dir, "game.zip")))[
    "index.html"
  ];
  assert.equal(
    report.sha256,
    JSON.parse(fs.readFileSync(path.join(dir, "promo/manifest.json"))).sha256,
  );
  builds.push({ index, report });
}
assert.notEqual(builds[0].report.sha256, builds[1].report.sha256);
let live,
  uploads = 0;
const simulatedUrl = "https://" + name + ".local-test.workers.dev";
const results = [];
for (const [step, i] of [
  ["first", 0],
  ["retry", 0],
  ["update", 1],
  ["restore", 0],
]) {
  const { report, index } = builds[i];
  const before = live;
  const receipt = await activate({
    folder: output,
    target: { ...report, url: simulatedUrl, mode: "local-simulation" },
    index,
    cf: ([cmd, op]) => {
      if (cmd === "auth" && op === "whoami")
        return {
          authenticated: true,
          profile: { name: "default" },
          accounts: [{ id: "local-simulation" }],
        };
      if (op === "list") return [];
      if (op === "get")
        return live ? { name, subdomain: { url: simulatedUrl } } : null;
      if (op === "deployments")
        return [{ versions: [{ version_id: live.id, percentage: 100 }] }];
      if (op === "versions")
        return { id: live.id, annotations: { "workers/tag": live.tag } };
      throw Error("No real cloud call allowed");
    },
    deploy: () => {
      uploads++;
      live = { id: randomUUID(), tag: report.tag, index };
    },
    read: async (u) => {
      assert.equal(u, simulatedUrl + "/");
      return new Response(live.index);
    },
    retries: 1,
  });
  assert.equal(receipt.alreadyActive, step === "retry");
  if (step === "update" || step === "restore")
    assert.equal(receipt.previous, before.id);
  assert.deepEqual(live.index, index);
  results.push({
    step,
    tag: report.tag,
    version: live.id,
    previous: receipt.previous,
    uploaded: !receipt.alreadyActive,
    homepageMatched: true,
  });
}
assert.equal(uploads, 3);
assert.deepEqual(live.index, builds[0].index);
const evidence = {
  mode: "local-only",
  realOperations: ["cf deploy --dry-run", "ZIP digest and file comparisons"],
  simulated: ["account", "Worker", "live traffic", "HTTP response", "receipt"],
  publicUrl: null,
  builds: builds.map((b) => b.report),
  results,
};
fs.writeFileSync(
  path.join(output, "rehearsal.json"),
  JSON.stringify(evidence, null, 2),
);
console.log(evidence);
