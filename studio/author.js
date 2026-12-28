import fs from "node:fs";
import { ear } from "./tools.js";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { mediaTools } from "./media.js";
import { loadRigby } from "./rigby.js";
import { catalog } from "./build.js";
import { workspace } from "./project.js";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
const tools = mediaTools(loadRigby()),
  api = workspace(catalog);
function read(file, limit) {
  const st = fs.statSync(file);
  if (!st.isFile() || st.size > limit)
    throw Error("Invalid asset or file too large");
  return fs.readFileSync(file);
}
function write(dest, data) {
  fs.writeFileSync(dest, data, { flag: "wx" });
  console.log(dest);
}
export function author(op, args) {
  const [input, dest, ...rest] = args;
  if (!input || !dest) throw Error("See playx --help for media commands");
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
      throw Error("playx sound <description> <new.wav> [seed]");
    if (fs.existsSync(dest)) throw Error("Choose a new WAV file");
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
          "Install Leonxlnx/earshot and set PLAYX_EARSHOT to its absolute executable path. See studio/README.md",
        );
      if (run.error) throw run.error;
      if (run.status !== 0 || !fs.existsSync(wav))
        throw Error(
          (
            run.stderr ||
            run.stdout ||
            "Earshot did not produce an effect"
          ).slice(-600),
        );
      const data = read(wav, 2400000);
      tools.sound(data);
      write(dest, data);
      console.log(run.stdout.replaceAll(wav, dest).trim());
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    return;
  }
  const raw = JSON.parse(read(input, 6000000));
  const custom = raw?.format === "playx/media/1";
  const validate = (p) =>
    custom
      ? { format: "playx/media/1", media: api.validateMedia(p.media, true) }
      : api.validate(p);
  const project = validate(raw);
  if (op === "perform") {
    if (rest.length !== 1)
      throw Error("playx perform <project> <game.js> <new.html>");
    const html = canvasGame(
      read(dest, 4000000).toString(),
      "default",
      false,
      true,
    );
    if (html.split("/*PLAYX_DRAFT_V1*/{}").length !== 2)
      throw Error("Duplicate media slot");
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
    throw Error("Choose a supported event and asset");
  const flags = new Map();
  for (let i = 0; i < options.length; i += 2) {
    const k = options[i];
    if (!["--rig", "--clip", "--wav", "--volume"].includes(k) || flags.has(k))
      throw Error("Unexpected or duplicate option " + k);
    flags.set(k, options[i + 1]);
  }
  const entry = { ...project.media?.[event] };
  if (flags.has("--clip") && !flags.has("--rig"))
    throw Error("Supply --rig with --clip");
  if (flags.has("--rig"))
    entry.rig = tools.bake(
      JSON.parse(read(flags.get("--rig"), 1000000)),
      flags.get("--clip"),
    );
  if (flags.has("--wav"))
    entry.sound = tools.sound(read(flags.get("--wav"), 2400000));
  if (flags.has("--volume") && !entry.sound)
    throw Error("Set a sound before volume");
  if (entry.sound)
    entry.volume = Number(flags.get("--volume") ?? entry.volume ?? 45);
  project.media = { ...project.media, [event]: entry };
  write(dest, JSON.stringify(validate(project)));
}
