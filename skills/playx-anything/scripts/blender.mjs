#!/usr/bin/env node
// Optional local tool. A project's player never starts Blender or reads the private brief.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
const zh = process.env.PLAYX_LANG === "zh";
const t = (en, cn) => (zh ? cn : en);
const fail = (s) => {
  throw Error(s);
};
const read = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const put = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2) + "\n");
const here = fileURLToPath(new URL(".", import.meta.url));
const choices = ["play", "front", "side", "back", "top", "camera"];
export function plan(raw = {}) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    fail("Expected a JSON object");
  const keys = [
    "engine",
    "views",
    "frames",
    "width",
    "samples",
    "targetPixels",
    "limits",
    "previous",
    "crop",
    "elevation",
    "azimuth",
    "intent",
    "evidence",
    "threads",
    "timeoutSeconds",
    "groundZ",
    "loop",
  ];
  for (const k of Object.keys(raw))
    if (!keys.includes(k)) fail("Unknown review key: " + k);
  const p = {
    engine: "cycles",
    views: ["play", "side", "back"],
    frames: [1],
    width: 512,
    samples: 6,
    targetPixels: 96,
    limits: {},
    azimuth: 32,
    elevation: 24,
    threads: Math.max(1, Math.min(os.availableParallelism() - 1, 6)),
    timeoutSeconds: 240,
    ...raw,
  };
  if (!["cycles", "workbench", "eevee"].includes(p.engine))
    fail("Unknown engine");
  for (const [k, min, max] of [
    ["width", 64, 2048],
    ["samples", 1, 128],
    ["targetPixels", 16, 2048],
    ["threads", 1, os.availableParallelism()],
    ["timeoutSeconds", 5, 1800],
  ]) {
    if (!Number.isInteger(p[k]) || p[k] < min || p[k] > max)
      fail("Invalid " + k + " (" + min + "–" + max + ")");
  }
  for (const k of ["azimuth", "elevation"])
    if (!Number.isFinite(p[k]) || Math.abs(p[k]) > (k === "azimuth" ? 360 : 90))
      fail("Invalid " + k);
  for (const k of ["views", "frames"])
    if (
      !Array.isArray(p[k]) ||
      !p[k].length ||
      new Set(p[k]).size !== p[k].length
    )
      fail("Missing or duplicate " + k);
  if (
    p.views.some((x) => !choices.includes(x)) ||
    p.frames.some((x) => !Number.isInteger(x) || Math.abs(x) > 1000000) ||
    p.frames.length * p.views.length > 24
  )
    fail(
      t(
        "Choose valid views and at most 24 stills",
        "请使用有效视角，每次最多审查 24 张图",
      ),
    );
  if (
    p.crop !== undefined &&
    (!Array.isArray(p.crop) ||
      p.crop.length !== 4 ||
      p.crop.some((n) => !Number.isFinite(n) || n < 0 || n > 1) ||
      p.crop[2] - p.crop[0] < 1 / p.width ||
      p.crop[3] - p.crop[1] < 1 / p.width)
  )
    fail("Invalid normalized crop [left,bottom,right,top]");
  if (!p.limits || typeof p.limits !== "object" || Array.isArray(p.limits))
    fail("Invalid limits");
  for (const [k, v] of Object.entries(p.limits))
    if (
      ![
        "triangles",
        "objects",
        "textureEdge",
        "inputBytes",
        "peakRSSBytes",
        "seconds",
      ].includes(k) ||
      !Number.isFinite(v) ||
      v <= 0
    )
      fail("Invalid budget: " + k);
  if (p.groundZ !== undefined && !Number.isFinite(p.groundZ))
    fail("groundZ must be a number");
  if (p.loop !== undefined && typeof p.loop !== "boolean")
    fail("loop must be a boolean");
  if (p.previous !== undefined && typeof p.previous !== "string")
    fail("Invalid previous report path");
  return p;
}
function gallery(p, r) {
  const cols = r.views
    .map(
      (v) =>
        `<figure><img src="${v.file}" alt="${v.view}"><figcaption>${v.view} · ${v.frame} · ${v.seconds}s</figcaption></figure>`,
    )
    .join("");
  const small = p.crop
    ? ""
    : r.views
        .slice(0, 1)
        .map(
          (v) =>
            `<img width="${p.targetPixels}" src="${v.file}" alt="play scale">`,
        )
        .join("");
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; style-src 'unsafe-inline'"><title>PlayX · Blender</title>
 <style>body{font:16px system-ui;background:#121820;color:#ecf3ee;margin:4vw}h1{font-size:32px}span{color:#85e7c1}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));gap:18px}figure{margin:0}figure img{width:100%;display:block}figcaption{padding:9px 0}img{max-width:100%}p{color:#a4bacb}</style>
 <span>PLAYX / BLENDER · ${p.engine.toUpperCase()}</span><h1>${t("Model review", "模型审查")}</h1>
 <p>${r.metrics.objects} ${t("objects", "个物体")} · ${r.metrics.uniqueMeshes} ${t("unique meshes", "份独立网格")} · ${r.metrics.triangles} ${t("visible triangles", "个可见三角面")} · ${r.warnings.length} ${t("warnings", "条待核查项")}</p><section>${cols}</section>
 ${small ? `<h2>${t("First view at", "首视角缩至")} ${p.targetPixels} px</h2>${small}` : ""}
 <p>${t("Check silhouette, movement clearance, materials and occlusion in the game. See report.json for measured costs.", "在游戏里检查剪影、运动空间、材质与遮挡。实测成本见 report.json。")}</p>`;
}
export function run(args) {
  const [input, dest, brief] = args;
  if (!dest || args.length > 3 || !input || !/\.(glb|blend)$/i.test(input))
    fail("playx blender <input.glb|input.blend> <new-folder> [brief.json]");
  const src = fs.realpathSync(input),
    dir = path.resolve(dest);
  if (!fs.statSync(src).isFile()) fail("Expected a file");
  if (fs.existsSync(dir))
    fail(t("Choose a new output folder", "请选择新的输出目录"));
  const config = plan(brief ? read(brief) : {});
  const previous = config.previous
    ? read(path.resolve(path.dirname(brief), config.previous))
    : null;
  if (previous && (!previous.metrics || previous.status !== "rendered"))
    fail("Invalid previous report");
  delete config.previous;
  const exe =
    process.env.PLAYX_BLENDER ||
    (process.platform === "darwin" &&
    fs.existsSync("/Applications/Blender.app/Contents/MacOS/Blender")
      ? "/Applications/Blender.app/Contents/MacOS/Blender"
      : "blender");
  const check = spawnSync(exe, ["--version"], {
    timeout: 10000,
    encoding: "utf8",
  });
  if (check.status !== 0)
    fail(
      t(
        "Blender unavailable. Set PLAYX_BLENDER or use the GLB viewer.",
        "没有找到 Blender。请设置 PLAYX_BLENDER，或直接使用 GLB 预览。",
      ),
    );
  const stat = fs.statfsSync(path.dirname(dir)),
    freeDisk = stat.bavail * stat.bsize;
  const minScratch =
    fs.statSync(src).size * 2 +
    config.width ** 2 * 4 * config.frames.length * config.views.length;
  if (minScratch > freeDisk)
    fail(t("Insufficient free disk for preview", "磁盘空间不足"));
  fs.mkdirSync(dir);
  const hardware = {
    platform: os.platform(),
    arch: os.arch(),
    logicalCPUs: os.availableParallelism(),
    ramBytes: os.totalmem(),
    freeRamAtStart: os.freemem(),
    freeDisk,
    minScratch,
    blender: check.stdout.split("\n")[0],
  };
  put(path.join(dir, "brief.json"), config);
  put(path.join(dir, "machine.json"), hardware);
  const log = fs.openSync(path.join(dir, "blender.log"), "wx");
  let result;
  const clock = performance.now();
  try {
    result = spawnSync(
      exe,
      [
        "--background",
        "--factory-startup",
        "--disable-autoexec",
        "-t",
        String(config.threads),
        "--python-exit-code",
        "3",
        "--python",
        path.join(here, "blender.py"),
        "--",
        src,
        dir,
      ],
      {
        stdio: ["ignore", log, log],
        timeout: config.timeoutSeconds * 1000,
        killSignal: "SIGKILL",
        env: {
          ...process.env,
          TMPDIR: dir,
          BLENDER_USER_CONFIG: path.join(dir, ".config"),
        },
      },
    );
  } finally {
    fs.closeSync(log);
  }
  const reportFile = path.join(dir, "report.json");
  const r = fs.existsSync(reportFile)
    ? read(reportFile)
    : { metrics: {}, warnings: [] };
  r.metrics.seconds = +((performance.now() - clock) / 1000).toFixed(2);
  if (result.status !== 0 || r.status !== "rendered") {
    r.status = "blocked";
    r.reason = result.error?.message || r.reason || "Blender failed";
    put(reportFile, r);
    fail(r.reason + " · " + path.join(dir, "blender.log"));
  }
  for (const [key, limit] of Object.entries(config.limits)) {
    if (!Number.isFinite(r.metrics[key]))
      r.warnings.push("Not measured: " + key);
    else if (r.metrics[key] > limit)
      r.warnings.push(key + " " + r.metrics[key] + " > " + limit);
  }
  if (previous) {
    r.delta = Object.fromEntries(
      Object.entries(r.metrics)
        .filter(
          ([k, v]) =>
            Number.isFinite(v) && Number.isFinite(previous.metrics[k]),
        )
        .map(([k, v]) => [k, +(v - previous.metrics[k]).toFixed(4)]),
    );
    if (JSON.stringify(previous.settings) !== JSON.stringify(r.settings))
      r.warnings.push(
        "Review settings changed. Timing is not directly comparable.",
      );
  }
  put(reportFile, r);
  fs.writeFileSync(path.join(dir, "review.html"), gallery(config, r));
  console.log(
    t("Preview rendered. Visual approval pending.", "预览已生成，画面待审。"),
    path.join(dir, "review.html"),
  );
  console.log(r.metrics);
  for (const w of r.warnings) console.warn(w);
}
if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    run(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
