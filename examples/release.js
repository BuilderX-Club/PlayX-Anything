// Reuse the regular release flow, including its archive checks and no-overwrite rule.
import { catalog } from "./catalog.js";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const [id, dest, ...extra] = process.argv.slice(2);
const item = catalog.find((row) => row.id === id && row.kind === "game");
if (!item || !dest || extra.length) {
  console.error(
    "npm run release:example -- <game-id> <new-directory>\n" +
      catalog
        .filter((row) => row.kind === "game")
        .map((row) => row.id)
        .join(" "),
  );
  process.exitCode = 2;
} else {
  const plan = JSON.parse(fs.readFileSync(item.plan));
  if (item.card && (!plan.promo?.title || !plan.promo?.hook)) {
    const [title, , hook] = item.card[plan.promo?.lang ?? "en"];
    plan.promo = { title, hook, ...plan.promo };
  }
  fs.mkdirSync("out", { recursive: true });
  const work = fs.mkdtempSync("out/.playx-check-");
  try {
    const file = path.join(work, "plan.json");
    fs.writeFileSync(file, JSON.stringify(plan));
    const result = spawnSync(
      process.execPath,
      [
        "cli.js",
        "--",
        "release",
        item.source.endsWith(".ts") ? item.source : item.entry,
        dest,
        file,
      ],
      { stdio: "inherit", timeout: 300000 },
    );
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
