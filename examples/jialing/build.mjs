// Authoring dependencies are pinned at repository level. The player has no external files.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { withLicense } from "../../skills/playx-anything/scripts/attribution.mjs";
const here = dirname(fileURLToPath(import.meta.url));
const req = createRequire(import.meta.url);
const three = fs.readFileSync(
  resolve(dirname(req.resolve("three")), "../LICENSE"),
  "utf8",
);
if (
  three.trim() !==
  fs.readFileSync(resolve(here, "THREE-LICENSE.txt"), "utf8").trim()
)
  throw Error("Review the Three.js license before rebuilding.");
const result = await build({
  absWorkingDir: here,
  tsconfigRaw: {},
  entryPoints: ["drive.js"],
  bundle: true,
  format: "iife",
  target: "es2021",
  minify: true,
  legalComments: "inline",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
});
// Three.js shader chunks contain padded preprocessor lines.
const script = result.outputFiles[0].text.replace(/[ \t]+$/gm, "");
if (/<\/script/i.test(script)) throw Error("Unexpected script boundary");
const html = fs
  .readFileSync(resolve(here, "shell.html"), "utf8")
  .replace("/*ENGINE*/", () => script);
const player = withLicense(html + "\n<!-- Three.js\n" + three + "\n-->\n");
fs.writeFileSync(resolve(here, "index.html"), player);
fs.mkdirSync(resolve(here, "../../out"), { recursive: true });
fs.writeFileSync(resolve(here, "../../out/jialing.html"), player);
