import { withLicense } from "../../skills/playx-anything/scripts/attribution.mjs";
import { generate } from "../../skills/playx-anything/scripts/art.mjs";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const dir = fileURLToPath(new URL(".", import.meta.url));
const load = (n) => read(path.join(dir, n), "utf8");
let code = load("game.html").replace(
  "/*RULES*/",
  load("planner.js").replace(/^export /gm, ""),
);
for (const [file, token] of [
  ["boat", "SHIP_DATA"],
  ["glint", "GLOW_DATA"],
]) {
  const { png, preview } = await generate(JSON.parse(load(file + ".json")));
  code = code.replace(token, Buffer.from(png).toString("base64"));
  mkdirSync("out", { recursive: true });
  write("out/" + file + ".html", preview);
}
code = code.replace("/*SCENES*/", () =>
  [
    load("landscape.js"),
    load("../../skills/playx-anything/assets/miniature.js"),
    load("islands.js"),
  ].join("\n"),
);
write(path.join(dir, "index.html"), withLicense(code));
