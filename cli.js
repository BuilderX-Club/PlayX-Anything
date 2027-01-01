#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseLocale, translator } from "./src/locale.js";
import { manage, runStudio, usage, demo } from "./src/hosts.js";
import { profile } from "./src/profile.js";
import { locate } from "./skills/playx-anything/scripts/project.mjs";
import { releaseEvidence } from "./skills/playx-anything/scripts/evidence.mjs";
import { prepare } from "./platforms/domiyou/draft.js";
function load(file, readInput, lang) {
  const t = translator(lang);
  const stat = fs.lstatSync(file);
  if (!stat.isDirectory()) {
    if (!stat.isFile() || stat.size > profile.maxInput)
      throw Error(
        t("Unsupported input type or size", "输入文件类型或大小不支持"),
      );
    return readInput(path.basename(file), fs.readFileSync(file), lang);
  }
  let entries = [],
    size = 0;
  function visit(p) {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const f = path.join(p, e.name);
      if (e.isDirectory()) {
        if ([".git", "node_modules"].includes(e.name))
          throw Error(
            t("Choose a build output directory", "请指定构建产物目录"),
          );
        visit(f);
        continue;
      }
      if (
        !e.isFile() ||
        (size += fs.statSync(f).size) > profile.maxInput ||
        entries.length >= profile.maxFiles
      )
        throw Error(
          t(
            "Directory contains special files or exceeds input limits",
            "目录含特殊文件或超出读取限制",
          ),
        );
      entries.push([
        path.relative(file, f).split(path.sep).join("/"),
        fs.readFileSync(f),
      ]);
    }
  }
  visit(file);
  return entries;
}
const pretty = (value) => JSON.stringify(value, null, 2);
// One line per field. Nested coordinates would otherwise take a line each.
const rows = (o) =>
  "{\n" +
  Object.entries(o)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
    .join(",\n") +
  "\n}";
// Keep the evidence of a failed replay beside the project, then let it fail.
const failed = (brief, input, plan) => (e) => {
  if (brief && e.failure)
    e.evidence = brief.failureLine(
      e.failure,
      brief.record(
        { status: "failed", input, plan, ...e.failure },
        e.screenshot,
      ),
    );
  throw e;
};
async function verifyCommand(args, lang) {
  const usage =
    "playx verify <game.ts|html|zip> [plan.json] [--quick | --full] [--release folder]";
  const full = args.includes("--full");
  if (full && args.includes("--quick")) throw Error(usage);
  args = args.filter((arg) => !["--full", "--quick"].includes(arg));
  let release;
  const at = args.indexOf("--release");
  if (at >= 0) [, release] = args.splice(at, 2);
  const [input, requested] = args;
  if (!input || args.length > 2 || (at >= 0 && (!release || !full)))
    throw Error(usage);
  const { plan: planFile } = locate(input, { plan: requested });
  if (!planFile)
    throw Error(
      `No replay plan beside ${input}. Draft one: playx plan ${input} offline.json`,
    );
  const plan = JSON.parse(fs.readFileSync(planFile, "utf8"));
  const brief = await import("./dist/report.js");
  const { verifyGame } = await import("./dist/verify.js");
  const result = await verifyGame(input, plan, { full, release, lang }).catch(
    failed(brief, input, planFile),
  );
  if (result.blocked) {
    process.exitCode = 1;
    return console.log(pretty(brief.summary(result.blocked)));
  }
  const status = result.missing.length ? "incomplete" : "passed";
  const { file, folder } = brief.record(
    { status, input, plan: planFile, ...result.report },
    null,
    undefined,
    result.screenshots,
  );
  if (status !== "passed") process.exitCode = 1;
  console.log(
    rows({
      status,
      mode: full ? "full" : "quick",
      ...result.report,
      ...(result.missing.length
        ? {
            notProven: result.missing,
            next:
              (result.missing.some((k) => k !== "touch")
                ? 'Add "proves" to the matching expect. '
                : "") +
              (result.missing.includes("touch")
                ? "Replay one touch action. "
                : "") +
              'Or explain a missing one in "without"',
          }
        : {}),
      full: file,
      screens: folder,
    }),
  );
}
async function breakdownCommand(args, lang) {
  const quick = args.includes("--quick");
  const [input, dest, shots, ...rest] = args.filter((a) => a !== "--quick");
  if (
    !dest ||
    rest.length ||
    [input, dest, shots].some((a) => a?.startsWith("-"))
  )
    throw Error(
      "playx breakdown <game.ts> <new-folder> [breakdown.json] [--quick]",
    );
  const { plan } = locate(input);
  const { breakdown } = await import("./dist/breakdown.js");
  const result = await breakdown(input, dest, {
    shots,
    plan: plan && JSON.parse(fs.readFileSync(plan, "utf8")),
    quick,
    lang,
  });
  if (result.blocked) {
    process.exitCode = 1;
    const { summary } = await import("./dist/report.js");
    return console.log(pretty(summary(result.blocked)));
  }
  const { films, shots: made } = result;
  console.log(
    rows({
      films: quick ? films : films.map((f) => path.join(dest, f)),
      look: path.join(dest, "sheet.png"),
      shots: made.map((s) =>
        s.reveal
          ? `${s.reveal.from} to ${s.reveal.to}, ${s.seconds} s`
          : `${s.source} ${s.number.from} to ${s.number.to}, built ${s.builds} times, moves ${Math.round(s.change * 100)}% of the picture`,
      ),
      sha256: result.sha256,
    }),
  );
}
// One line per file. A long library shows its first forty and a count.
const show = (files) =>
  files && {
    files: files
      .slice(0, 40)
      .map(({ file, bytes, size, alpha, seconds, same }) =>
        [
          file,
          size?.join("×"),
          alpha && "alpha",
          seconds !== undefined && seconds + "s",
          bytes + "B",
          same && "same as " + same,
        ]
          .filter(Boolean)
          .join(" "),
      ),
    more: files.length > 40 ? files.length - 40 : undefined,
  };
async function assetsCommand(args) {
  if (args.length !== 1) throw Error("playx assets <game.ts|folder>");
  const { listAssets } = await import("./dist/assets.js");
  const list = await listAssets(args[0]);
  console.log(
    rows({
      found: list.found,
      bytes: list.bytes,
      used: show(list.used),
      unused: show(list.unused),
      assets: show(list.assets),
      uncredited: list.uncredited.slice(0, 40),
      next: list.uncredited.length
        ? "Name each file or folder/ with its source and license in CREDITS.md"
        : undefined,
    }),
  );
}
async function planCommand(args, lang) {
  if (args.length !== 2)
    throw Error("playx plan <game.ts|html|zip> <new-plan.json>");
  const { draftPlan } = await import("./dist/draft.js");
  const { report, blocked } = await draftPlan(args[0], args[1], lang);
  if (blocked) process.exitCode = 1;
  console.log(report ? rows(report) : pretty(blocked));
}
async function createCommand([folder, flag, template, ...rest]) {
  const fits = flag === "--template" ? template : !flag || flag === "--canvas";
  if (!folder || !fits || rest.length || (template && flag !== "--template"))
    throw Error("playx create <new-folder> [--canvas | --template id]");
  const { createProject } = await import("./dist/author.js");
  createProject(folder, flag === "--canvas", template);
}
async function phaserCommand(args, lang, command) {
  if (args[0] !== "audit") return runStudio(command, args, lang);
  if (args.length !== 2) throw Error("phaser audit <game.ts>");
  const { auditPhaser } = await import("./dist/author.js");
  const result = auditPhaser(args[1]);
  console.log(pretty(result));
  if (
    result.errors.length ||
    result.findings.some((f) => f.level === "excluded")
  )
    process.exitCode = 1;
}
async function qualityCommand(args, lang, command) {
  const built =
    ["probe", "journey"].includes(args[0]) ||
    (args[0] === "check" && args.includes("--entry"));
  if (!built) return runStudio(command, args, lang);
  const { quality } = await import("./dist/quality.js");
  console.log(pretty(await quality(args, lang)));
}
// check reads, pack seals and release also plays the sealed file.
async function deliver(args, lang, command) {
  const t = translator(lang);
  const full = args.includes("--full");
  const [input, dest, requested] = args.filter((arg) => arg !== "--full");
  const playing = command === "release";
  const typed = playing && input?.endsWith(".ts");
  const project = playing && input ? locate(input, { plan: requested }) : null;
  if (project?.status === "ambiguous")
    throw Error(
      "Ambiguous game or plan. Choose a unique build entry and specify the plan.",
    );
  const planFile = project?.plan;
  if (!input || (command !== "check" && !dest) || (playing && !planFile))
    throw unknown(t);
  const { inspect, readInput } = await import("./src/core.js");
  // An unbuilt checkout still checks and packs. It prints the complete report.
  const brief = fs.existsSync(new URL("./dist/report.js", import.meta.url))
    ? await import("./dist/report.js")
    : null;
  const author = typed ? await import("./dist/author.js") : null;
  const compiled = typed ? await author.compileGame(input) : null;
  const plan = playing ? JSON.parse(fs.readFileSync(planFile, "utf8")) : null;
  const source = typed ? author.sourceArchive(compiled, plan) : null;
  let r = inspect(
    typed
      ? [["index.html", Buffer.from(compiled.html)]]
      : load(input, readInput, lang),
    lang,
  );
  if (command !== "check" && r.archive) {
    if (fs.existsSync(dest))
      throw Error(t("Choose a new output directory", "请选择未使用的输出目录"));
    const { seal, verify } = await import("./src/offline.js");
    r = seal(r, lang);
    if (r.archive) {
      const proof = playing
        ? await verify(r, plan, path.dirname(path.resolve(dest)), lang).catch(
            failed(brief, input, planFile),
          )
        : { report: { offline: "not-tested" }, screenshots: {} };
      if (source) {
        proof.source = source;
        proof.report.editable = "source.zip";
      }
      if (plan) proof.report.quality = releaseEvidence(project, plan, proof);
      Object.assign(r.report, proof.report);
      const draft = prepare(r, path.parse(input).name);
      const { writeRelease } = await import("./src/release.js");
      writeRelease(dest, draft, r.report, proof);
      if (playing)
        brief?.record({ status: "passed", input, plan: planFile, dest });
    }
  }
  const saved =
    r.archive && command !== "check"
      ? path.join(dest, "report.json")
      : undefined;
  console.log(
    pretty(full || !brief ? r.report : brief.summary(r.report, saved)),
  );
  if (!r.archive) process.exitCode = 1;
}
const unknown = (t) =>
  Error(
    t(
      "Use playx check <file>, pack <file> <new-dir> or release <trusted-file> <new-dir> <plan.json>. See playx --help.",
      "使用 playx check <文件>、pack <文件> <新目录> 或 release <可信文件> <新目录> <计划.json>。详见 playx --help。",
    ),
  );
const skillTool = (args, lang, command) => runStudio(command, args, lang);
const studioTools = async (args, lang, command) =>
  (await import("./studio/tools.js")).studioTool(command, args, lang);
const studioAuthor = async (args, lang, command) =>
  (await import("./studio/author.js")).author(command, args, lang);
const studioBuild = async ([input, dest], lang, command) =>
  (await import("./studio/build.js")).studioCommand(command, input, dest, lang);
const install = (args, lang, command) => manage(command, args, lang);
const printUsage = (args, lang) => console.log(usage(lang));
const printVersion = (args, lang) => console.log(usage(lang).split(" · ")[0]);
// Every command gets its arguments, the language and its own name. What it says about
// itself stands in usage() and src/help.ts.
const commands = {
  verify: verifyCommand,
  breakdown: breakdownCommand,
  assets: assetsCommand,
  plan: planCommand,
  create: createCommand,
  build: async (args) => (await import("./dist/author.js")).author(args),
  check: deliver,
  pack: deliver,
  release: deliver,
  phaser: phaserCommand,
  quality: qualityCommand,
  project: async (args) =>
    console.log(pretty((await import("./dist/workspace.js")).workspace(args))),
  atlas: async (args) =>
    console.log(JSON.stringify((await import("./dist/atlas.js")).atlas(args))),
  cloudflare: async (args, lang) => {
    const { cloudflare } = await import("./src/cloudflare.js");
    console.log(pretty(await cloudflare(args, lang)));
  },
  demo: ([dest], lang) => demo(dest, lang),
  help: printUsage,
  "--help": printUsage,
  "-h": printUsage,
  "--version": printVersion,
  "-v": printVersion,
};
for (const [names, use] of [
  ["styles stylebook editor listen mcp-config", studioTools],
  ["sound bind perform", studioAuthor],
  ["studio starter remix", studioBuild],
  ["init update remove doctor", install],
  [
    "play review model blender compare motion flight session canvas art",
    skillTool,
  ],
])
  for (const name of names.split(" ")) commands[name] = use;

async function run({ lang, args: [command = "help", ...args] }) {
  if (command === "help" && args.length) [command, args] = [args[0], ["-h"]];
  if (args.some((arg) => arg === "--help" || arg === "-h")) {
    // Asking for help never runs the command or creates its output.
    const built = fs.existsSync(new URL("./dist/help.js", import.meta.url));
    const text = built && (await import("./dist/help.js")).help(command, lang);
    return console.log(text || usage(lang));
  }
  if (!Object.hasOwn(commands, command)) throw unknown(translator(lang));
  return commands[command](args, lang, command);
}
let options, finish;
try {
  options = parseLocale(process.argv.slice(2));
  const asking = options.args.some((arg) => arg === "--help" || arg === "-h");
  if (
    !asking &&
    fs.existsSync(new URL("./dist/activity.js", import.meta.url))
  ) {
    const { startActivity } = await import("./dist/activity.js");
    finish = startActivity(options.args);
  }
  await run(options);
} catch (e) {
  // Only localize known filesystem failures. Preserve OS codes and the exact user path.
  const errors = {
    ENOENT: "找不到文件或目录",
    ENOTDIR: "指定路径不是目录",
    EISDIR: "需要文件，当前路径是目录",
    EACCES: "没有访问权限",
    EPERM: "操作未获许可",
    EEXIST: "文件已存在，请使用新路径",
  };
  if (options?.lang === "zh" && e.path && Object.hasOwn(errors, e.code))
    console.error(`${e.code} · ${errors[e.code]} · ${e.dest ?? e.path}`);
  else console.error(e.message);
  if (e.evidence) console.error(e.evidence);
  process.exitCode = 2;
} finally {
  finish?.(!process.exitCode);
}
