import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { withLicense } from "../../skills/playx-anything/scripts/attribution.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const glbPath = process.argv[2] || "out/creature-chameleon/v6/chameleon-textured.glb";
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
<title>PlayX · 变色龙 v6 精修定版三维审核台</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#ece9e0;color:#25302b;font:14px/1.45 system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;height:100vh;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 18px;background:#f5f3ec;border-bottom:1px solid #d9d4c7}
.brand{display:flex;align-items:center;gap:12px}
.badge{background:#3c6e59;color:#f7f6f0;font-weight:750;font-size:12px;padding:3px 9px;border-radius:6px}
h1{font-size:15.5px;margin:0;font-weight:750;color:#1f2a25}
#stats{color:#627067;font-size:13px}
.toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
button{background:#ffffff;color:#2c3a33;border:1px solid #cec9bb;border-radius:7px;padding:5px 10px;font:600 12.5px system-ui;cursor:pointer;transition:all .12s}
button:hover{border-color:#4b7f68;background:#f8faf7}
button[aria-pressed="true"]{background:#3c6e59;color:#ffffff;border-color:#3c6e59}
#stage-wrap{position:relative;flex:1;min-height:260px}
#main-canvas{display:block;width:100%;height:100%;outline:none}
.pip-card{position:absolute;top:14px;right:16px;background:#f7f5eee8;border:1px solid #d4cfc1;border-radius:10px;padding:8px 10px;box-shadow:0 6px 20px #2b292218}
.pip-card span{display:block;font-size:11.5px;color:#355f4d;font-weight:700;margin-bottom:5px}
#pip-canvas{display:block;width:128px;height:96px;border-radius:6px;border:1px solid #d0cbc0}
.hint-card{position:absolute;left:16px;top:14px;background:#f7f5eedc;border:1px solid #d4cfc1;border-radius:10px;padding:8px 12px;max-width:310px;pointer-events:none;box-shadow:0 4px 16px #2b292212}
.hint-card strong{color:#355f4d;font-size:12.5px}
.hint-card p{margin:4px 0 0;color:#55635b;font-size:12px}
footer{display:flex;align-items:center;gap:12px;padding:10px 18px;background:#f5f3ec;border-top:1px solid #d9d4c7;flex-wrap:wrap}
input[type=range]{flex:1;min-width:160px;accent-color:#3c6e59}
#time-label{font-variant-numeric:tabular-nums;font-weight:700;color:#2a3831;min-width:142px}
#phase-label{color:#3c6e59;font-size:12.5px;font-weight:600;min-width:225px}
body[data-theme="dark"] header,body[data-theme="dark"] footer{background:#15201c;border-color:#293c34;color:#e8f0ec}
body[data-theme="dark"] h1,body[data-theme="dark"] #time-label{color:#eef5f1}
body[data-theme="dark"] #stats{color:#9eb5aa}
body[data-theme="dark"] button{background:#1e2d27;color:#e3ece7;border-color:#364d43}
body[data-theme="dark"] button[aria-pressed="true"]{background:#7bc4a4;color:#10221b;border-color:#7bc4a4}
body[data-theme="dark"] .pip-card,body[data-theme="dark"] .hint-card{background:#14201be6;border-color:#2e453b}
body[data-theme="dark"] .pip-card span,body[data-theme="dark"] .hint-card strong,body[data-theme="dark"] #phase-label{color:#8fd6b6}
body[data-theme="dark"] .hint-card p{color:#b4c9bf}
</style>
</head>
<body data-theme="light">
<header>
  <div class="brand">
    <span class="badge">v6 精修定版</span>
    <h1>PlayX 独立三维生物角色 · 变色龙</h1>
    <span id="stats">加载骨骼与网格中…</span>
  </div>
  <div class="toolbar">
    <button data-view="play">斜前 3/4</button>
    <button data-view="side">正侧面</button>
    <button data-view="front">正面</button>
    <button data-view="back">背面卷尾</button>
    <button data-view="top">俯视</button>
    <button data-look="skin" aria-pressed="true">青瓷皮肤</button>
    <button data-look="clay" aria-pressed="false">温润素模</button>
    <button data-look="lime" aria-pressed="false">嫩芽黄绿</button>
    <button data-look="coral" aria-pressed="false">暖陶绯橙</button>
    <button id="btn-skel" aria-pressed="false">骨骼</button>
    <button id="btn-wire" aria-pressed="false">线框</button>
    <button id="btn-bg">换舞台</button>
  </div>
</header>
<div id="stage-wrap">
  <canvas id="main-canvas"></canvas>
  <div class="hint-card">
    <strong>棚拍柔光审查指南</strong>
    <p>左键拖拽 360° 旋转 · 右键平移 · 滚轮缩放<br>空格播放/暂停 · ←/→ 逐帧检查步态停顿与尾摆</p>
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
  <span id="time-label">帧 01/72 · 0.00s</span>
  <span id="phase-label">呼吸步态：左后(LH)+右前(RF) 稳握</span>
</footer>
<script>window.__CHAMELEON_GLB_B64__="${glbBase64}";</script>
<script>${engineCode}</script>
</body>
</html>`;

const finalHtml = withLicense(
  html +
    "\n<!--\n3D Creature Model & Procedural Surface Appearance · SPDX-License-Identifier: CC-BY-4.0\nThree.js\n" +
    threeLicense +
    "\n-->\n",
);
fs.writeFileSync(outHtml, finalHtml);
console.log("Wrote", outHtml, finalHtml.length);
