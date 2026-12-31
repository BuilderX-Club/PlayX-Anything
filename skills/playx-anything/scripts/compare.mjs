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
  const reference = note.reference ? png(note.reference) : null;
  if (
    reference &&
    (reference.width !== b.width || reference.height !== b.height)
  )
    throw Error("Reference dimensions differ. Use a matched crop.");
  const third = reference
    ? '<button id="ref" aria-pressed="false">' +
      tr("Reference / B", "参考 / B") +
      "</button>"
    : "";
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
 <nav>${third}<button id="a">A · ${escape(note.a || tr("Before", "调整前"))}</button><input id="range" type="range" min="0" max="100" value="50" aria-label="${tr("Reveal first frame", "显示左图比例")}"><button id="b">B · ${escape(note.b || tr("After", "调整后"))}</button>
 <button id="gray" aria-pressed="false">${tr("Grayscale", "灰度")}</button><button id="small" aria-pressed="false">320 px</button></nav>
 <dl>${description}</dl>${timing}
 <p>${tr("Drag to compare. Confirm pose, camera and input match. A scaled image cannot verify a real phone or motion.", "拖动分界线比较。另行确认姿态、镜头和输入一致。缩略图只能检查小尺寸可读性，手机与动态效果需要实测。")}</p>
 <script>
 const $=id=>document.getElementById(id),f=$("frame"),r=$("range");
 function set(v){r.value=v;f.style.setProperty("--split",r.value+"%");$("pin").hidden=r.value==="0"||r.value==="100"}
 ${
   reference
     ? `const ref=$("ref"),left=f.querySelector("img"),original=left.src;
 function chooseRef(active){ref.setAttribute("aria-pressed",String(active));left.src=active?"data:image/png;base64,${reference.data}":original;left.alt=active?"Reference":"A";}
 ref.onclick=()=>{chooseRef(ref.getAttribute("aria-pressed")!=="true");set(50)};
 $("a").addEventListener("click",()=>chooseRef(false));`
     : ""
 }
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

// Paired constant-frame-rate captures with the same start tick, input and viewport.
// Pass already-authorized buffers. The generator never follows links or opens a manifest's paths.
function compareClips(rows, fps, zh) {
  const q = (id) => document.getElementById(id);
  const tr = (a, b) => (zh ? b : a);
  const clips = [q("old"), q("clip")];
  let index = 0,
    limit = 0,
    playing = false,
    revision = 0;
  const label = (n) => String(n + 1).padStart(2, "0");
  for (const [i, r] of rows.entries())
    q("list").add(new Option(label(i) + "  " + r.name, i));
  const clock = () => {
    if (!limit) return;
    const f = Math.min(
      limit - 1,
      Math.floor(clips[1].currentTime * fps + 0.0001),
    );
    q("frame").textContent = label(f) + " / " + limit;
    q("seek").value = f;
  };
  function pause() {
    for (const v of clips) v.pause();
    playing = false;
    q("toggle").textContent = tr("Play", "播放");
  }
  function seek(f) {
    pause();
    if (!limit) return;
    const k = Math.max(0, Math.min(limit - 1, f));
    for (const v of clips) v.currentTime = (k + 0.25) / fps;
    clock();
  }
  async function play() {
    if (!limit) return;
    const token = revision;
    const start = clips[1].currentTime;
    for (const v of clips) {
      v.currentTime = start >= limit / fps - 1 / (2 * fps) ? 0 : start;
      v.playbackRate = q("slow").checked ? 0.5 : 1;
    }
    playing = true;
    q("toggle").textContent = tr("Pause", "暂停");
    try {
      await Promise.all(clips.map((v) => v.play()));
    } catch {
      if (token === revision) pause();
    }
  }
  function update() {
    if (playing && limit) {
      const [a, b] = clips;
      if (a.ended || b.ended || b.currentTime >= limit / fps) {
        seek(0);
        play();
      } else if (
        !a.seeking &&
        !b.seeking &&
        Math.abs(a.currentTime - b.currentTime) > 1 / fps
      )
        a.currentTime = b.currentTime;
      clock();
    }
    requestAnimationFrame(update);
  }
  function show(n) {
    pause();
    revision++;
    limit = 0;
    index = (n + rows.length) % rows.length;
    const row = rows[index];
    q("list").value = index;
    q("count").textContent = label(index) + " / " + rows.length;
    q("name").textContent = row.name;
    q("note").textContent = row.note;
    q("detail").textContent = row.detail;
    q("frame").textContent = "—";
    q("seek").value = 0;
    let ready = 0;
    for (let i = 0; i < 2; i++) {
      const v = clips[i];
      v.onloadedmetadata = () => {
        if (++ready !== 2) return;
        limit = Math.round(Math.min(...clips.map((el) => el.duration)) * fps);
        q("seek").max = limit - 1;
        clock();
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) play();
      };
      v.onerror = () => {
        pause();
        q("frame").textContent = tr("Decode error", "无法解码");
      };
      v.src = "data:video/mp4;base64," + row.pair[i];
      v.load();
    }
  }
  q("toggle").onclick = () => (playing ? pause() : play());
  q("prev").onclick = () => show(index - 1);
  q("next").onclick = () => show(index + 1);
  q("list").onchange = () => show(+q("list").value);
  q("seek").oninput = () => seek(+q("seek").value);
  q("slow").onchange = () => {
    for (const v of clips) v.playbackRate = q("slow").checked ? 0.5 : 1;
  };
  q("back").onclick = () => seek(+q("seek").value - 1);
  q("forward").onclick = () => seek(+q("seek").value + 1);
  window.onkeydown = (e) => {
    if (e.target.matches("select,input,button")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      show(index + (e.key === "ArrowRight" ? 1 : -1));
    }
    if (e.code === "Space") {
      e.preventDefault();
      q("toggle").click();
    }
  };
  show(0);
  update();
}
export function motionReview(rows, { fps, lang = "en", title = "PlayX" } = {}) {
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    !Number.isFinite(fps) ||
    fps <= 0 ||
    fps > 240
  )
    throw Error("Supply paired captures and their frame rate");
  const prepared = rows.map(
    ({ name, note = "", detail = "", before, after }) => {
      const pair = [before, after].map((b) => {
        if (
          !Buffer.isBuffer(b) ||
          b.length < 16 ||
          b.toString("ascii", 4, 8) !== "ftyp"
        )
          throw Error("Expected two MP4 buffers");
        return b.toString("base64");
      });
      return {
        name: String(name),
        note: String(note),
        detail: String(detail),
        pair,
      };
    },
  );
  const cn = lang === "zh";
  const t = (a, b) => (cn ? b : a);
  return withLicense(`<!doctype html><html lang="${cn ? "zh-CN" : "en"}"><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'">
 <title>${escape(title)}</title>
 <style>
 *{box-sizing:border-box}body{background:#0d1c20;color:#fff8e2;font:16px/1.5 system-ui;margin:auto;max-width:1760px;padding:24px 3vw}
 header,nav,section{display:flex;align-items:center;gap:12px;flex-wrap:wrap}header{justify-content:space-between;border-bottom:1px solid #375052;padding-bottom:18px}
 strong{font-size:22px;letter-spacing:-.02em}b,#count,output{color:#ffcb73;font:600 15px system-ui}nav{gap:8px}
 button,select{border:1px solid #517071;border-radius:9px;color:inherit;background:#193033;padding:9px 14px;font:inherit;cursor:pointer;max-width:100%}
 button:hover,#toggle{color:#17252a;background:#ffcb73}h1{font-size:clamp(26px,3vw,44px);margin:8px 0}main{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}figure{margin:0}
 video{display:block;border-radius:12px;width:100%;object-fit:contain;background:#08151a}figcaption{margin:8px 0;color:#c3d4cd}section{padding:12px 0;justify-content:space-between}
 #note{color:#ffda91;max-width:60%}#transport{margin:18px 0;gap:12px;padding:14px;background:#183237;border-radius:12px}input{accent-color:#e8ab51}#seek{flex:1;min-width:130px}button:focus-visible{outline:2px solid #ffe695}
 p{color:#bfd0ca}output{min-width:76px;font-variant-numeric:tabular-nums}
 @media(max-width:700px){body{padding:12px}main{grid-template-columns:1fr;gap:4px}nav{gap:5px}button,select{padding:6px 8px}section{display:block;padding:8px 0}#note{max-width:100%;font-size:14px}h1{margin:0}#transport{margin:12px 0;gap:6px}#seek{order:2;flex-basis:100%}output{font-size:13px}figcaption{margin:3px 0}}
 </style>
 <header><strong>${escape(title)}</strong><nav><span id="count"></span><button id="prev" aria-label="${t("Previous", "上一款")}">←</button><select id="list" aria-label="${t("Select", "选择作品")}"></select><button id="next" aria-label="${t("Next", "下一款")}">→</button></nav></header>
 <section><h1 id="name"></h1><div id="note"></div></section>
 <main><figure><figcaption>A　${t("Before", "优化前")}</figcaption><video id="old" muted playsinline preload="auto"></video></figure>
 <figure><figcaption>B　${t("After", "优化后")}</figcaption><video id="clip" muted playsinline preload="auto"></video></figure></main>
 <nav id="transport"><button id="toggle"></button><button id="back">${t("−1 frame", "−1 帧")}</button><button id="forward">${t("+1 frame", "+1 帧")}</button>
 <input id="seek" type="range" min="0" value="0" aria-label="${t("Frame", "帧位置")}"><output id="frame"></output><label><input type="checkbox" id="slow"> 0.5×</label></nav>
 <p id="detail"></p>
 <script>(${compareClips.toString()})(${JSON.stringify(prepared).replaceAll("<", "\\u003c")},${fps},${cn})</script></html>`);
}
