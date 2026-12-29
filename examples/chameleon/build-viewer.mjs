import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { withLicense } from "../../skills/playx-anything/scripts/attribution.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const glbPath = process.argv[2] || "out/creature-chameleon/v4/chameleon-textured.glb";
const outHtml = process.argv[3] || "out/creature-chameleon/Chameleon-3D-Review.html";

const req = createRequire(import.meta.url);
const threeLicense = fs.readFileSync(
  path.resolve(path.dirname(req.resolve("three")), "../LICENSE"),
  "utf8",
);

const offlineThreePlugin = {
  name: "offline-three-gltf",
  setup(b) {
    b.onLoad({ filter: /GLTFLoader\.js$/ }, (args) => {
      let src = fs.readFileSync(args.path, "utf8");
      src = src.replace(
        "this.textureLoader = new ImageBitmapLoader( this.options.manager );",
        "this.textureLoader = new TextureLoader( this.options.manager );",
      );
      src = src.replace(
        "isObjectURL = true;\n\t\t\t\tconst blob = new Blob( [ bufferView ], { type: sourceDef.mimeType } );\n\t\t\t\tsourceURI = URL.createObjectURL( blob );\n\t\t\t\treturn sourceURI;",
        "return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(new Blob([bufferView], { type: sourceDef.mimeType || 'image/png' })); });",
      );
      return { contents: src, loader: "js" };
    });
  },
};

const bundled = await build({
  absWorkingDir: here,
  entryPoints: ["viewer-src.js"],
  bundle: true,
  format: "iife",
  target: "es2021",
  minify: true,
  legalComments: "inline",
  write: false,
  plugins: [offlineThreePlugin],
  nodePaths: [path.join(root, "node_modules")],
  banner: { js: "const __offlineFetch=()=>Promise.reject(Error('offline'));" },
  define: {
    "process.env.NODE_ENV": '"production"',
    fetch: "__offlineFetch",
    "window.fetch": "__offlineFetch",
    "self.fetch": "__offlineFetch",
    "globalThis.fetch": "__offlineFetch",
  },
});

const engineCode = bundled.outputFiles[0].text.replace(/[ \t]+$/gm, "");
if (/<\/script/i.test(engineCode)) throw Error("Unexpected script boundary");

const glbBase64 = fs.readFileSync(glbPath).toString("base64");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'">
<title>PlayX · 变色龙三维角色与步态第一次审核台</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0e141d;color:#eef4f1;font:14px/1.45 system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;height:100vh;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 18px;background:#131c28;border-bottom:1px solid #263547}
.brand{display:flex;align-items:center;gap:12px}
.badge{background:#9fefd5;color:#0e1d1c;font-weight:800;font-size:12px;padding:3px 8px;border-radius:5px}
h1{font-size:16px;margin:0;font-weight:750}
#stats{color:#9bb3c9;font-size:13px}
.toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
button{background:#1b2736;color:#e7f0ec;border:1px solid #354960;border-radius:6px;padding:5px 10px;font:600 12.5px system-ui;cursor:pointer}
button:hover{border-color:#9fefd5}
button[aria-pressed="true"]{background:#9fefd5;color:#102220;border-color:#9fefd5}
#stage-wrap{position:relative;flex:1;min-height:260px}
#main-canvas{display:block;width:100%;height:100%;outline:none}
.pip-card{position:absolute;top:14px;right:16px;background:#111924e8;border:1px solid #31455c;border-radius:10px;padding:8px 10px;box-shadow:0 8px 24px #00000066}
.pip-card span{display:block;font-size:11.5px;color:#9fefd5;font-weight:700;margin-bottom:5px}
#pip-canvas{display:block;width:128px;height:96px;border-radius:6px;border:1px solid #27384c}
.hint-card{position:absolute;left:16px;top:14px;background:#111924d8;border:1px solid #2a3c50;border-radius:10px;padding:8px 12px;max-width:310px;pointer-events:none}
.hint-card strong{color:#ffcf70;font-size:12.5px}
.hint-card p{margin:4px 0 0;color:#b8cade;font-size:12px}
footer{display:flex;align-items:center;gap:12px;padding:10px 18px;background:#131c28;border-top:1px solid #263547;flex-wrap:wrap}
input[type=range]{flex:1;min-width:160px;accent-color:#9fefd5}
#time-label{font-variant-numeric:tabular-nums;font-weight:700;color:#fff2cc;min-width:135px}
#phase-label{color:#9fefd5;font-size:12.5px;min-width:210px}
</style>
</head>
<body>
<header>
  <div class="brand">
    <span class="badge">第一次审核原型</span>
    <h1>PlayX 独立三维生物角色 · 变色龙</h1>
    <span id="stats">加载骨骼与网格中…</span>
  </div>
  <div class="toolbar">
    <button data-view="play">斜前 3/4</button>
    <button data-view="side">正侧面</button>
    <button data-view="front">正面</button>
    <button data-view="back">背面卷尾</button>
    <button data-view="top">俯视</button>
    <button data-look="skin" aria-pressed="true">色素皮肤</button>
    <button data-look="clay" aria-pressed="false">雕塑灰模</button>
    <button data-look="lime" aria-pressed="false">警戒黄绿</button>
    <button data-look="coral" aria-pressed="false">激昂绯橙</button>
    <button id="btn-skel" aria-pressed="false">骨骼</button>
    <button id="btn-wire" aria-pressed="false">线框</button>
    <button id="btn-bg">换底色</button>
  </div>
</header>
<div id="stage-wrap">
  <canvas id="main-canvas"></canvas>
  <div class="hint-card">
    <strong>交互检查指南</strong>
    <p>左键拖拽 360° 旋转 · 右键平移 · 滚轮缩放<br>空格播放/暂停 · ←/→ 逐帧检查接缝与落脚</p>
  </div>
  <div class="pip-card">
    <span>游戏实际尺寸 (128×96 px)</span>
    <canvas id="pip-canvas" width="128" height="96"></canvas>
  </div>
</div>
<footer>
  <button id="btn-play">⏸ 暂停</button>
  <button id="btn-speed">速度 1x</button>
  <input id="scrub" type="range" min="0" max="1000" value="0" aria-label="步态时间轴">
  <span id="time-label">帧 01/48 · 0.00s</span>
  <span id="phase-label">支撑对角：左后(LH) + 右前(RF)</span>
</footer>
<script>window.__CHAMELEON_GLB_B64__="${glbBase64}";</script>
<script>${engineCode}</script>
</body>
</html>`;

const finalHtml = withLicense(html + "\n<!-- Three.js\n" + threeLicense + "\n-->\n");
fs.writeFileSync(outHtml, finalHtml);
console.log("Wrote", outHtml, finalHtml.length);
