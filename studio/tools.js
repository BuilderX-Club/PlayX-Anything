import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
const here = fileURLToPath(new URL(".", import.meta.url));
const library = JSON.parse(
  fs.readFileSync(
    path.join(here, "../skills/playx-anything/assets/styles.json"),
  ),
);
const rigRoot = () =>
  path.resolve(
    process.env.PLAYX_RIGBY || path.join(here, "../.cache/media/rig"),
  );
const localEar = path.join(here, "../.cache/media/py/bin/earshot");
export const ear = () =>
  process.env.PLAYX_EARSHOT || (fs.existsSync(localEar) ? localEar : "earshot");
const emit = (data) => console.log(JSON.stringify(data, null, 2));
function execute(exe, args, options = {}) {
  const p = spawnSync(exe, args, {
    encoding: "utf8",
    timeout: 180000,
    maxBuffer: 8 * 1024 * 1024,
    ...options,
  });
  if (p.error) throw p.error;
  if (p.status !== 0)
    throw Error(p.stderr?.slice(-600) || "Tool exited without a result");
  return p.stdout;
}
export function stylebookBuild() {
  const images = {};
  for (const s of library) {
    if (!/^[a-z0-9-]+$/.test(s.proof)) throw Error("Unsafe proof name");
    images[s.proof] =
      "data:image/png;base64," +
      fs.readFileSync(
        path.join(here, "../docs/images", s.proof + ".png"),
        "base64",
      );
  }
  const doc = fs.readFileSync(path.join(here, "stylebook.html"), "utf8");
  return doc.replace("/*GALLERY*/", () =>
    JSON.stringify({ styles: library, images }).replaceAll("<", "\\u003c"),
  );
}
export function studioTool(op, args) {
  const [input, ...queries] = args;
  if (op === "stylebook") {
    if (!input) throw Error("playx stylebook <new.html>");
    fs.writeFileSync(input, stylebookBuild(), { flag: "wx" });
    return;
  }
  if (op === "styles") {
    let rows = library.filter((s) =>
      args.every((q) =>
        [s.id, s.label, s.medium, s.camera, s.space, ...s.tags].some((v) =>
          v.toLowerCase().includes(q.toLowerCase()),
        ),
      ),
    );
    if (!rows.length) throw Error("No matching styles");
    return emit(rows);
  }
  if (op === "listen") {
    if (
      !input ||
      !fs.statSync(input).isFile() ||
      !input.toLowerCase().endsWith(".wav")
    )
      throw Error("playx listen <local.wav> [description]");
    const env = {
      ...process.env,
      HF_HUB_OFFLINE: "1",
      TRANSFORMERS_OFFLINE: "1",
    };
    const cache = path.join(here, "../.cache/media");
    if (!env.EARSHOT_HOME && fs.existsSync(path.join(cache, "earhome")))
      env.EARSHOT_HOME = path.join(cache, "earhome");
    const result = JSON.parse(
      execute(
        ear(),
        [
          queries.length ? "match" : "measure",
          "--json",
          path.resolve(input),
          ...queries.map((q) => {
            if (q.startsWith("-")) throw Error("Use plain query text");
            return q;
          }),
        ],
        { env },
      ),
    );
    return emit(result);
  }
  if (op === "editor") {
    const dir = rigRoot(),
      port = Number(input || 14321);
    if (!Number.isInteger(port) || port < 1024 || port > 65535)
      throw Error("Choose an unprivileged local port");
    if (!fs.existsSync(path.join(dir, "node_modules/vite/bin/vite.js")))
      throw Error(
        "Set PLAYX_RIGBY to a local Rigby2D editor with npm dependencies installed. See studio/README.md",
      );
    console.log("Rigby2D · http://127.0.0.1:" + port + "/");
    const run = spawnSync(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--strictPort",
      ],
      {
        cwd: dir,
        stdio: "inherit",
        env: { ...process.env, TAURI_ENV_PLATFORM: "local" },
      },
    );
    if (run.error) throw run.error;
    if (run.status && run.status !== 130)
      throw Error("Editor stopped with status " + run.status);
    return;
  }
  if (op === "mcp-config") {
    if (!input || !fs.statSync(input).isDirectory())
      throw Error("Choose a project folder");
    const python =
      process.env.PLAYX_PYTHON ||
      (fs.existsSync(localEar)
        ? path.join(path.dirname(localEar), "python")
        : "python3");
    const root = fs.realpathSync(input);
    const servers = {
      playx: { command: python, args: [path.join(here, "context.py"), root] },
    };
    if (queries.includes("--upstream")) {
      const rig = path.join(rigRoot(), "src/mcp/server.js");
      if (!fs.existsSync(rig)) throw Error("Set PLAYX_RIGBY first");
      servers.rigby2d = {
        command: process.execPath,
        args: [rig, "--root", root],
      };
      servers.earshot = {
        command: ear(),
        args: ["mcp"],
        env: { HF_HUB_OFFLINE: "1" },
      };
      const home =
        process.env.EARSHOT_HOME || path.join(here, "../.cache/media/earhome");
      if (fs.existsSync(home)) servers.earshot.env.EARSHOT_HOME = home;
    }
    return emit({ mcpServers: servers });
  }
  throw Error("Unsupported tool");
}
