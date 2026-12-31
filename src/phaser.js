import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { policy } from "./offline.js";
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
export async function bundleScene(entry, engine = true) {
  const dir = path.dirname(entry);
  const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
  const engineFile = path.join(runtime, "engine.js");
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
        name: "playx-offline-phaser",
        setup(b) {
          b.onResolve({ filter: /^phaser$/ }, () => ({
            namespace: "playx",
            path: "engine.js",
          }));
          b.onLoad({ namespace: "playx", filter: /^engine\.js$/ }, () => ({
            loader: "js",
            contents: fs.readFileSync(engineFile, "utf8"),
          }));
        },
      },
    ],
    loader: {
      ".png": "dataurl",
      ".jpg": "dataurl",
      ".webp": "dataurl",
      ".svg": "dataurl",
      ".wav": "dataurl",
    },
  });
  if (b.outputFiles.length !== 1)
    throw Error("The offline scene must have one script");
  const inputs = new Set(Object.keys(b.metafile.inputs));
  const hasEngine = inputs.delete("playx:engine.js");
  const files = new Set(
    [...inputs].map((f) => fs.realpathSync(path.resolve(dir, f))),
  );

  if (engine !== hasEngine)
    throw Error("Phaser entry must import and use phaser");
  const notices = new Set();
  if (files.has(aliases["playx/forge"])) {
    notices.add(
      path.join(path.dirname(aliases["playx/forge"]), "LICENSE-Forge.txt"),
    );
    files.add(
      path.join(path.dirname(aliases["playx/forge"]), "forge-runtime.d.mts"),
    );
  }
  if (files.has(aliases["playx/effects"]))
    notices.add(
      path.join(
        path.dirname(aliases["playx/effects"]),
        "NOTICE-GameFactory-3A.md",
      ),
    );
  const forge = files.has(path.join(dir, "vendor", "forge-runtime.mjs"));
  let notice = "";
  if (forge) {
    notice =
      read(attribution[0]) +
      "\nModified 2D port of OpenGame OneHandInput, SafeAudioKit and GameFeel. Apache-2.0.\n" +
      read(attribution[1]);
    for (const file of attribution) files.add(path.join(dir, file));
  }
  for (const f of notices) {
    if (path.basename(f) === "NOTICE-GameFactory-3A.md")
      notice +=
        "\nModified 2D port of OpenGame OneHandInput, SafeAudioKit and GameFeel. Apache-2.0.\n";
    notice += fs.readFileSync(f, "utf8");
    files.add(f);
  }
  if (engine)
    notice += fs.readFileSync(path.join(runtime, "LICENSE.md"), "utf8");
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
            '"><title>',
        )
        .replace("/*GAME*/", () => js),
    ) +
    "\n<!--\n" +
    notice +
    "-->";
  files.add(path.join(dir, "shell.html"));
  return { html, files };
}
