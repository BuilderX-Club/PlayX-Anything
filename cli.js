#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseLocale, translator } from "./src/locale.js";
import { manage, runStudio, usage, demo } from "./src/hosts.js";
import { profile } from "./src/profile.js";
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
async function run({ lang, args: [command, ...args] }) {
  const [input, dest, planFile] = args;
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
  let r = inspect(load(input, readInput, lang), lang);
  if (command !== "check" && r.archive) {
    if (fs.existsSync(dest))
      throw Error(t("Choose a new output directory", "请选择未使用的输出目录"));
    const { seal, verify } = await import("./src/offline.js");
    r = seal(r, lang);
    if (r.archive) {
      const proof =
        command === "release"
          ? await verify(
              r,
              JSON.parse(fs.readFileSync(planFile, "utf8")),
              path.dirname(path.resolve(dest)),
              lang,
            )
          : { report: { offline: "not-tested" }, screenshots: {} };
      Object.assign(r.report, proof.report);
      const draft = prepare(r, path.parse(input).name);
      fs.mkdirSync(dest);
      for (const [n, data] of Object.entries({
        "game.zip": draft.archive,
        "report.json": JSON.stringify(r.report, null, 2),
        "draft.json": JSON.stringify(draft.manifest, null, 2),
        ...proof.screenshots,
      }))
        fs.writeFileSync(path.join(dest, n), data, { flag: "wx" });
    }
  }
  console.log(JSON.stringify(r.report, null, 2));
  if (!r.archive) process.exitCode = 1;
}
let options;
try {
  options = parseLocale(process.argv.slice(2));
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
  process.exitCode = 2;
}
