import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const packaged = fileURLToPath(new URL(".", import.meta.url));
const version = JSON.parse(fs.readFileSync(path.join(packaged, "package.json")))
  .dependencies.cf;
const location = (project) =>
  path.resolve(project, ".playx/tools", "cloudflare-" + version);
function find(base) {
  const root = path.join(base, "node_modules/cf");
  const manifest = path.join(root, "package.json");
  return fs.existsSync(manifest) &&
    JSON.parse(fs.readFileSync(manifest)).version === version &&
    fs.existsSync(path.join(root, "bin/cf"))
    ? root
    : null;
}
export function cfRoot(project = process.cwd()) {
  return find(location(project)) ?? find(packaged);
}
export function setupCF(project = process.cwd(), offline = false) {
  const dest = location(project);
  if (find(dest)) return find(dest);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = fs.mkdtempSync(dest + "-");
  try {
    for (const f of ["package.json", "package-lock.json"])
      fs.copyFileSync(path.join(packaged, f), path.join(tmp, f));
    const args = [
      "ci",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      ...(offline ? ["--offline"] : []),
    ];
    const npm =
      process.env.npm_execpath ||
      path.resolve(
        path.dirname(process.execPath),
        "node_modules/npm/bin/npm-cli.js",
      );
    const win = process.platform === "win32";
    const r = spawnSync(
      win ? process.execPath : "npm",
      win ? [npm, ...args] : args,
      { cwd: tmp, timeout: 180000, stdio: "inherit" },
    );
    if (r.status !== 0 || !find(tmp))
      throw Error("Unable to install pinned cf " + version);
    fs.renameSync(tmp, dest);
    return find(dest);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
