import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import { setupCF } from "../platforms/cloudflare/tools.js";
import { client } from "../platforms/cloudflare/client.js";
import { activate } from "../platforms/cloudflare/activate.js";
import { inspect, readInput } from "./core.js";
import { profile } from "./profile.js";
import { translator } from "./locale.js";

// Release directories are immutable. Updates share the stable author root.
export function releaseProject(folder, explicit) {
  if (explicit) return fs.realpathSync(explicit);
  const parent = path.dirname(fs.realpathSync(folder));
  if (["releases", "out"].includes(path.basename(parent)))
    return path.dirname(parent);
  return parent;
}

export function writePost(dir, name, url, sha256) {
  const promo = path.join(dir, "promo");
  const draft = path.join(promo, "post.txt");
  if (!fs.existsSync(draft)) return;
  const manifest = JSON.parse(
    fs.readFileSync(path.join(promo, "manifest.json"), "utf8"),
  );
  if (manifest.sha256 !== sha256) throw Error("Promo version mismatch");
  const content = fs.readFileSync(draft, "utf8");
  // A locale can only add an already-tested hash. Keep the verified origin unchanged.
  const share =
    manifest.playerHash === "#" + manifest.lang &&
    ["en", "zh"].includes(manifest.lang)
      ? url + manifest.playerHash
      : url;
  const post = content.includes("{{URL}}")
    ? content.replaceAll("{{URL}}", share)
    : content.trimEnd() +
      "\n" +
      (manifest.lang === "zh" ? "试玩链接：" : "Play: ") +
      share +
      "\n";
  const file = path.join(promo, "post-" + name + ".txt");
  if (!fs.existsSync(file)) fs.writeFileSync(file, post, { flag: "wx" });
  return file;
}
export async function cloudflare(args, lang = "en", makeClient = client) {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      project: { type: "string" },
      setup: { type: "boolean" },
      offline: { type: "boolean" },
      profile: { type: "string", default: "default" },
      url: { type: "string" },
      "dry-run": { type: "boolean" },
      "remote-check": { type: "boolean" },
      publish: { type: "boolean" },
    },
  });
  const [folder, name] = positionals,
    t = translator(lang);
  const modes = ["dry-run", "remote-check", "publish"].filter((k) => values[k]);
  if (values.setup) {
    if (positionals.length || modes.length || values.url)
      throw Error("playx cloudflare --setup [--project root] [--offline]");
    const tool = setupCF(
      fs.realpathSync(values.project || "."),
      values.offline,
    );
    return { tool: path.join(tool, "bin/cf") };
  }
  if (values.offline) throw Error("Use --offline with --setup");
  const mode = "--" + modes[0],
    profileName = values.profile,
    url = values.url;
  if (
    positionals.length !== 2 ||
    modes.length !== 1 ||
    !/^[a-z][a-z0-9-]{0,52}[a-z0-9]$/.test(name) ||
    !/^\w[\w.-]{0,63}$/.test(profileName)
  )
    throw Error(
      "playx cloudflare <release-dir> <worker-name> --dry-run | --remote-check | --publish",
    );
  if (
    (mode === "--publish" || url !== undefined) &&
    (!/^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev$/.test(url) ||
      !url.startsWith("https://" + name + "."))
  )
    throw Error(
      t(
        "Provide the exact --url https://worker.account.workers.dev",
        "请用 --url 指定准确的 workers.dev 地址",
      ),
    );
  const dir = path.resolve(folder);
  const report = JSON.parse(
    fs.readFileSync(path.join(dir, "report.json"), "utf8"),
  );
  const archive = fs.readFileSync(path.join(dir, "game.zip"));
  const sha256 = createHash("sha256").update(archive).digest("hex");
  if (
    ![profile.id, profile.scene.id].includes(report.profile) ||
    report.offline !== "passed-for-tested-path" ||
    report.networkAttempts !== 0 ||
    report.sha256 !== sha256 ||
    !Number.isInteger(report.steps) ||
    report.steps < 2
  )
    throw Error(
      t("Expected a matching offline release", "离线验收记录与游戏包不符"),
    );
  const entries = readInput("game.zip", archive, lang);
  const checked = inspect(entries, lang);
  if (
    !checked.archive ||
    checked.report.profile !== report.profile ||
    entries.some(([p]) =>
      /(^|\/)(\.|_headers$|_redirects$|_worker\.js$|_routes\.json$|functions\/|wrangler\.|cloudflare\.config\.)/i.test(
        p,
      ),
    )
  )
    throw Error(
      t("Invalid or reserved static assets", "静态文件无效或含平台保留文件"),
    );
  const tmp = fs.mkdtempSync(path.join(path.dirname(dir), ".playx-check-"));
  try {
    const cwd = path.join(tmp, name),
      assets = path.join(cwd, "public");
    for (const [p, b] of entries) {
      const f = path.join(assets, p);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, b, { flag: "wx" });
    }
    const project = releaseProject(dir, values.project);
    const run = makeClient(profileName, project);
    const tag = "playx-" + sha256.slice(0, 24);
    fs.writeFileSync(
      path.join(cwd, "cloudflare.config.ts"),
      "export default " +
        JSON.stringify({ worker: { name, compatibilityDate: "2026-12-07" } }),
    );
    const common = ["--no-provision", "--tag", tag];
    run(["deploy", "public", "--dry-run", ...common], cwd);
    const worker = path.join(cwd, ".cloudflare/output/v1/workers/default");
    const config = JSON.parse(
      fs.readFileSync(path.join(worker, "worker.config.json"), "utf8"),
    );
    const built = path.join(worker, "assets");
    if (
      config.name !== name ||
      Object.keys(config).some(
        (k) => !["name", "compatibilityDate"].includes(k),
      ) ||
      fs
        .readdirSync(built, { recursive: true, withFileTypes: true })
        .filter((f) => !f.isDirectory()).length !== entries.length ||
      entries.some(([p, b]) => !fs.readFileSync(path.join(built, p)).equals(b))
    )
      throw Error(
        t(
          "Cloudflare build differs from release",
          "Cloudflare 构建与验收包不一致",
        ),
      );
    const target = {
      name,
      profile: profileName,
      url,
      sha256,
      tag,
      files: entries.length,
      mode,
    };
    if (mode === "--dry-run") return target;
    const state = path.join(project, ".playx/cloudflare");
    const lock = path.join(state, name + ".lock");
    if (mode === "--publish") {
      fs.mkdirSync(state, { recursive: true });
      fs.writeFileSync(lock, String(process.pid), { flag: "wx" });
    }
    try {
      const receipt = await activate({
        target,
        folder: state,
        index: entries.find(([p]) => p === "index.html")[1],
        cf: (args) => run(args, tmp),
        deploy: () => run(["deploy", "--prebuilt", ...common], cwd),
      });
      if (mode === "--publish") {
        try {
          receipt.post = writePost(dir, name, url, sha256);
        } catch (error) {
          receipt.promoWarning = error.message;
        }
      }
      return receipt;
    } finally {
      if (mode === "--publish") fs.unlinkSync(lock);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
