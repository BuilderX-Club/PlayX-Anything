import {
  bundleScene,
  runtime,
  attribution,
  shared,
  kits,
} from "../src/phaser.js";
import { isThree, three, threeFile } from "../src/three.js";
import ts from "typescript";
import { zipSync } from "fflate";
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  stageSetup,
  stageShell,
} from "../skills/playx-anything/scripts/stage.mjs";

const skill = fileURLToPath(
  new URL("../skills/playx-anything/", import.meta.url),
);
const starter = path.join(skill, "starter");
type Engine = "phaser" | "three";
const typings: Record<Engine, string[]> = {
  phaser: ["matter.d.ts", "phaser.d.ts"].map((f) => path.join(runtime, f)),
  three: [path.join(three, "three.d.ts")],
};
export function createProject(
  folder: string,
  canvas = false,
  template = "blank",
) {
  const source = canvas ? starter : path.join(runtime, "starters", template);
  if (
    !/^[a-z0-9-]+$/.test(template) ||
    !fs.existsSync(path.join(source, "game.ts"))
  )
    throw Error("Unknown game starter: " + template);
  if (!folder || folder.startsWith("-"))
    throw Error("playx create <new-folder>");
  fs.mkdirSync(folder);
  fs.cpSync(source, folder, {
    recursive: true,
  });
  if (!canvas) {
    fs.mkdirSync(path.join(folder, "types"));
    const config = fs.readFileSync(path.join(folder, "tsconfig.json"), "utf8");
    for (const file of typings[config.includes('"three"') ? "three" : "phaser"])
      fs.copyFileSync(file, path.join(folder, "types", path.basename(file)));
    fs.copyFileSync(
      path.join(starter, "assets.d.ts"),
      path.join(folder, "assets.d.ts"),
    );
  }
}
type Finding = {
  level: "excluded" | "review";
  topic: string;
  file: string;
  line: number;
  column: number;
  detail: string;
};
function phaserFindings(program: ts.Program, guard: string) {
  const checker = program.getTypeChecker();
  const results: Finding[] = [];
  const typeFile = path.resolve(runtime, "phaser.d.ts");
  const official = (sym?: ts.Symbol) =>
    sym?.declarations?.some(
      (d) => path.resolve(d.getSourceFile().fileName) === typeFile,
    );
  const literal = (n: ts.Node | undefined) =>
    n && ts.isStringLiteralLike(n) ? n.text : undefined;
  for (const file of program.getSourceFiles()) {
    if (file.isDeclarationFile || file.fileName === guard) continue;
    const add = (
      n: ts.Node,
      topic: string,
      detail: string,
      level: Finding["level"] = "review",
    ) => {
      const { line, character } = file.getLineAndCharacterOfPosition(
        n.getStart(file),
      );
      results.push({
        file: path.relative(process.cwd(), file.fileName),
        line: line + 1,
        column: character + 1,
        level,
        topic,
        detail,
      });
    };
    function visit(n: ts.Node) {
      if (ts.isTypeNode(n)) return;
      if (
        ts.isPropertyAssignment(n) &&
        literal(n.initializer) === "matter" &&
        n.name.getText(file).replace(/['"]/g, "") === "default" &&
        ts.isObjectLiteralExpression(n.parent)
      ) {
        const config = checker.getContextualType(n.parent);
        if (
          config &&
          official(checker.getNonNullableType(config).getProperty("default"))
        )
          add(
            n,
            "physics-matter",
            "The pinned offline build includes Arcade only.",
            "excluded",
          );
      }
      if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
        const key = ts.isPropertyAccessExpression(n)
          ? n.name.text
          : literal(n.argumentExpression);
        if (key) {
          const receiver = checker.getNonNullableType(
            checker.getTypeAtLocation(n.expression),
          );
          const sym = receiver.getProperty(key);
          if (official(sym)) {
            const parent = receiver.symbol?.name;
            if (
              (key === "matter" && parent === "Scene") ||
              key === "Matter" ||
              key === "MatterPhysics" ||
              (key === "matter" &&
                checker
                  .typeToString(checker.getTypeAtLocation(n))
                  .includes("MatterPhysics"))
            )
              add(
                n,
                "physics-matter",
                "Matter is absent. Use Arcade for simple bodies or review the requirement.",
                "excluded",
              );
            if (key === "world3D" || key === "World3D")
              add(
                n,
                "world3d",
                "World3D is absent. Use the Three.js path for spatial work.",
                "excluded",
              );
            if (key === "setTintFill")
              add(
                n,
                "game-object-components",
                "The v3 method logs an error. Use setTint and setTintMode with a fallback.",
              );
            if (key === "enableFilters")
              add(
                n,
                "filters-and-postfx",
                "Check the WebGL guard and Canvas fallback.",
              );
            if (key === "setLighting")
              add(
                n,
                "lighting",
                "Verify WebGL lighting and fallback readability.",
              );
            if (key === "setMask")
              add(
                n,
                "masks-and-stencils",
                "Check whether this is the Canvas path. WebGL uses filters.",
              );
            if (key === "add" && parent === "TweenManager")
              add(
                n,
                "tweens",
                "For replay-critical motion, compare equal RAF ticks at different wall-clock speeds.",
              );
            if (
              parent === "LoaderPlugin" &&
              ts.isCallExpression(n.parent) &&
              n.parent.expression === n
            ) {
              const url = literal(n.parent.arguments[1]);
              if (url && !url.startsWith("data:"))
                add(
                  n,
                  "loading-assets",
                  "Check the literal loader source. Use an embedded import for single-file release.",
                );
            }
          } else if (
            [
              "preFX",
              "postFX",
              "setPipeline",
              "setPostPipeline",
              "createBitmapMask",
              "PI2",
            ].includes(key) &&
            official(receiver.symbol)
          ) {
            add(n, "v3-to-v4-migration", "Check removed Phaser 3 API: " + key);
          }
        }
      }
      ts.forEachChild(n, visit);
    }
    visit(file);
  }
  return results;
}
export function auditPhaser(file: string) {
  const { engine, findings, errors } = check(
    fs.realpathSync(file),
    false,
    true,
  );
  if (engine !== "phaser")
    throw Error("Choose a TypeScript Phaser scene entry");
  return {
    profile: "playx-offline-arcade",
    version: JSON.parse(
      fs.readFileSync(path.join(skill, "references/phaser/index.json"), "utf8"),
    ).version,
    errors,
    findings,
    topics: [...new Set(findings.map((f) => f.topic))],
  };
}

// breakdown.ts is checked like a game entry, against its own contract.
export function checkParts(file: string) {
  check(file, false, false, true);
}
const film = fileURLToPath(new URL("../src/breakdown/", import.meta.url));
function check(entry: string, proofs: boolean, audit = false, parts = false) {
  const aliases = kits(path.dirname(entry));
  const opt: ts.CompilerOptions = {
    noEmit: true,
    strict: true,
    isolatedModules: true,
    verbatimModuleSyntax: true,
    skipLibCheck: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2021,
    types: [],
    paths: {
      phaser: [path.join(runtime, "phaser.d.ts")],
      three: typings.three,
      "three/*": typings.three,
      "playx/forge": [aliases["playx/forge"].replace(/\.mjs$/, ".d.mts")],
      "playx/feel": [aliases["playx/feel"]],
      "playx/stagecraft": [aliases["playx/stagecraft"]],
      "playx/soundscape": [aliases["playx/soundscape"]],
      "playx/coach": [aliases["playx/coach"]],
      "playx/effects": [aliases["playx/effects"]],
      "playx/language": [aliases["playx/language"]],
      "playx/walk": [aliases["playx/walk"]],
      "playx/vista": [aliases["playx/vista"]],
      playx: [path.join(starter, "playx.d.ts")],
      ...(parts
        ? {
            "playx/breakdown": [path.join(film, "parts.ts")],
            "playx/breakdown/three": [path.join(film, "three.ts")],
          }
        : {}),
    },
  };
  const options = ts.createCompilerHost(opt);
  const guard = path.join(path.dirname(entry), ".playx-contract.ts");
  const relative = "./" + path.basename(entry, ".ts");
  const code =
    "import * as game from " +
    JSON.stringify(relative) +
    ";\n" +
    (parts
      ? 'const parts: import("playx/breakdown").Parts = game.parts;'
      : 'const factory: import("playx").Factory = game.createGame;\n' +
        (proofs
          ? 'const looks: readonly import("playx").Direction[] = game.directions;'
          : ""));
  const read = options.readFile.bind(options);
  options.readFile = (file) => (file === guard ? code : read(file));
  const program = ts.createProgram(
    [guard, path.join(starter, "assets.d.ts")],
    opt,
    options,
  );
  // Follow TS imports through nested scenes. The Canvas guard never runs in the player.
  const imported = new Set(
    program.getSourceFiles().flatMap((file) =>
      file.isDeclarationFile
        ? []
        : file.statements.flatMap((node) =>
            ((ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly) ||
              (ts.isExportDeclaration(node) && !node.isTypeOnly)) &&
            node.moduleSpecifier &&
            ts.isStringLiteral(node.moduleSpecifier)
              ? [node.moduleSpecifier.text]
              : [],
          ),
    ),
  );
  // Name a missing addon before the type checker reports it as a broken file.
  const spatial = [...imported].filter(isThree);
  spatial.forEach(threeFile);
  const engine: Engine | undefined = imported.has("phaser")
    ? "phaser"
    : spatial.length
      ? "three"
      : undefined;
  const errors = ts
    .getPreEmitDiagnostics(program)
    .filter((e) => parts || !engine || e.file?.fileName !== guard);
  const findings =
    engine === "phaser" && (audit || errors.length)
      ? phaserFindings(program, guard)
      : [];
  const formatted = errors.map((e) => ts.formatDiagnostics([e], options));
  if (errors.length && !audit) {
    const hints = [
      ...new Set(findings.map((f) => "playx phaser read " + f.topic)),
    ];
    const more = formatted.length - 8;
    throw Error(
      formatted.slice(0, 8).join("") +
        (more > 0 ? `${more} more type errors after these\n` : "") +
        hints.join("\n"),
    );
  }
  const inputs = program
    .getSourceFiles()
    .filter(
      (f) => !program.isSourceFileDefaultLibrary(f) && f.fileName !== guard,
    )
    .map((f) => f.fileName);
  return { inputs, engine, findings, errors: formatted };
}

export async function author([file, out, variant, ...rest]: string[]) {
  if (!file?.endsWith(".ts") || !out || rest.length)
    throw Error("playx build <game.ts> <new.html> [look|--proofs]");
  const { html } = await compileGame(file, variant);
  fs.writeFileSync(out, html, { flag: "wx" });
}

// Authorship travels inside the player and the source ZIP, like the licenses do.
export async function compileGame(file: string, variant = "default") {
  const game = await compileEntry(file, variant);
  const credits = path.join(path.dirname(game.entry), "CREDITS.md");
  if (fs.existsSync(credits)) {
    const text = fs.readFileSync(credits, "utf8").trim();
    if (text.includes("-->")) throw Error("Invalid text in CREDITS.md");
    game.html += "\n<!--\nCredits\n" + text + "\n-->\n";
    game.files.add(credits);
  }
  return game;
}
async function compileEntry(file: string, variant: string) {
  const entry = fs.realpathSync(file),
    proofs = variant === "--proofs";
  const { engine, inputs } = check(entry, proofs);
  const scene = engine !== undefined;
  if (engine && variant !== "default")
    throw Error("Look variants are available for Canvas entries only");

  if (engine) {
    const result = await bundleScene(entry, engine);
    for (const f of inputs) {
      if (
        f === path.join(starter, "assets.d.ts") ||
        f === path.join(starter, "playx.d.ts") ||
        f.startsWith(runtime) ||
        f.startsWith(three)
      )
        continue;
      result.files.add(fs.realpathSync(f));
    }
    return { ...result, entry, scene, engine };
  }
  const boot =
    'import {stage} from "playx:stage"; import {createGame' +
    (proofs ? ",directions" : "") +
    "} from " +
    JSON.stringify("./" + path.basename(entry)) +
    ";\n" +
    stageSetup(variant ?? "default", proofs, false);
  const result = await build({
    stdin: { contents: boot, resolveDir: path.dirname(entry), loader: "ts" },
    bundle: true,
    metafile: true,
    tsconfigRaw: {},
    write: false,
    format: "iife",
    target: "es2021",
    minify: true,
    legalComments: "inline",
    alias: { "playx:stage": path.join(skill, "assets/stage.js") },
    loader: {
      ".png": "dataurl",
      ".jpg": "dataurl",
      ".webp": "dataurl",
      ".svg": "dataurl",
      ".wav": "dataurl",
    },
  });
  const html = stageShell(result.outputFiles[0].text);
  const files = new Set(
    [
      ...inputs,
      ...Object.keys(result.metafile.inputs).filter((f) => f !== "<stdin>"),
    ].map((f) => fs.realpathSync(f)),
  );
  files.delete(path.join(skill, "assets/stage.js"));
  files.delete(path.join(starter, "playx.d.ts"));
  files.delete(path.join(starter, "assets.d.ts"));
  return { html, entry, files, scene, engine };
}

// Export only the actual author inputs, never the workspace or the installed Skill.
export function sourceArchive(
  game: Awaited<ReturnType<typeof compileGame>>,
  plan: unknown,
) {
  const base = path.dirname(game.entry);
  const sources: Record<string, Uint8Array> = Object.create(null);
  for (const file of game.files) {
    const rel =
      game.scene && file.startsWith(shared)
        ? "vendor/playx/" + path.basename(file)
        : path.relative(base, file).split(path.sep).join("/");
    if (
      !rel ||
      path.isAbsolute(rel) ||
      rel.split("/").some((p) => p.startsWith(".") || p === "node_modules") ||
      (!/[.](ts|png|webp|svg|jpg|wav|glb)$/.test(rel) &&
        rel !== "CREDITS.md" &&
        !(
          game.scene &&
          [
            "shell.html",
            "vendor/playx/LICENSE-Forge.txt",
            "vendor/playx/NOTICE-GameFactory-3A.md",
            "vendor/playx/forge-runtime.mjs",
            "vendor/playx/forge-runtime.d.mts",
            "vendor/forge-runtime.mjs",
            "vendor/forge-runtime.d.mts",
            ...attribution,
          ].includes(rel)
        ))
    )
      throw Error(
        "Portable TS release requires local source and assets under the entry folder. Use build and release HTML for external dependencies.",
      );
    if (Object.hasOwn(sources, rel))
      throw Error("Two author inputs resolve to " + rel);
    sources[rel] = fs.readFileSync(file);
  }
  if (game.engine) {
    for (const f of typings[game.engine])
      sources["types/" + path.basename(f)] = fs.readFileSync(f);
    sources["assets.d.ts"] = fs.readFileSync(path.join(starter, "assets.d.ts"));
    sources["tsconfig.json"] = fs.readFileSync(
      path.join(game.engine === "three" ? three : runtime, "tsconfig.json"),
    );
  } else
    for (const f of ["playx.d.ts", "assets.d.ts", "tsconfig.json"])
      sources[f] = fs.readFileSync(path.join(starter, f));
  sources["offline.json"] = Buffer.from(JSON.stringify(plan, null, 2));
  const version = JSON.parse(
    fs.readFileSync(path.join(skill, "package.json"), "utf8"),
  ).version;
  sources["BUILD.txt"] = Buffer.from(
    "PlayX " +
      version +
      " / TypeScript " +
      ts.version +
      "\nplayx build " +
      JSON.stringify(path.basename(game.entry)) +
      " index.html\nplayx release index.html release offline.json\n",
  );
  return zipSync(sources, { level: 6, mtime: new Date(2020, 0, 1) });
}
