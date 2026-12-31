// Build the pinned Three.js once, without its network path, plus one declaration file.
// Game builds then need neither node_modules nor the package's own type tree.
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import ts from "typescript";
import { bytes, inspect } from "../src/core.js";
import { addons, three as out, version } from "../src/three.js";
import { offlineLoader, threeLicense, threeRoot } from "./three-offline.mjs";

const pkg = (dir) =>
  JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
const types = path.resolve(threeRoot, "../@types/three");
for (const dir of [threeRoot, types])
  if (pkg(dir).version !== version)
    throw Error("Review Three.js before upgrading: " + dir);
fs.rmSync(out, { recursive: true, force: true });

const xr = path.resolve(types, "../webxr");
const shared = {
  bundle: true,
  format: "esm",
  target: "es2021",
  minify: true,
  // The full notice travels once, in the player's licence comment.
  legalComments: "none",
  tsconfigRaw: {},
  logLevel: "warning",
};
await build({
  ...shared,
  entryPoints: { engine: path.join(threeRoot, "build/three.module.js") },
  outdir: out,
  banner: {
    js: 'const offlineFetch=()=>Promise.reject(Error("Three.js offline: import models and images instead of loading a URL"));',
  },
  define: { fetch: "offlineFetch" },
});
await build({
  ...shared,
  entryPoints: addons.map((a) => path.join(threeRoot, "examples/jsm", a)),
  outbase: path.join(threeRoot, "examples/jsm"),
  outdir: path.join(out, "addons"),
  external: ["three"],
  plugins: [offlineLoader],
});
// The same static rules as a finished game.
for (const file of ["engine.js", ...addons.map((a) => "addons/" + a)]) {
  const code = fs
    .readFileSync(path.join(out, file), "utf8")
    .replaceAll(/from\s*"three"/g, 'from"./engine.js"');
  const { report } = inspect([
    ["index.html", bytes('<canvas></canvas><script src="game.js"></script>')],
    ["game.js", bytes(code)],
    ["engine.js", bytes("")],
  ]);
  if (report.issues.length)
    throw Error(file + " " + JSON.stringify(report.issues));
}

// One ambient file instead of 246. Relative specifiers become module names. The frame
// callback is typed by WebXR.
const root = path.join(types, "src/Three.d.ts");
const nameOf = (file) => {
  const id = path.relative(types, file).split(path.sep).join("/");
  if (file === root) return "three";
  return id
    .replace(/\.d\.ts$/, "")
    .replace(/^src\//, "three/src/")
    .replace(/^examples\/jsm\/(.*)$/, "three/addons/$1.js");
};
const queue = [
  root,
  ...addons.map((a) =>
    path.join(types, "examples/jsm", a.replace(/\.js$/, ".d.ts")),
  ),
];
const seen = new Set(queue);
const absent = /^(meshoptimizer\/|three\/webgpu$)/;
const blocks = [];
for (const file of queue) {
  const src = fs.readFileSync(file, "utf8");
  const tree = ts.createSourceFile(file, src, ts.ScriptTarget.ES2022, true);
  const edits = [];
  const link = (node) => {
    if (!node || !ts.isStringLiteral(node) || node.text === "three") return;
    if (!node.text.startsWith("."))
      throw Error(file + " needs the package " + node.text);
    const target = path
      .resolve(path.dirname(file), node.text)
      .replace(/\.js$/, "")
      .concat(".d.ts");
    if (!fs.existsSync(target)) throw Error(file + " needs " + node.text);
    if (!seen.has(target)) {
      seen.add(target);
      queue.push(target);
    }
    edits.push([node.getStart(), node.end, JSON.stringify(nameOf(target))]);
  };
  const visit = (node) => {
    // Optional decoders and the WebGPU renderer are not in this build. The few
    // options that mention them accept anything.
    const from = node.moduleSpecifier?.text;
    if (from && absent.test(from))
      return void edits.push([
        node.getStart(),
        node.end,
        (node.importClause?.namedBindings.elements ?? ["MeshoptDecoder"])
          .map((e) => e.name?.text ?? e)
          .map((n) => `export type ${n} = any; export const ${n}: any;`)
          .join(" "),
      ]);
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node))
      link(node.moduleSpecifier);
    else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
      link(node.argument.literal);
    // Everything inside an ambient module is already declared.
    else if (node.kind === ts.SyntaxKind.DeclareKeyword)
      edits.push([node.getStart(), node.end, ""]);
    ts.forEachChild(node, visit);
  };
  visit(tree);
  let text = src;
  for (const [from, to, next] of edits.sort((a, b) => b[0] - a[0]))
    text = text.slice(0, from) + next + text.slice(to);
  blocks.push(`declare module ${JSON.stringify(nameOf(file))} {\n${text}}\n`);
}
for (const a of addons)
  blocks.push(
    `declare module "three/examples/jsm/${a}" {\n  export * from "three/addons/${a}";\n}\n`,
  );
fs.writeFileSync(
  path.join(out, "three.d.ts"),
  `/*\n@types/three ${version} and @types/webxr ${pkg(xr).version}, joined into one file.\nDefinitelyTyped contributors.\n${fs.readFileSync(path.join(types, "LICENSE"), "utf8").trim()}\n*/\n` +
    fs.readFileSync(path.join(xr, "index.d.ts"), "utf8") +
    blocks.join(""),
);
fs.writeFileSync(path.join(out, "LICENSE.md"), threeLicense);
// The editor setup of a scene project. feel and stagecraft drive a Phaser camera.
const config = JSON.parse(fs.readFileSync("dist/phaser/tsconfig.json", "utf8"));
const { paths } = config.compilerOptions;
for (const name of ["phaser", "playx/feel", "playx/stagecraft"])
  delete paths[name];
paths["playx/vista"] = ["./vendor/playx/vista.ts"];
paths.three = paths["three/*"] = ["./types/three.d.ts"];
fs.writeFileSync(
  path.join(out, "tsconfig.json"),
  JSON.stringify(config, null, 2),
);
console.error(
  "Three.js offline ESM",
  fs.statSync(path.join(out, "engine.js")).size,
  "bytes, types",
  fs.statSync(path.join(out, "three.d.ts")).size,
  "in",
  blocks.length,
);
