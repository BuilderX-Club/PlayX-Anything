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
      brief.record({ status: "failed", input, plan, ...e.failure }, e.screenshot),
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
    return console.log(JSON.stringify(brief.summary(result.blocked), null, 2));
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
              (result.missing.includes("touch") ? "Replay one touch action. " : "") +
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
    return console.log(JSON.stringify(summary(result.blocked), null, 2));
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
async function run({ lang, args: [command, ...args] }) {
  if (command === "help" && args.length) [command, args] = [args[0], ["-h"]];
  if (command && args.some((arg) => arg === "--help" || arg === "-h")) {
    // Asking for help never runs the command or creates its output.
    const built = fs.existsSync(new URL("./dist/help.js", import.meta.url));
    const text = built && (await import("./dist/help.js")).help(command, lang);
    return console.log(text || usage(lang));
  }
  if (command === "verify") return verifyCommand(args, lang);
  if (command === "breakdown") return breakdownCommand(args, lang);
  if (command === "assets") {
    if (args.length !== 1) throw Error("playx assets <game.ts|folder>");
    const { listAssets } = await import("./dist/assets.js");
    const list = await listAssets(args[0]);
    // One line per file. A long library shows its first forty and a count.
    const show = (rows) =>
      rows && {
        files: rows
          .slice(0, 40)
          .map(({ file, bytes, size, alpha, seconds, same }) =>
            [
              file,
              size?.join("×"),
              alpha ? "alpha" : undefined,
              seconds !== undefined ? seconds + "s" : undefined,
              bytes + "B",
              same ? "same as " + same : undefined,
            ]
              .filter(Boolean)
              .join(" "),
          ),
        more: rows.length > 40 ? rows.length - 40 : undefined,
      };
    return console.log(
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
  if (command === "plan") {
    if (args.length !== 2)
      throw Error("playx plan <game.ts|html|zip> <new-plan.json>");
    const { draftPlan } = await import("./dist/draft.js");
    const { report, blocked } = await draftPlan(args[0], args[1], lang);
    if (blocked) process.exitCode = 1;
    return console.log(report ? rows(report) : JSON.stringify(blocked, null, 2));
  }
  const full =
    ["check", "pack", "release"].includes(command) && args.includes("--full");
  if (full) args = args.filter((arg) => arg !== "--full");
  const [input, dest, requestedPlan] = args;
  const typed = command === "release" && input?.endsWith(".ts");
  const project =
    command === "release" && input
      ? locate(input, { plan: requestedPlan })
      : null;
  if (project?.status === "ambiguous")
    throw Error(
      "Ambiguous game or plan. Choose a unique build entry and specify the plan.",
    );
  const planFile = project?.plan;
  if (command === "phaser") {
    if (input !== "audit") return runStudio(command, args, lang);
    if (!dest || args.length !== 2) throw Error("phaser audit <game.ts>");
    const { auditPhaser } = await import("./dist/author.js");
    const result = auditPhaser(dest);
    console.log(JSON.stringify(result, null, 2));
    if (
      result.errors.length ||
      result.findings.some((f) => f.level === "excluded")
    )
      process.exitCode = 1;
    return;
  }
  if (command === "project") {
    const { workspace } = await import("./dist/workspace.js");
    return console.log(JSON.stringify(workspace(args), null, 2));
  }
  if (command === "atlas") {
    const { atlas } = await import("./dist/atlas.js");
    return console.log(JSON.stringify(atlas(args)));
  }
  if (command === "quality") {
    if (
      ["probe", "journey"].includes(input) ||
      (input === "check" && args.includes("--entry"))
    ) {
      const { quality } = await import("./dist/quality.js");
      return console.log(JSON.stringify(await quality(args, lang), null, 2));
    }
    return runStudio(command, args, lang);
  }
  const t = translator(lang);
  if (
    ["styles", "stylebook", "editor", "listen", "mcp-config"].includes(command)
  ) {
    const { studioTool } = await import("./studio/tools.js");
    return studioTool(command, args, lang);
  }
  if (["-v", "--version"].includes(command))
    return console.log(usage(lang).split(" · ")[0]);
  if (["sound", "bind", "perform"].includes(command)) {
    const { author } = await import("./studio/author.js");
    return author(command, args, lang);
  }
  if (["studio", "starter", "remix"].includes(command)) {
    const { studioCommand } = await import("./studio/build.js");
    return studioCommand(command, input, dest, lang);
  }
  if (command === "create" || command === "build") {
    const { createProject, author } = await import("./dist/author.js");
    if (
      command === "create" &&
      !(
        args.length === 1 ||
        (args.length === 2 && args[1] === "--canvas") ||
        (args.length === 3 && args[1] === "--template")
      )
    )
      throw Error("playx create <new-folder> [--canvas | --template id]");
    return command === "create"
      ? createProject(input, args[1] === "--canvas", args[2])
      : author(args);
  }
  if (command === "cloudflare") {
    const { cloudflare } = await import("./src/cloudflare.js");
    return console.log(JSON.stringify(await cloudflare(args, lang), null, 2));
  }
  if (command === "demo") return demo(input, lang);
  if (
    !command ||
    command === "--help" ||
    command === "help" ||
    command === "-h"
  )
    return console.log(usage(lang));
  if (["init", "update", "remove", "doctor"].includes(command))
    return await manage(command, args, lang);
  if (
    [
      "play",
      "review",
      "model",
      "blender",
      "compare",
      "motion",
      "flight",
      "session",
      "canvas",
      "art",
    ].includes(command)
  )
    return runStudio(command, args, lang);
  if (
    !["check", "pack", "release"].includes(command) ||
    !input ||
    (command !== "check" && !dest) ||
    (command === "release" && !planFile)
  )
    throw Error(
      t(
        "Use playx check <file>, pack <file> <new-dir> or release <trusted-file> <new-dir> <plan.json>. See playx --help.",
        "使用 playx check <文件>、pack <文件> <新目录> 或 release <可信文件> <新目录> <计划.json>。详见 playx --help。",
      ),
    );
  const { inspect, readInput } = await import("./src/core.js");
  // An unbuilt checkout still checks and packs. It prints the complete report.
  const brief = fs.existsSync(new URL("./dist/report.js", import.meta.url))
    ? await import("./dist/report.js")
    : null;
  const author = typed ? await import("./dist/author.js") : null;
  const compiled = typed ? await author.compileGame(input) : null;
  const plan =
    command === "release"
      ? JSON.parse(fs.readFileSync(planFile, "utf8"))
      : null;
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
      const proof =
        command === "release"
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
      if (command === "release")
        brief?.record({ status: "passed", input, plan: planFile, dest });
    }
  }
  const saved =
    r.archive && command !== "check"
      ? path.join(dest, "report.json")
      : undefined;
  console.log(
    JSON.stringify(
      full || !brief ? r.report : brief.summary(r.report, saved),
      null,
      2,
    ),
  );
  if (!r.archive) process.exitCode = 1;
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
