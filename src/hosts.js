import { cfRoot } from "../platforms/cloudflare/tools.js";
import fs from "node:fs";
import { translator } from "./locale.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
const name = "playx-anything";
const root = fileURLToPath(new URL("../", import.meta.url));
const skill = path.join(root, "skills", name);
const version = JSON.parse(
  fs.readFileSync(path.join(root, "package.json")),
).version;
const stamp = ".playx-install.json";
export const hosts = {
  shared: [".agents", "Shared Agent Skills"],
  codex: [".agents", "Codex", "codex"],
  claude: [".claude", "Claude Code", "claude"],
  gemini: [".agents", "Gemini CLI", "gemini"],
  cursor: [".agents", "Cursor", "cursor-agent"],
  opencode: [".agents", "OpenCode", "opencode"],
  copilot: [".agents", "GitHub Copilot", "copilot"],
  pi: [".agents", "Pi", "pi"],
  antigravity: [".agents", "Antigravity"],
  workbuddy: [".codebuddy", "WorkBuddy / CodeBuddy", "codebuddy"],
  deepseek: [".agents", "DeepSeek Harness"],
  nanobot: [".agents", "nanobot"],
  windsurf: [".agents", "Windsurf"],
};
export function demo(dest, lang = "en") {
  const t = translator(lang);
  if (!dest)
    throw Error(
      t("playx demo <new-arcade.html>", "playx demo <新试玩馆.html>"),
    );
  fs.copyFileSync(
    path.join(root, "examples/arcade.html"),
    dest,
    fs.constants.COPYFILE_EXCL,
  );
  console.log(
    t(
      `Open ${path.resolve(dest)} in your browser.`,
      `请在浏览器打开 ${path.resolve(dest)}。`,
    ),
  );
}
export function usage(lang = "en") {
  const t = translator(lang);
  return `PlayX-Anything ${version} · Node 22+
${t("Interface language", "界面语言")}  --lang en|zh   ·   PLAYX_LANG=en|zh
${t("One command in detail", "单个命令的详细说明")}  playx <command> --help

${t("Agents and workspace", "Agent 与工作区")}
  playx init [${t("workspace", "工作区")}] [--agent codex,claude | --all] [--dry-run]
  playx doctor [${t("workspace", "工作区")}] [--agent name | --all] [--require-browser]
  playx update|remove [${t("workspace", "工作区")}] [--agent name | --all] [--dry-run]

${t("Studio, art direction and media", "工作台、美术方向与素材")}
  playx studio <${t("new-studio.html", "新工作台.html")}>
  playx styles [${t("tag or name ...", "标签或名称 ...")}]
  playx stylebook <${t("new-gallery.html", "新图库.html")}>
  playx editor [${t("localhost-port", "本地端口")}]
  playx listen <${t("local.wav", "本地音效.wav")}> [${t("description", "描述")}]
  playx mcp-config <${t("project-directory", "项目目录")}> [--upstream]
  playx starter <grind|diner|rush|media> <${t("new.playx.json", "新项目.playx.json")}>
  playx remix <${t("input.playx.json", "输入.playx.json")}> <${t("new-game.html", "新游戏.html")}>
  playx sound "a short airy whoosh" <${t("new.wav", "新音效.wav")}> [${t("seed", "种子")}]
  playx bind <${t("input.playx.json", "输入.playx.json")}> <${t("new.playx.json", "新项目.playx.json")}> <${t("event", "事件")}> [--rig rig.json --clip name] [--wav cue.wav --volume 45]
  playx perform <${t("input.playx.json", "输入.playx.json")}> <${t("authored.js", "自编源码.js")}> <${t("new.html", "新文件.html")}>

${t("Offline play and delivery", "离线试玩与交付")}
  playx demo <${t("new-arcade.html", "新试玩馆.html")}>
  playx check <${t("html|zip|directory", "html|zip|目录")}> [--full]
  playx pack <${t("input", "输入")}> <${t("new-folder", "新目录")}>
  playx create <new-folder> [--canvas | --template id]
  playx build <game.ts> <new.html> [look|--proofs]
  playx cloudflare --setup [--project root] [--offline]
  playx cloudflare <${t("release-dir", "验收目录")}> <worker-name> [--project root] [--profile default] [--url https://worker.account.workers.dev] --dry-run | --remote-check | --publish
  playx assets <game.ts | folder>
  playx plan <game.ts> <new-plan.json>
  playx verify <game.ts> [plan.json] [--quick | --full] [--release folder]
  playx release <game.ts> <new-folder> [plan.json]
  playx breakdown <game.ts> <${t("new-folder", "新目录")}> [breakdown.json] [--quick]
  playx release <${t("trusted-input", "可信输入")}> <${t("new-folder", "新目录")}> <${t("play-plan.json", "操作计划.json")}>

${t("Creation and review", "创作与评审")}
  playx motion plan <brief.json> <${t("new-dir", "新目录")}>
  playx motion fit <timing.json> <sheet.webp> <${t("new.json", "新文件.json")}>
  playx motion bake <job.json> <${t("new-dir", "新目录")}>
  playx motion build <${t("motion-dir", "动作目录")}> <game.js> <${t("new.html", "新文件.html")}>
  playx motion craft <pixelize|lock-palette|select-loop|retime|audit-turnaround|breakable|export|slice-props> ...
  playx compare <a.png> <b.png> <${t("new.html", "新文件.html")}> [${t("brief.json", "要求.json")}]
  playx blender <${t("input.glb|input.blend", "模型.glb|工程.blend")}> <${t("new-folder", "新目录")}> [${t("brief.json", "要求.json")}]
  playx play|review <${t("recipe.json", "配方.json")}> <${t("new.html", "新文件.html")}> [${t("direction or review model", "方向或评审模型")}]
  playx model <${t("recipe.json", "配方.json")}> <${t("new.glb", "新模型.glb")}> <${t("model", "模型")}> [${t("direction", "方向")}] [--instances]
  playx canvas <${t("authored.js", "自编源码.js")}> <${t("new.html", "新文件.html")}> [${t("direction | --proofs", "方向 | --proofs")}]
  playx art <${t("sprite.json", "精灵.json")}> <${t("new-folder", "新目录")}>
  playx session status | handoff <entry> [--brief] [--goal text] [--root folder] [--id game] [--plan file]
  playx project env [entry.ts] | bind <entry.ts> <release> <variant> [parent]
  playx project art <release> <art.json> <proof-dir>
  playx phaser list | route <task> | read <topic> [section] | audit <game.ts>
  playx quality engine <facts.json>
  playx quality lessons <keywords>
  playx atlas <transparent.png> <new-folder> <columns> <rows> [anchors.json]
  playx quality directions <drafts.json> <new.html>
  playx quality route <brief> | trace <observations.json>
  playx quality check <release> [proof-dirs...] [--entry game.ts|index.html] [--plan file]
  playx quality report <release> <new.html> [proof-dirs...] [--plan file]
  playx quality probe|journey|design|visual|motion|players <release> <spec.json> <new-dir>

${t("Agent IDs", "Agent 标识")}  ${Object.keys(hosts).join(", ")}
${t(`Default location in this workspace only: .agents/skills/${name}`, `默认只安装到当前工作区 .agents/skills/${name}`)}
${t("Host settings stay unchanged. Browser checks run local code. Use trusted games only.", "不会修改客户端设置。浏览器测试会执行本地代码，请仅测试可信游戏。")}`;
}
function stat(p) {
  try {
    return fs.lstatSync(p);
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}
// Never distribute author-machine caches. Keep the installed tree fully
// checked so user edits still prevent update and removal.
const generated = (item) => item === "__pycache__" || item.endsWith(".pyc");
function digest(dir, t, relative = "") {
  const hasher = createHash("sha256");
  for (const item of fs.readdirSync(path.join(dir, relative)).sort()) {
    if ((!relative && item === stamp) || (dir === skill && generated(item)))
      continue;
    const p = path.join(relative, item),
      f = path.join(dir, p),
      s = fs.lstatSync(f);
    if (s.isSymbolicLink())
      throw Error(t("Refusing linked file ", "不处理链接文件 ") + p);
    if (!s.isFile() && !s.isDirectory())
      throw Error(t("Unexpected file ", "文件类型异常 ") + p);
    const body = s.isDirectory()
      ? digest(dir, t, p)
      : createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    hasher.update(
      JSON.stringify([p.split(path.sep).join("/"), s.isDirectory(), body]),
    );
  }
  return hasher.digest("hex");
}
function parse(args, op, t) {
  let dir,
    agents,
    dry = false,
    browser = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--agent") {
      if (agents || !args[i + 1])
        throw Error(
          t(
            "Specify --agent once, with a comma-separated list",
            "请仅指定一次 --agent，并用英文逗号分隔客户端",
          ),
        );
      agents = args[++i].split(",");
    } else if (a === "--all") {
      if (agents)
        throw Error(t("Use --all or --agent", "--all 和 --agent 只能选择一项"));
      agents = Object.keys(hosts);
    } else if (a === "--dry-run") dry = true;
    else if (a === "--require-browser") browser = true;
    else if (a.startsWith("-") || dir)
      throw Error(t("Unexpected argument ", "不支持的参数 ") + a);
    else dir = a;
  }
  const workspace = fs.realpathSync(dir || ".");
  if (!fs.statSync(workspace).isDirectory())
    throw Error(t("Specify an existing workspace", "请选择已存在的工作区"));
  // Other installers choose the folder. Without a name, doctor looks where the Skill is.
  const home = ["shared", "claude", "workbuddy"].find((host) =>
    fs.existsSync(path.join(workspace, hosts[host][0], "skills", name)),
  );
  agents ??= [(op === "doctor" && home) || "shared"];
  const locations = new Set();
  for (const host of agents) {
    if (!Object.hasOwn(hosts, host))
      throw Error(
        t(
          `Unknown agent ${host}. See playx --help`,
          `未知的 Agent ${host}。请查看 playx --help`,
        ),
      );
    locations.add(hosts[host][0]);
  }
  return { workspace, dry, browser, agents, locations };
}
function planAt(workspace, folder, expected, op, t) {
  let dir = workspace;
  for (const segment of [folder, "skills", name]) {
    dir = path.join(dir, segment);
    const s = stat(dir);
    if (s && (!s.isDirectory() || s.isSymbolicLink()))
      throw Error(t("Expected real directory: ", "请选择真实目录：") + dir);
  }
  if (!stat(dir)) return { dir, action: op === "init" ? "install" : "absent" };
  const marker = path.join(dir, stamp);
  if (!stat(marker)?.isFile()) {
    if (op === "doctor" && digest(dir, t) === expected)
      return { dir, action: "external (matching)" };
    return { dir, action: "unmanaged" };
  }
  let m;
  try {
    m = JSON.parse(fs.readFileSync(marker));
  } catch {
    return { dir, action: "unmanaged" };
  }
  if (m.name !== name || !m.sha256) return { dir, action: "unmanaged" };
  const actual = digest(dir, t);
  if (m.sha256 !== actual) return { dir, action: "locally modified" };
  if (op === "remove") return { dir, action: "remove" };
  if (expected === actual && m.version === version)
    return { dir, action: "current" };
  return { dir, action: op === "update" ? "update" : "outdated" };
}
function apply(plan, expected, t) {
  const moves = [];
  try {
    for (const { dir, action } of plan) {
      if (!["install", "update", "remove"].includes(action)) continue;
      fs.mkdirSync(path.dirname(dir), { recursive: true });
      const move = {
        dir,
        tmp: dir + ".next-" + randomUUID(),
        backup: dir + ".previous-" + randomUUID(),
      };
      moves.push(move);
      if (action !== "remove") {
        fs.cpSync(skill, move.tmp, {
          filter: (item) => !generated(path.basename(item)),
          recursive: true,
          errorOnExist: true,
          force: false,
        });
        if (digest(move.tmp, t) !== expected)
          throw Error(t("Install copy failed validation", "安装副本校验失败"));
        fs.writeFileSync(
          path.join(move.tmp, stamp),
          JSON.stringify({ name, version, sha256: expected }, null, 2),
        );
      }
      if (action !== "install") {
        if (
          digest(dir, t) !==
          JSON.parse(fs.readFileSync(path.join(dir, stamp))).sha256
        )
          throw Error(t("Destination changed", "目标目录已发生变化"));
        fs.renameSync(dir, move.backup);
        move.saved = true;
      }
      if (action !== "remove") {
        if (stat(dir))
          throw Error(
            t("Destination appeared during install", "安装期间目标目录被创建"),
          );
        fs.renameSync(move.tmp, dir);
        move.installed = true;
      }
    }
  } catch (err) {
    for (const m of moves.reverse()) {
      if (m.installed) fs.rmSync(m.dir, { recursive: true });
      if (m.saved) fs.renameSync(m.backup, m.dir);
      fs.rmSync(m.tmp, { recursive: true, force: true });
    }
    throw err;
  }
  for (const m of moves) if (m.saved) fs.rmSync(m.backup, { recursive: true });
}
export async function manage(op, args, lang = "en") {
  const t = translator(lang);
  const { workspace, dry, browser, agents, locations } = parse(args, op, t);
  if (browser && op !== "doctor")
    throw Error(
      t("Use doctor --require-browser", "--require-browser 只适用于 doctor"),
    );
  const expected = digest(skill, t);
  const plan = Array.from(locations, (f) =>
    planAt(workspace, f, expected, op, t),
  );
  console.log(
    "PlayX-Anything " +
      version +
      (dry ? t(" · dry run", " · 预演，不写入") : ""),
  );
  const actions = {
    install: "安装",
    absent: "未安装",
    "external (matching)": "外部安装（文件一致）",
    unmanaged: "非托管目录",
    "locally modified": "本地已有修改",
    remove: "移除",
    current: "已是最新版",
    update: "更新",
    outdated: "需要更新",
  };
  const actionLabel = (action) => t(action, actions[action] ?? action);
  for (const item of plan)
    console.log(actionLabel(item.action) + "  " + item.dir);
  if (op === "doctor") {
    console.log("Node " + process.version + " · " + agents.join(", "));
    const data = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
    if (!data.includes("name: " + name))
      throw Error(t("Unexpected Skill metadata", "Skill 元数据不符合预期"));
    for (const [label, dep] of [
      [t("Sprite tool", "精灵素材工具"), "ply2d"],
      [t("Browser test library", "浏览器测试库"), "playwright-core"],
    ]) {
      try {
        import.meta.resolve(dep);
        console.log(label + t(": found", "：已找到"));
      } catch {
        console.log(label + t(": missing (optional)", "：未安装（可选）"));
      }
    }
    const ff = spawnSync("ffmpeg", ["-version"], {
      encoding: "utf8",
      timeout: 3000,
    });
    console.log(
      "FFmpeg " +
        (ff.status === 0
          ? ff.stdout.split("\n")[0]
          : t("missing (optional)", "未安装（可选）")),
    );
    console.log(
      "cf " +
        (cfRoot(workspace)
          ? "1.0.0"
          : t("missing (optional)", "未安装（可选）")),
    );
    if (!browser)
      console.log(
        t(
          "Chrome / WebGL 2: not probed (use --require-browser)",
          "Chrome / WebGL 2：未检查，使用 --require-browser 实测",
        ),
      );
    if (browser) {
      const { chromium } = await import("playwright-core");
      const b = await chromium.launch({
        headless: true,
        channel: "chrome",
        timeout: 14000,
      });
      try {
        const page = await b.newPage({ offline: true });
        const ok = await page.evaluate(
          () => !!document.createElement("canvas").getContext("webgl2"),
        );
        console.log(
          "Chrome " +
            b.version() +
            " · WebGL 2 " +
            (ok
              ? t("available", "可用")
              : t("unavailable (2D only)", "不可用（仅 2D）")),
        );
      } finally {
        await b.close();
      }
    }
    if (
      plan.some(
        (item) => !["current", "external (matching)"].includes(item.action),
      )
    )
      throw Error(
        t(
          "Not current. Inspect the paths above. This check verifies files, not host discovery.",
          "安装尚未就绪。请核对上方路径。此检查仅验证本地文件，未验证客户端能否发现 Skill。",
        ),
      );
    return;
  }
  const problem = plan.find(
    (p) =>
      !["current", "install", "update", "remove"].includes(p.action) &&
      !(p.action === "absent" && op === "remove"),
  );
  if (problem)
    throw Error(
      t(
        `Refusing changes: ${problem.action}. `,
        `未修改文件。原因：${actionLabel(problem.action)}。`,
      ) +
        (problem.action === "outdated"
          ? t("Run update.", "请运行 playx update。")
          : problem.action === "absent"
            ? t("Run init first.", "请先运行 playx init。")
            : t(
                "Preserve your local files and inspect this folder.",
                "请保留本地文件并检查该目录。",
              )),
    );
  if (!dry) apply(plan, expected, t);
  if (!dry && op !== "remove")
    console.log(
      t(
        "Ready. Reopen the trusted workspace. Ask your agent: Use playx-anything to turn my idea into a game.",
        "安装完成。请重新打开可信工作区，告诉 Agent「用 playx-anything 把我的创意做成一个游戏」。",
      ),
    );
}
export function runStudio(action, args, lang = "en") {
  const scripts = {
    canvas: "stage",
    art: "art",
    session: "session",
    quality: "quality",
    phaser: "phaser",
    flight: "flight",
    blender: "blender",
    compare: "compare",
    motion: "motion",
  };
  const file = Object.hasOwn(scripts, action) ? scripts[action] : "playx";
  const cmd = file === "playx" ? [action, ...args] : args;
  const run = spawnSync(
    process.execPath,
    [path.join(skill, "scripts", file + ".mjs"), ...cmd],
    { stdio: "inherit", env: { ...process.env, PLAYX_LANG: lang } },
  );
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}
