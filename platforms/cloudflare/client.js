import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";
export function client(profile) {
  const root = fileURLToPath(new URL("./node_modules/cf/", import.meta.url));
  if (
    !fs.existsSync(root) ||
    JSON.parse(fs.readFileSync(path.join(root, "package.json"))).version !==
      "1.0.0"
  )
    throw Error(
      "Install cf / 安装发布工具: npm ci --prefix platforms/cloudflare --ignore-scripts",
    );
  const env = { ...process.env, CI: "true" };
  for (const key of Object.keys(env))
    if (/^(CF_|CLOUDFLARE_)/.test(key)) delete env[key];
  env.CF_SEND_TELEMETRY = "false";
  return (args, cwd) => {
    const r = spawnSync(
      process.execPath,
      [path.join(root, "bin/cf"), ...args, "--profile", profile],
      {
        cwd,
        env,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        timeout: 180000,
        maxBuffer: 16777216,
      },
    );
    if (r.status !== 0) {
      if (
        args[0] === "workers" &&
        args[1] === "get" &&
        /\b10007\b|worker not found|worker does not exist/i.test(
          r.stderr + r.stdout,
        )
      )
        return null;
      throw Error(
        "cf " +
          args[0] +
          " failed / 执行失败，请检查 cf 版本、登录和项目权限。",
      );
    }
    if (args[0] !== "deploy") return JSON.parse(r.stdout);
  };
}
