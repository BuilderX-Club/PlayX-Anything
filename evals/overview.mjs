// This is a local review aid. No player telemetry or model calls.
import fs from "node:fs";
import path from "node:path";
import { catalog } from "../examples/catalog.js";
import { measure, fingerprint } from "./quality.mjs";
import { quality } from "../dist/quality.js";
import { reportPage } from "../skills/playx-anything/scripts/quality-report.mjs";
import { locate } from "../skills/playx-anything/scripts/project.mjs";

const root = process.argv[2];
if (!root)
  throw Error("node evals/overview.mjs <folder-with-release-subfolders>");
const results = measure(),
  games = catalog.filter((c) => c.kind === "game");
const coverage = games.map((g) => {
  const raw = locate(g.source);
  const identified = locate(g.source, { id: g.id });
  const player = locate(g.entry);
  if (
    identified.plan !== g.plan ||
    player.plan !== g.plan ||
    player.id !== g.id
  )
    throw Error("Unresolved catalog target " + g.id);
  return {
    id: g.id,
    source: g.source,
    plan: identified.plan,
    bySource: raw.status,
    byId: identified.status,
    byPlayer: player.status,
  };
});
const items = [];
for (const target of results.targets.filter((t) => t.active)) {
  const g = games.find((g) => g.id === target.id);
  const dir = path.join(root, g.id);
  const proofs = [dir + "-proof"];
  if (g.id === "canopy-lock")
    for (const key of ["contact", "visual"]) {
      const sub = path.join(root, key);
      if (fs.existsSync(sub)) proofs.push(sub);
    }
  const check = await quality(
    [
      "check",
      dir,
      ...proofs,
      "--entry",
      g.source.endsWith(".ts") ? g.source : g.entry,
      "--plan",
      g.plan,
    ],
    "zh",
  );
  if (
    check.id !== target.id ||
    check.variant !== target.variant ||
    check.checks.gameplay.category !== target.category
  )
    throw Error("Evidence target mismatch: " + g.id);
  items.push({
    ...check,
    ruleScope: { ...target, evaluator: fingerprint },
    title: JSON.parse(fs.readFileSync(g.plan)).promo?.title,
  });
}
const json = (x) => JSON.stringify(x, null, 2) + "\n";
fs.writeFileSync(
  path.join(root, "overview.json"),
  json({ schema: "playx/catalog-review/1", coverage, items }),
);
fs.writeFileSync(path.join(root, "overview.html"), reportPage(items, "zh"));
console.log(
  "Matched plans:",
  coverage.length,
  "Shared sources requiring an id:",
  coverage.filter((c) => c.bySource === "ambiguous").length,
  "Versioned comparisons:",
  items.length,
);
