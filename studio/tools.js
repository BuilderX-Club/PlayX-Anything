import { sceneStarter } from "../skills/playx-anything/scripts/dispatch.mjs";
import { sampleRuntime } from "./sample.js";
import fs from "node:fs";
import { translator } from "../src/locale.js";
import {
  localizeStyle,
  styleMatches,
  browserLanguage,
  translateUI,
} from "./i18n.js";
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
    if (s.sample?.collection === "dispatch") {
      for (const suffix of ["", "-en"]) {
        const file = path.join(
          here,
          "../docs/images/dispatch",
          s.proof + suffix + ".webp",
        );
        images[s.proof + suffix] =
          "data:image/webp;base64," + fs.readFileSync(file, "base64");
      }
      continue;
    }
    const image = (suffix) =>
      "data:image/png;base64," +
      fs.readFileSync(
        path.join(here, "../docs/images", s.proof + suffix + ".png"),
        "base64",
      );
    images[s.proof] = image("");
    if (fs.existsSync(path.join(here, "../docs/images", s.proof + "-en.png")))
      images[s.proof + "-en"] = image("-en");
  }
  const doc = fs.readFileSync(path.join(here, "stylebook.html"), "utf8");
  return doc
    .replace("/*SAMPLES*/", () => sampleRuntime() + sceneStarter.toString())
    .replace("/*I18N*/", () =>
      [localizeStyle, styleMatches, browserLanguage, translateUI]
        .map((fn) => fn.toString())
        .join("\n"),
    )
    .replace("/*GALLERY*/", () =>
      JSON.stringify({ styles: library, images }).replaceAll("<", "\\u003c"),
    );
}
export function studioTool(op, args, lang = "en") {
  const t = translator(lang);
  const [input, ...queries] = args;
  if (op === "stylebook") {
    if (!input)
      throw Error(
        t("playx stylebook <new.html>", "playx stylebook <新文件.html>"),
      );
    fs.writeFileSync(input, stylebookBuild(), { flag: "wx" });
    return;
  }
  if (op === "styles") {
    const rows = library.filter((card) =>
      args.every((q) => styleMatches(card, q)),
    );
    if (!rows.length)
      throw Error(t("No matching styles", "没有匹配的美术风格"));
    return emit(rows.map((card) => localizeStyle(card, lang)));
  }
  if (op === "listen") {
    if (
      !input ||
      !fs.statSync(input).isFile() ||
      !input.toLowerCase().endsWith(".wav")
    )
      throw Error(
        t(
          "playx listen <local.wav> [description]",
          "playx listen <本地音效.wav> [描述]",
        ),
      );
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
            if (q.startsWith("-"))
              throw Error(t("Use plain query text", "请使用纯文本描述音效"));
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
      throw Error(
        t(
          "Choose an unprivileged local port",
          "请选择 1024 至 65535 之间的本地端口",
        ),
      );
    if (!fs.existsSync(path.join(dir, "node_modules/vite/bin/vite.js")))
      throw Error(
        t(
          "Set PLAYX_RIGBY to a local Rigby2D editor with npm dependencies installed. See studio/README.md",
          "请将 PLAYX_RIGBY 指向已安装 npm 依赖的本地 Rigby2D 目录，详见 studio/README.md",
        ),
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
      throw Error(
        t("Editor stopped with status ", "编辑器退出，状态码 ") + run.status,
      );
    return;
  }
  if (op === "mcp-config") {
    if (!input || !fs.statSync(input).isDirectory())
      throw Error(t("Choose a project folder", "请选择项目目录"));
    const python =
      process.env.PLAYX_PYTHON ||
      (fs.existsSync(localEar)
        ? path.join(path.dirname(localEar), "python")
        : "python3");
    const root = fs.realpathSync(input);
    const servers = {
      playx: {
        command: python,
        args: [path.join(here, "context.py"), root],
        env: { PLAYX_LANG: lang },
      },
    };
    if (queries.includes("--upstream")) {
      const rig = path.join(rigRoot(), "src/mcp/server.js");
      if (!fs.existsSync(rig))
        throw Error(t("Set PLAYX_RIGBY first", "请先设置 PLAYX_RIGBY"));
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
  throw Error(t("Unsupported tool", "不支持该工具"));
}
