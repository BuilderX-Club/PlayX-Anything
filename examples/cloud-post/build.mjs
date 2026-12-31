// Both renderers must pass the same offline checks.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundleScene } from "../../src/phaser.js";
import { inspect, bytes } from "../../src/core.js";
import { seal } from "../../src/offline.js";

const dir = path.dirname(fileURLToPath(import.meta.url));

const out = path.resolve(dir, "../../out/cloud-post");
fs.mkdirSync(out, { recursive: true });
const stats = {};
for (const mode of ["control", "game"]) {
  const engine = mode === "game";
  const { html } = await bundleScene(path.join(dir, mode + ".ts"), engine && "phaser");
  fs.writeFileSync(path.join(out, mode + ".html"), html);

  const checked = inspect([["index.html", bytes(html)]]);
  if (!checked.archive) throw Error(JSON.stringify(checked.report.issues));
  const sealed = seal(checked);
  if (!sealed.archive) throw Error(JSON.stringify(sealed.report.issues));
  fs.writeFileSync(path.join(out, mode + ".zip"), sealed.archive);
  stats[mode] = sealed.report;
}
fs.writeFileSync(path.join(out, "static.json"), JSON.stringify(stats, null, 2));
console.log(
  stats.control.size,
  stats.game.size,
  stats.game.status,
  stats.game.issues.length,
);
