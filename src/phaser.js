import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { policy } from "./offline.js";
import { isThree, three, threeFile } from "./three.js";
import { withLicense } from "../skills/playx-anything/scripts/attribution.mjs";
export const runtime = fileURLToPath(
  new URL("../dist/phaser/", import.meta.url),
);
export const shared = fileURLToPath(new URL("../runtime/", import.meta.url));
export const modules = {
  "playx/feel": "feel.ts",
  "playx/stagecraft": "stagecraft.ts",
  "playx/soundscape": "soundscape.ts",
  "playx/coach": "coach.ts",
  "playx/forge": "forge-runtime.mjs",
  "playx/effects": "effects.ts",
  "playx/language": "language.ts",
  "playx/walk": "walk.ts",
  "playx/vista": "vista.ts",
};
export function kits(dir) {
  const local = path.join(dir, "vendor/playx");
  return Object.fromEntries(
    Object.entries(modules).map(([name, file]) => [
      name,
      path.join(fs.existsSync(path.join(local, file)) ? local : shared, file),
    ]),
  );
}
// Previous snapshots carry their own vendor folder.
export const attribution = [
  "vendor/LICENSE-Forge.txt",
  "vendor/NOTICE-GameFactory-3A.md",
];
const port =
  "\nModified 2D port of OpenGame OneHandInput, SafeAudioKit and GameFeel. Apache-2.0.\n";
const noWebGL = fs.readFileSync(
  new URL("../skills/playx-anything/assets/no-webgl.js", import.meta.url),
  "utf8",
);
// Imported files become part of the script. Models arrive as bytes.
export const loaders = {
  ".png": "dataurl",
  ".jpg": "dataurl",
  ".webp": "dataurl",
  ".svg": "dataurl",
  ".wav": "dataurl",
  ".mp3": "dataurl",
  ".woff2": "dataurl",
  ".glb": "binary",
};
// The pinned build behind an import of phaser or three. Nothing for another package.
export const engineFile = (name) =>
  isThree(name)
    ? path.join(three, threeFile(name))
    : name === "phaser"
      ? path.join(runtime, "engine.js")
      : undefined;
// engine names what the entry must use: "phaser", "three" or false for neither.
export async function bundleScene(entry, engine = "phaser") {
  const dir = path.dirname(entry);
  const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
  const used = new Set();
  const aliases = kits(dir);
  const b = await build({
    absWorkingDir: dir,
    entryPoints: [path.basename(entry)],
    bundle: true,
    tsconfigRaw: {
      compilerOptions: { useDefineForClassFields: true, alwaysStrict: true },
    },
    minify: true,
    format: "iife",
    target: "es2021",
    write: false,
    metafile: true,
    // esbuild adds a package wrapper around legal comments from node_modules.
    // A stable virtual source preserves the same full notices in both installs.
    alias: aliases,
    plugins: [
      {
        name: "playx-offline-engine",
        setup(b) {
          b.onResolve({ filter: /^(phaser|three)(\/|$)/ }, ({ path: name }) => {
            const file = engineFile(name);
            if (!file) return;
            used.add(isThree(name) ? "three" : "phaser");
            // A stable virtual path. The output never depends on where PlayX is installed.
            return {
              namespace: "playx",
              path: name.replace("examples/jsm", "addons"),
              pluginData: file,
              sideEffects: name === "phaser",
            };
          });
          b.onLoad({ namespace: "playx", filter: /./ }, ({ pluginData }) => ({
            loader: "js",
            contents: fs.readFileSync(pluginData, "utf8"),
          }));
        },
      },
    ],
    loader: loaders,
  });
  if (b.outputFiles.length !== 1)
    throw Error("The offline scene must have one script");
  const files = new Set(
    Object.keys(b.metafile.inputs)
      .filter((f) => !f.startsWith("playx:"))
      .map((f) => fs.realpathSync(path.resolve(dir, f))),
  );
  if (used.size > 1)
    throw Error(
      "Use Phaser or Three.js in one game. Two engines mean two clocks",
    );
  if ([...used][0] !== (engine || undefined))
    throw Error(
      engine ? `The entry must import and use ${engine}` : "Unexpected engine",
    );
  const notices = new Set();
  const beside = (kit, file) => path.join(path.dirname(aliases[kit]), file);
  if (files.has(aliases["playx/forge"])) {
    notices.add(beside("playx/forge", "LICENSE-Forge.txt"));
    files.add(beside("playx/forge", "forge-runtime.d.mts"));
  }
  // vista only borrows types from walk, which leaves no trace in the bundle.
  if (files.has(aliases["playx/vista"])) files.add(aliases["playx/walk"]);
  if (files.has(aliases["playx/effects"]))
    notices.add(beside("playx/effects", "NOTICE-GameFactory-3A.md"));
  const forge = files.has(path.join(dir, "vendor", "forge-runtime.mjs"));
  let notice = "";
  if (forge) {
    notice = read(attribution[0]) + port + read(attribution[1]);
    for (const file of attribution) files.add(path.join(dir, file));
  }
  for (const f of notices) {
    if (path.basename(f) === "NOTICE-GameFactory-3A.md") notice += port;
    notice += fs.readFileSync(f, "utf8");
    files.add(f);
  }
  if (engine)
    notice += fs.readFileSync(
      path.join(engine === "three" ? three : runtime, "LICENSE.md"),
      "utf8",
    );
  const js = b.outputFiles[0].text,
    shell = read("shell.html");
  if (
    /<\/script/i.test(js) ||
    notice.includes("-->") ||
    shell.split("/*GAME*/").length !== 2 ||
    shell.split("<title>").length !== 2
  )
    throw Error("Invalid script boundary or scene shell");
  const html =
    withLicense(
      shell
        .replace(
          "<title>",
          () =>
            '<meta http-equiv="Content-Security-Policy" content="' +
            policy +
            '">' +
            (engine === "three" ? `<script>${noWebGL}</script>` : "") +
            "<title>",
        )
        .replace("/*GAME*/", () => js),
    ) +
    "\n<!--\n" +
    notice +
    "-->";
  files.add(path.join(dir, "shell.html"));
  return { html, files };
}
