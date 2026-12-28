#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { manage, runStudio, usage, demo } from "./src/hosts.js";
import { profile } from "./src/profile.js";
import { prepare } from "./platforms/domiyou/draft.js";
const [command, input, dest, planFile] = process.argv.slice(2);
function load(file, readInput) {
  const stat = fs.lstatSync(file);
  if (!stat.isDirectory()) {
    if (!stat.isFile() || stat.size > profile.maxInput)
      throw Error("输入文件类型或大小不支持");
    return readInput(path.basename(file), fs.readFileSync(file));
  }
  let entries = [],
    size = 0;
  function visit(p) {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const f = path.join(p, e.name);
      if (e.isDirectory()) {
        if ([".git", "node_modules"].includes(e.name))
          throw Error("请指定构建产物目录");
        visit(f);
        continue;
      }
      if (
        !e.isFile() ||
        (size += fs.statSync(f).size) > profile.maxInput ||
        entries.length >= profile.maxFiles
      )
        throw Error("目录含特殊文件或超出读取限制");
      entries.push([
        path.relative(file, f).split(path.sep).join("/"),
        fs.readFileSync(f),
      ]);
    }
  }
  visit(file);
  return entries;
}
async function run() {
  if (
    ["styles", "stylebook", "editor", "listen", "mcp-config"].includes(command)
  ) {
    const { studioTool } = await import("./studio/tools.js");
    return studioTool(command, process.argv.slice(3));
  }
  if (["-v", "--version"].includes(command))
    return console.log(usage.split(" · ")[0]);
  if (["sound", "bind", "perform"].includes(command)) {
    const { author } = await import("./studio/author.js");
    return author(command, process.argv.slice(3));
  }
  if (["studio", "starter", "remix"].includes(command)) {
    const { studioCommand } = await import("./studio/build.js");
    return studioCommand(command, input, dest);
  }
  if (command === "demo") return demo(input);
  if (
    !command ||
    command === "--help" ||
    command === "help" ||
    command === "-h"
  )
    return console.log(usage);
  if (["init", "update", "remove", "doctor"].includes(command))
    return await manage(command, process.argv.slice(3));
  if (
    ["play", "review", "model", "flight", "session", "canvas", "art"].includes(
      command,
    )
  )
    return runStudio(command, process.argv.slice(3));
  if (
    !["check", "pack", "release"].includes(command) ||
    !input ||
    (command !== "check" && !dest) ||
    (command === "release" && !planFile)
  )
    throw Error(
      "node cli.js check <file> | pack <file> <new-dir> | release <trusted-file> <new-dir> <plan.json>",
    );
  const { inspect, readInput } = await import("./src/core.js");
  let r = inspect(load(input, readInput));
  if (command !== "check" && r.archive) {
    if (fs.existsSync(dest)) throw Error("Choose a new output directory");
    const { seal, verify } = await import("./src/offline.js");
    r = seal(r);
    if (r.archive) {
      const proof =
        command === "release"
          ? await verify(
              r,
              JSON.parse(fs.readFileSync(planFile, "utf8")),
              path.dirname(path.resolve(dest)),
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
try {
  await run();
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
}
