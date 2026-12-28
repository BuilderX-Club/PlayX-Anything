#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { inspect, readInput } from "./src/core.js";
import { profile } from "./src/profile.js";
import { prepare } from "./platforms/domiyou/draft.js";
const [command, input, dest] = process.argv.slice(2);
function load(file) {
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
      entries.push([path.relative(file, f), fs.readFileSync(f)]);
    }
  }
  visit(file);
  return entries;
}
try {
  if (
    !["check", "pack"].includes(command) ||
    !input ||
    (command === "pack" && !dest)
  )
    throw Error(
      "node cli.js check <HTML|ZIP|目录> 或 node cli.js pack <输入> <新输出目录>",
    );
  const r = inspect(load(input));
  console.log(JSON.stringify(r.report, null, 2));
  if (!r.archive) process.exitCode = 1;
  else if (command === "pack") {
    const draft = prepare(r, path.parse(input).name);
    fs.mkdirSync(dest);
    for (const [n, data] of Object.entries({
      "game.zip": draft.archive,
      "report.json": JSON.stringify(r.report, null, 2),
      "draft.json": JSON.stringify(draft.manifest, null, 2),
    }))
      fs.writeFileSync(path.join(dest, n), data, { flag: "wx" });
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
}
