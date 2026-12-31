import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  threeLicense,
  threeOffline,
  offlineMeta,
} from "../../../scripts/three-offline.mjs";
import { withLicense } from "../../../skills/playx-anything/scripts/attribution.mjs";
const root = new URL("./", import.meta.url);
const game = await threeOffline(fileURLToPath(root), {
  entryPoints: ["main.ts"],
});
const glb = fs.readFileSync(new URL("../loop/Ruby.glb", root), "base64");
const tex = Object.fromEntries(
  fs
    .readdirSync(new URL("tex/", root))
    .sort()
    .filter((f) => f.endsWith(".webp"))
    .map((f) => [
      f.slice(0, -5),
      "data:image/webp;base64," +
        fs.readFileSync(new URL("tex/" + f, root), "base64"),
    ]),
);
const page = fs
  .readFileSync(new URL("shell.html", root), "utf8")
  .replace("<title>", offlineMeta + "<title>")
  .replace(
    "/*GAME*/",
    () =>
      "const textures=" +
      JSON.stringify(tex) +
      ';const baked="' +
      glb +
      '";\n' +
      game,
  );
const html = withLicense(
  page +
    "\n<!--\nPlayX · Ruby model and walk · CC-BY-4.0\nLandscape texture maps by Poly Haven contributors (CC0) · see NOTICE.md\nSFX adapted from OpenGame · Apache-2.0\nThree.js · MIT\n" +
    threeLicense +
    "\n-->",
);
fs.mkdirSync(new URL("../../../out/", root), { recursive: true });
for (const path of [
  "../index.html",
  "../../../out/Canopy-Lock.html",
  "../../../out/Wild-Vale.html",
])
  fs.writeFileSync(new URL(path, root), html);
