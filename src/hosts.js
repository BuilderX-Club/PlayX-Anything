import fs from "node:fs";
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
export function demo(dest) {
  if (!dest) throw Error("playx demo <new-arcade.html>");
  fs.copyFileSync(
    path.join(root, "examples/arcade.html"),
    dest,
    fs.constants.COPYFILE_EXCL,
  );
  console.log("Open " + path.resolve(dest) + " in your browser.");
}
export const usage = `PlayX-Anything ${version} · Node 22+
  playx init [workspace] [--agent codex,claude | --all] [--dry-run]
  playx doctor [workspace] [--agent name | --all] [--require-browser]
  playx update|remove [workspace] [--agent name | --all] [--dry-run]
  playx studio <new-studio.html>
  playx styles [tag or name ...]
  playx stylebook <new-gallery.html>
  playx editor [localhost-port]
  playx listen <local.wav> [description]
  playx mcp-config <project-directory> [--upstream]
  playx starter <grind|diner|rush|media> <new.playx.json>
  playx remix <input.playx.json> <new-game.html>
  playx sound "a short airy whoosh" <new.wav> [seed]
  playx bind <input.playx.json> <new.playx.json> <event> [--rig rig.json --clip name] [--wav cue.wav --volume 45]
  playx perform <input.playx.json> <authored.js> <new.html>
  playx demo <new-arcade.html>
  playx check <html|zip|directory>
  playx pack <input> <new-folder>
  playx release <trusted-input> <new-folder> <play-plan.json>
  playx play|review <recipe.json> <new.html> [direction or review model]
  playx model <recipe.json> <new.glb> <model> [direction]
  playx canvas <authored.js> <new.html> [direction | --proofs]
  playx art <sprite.json> <new-folder>
  playx session status
Agent ids: ${Object.keys(hosts).join(", ")}.
Default destination: .agents/skills/${name} in this workspace only.
No host settings are changed. Browser checks execute local code. Use trusted games only.`;
function stat(p) {
  try {
    return fs.lstatSync(p);
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
}
function digest(dir, relative = "") {
  const hasher = createHash("sha256");
  for (const item of fs.readdirSync(path.join(dir, relative)).sort()) {
    if (!relative && item === stamp) continue;
    const p = path.join(relative, item),
      f = path.join(dir, p),
      s = fs.lstatSync(f);
    if (s.isSymbolicLink()) throw Error("Refusing linked file " + p);
    if (!s.isFile() && !s.isDirectory()) throw Error("Unexpected file " + p);
    const body = s.isDirectory()
      ? digest(dir, p)
      : createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    hasher.update(
      JSON.stringify([p.split(path.sep).join("/"), s.isDirectory(), body]),
    );
  }
  return hasher.digest("hex");
}
function parse(args) {
  let dir,
    agents,
    dry = false,
    browser = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--agent") {
      if (agents || !args[i + 1])
        throw Error("Specify --agent once, with a comma-separated list");
      agents = args[++i].split(",");
    } else if (a === "--all") {
      if (agents) throw Error("Use --all or --agent");
      agents = Object.keys(hosts);
    } else if (a === "--dry-run") dry = true;
    else if (a === "--require-browser") browser = true;
    else if (a.startsWith("-") || dir) throw Error("Unexpected argument " + a);
    else dir = a;
  }
  agents ??= ["shared"];
  const locations = new Set();
  for (const host of agents) {
    if (!Object.hasOwn(hosts, host))
      throw Error("Unknown agent " + host + "; see playx --help");
    locations.add(hosts[host][0]);
  }
  const workspace = fs.realpathSync(dir || ".");
  if (!fs.statSync(workspace).isDirectory())
    throw Error("Specify an existing workspace");
  return { workspace, dry, browser, agents, locations };
}
function planAt(workspace, folder, expected, op) {
  let dir = workspace;
  for (const segment of [folder, "skills", name]) {
    dir = path.join(dir, segment);
    const s = stat(dir);
    if (s && (!s.isDirectory() || s.isSymbolicLink()))
      throw Error("Expected real directory: " + dir);
  }
  if (!stat(dir)) return { dir, action: op === "init" ? "install" : "absent" };
  const marker = path.join(dir, stamp);
  if (!stat(marker)?.isFile()) return { dir, action: "unmanaged" };
  let m;
  try {
    m = JSON.parse(fs.readFileSync(marker));
  } catch {
    return { dir, action: "unmanaged" };
  }
  if (m.name !== name || !m.sha256) return { dir, action: "unmanaged" };
  const actual = digest(dir);
  if (m.sha256 !== actual) return { dir, action: "locally modified" };
  if (op === "remove") return { dir, action: "remove" };
  if (expected === actual && m.version === version)
    return { dir, action: "current" };
  return { dir, action: op === "update" ? "update" : "outdated" };
}
function apply(plan, expected) {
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
          recursive: true,
          errorOnExist: true,
          force: false,
        });
        if (digest(move.tmp) !== expected)
          throw Error("Install copy failed validation");
        fs.writeFileSync(
          path.join(move.tmp, stamp),
          JSON.stringify({ name, version, sha256: expected }, null, 2),
        );
      }
      if (action !== "install") {
        if (
          digest(dir) !==
          JSON.parse(fs.readFileSync(path.join(dir, stamp))).sha256
        )
          throw Error("Destination changed");
        fs.renameSync(dir, move.backup);
        move.saved = true;
      }
      if (action !== "remove") {
        if (stat(dir)) throw Error("Destination appeared during install");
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
export async function manage(op, args) {
  const { workspace, dry, browser, agents, locations } = parse(args);
  if (browser && op !== "doctor") throw Error("Use doctor --require-browser");
  const expected = digest(skill);
  const plan = Array.from(locations, (f) => planAt(workspace, f, expected, op));
  console.log("PlayX-Anything " + version + (dry ? " · dry run" : ""));
  for (const item of plan) console.log(item.action + "  " + item.dir);
  if (op === "doctor") {
    console.log("Node " + process.version + " · " + agents.join(", "));
    const data = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
    if (!data.includes("name: " + name))
      throw Error("Unexpected Skill metadata");
    for (const [label, dep] of [
      ["Sprite tool", "ply2d"],
      ["Browser test library", "playwright-core"],
    ]) {
      try {
        import.meta.resolve(dep);
        console.log(label + ": found");
      } catch {
        console.log(label + ": missing (optional)");
      }
    }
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
            (ok ? "available" : "unavailable (2D only)"),
        );
      } finally {
        await b.close();
      }
    }
    if (plan.some((item) => item.action !== "current"))
      throw Error(
        "Not current. Inspect the paths above. This check verifies files, not host discovery.",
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
      "Refusing changes: " +
        problem.action +
        ". " +
        (problem.action === "outdated"
          ? "Run update."
          : problem.action === "absent"
            ? "Run init first."
            : "Preserve your local files and inspect this folder."),
    );
  if (!dry) apply(plan, expected);
  if (!dry && op !== "remove")
    console.log(
      "Ready. Reopen the trusted workspace. Ask your agent: Use playx-anything to turn my idea into a game.",
    );
}
export function runStudio(action, args) {
  const scripts = {
    canvas: "stage",
    art: "art",
    session: "session",
    flight: "flight",
  };
  const file = Object.hasOwn(scripts, action) ? scripts[action] : "playx";
  const cmd = file === "playx" ? [action, ...args] : args;
  const run = spawnSync(
    process.execPath,
    [path.join(skill, "scripts", file + ".mjs"), ...cmd],
    { stdio: "inherit" },
  );
  if (run.error) throw run.error;
  process.exitCode = run.status ?? 1;
}
