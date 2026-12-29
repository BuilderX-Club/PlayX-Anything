#!/usr/bin/env node
// Offline evidence for a human decision. No external scripts, telemetry or automatic quality score.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { withLicense } from "./attribution.mjs";
const zh = process.env.PLAYX_LANG === "zh";
const tr = (en, cn) => (zh ? cn : en);
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function png(file) {
  const st = fs.statSync(file);
  if (!st.isFile() || st.size > 32 * 1024 * 1024)
    throw Error(tr("Choose a PNG under 32 MiB", "请选择 32 MiB 以内的 PNG"));
  const b = fs.readFileSync(file);
  if (
    b.length < 33 ||
    b.subarray(0, 16).toString("hex") !== "89504e470d0a1a0a0000000d49484452" ||
    !b.readUInt32BE(16) ||
    !b.readUInt32BE(20)
  )
    throw Error(tr("Expected a PNG capture", "请提供 PNG 实机截图"));
  return {
    width: b.readUInt32BE(16),
    height: b.readUInt32BE(20),
    data: b.toString("base64"),
  };
}
export function stats(samples, budgetMs) {
  if (
    !Array.isArray(samples) ||
    !samples.length ||
    samples.some((n) => !Number.isFinite(n) || n <= 0) ||
    !Number.isFinite(budgetMs) ||
    budgetMs <= 0
  )
    throw Error("Expected positive frame intervals and budget in ms");
  const sorted = [...samples].sort((a, b) => a - b);
  const q = (p) => sorted[Math.ceil(p * sorted.length) - 1];
  return {
    n: sorted.length,
    median: q(0.5),
    p95: q(0.95),
    over: sorted.filter((n) => n > budgetMs).length,
  };
}
export function comparison(left, right, note = {}) {
  const a = png(left),
    b = png(right);
  if (a.width !== b.width || a.height !== b.height)
    throw Error(
      tr(
        "Viewports differ. Recapture both at the same resolution.",
        "画面尺寸不同，请在相同分辨率下重新截图。",
      ),
    );
  const fields = [
    ["action", "Player decision", "玩家判断"],
    ["change", "What changed", "改动"],
    ["controls", "Held constant", "保持一致"],
    ["risk", "Watch for", "风险"],
    ["fallback", "Fallback", "降级方案"],
  ];
  const description = fields
    .map(([k, en, cn]) =>
      note[k] ? `<dt>${tr(en, cn)}</dt><dd>${escape(note[k])}</dd>` : "",
    )
    .join("");
  let timing = "";
  if (note.timing) {
    const { mode, budgetMs, device, before, after } = note.timing;
    if (mode !== "realtime" || !device || before?.length !== after?.length)
      throw Error(
        "Provide real-time, matched-size frame samples with a device label. Exclude fixed-clock replays.",
      );
    const rows = [before, after]
      .map((a, i) => {
        const r = stats(a, budgetMs);
        return `<tr><td>${i ? "B" : "A"}</td><td>${r.n}</td><td>${r.median.toFixed(2)}</td><td>${r.p95.toFixed(2)}</td><td>${r.over}</td></tr>`;
      })
      .join("");
    timing = `<h2>${tr("Recorded frame intervals", "实测帧间隔")} · ${escape(device)}</h2><table><tr><th></th><th>n</th><th>P50 ms</th><th>P95 ms</th><th>&gt; ${budgetMs} ms</th></tr>${rows}</table>`;
  }
  return withLicense(`<!doctype html><html lang="${zh ? "zh-CN" : "en"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data:;style-src 'unsafe-inline';script-src 'unsafe-inline';connect-src 'none'">
 <title>PlayX · ${tr("Frame comparison", "画面对照")}</title>
 <style>
 *{box-sizing:border-box}body{background:#101419;color:#eff3ec;font:15px/1.5 system-ui,sans-serif;margin:3vh auto;padding:0 4%;max-width:1440px}
 header,nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}header{border-bottom:1px solid #39434e;padding:10px 0}strong,dt{color:#9fefd5}h1{font-size:clamp(22px,3vw,34px);margin:16px 0}
 button{padding:7px 11px;border:1px solid #55636c;border-radius:5px;background:#1b2229;color:inherit;cursor:pointer;font:inherit}button[aria-pressed=true]{color:#122022;background:#9fefd5}
 #frame{position:relative;width:min(100%,${a.width}px);margin:auto;--split:50%;cursor:ew-resize;touch-action:pan-y}
 #frame img{display:block;width:100%;user-select:none}#right{position:absolute;inset:0;clip-path:inset(0 0 0 var(--split))}
 #pin{position:absolute;left:var(--split);top:0;height:100%;width:2px;background:white;box-shadow:0 0 3px black}
 #frame.gray img{filter:grayscale(1)}#frame.small{max-width:320px}nav{padding:12px 0}input{flex:1;min-width:90px;accent-color:#9fefd5}
 dl{display:grid;grid-template-columns:minmax(95px,160px) 1fr;gap:10px}dd{margin:0;overflow-wrap:anywhere}p{color:#a5b5c3}table{width:100%;text-align:right}td,th{padding:5px;border-bottom:1px solid #33404a}
 </style>
 <header><strong>PlayX / ${tr("Visual review", "画面审查")}</strong><span>${a.width} × ${a.height} px</span></header>
 <h1>${escape(note.title || tr("Compare the same moment", "对照同一游戏时刻"))}</h1>
 <div id="frame"><img draggable="false" alt="A" src="data:image/png;base64,${a.data}"><img id="right" draggable="false" alt="B" src="data:image/png;base64,${b.data}"><div id="pin"></div></div>
 <nav><button id="a">A · ${escape(note.a || tr("Before", "调整前"))}</button><input id="range" type="range" min="0" max="100" value="50" aria-label="${tr("Reveal first frame", "显示左图比例")}"><button id="b">B · ${escape(note.b || tr("After", "调整后"))}</button>
 <button id="gray" aria-pressed="false">${tr("Grayscale", "灰度")}</button><button id="small" aria-pressed="false">320 px</button></nav>
 <dl>${description}</dl>${timing}
 <p>${tr("Drag to compare. Confirm pose, camera and input match. A scaled image cannot verify a real phone or motion.", "拖动分界线比较。另行确认姿态、镜头和输入一致。缩略图只能检查小尺寸可读性，手机与动态效果需要实测。")}</p>
 <script>
 const $=id=>document.getElementById(id),f=$("frame"),r=$("range");
 function set(v){r.value=v;f.style.setProperty("--split",r.value+"%");$("pin").hidden=r.value==="0"||r.value==="100"}
 r.oninput=()=>set(r.value);$("a").onclick=()=>set(100);$("b").onclick=()=>set(0);
 for(const id of ["gray","small"])$(id).onclick=()=>$(id).setAttribute("aria-pressed",String(f.classList.toggle(id)));
 function move(e){let box=f.getBoundingClientRect();set(100*(e.clientX-box.left)/box.width)}
 f.onpointerdown=e=>{f.setPointerCapture(e.pointerId);move(e)};f.onpointermove=e=>{if(f.hasPointerCapture(e.pointerId))move(e)};
 </script></html>`);
}
if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const [a, b, dest, brief, ...rest] = process.argv.slice(2);
    if (!dest || rest.length)
      throw Error("playx compare <a.png> <b.png> <new.html> [brief.json]");
    const note = brief ? JSON.parse(fs.readFileSync(brief, "utf8")) : {};
    fs.writeFileSync(dest, comparison(a, b, note), { flag: "wx" });
    console.log(dest);
  } catch (e) {
    console.error(
      e.code === "EEXIST"
        ? tr("Choose a new destination", "请选择新的输出文件")
        : e.message,
    );
    process.exitCode = 1;
  }
}
