import fs from "node:fs";
import { translator } from "../src/locale.js";
import { ear } from "./tools.js";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { mediaTools } from "./media.js";
import { loadRigby } from "./rigby.js";
import { catalog } from "./build.js";
import { workspace } from "./project.js";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
function read(file, limit, t) {
  const st = fs.statSync(file);
  if (!st.isFile() || st.size > limit)
    throw Error(t("Invalid asset or file too large", "素材无效或文件过大"));
  return fs.readFileSync(file);
}
function write(dest, data) {
  fs.writeFileSync(dest, data, { flag: "wx" });
  console.log(dest);
}
export function author(op, args, lang = "en") {
  const t = translator(lang),
    tools = mediaTools(loadRigby(), lang),
    api = workspace(catalog, lang);
  const [input, dest, ...rest] = args;
  if (!input || !dest)
    throw Error(
      t(
        "See playx --help for media commands",
        "请运行 playx --help 查看素材命令",
      ),
    );
  if (op === "sound") {
    const seed = Number(rest[0] ?? 37);
    if (
      rest.length > 1 ||
      !Number.isSafeInteger(seed) ||
      seed < 0 ||
      seed > 2147483647 ||
      input.startsWith("-") ||
      input.length > 500 ||
      !dest.toLowerCase().endsWith(".wav")
    )
      throw Error(
        t(
          "playx sound <description> <new.wav> [seed]",
          "playx sound <描述> <新音效.wav> [种子]",
        ),
      );
    if (fs.existsSync(dest))
      throw Error(t("Choose a new WAV file", "请选择未使用的 WAV 文件名"));
    const tmp = fs.mkdtempSync(
      path.join(path.dirname(path.resolve(dest)), ".playx-sfx-"),
    );
    try {
      const wav = path.join(tmp, "effect.wav");
      const run = spawnSync(
        ear(),
        ["make", input, "--seed", String(seed), "--mono", "-o", wav],
        { cwd: tmp, timeout: 120000, encoding: "utf8" },
      );
      if (run.error?.code === "ENOENT")
        throw Error(
          t(
            "Install Leonxlnx/earshot and set PLAYX_EARSHOT to its absolute executable path. See studio/README.md",
            "请安装 Leonxlnx/earshot，并将 PLAYX_EARSHOT 设置为可执行文件的绝对路径，详见 studio/README.md",
          ),
        );
      if (run.error) throw run.error;
      if (run.status !== 0 || !fs.existsSync(wav))
        throw Error(
          (
            run.stderr ||
            run.stdout ||
            t("Earshot did not produce an effect", "Earshot 未生成音效")
          ).slice(-600),
        );
      const data = read(wav, 2400000, t);
      tools.sound(data);
      write(dest, data);
      console.log(run.stdout.replaceAll(wav, dest).trim());
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return;
  }
  const raw = JSON.parse(read(input, 6000000, t));
  const custom = raw?.format === "playx/media/1";
  const validate = (p) =>
    custom
      ? { format: "playx/media/1", media: api.validateMedia(p.media, true) }
      : api.validate(p);
  const project = validate(raw);
  if (op === "perform") {
    if (rest.length !== 1)
      throw Error(
        t(
          "playx perform <project> <game.js> <new.html>",
          "playx perform <项目> <游戏.js> <新文件.html>",
        ),
      );
    const html = canvasGame(
      read(dest, 4000000, t).toString(),
      "default",
      false,
      true,
      dest,
    );
    if (html.split("/*PLAYX_DRAFT_V1*/{}").length !== 2)
      throw Error(t("Duplicate media slot", "存在重复的素材插入位置"));
    // Transfer only event bindings. A new game's settings and art belong to its own source.
    write(
      rest[0],
      html.replace("/*PLAYX_DRAFT_V1*/{}", () =>
        JSON.stringify({ look: "default", media: project.media }).replaceAll(
          "<",
          "\\u003c",
        ),
      ),
    );
    return;
  }
  const [event, ...options] = rest;
  if (
    (!custom &&
      !api.get(project.template).events[
        ["action", "success", "miss"].indexOf(event)
      ]) ||
    !options.length ||
    options.length % 2
  )
    throw Error(
      t("Choose a supported event and asset", "请选择支持的事件和素材"),
    );
  const flags = new Map();
  for (let i = 0; i < options.length; i += 2) {
    const k = options[i];
    if (!["--rig", "--clip", "--wav", "--volume"].includes(k) || flags.has(k))
      throw Error(t("Unexpected or duplicate option ", "选项未知或重复 ") + k);
    flags.set(k, options[i + 1]);
  }
  const entry = { ...project.media?.[event] };
  if (flags.has("--clip") && !flags.has("--rig"))
    throw Error(t("Supply --rig with --clip", "使用 --clip 时必须提供 --rig"));
  if (flags.has("--rig"))
    entry.rig = tools.bake(
      JSON.parse(read(flags.get("--rig"), 1000000, t)),
      flags.get("--clip"),
    );
  if (flags.has("--wav"))
    entry.sound = tools.sound(read(flags.get("--wav"), 2400000, t));
  if (flags.has("--volume") && !entry.sound)
    throw Error(t("Set a sound before volume", "请先绑定音效，再调节音量"));
  if (entry.sound)
    entry.volume = Number(flags.get("--volume") ?? entry.volume ?? 45);
  project.media = { ...project.media, [event]: entry };
  write(dest, JSON.stringify(validate(project)));
}
