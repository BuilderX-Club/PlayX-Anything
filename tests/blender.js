import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { linkedForm } from "../skills/playx-anything/scripts/playx.mjs";
import { glb } from "../skills/playx-anything/assets/glb.js";
const look = { materials: { brass: "#be6731", copper: "#a95726" } };
const models = {
  hub: [
    { ref: "blade", at: [1, 0, 0], rot: [25, 9, 13], orbit: 90, repeat: 4 },
    { socket: "axle", at: [0, 1, 0] },
  ],
  blade: [{ shape: "box", mat: "brass", size: [0.23, 0.44, 0.68] }],
};
test(
  "Opt-in background Blender renders, reopens, reports budgets and rejects an invalid shot",
  { timeout: 120000 },
  () => {
    fs.mkdirSync("out", { recursive: true });
    const dir = fs.mkdtempSync("out/blender-test-"),
      base = path.resolve(dir);
    const invoke = (...args) =>
      spawnSync(process.execPath, ["cli.js", "blender", ...args], {
        cwd: process.cwd(),
        encoding: "utf8",
        timeout: 40000,
      });
    try {
      const asset = path.join(base, "ring.glb"),
        output = path.join(base, "proof"),
        brief = path.join(base, "brief.json");
      const bytes = glb(linkedForm(models, "hub", look));
      fs.writeFileSync(asset, bytes);
      fs.writeFileSync(
        brief,
        JSON.stringify({
          threads: 2,
          views: ["play"],
          width: 160,
          samples: 2,
          limits: { triangles: 10 },
        }),
      );
      const a = invoke(asset, output, brief);
      assert.equal(a.status, 0, a.stderr);
      const r = JSON.parse(fs.readFileSync(path.join(output, "report.json")));
      assert(r.reopened);
      assert.equal(r.metrics.uniqueMeshes, 1);
      assert.equal(r.metrics.triangles, 48);
      assert(r.warnings.some((w) => w.includes("triangles")));
      assert.equal(r.views.length, 1);
      assert(fs.statSync(path.join(output, r.views[0].file)).size > 100);
      assert.notEqual(invoke(asset, output, brief).status, 0);
      fs.writeFileSync(brief, JSON.stringify({ views: ["camera"] }));
      const blocked = path.join(base, "bad");
      assert.notEqual(
        invoke(path.join(output, "editable.blend"), blocked, brief).status,
        0,
      );
      assert.equal(
        JSON.parse(fs.readFileSync(path.join(blocked, "report.json"))).status,
        "blocked",
      );
      assert.deepEqual(fs.readFileSync(asset), Buffer.from(bytes));
    } finally {
      fs.rmSync(base, { force: true, recursive: true });
    }
  },
);
