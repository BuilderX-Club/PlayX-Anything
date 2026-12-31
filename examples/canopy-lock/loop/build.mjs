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
const glb = fs.readFileSync(new URL("Ruby.glb", root), "base64");
const page = fs
  .readFileSync(new URL("shell.html", root), "utf8")
  .replace("<title>", offlineMeta + "<title>")
  .replace("/*GAME*/", () => 'const baked="' + glb + '";\n' + game);
const html = withLicense(
  page +
    "\n<!--\nPlayX · Ruby model, walk and island artwork · CC-BY-4.0\nSFX adapted from OpenGame · Apache-2.0\nThree.js · MIT\n" +
    threeLicense +
    "\n-->",
);
fs.mkdirSync(new URL("../../../out/", root), { recursive: true });
for (const path of ["../../../out/Tail-Loop.html"])
  fs.writeFileSync(new URL(path, root), html);
