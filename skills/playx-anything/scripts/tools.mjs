// Standalone Skill launcher. Only "setup" installs tools. Never modifies the Skill.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const meta = JSON.parse(
  fs.readFileSync(new URL("../package.json", import.meta.url)),
);
const project = process.cwd();
const folder = path.join(project, ".playx/tools", "cli-" + meta.version);
// Skill and tools come from one repository. A release holds the archive and its SHA-256.
const published = `https://github.com/BuilderX-Club/PlayX-Anything/releases/download/v${meta.version}/playx-anything-${meta.version}.tgz`;
const packageRoot = (base) => path.join(base, "node_modules/playx-anything");
function verify(base) {
  const root = packageRoot(base);
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json")));
  if (
    pkg.name !== "playx-anything" ||
    pkg.version !== meta.version ||
    !fs.existsSync(path.join(root, "dist/author.js"))
  )
    throw Error("Expected matching built PlayX CLI " + meta.version);
  return path.join(root, "cli.js");
}
function run(cmd, args, cwd) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: "inherit",
    timeout: 300000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error("Tool exited with " + result.status);
}
async function download(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(900000) });
    if (!r.ok) throw Error("HTTP " + r.status);
    return Buffer.from(await r.arrayBuffer());
  } catch (e) {
    throw Error(
      `CLI download failed: ${url} (${e.cause?.code ?? e.message}). Fetch the archive another way, then run setup <file.tgz> <sha256>`,
    );
  }
}
async function setup(args) {
  let [source, sha, mode, ...extra] = args;
  if (!args.length) {
    if (fs.existsSync(folder)) return verify(folder);
    console.error("Downloading PlayX " + meta.version + ", about 40 MB");
    source = published;
    sha = (await download(published + ".sha256")).toString().slice(0, 64);
  }
  if (
    !source ||
    !/^[a-f0-9]{64}$/.test(sha) ||
    extra.length ||
    (mode && mode !== "--offline")
  )
    throw Error("setup [<trusted.tgz|https-url> <sha256> [--offline]]");
  if (fs.existsSync(folder)) {
    if (fs.readFileSync(path.join(folder, "source.sha256"), "utf8") !== sha)
      throw Error("Different package already installed for " + meta.version);
    return verify(folder);
  }
  let data;
  if (/^https:/.test(source)) {
    if (mode) throw Error("Use a local archive when offline");
    data = await download(source);
  } else data = fs.readFileSync(source);
  if (createHash("sha256").update(data).digest("hex") !== sha)
    throw Error("CLI digest mismatch");
  fs.mkdirSync(path.dirname(folder), { recursive: true });
  const tmp = fs.mkdtempSync(folder + "-");
  try {
    fs.writeFileSync(path.join(tmp, "package.json"), '{"private":true}');
    fs.writeFileSync(path.join(tmp, "tool.tgz"), data);
    const flags = [
      "install",
      "--prefix",
      tmp,
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--no-save",
      "--cache",
      path.join(project, ".playx/tools/npm"),
      ...(mode ? [mode] : []),
      "./tool.tgz",
    ];
    if (process.platform === "win32") {
      const npm =
        process.env.npm_execpath ||
        path.resolve(
          path.dirname(process.execPath),
          "node_modules/npm/bin/npm-cli.js",
        );
      run(process.execPath, [npm, ...flags], tmp);
    } else run("npm", flags, tmp);
    verify(tmp);
    fs.unlinkSync(path.join(tmp, "tool.tgz"));
    fs.writeFileSync(path.join(tmp, "source.sha256"), sha);
    fs.renameSync(tmp, folder);
    return verify(folder);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
try {
  const [, , action, ...args] = process.argv;
  if (action === "setup") console.log(await setup(args));
  else {
    const root = path.dirname(
      fileURLToPath(new URL("../../../cli.js", import.meta.url)),
    );
    const local = path.join(root, "cli.js");
    const cli = fs.existsSync(folder)
      ? verify(folder)
      : fs.existsSync(local) &&
          fs.existsSync(path.join(root, "dist/author.js")) &&
          JSON.parse(fs.readFileSync(path.join(root, "package.json")))
            .version === meta.version &&
          JSON.parse(fs.readFileSync(path.join(root, "package.json"))).name ===
            "playx-anything"
        ? local
        : null;
    if (!cli)
      throw Error(
        "PlayX " +
          meta.version +
          " tools not installed. Run tools.mjs setup in the project root.",
      );
    run(process.execPath, [cli, ...process.argv.slice(2)], project);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
