import { catalog } from "../examples/catalog.js";
import { compileGame } from "../dist/author.js";
import fs from "node:fs";
fs.mkdirSync("out", { recursive: true });
for (const g of catalog.filter(
  (row) => row.kind === "game" && row.source.endsWith(".ts"),
)) {
  const { html } = await compileGame(g.source);
  fs.writeFileSync(g.entry, html);
}
