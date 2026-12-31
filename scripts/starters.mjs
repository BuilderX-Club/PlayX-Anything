// Create each editable template from the exact release graph. No media, test files,
// or private author data enter the template merely by being under examples/.
import fs from "node:fs";
import path from "node:path";
import { unzipSync } from "fflate";
import { catalog } from "../examples/catalog.js";
import { compileGame, sourceArchive } from "../dist/author.js";
import { reviewPlan } from "../src/offline.js";
const dest = "dist/phaser/starters";
fs.rmSync(dest, { force: true, recursive: true });
for (const item of catalog.filter((g) => g.starter === true)) {
  const game = await compileGame(item.source);
  const plan = JSON.parse(fs.readFileSync(item.plan));
  reviewPlan(plan);
  const files = unzipSync(sourceArchive(game, plan));
  if (!game.scene || !files["game.ts"])
    throw Error("Invalid scene template " + item.id);
  for (const [name, data] of Object.entries(files)) {
    if (name.startsWith("types/") || name === "BUILD.txt") continue;
    const file = path.join(dest, item.id, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data, { flag: "wx" });
  }
}
