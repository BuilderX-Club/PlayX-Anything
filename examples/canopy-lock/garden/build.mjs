import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import {
  threeLicense,
  threeOffline,
  offlineMeta,
} from "../../../scripts/three-offline.mjs";
import { withLicense } from "../../../skills/playx-anything/scripts/attribution.mjs";
const dir = path.dirname(fileURLToPath(import.meta.url));
const js = await threeOffline(dir, { entryPoints: ["main.ts"] });
const html = fs.readFileSync(path.join(dir, "shell.html"), "utf8");
const notice =
  "\n<!--\nChroma Garden · original procedural island and creature · PlayX · CC-BY-4.0\nSFX adapted from OpenGame (Apache-2.0). Three.js runtime MIT\n" +
  threeLicense +
  "\n-->\n";
const out = path.resolve(dir, "../../../out");
fs.mkdirSync(out, { recursive: true });
const render = (code) =>
  withLicense(
    html
      .replace("<title>", () => offlineMeta + "<title>")
      .replace("/*GAME*/", () => code) + notice,
  );
if (process.argv[2]) {
  const plate = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  // This visual plate belongs only in the local review copy.
  const preview =
    render(
      "window.plate=" +
        JSON.stringify(plate).replaceAll("<", "\\u003c") +
        ";\n" +
        js,
    ) +
    "\n<!-- Reference footage supplied for local visual review only. Excluded from the PlayX license. -->";
  fs.writeFileSync(process.argv[3], preview, { flag: "wx" });
} else {
  fs.writeFileSync(path.join(out, "tea-garden.html"), render(js));
}
