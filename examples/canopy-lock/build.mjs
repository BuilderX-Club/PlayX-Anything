import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { withLicense } from "../../skills/playx-anything/scripts/attribution.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const glbPath = process.argv[2] || path.join(root, "out/creature-chameleon/v6/chameleon-game.glb");
const outPaths = [
  path.join(here, "index.html"),
  path.join(root, "out/Canopy-Lock.html"),
];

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
  entryPoints: ["game-src.js"],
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
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta name="description" content="翠冠捕风 Canopy Lock — PlayX 24米立体雨林树冠与独立三维变色龙弹道捕舌离线游戏">
<title>翠冠捕风 · Canopy Lock (PlayX 3D Cloud Forest)</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#1e2c23;color:#eef2ea;font:13.5px/1.45 system-ui,-apple-system,sans-serif}
body{display:flex;flex-direction:column}
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:7px 14px;background:rgba(21,32,25,0.86);border-bottom:1px solid rgba(168,192,162,0.22);backdrop-filter:blur(8px);z-index:12}
.brand{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
#brand-title{font-size:14.5px;font-weight:750;color:#f1f5ec;letter-spacing:.04em}
#brand-sub{font-size:11.5px;color:#a9bca8;font-weight:500}
#state{font:500 10.5px/1 ui-monospace,SFMono-Regular,monospace;color:#9eb5a0;background:rgba(255,255,255,0.07);padding:3px 6px;border-radius:4px}
.hud-bars{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.meter{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;color:#dce6d8}
.track{width:74px;height:6px;background:rgba(255,255,255,0.14);border-radius:99px;overflow:hidden}
.fill{height:100%;width:0%;border-radius:99px;background:#78b584;transition:width .08s linear}
.pill{background:rgba(122,178,132,0.18);color:#d7ecd9;padding:2.5px 9px;border-radius:99px;font-size:12px;font-weight:650;border:1px solid rgba(154,204,160,0.28)}
.top-btns{display:flex;gap:5px}
button{background:rgba(244,247,240,0.10);color:#edf2e9;border:1px solid rgba(196,214,190,0.26);border-radius:7px;padding:4.5px 9px;font:600 12px system-ui;cursor:pointer;transition:background .12s,border-color .12s}
button:hover{background:rgba(244,247,240,0.18);border-color:rgba(210,230,202,0.48)}
button[aria-pressed="true"]{background:rgba(116,172,122,0.38);border-color:#9cd4a2;color:#ffffff}
#stage-wrap{position:relative;flex:1;min-height:220px;touch-action:none;overflow:hidden}
#game-canvas{display:block;width:100%;height:100%;outline:none}
#reticle-ui{position:absolute;left:0;top:0;pointer-events:none;z-index:6}
#reticle-ui[hidden]{display:none}
#reticle-ring{width:42px;height:42px;border:1.5px solid #9be0a8;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 12px rgba(18,28,20,0.45);transition:border-color .1s}
#reticle-ring::after{content:"";position:absolute;left:50%;top:50%;width:4px;height:4px;background:currentColor;border-radius:50%;transform:translate(-50%,-50%);opacity:.75}
#reticle-label{position:absolute;left:24px;top:-10px;background:rgba(18,28,22,0.78);color:#e9f0e4;border:1px solid rgba(180,204,174,0.28);padding:2px 7px;border-radius:4px;font-size:11px;font-weight:600;white-space:nowrap;letter-spacing:.02em}
#canopy-banner{position:absolute;top:12px;left:50%;transform:translateX(-50%);background:rgba(20,31,24,0.84);border:1px solid rgba(188,210,178,0.32);color:#f3f6ee;padding:6px 16px;border-radius:99px;font-size:12.5px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.28);pointer-events:none;white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis;z-index:9}
#hud-stance{position:absolute;bottom:14px;left:50%;transform:translateX(-50%);background:rgba(20,31,24,0.74);border:1px solid rgba(178,200,170,0.25);color:#cfe3d0;padding:4px 13px;border-radius:99px;font-size:11.5px;font-weight:600;pointer-events:none;z-index:7}
.touch-pad{position:absolute;bottom:14px;left:14px;display:flex;gap:7px;z-index:8}
.touch-act{position:absolute;bottom:14px;right:14px;display:flex;gap:7px;z-index:8}
.tbtn{padding:10px 13px;font-size:12.5px;font-weight:650;border-radius:10px;background:rgba(22,34,27,0.78);color:#eef3ea;border:1px solid rgba(186,208,180,0.30);backdrop-filter:blur(6px);box-shadow:0 6px 18px rgba(0,0,0,0.26);touch-action:none}
.tbtn[data-held="true"]{background:rgba(92,148,104,0.68);border-color:#b5e0bc}
#btn-strike{background:rgba(168,118,52,0.82);border-color:rgba(232,188,118,0.52);padding:10px 16px}
#btn-strike[data-ready="true"]{background:rgba(64,132,86,0.88);border-color:#a9e2b6;box-shadow:0 0 0 3px rgba(106,184,128,0.26)}
#overlay{position:absolute;inset:0;background:rgba(16,25,20,0.68);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:18px;z-index:20}
#overlay[hidden]{display:none}
.card{background:rgba(26,38,30,0.94);border:1px solid rgba(176,200,170,0.28);border-radius:14px;padding:22px 24px;max-width:560px;width:100%;box-shadow:0 20px 48px rgba(0,0,0,0.45)}
.card h2{margin:0 0 10px;font-size:19px;color:#f2f6ee;font-weight:750;letter-spacing:.02em}
.card p{margin:0 0 12px;color:#cad8c7;font-size:13.2px;white-space:pre-line;line-height:1.58}
#ov-ctrl{font-size:11.8px;color:#adc0ab;background:rgba(255,255,255,0.05);border:1px solid rgba(180,202,175,0.14);padding:10px 12px;border-radius:9px}
.primary{background:#478259;color:#ffffff;border-color:#68a87b;padding:10px 20px;font-size:14px;font-weight:700;border-radius:9px;width:100%;margin-top:4px}
.primary:hover{background:#539467}
@media (max-width:780px){
  #brand-sub,#hud-stance{display:none}
  .track{width:46px}
  header{padding:6px 10px}
  .touch-pad{left:10px;bottom:12px;gap:6px}
  .touch-act{right:10px;bottom:12px;display:grid;grid-template-columns:1fr 1fr;gap:6px}
  #btn-strike{grid-column:1 / -1;padding:11px 16px;font-size:13px}
  .tbtn{padding:10px 11px;font-size:12px;border-radius:9px}
}
</style>
</head>
<body>
<header>
  <div class="brand">
    <span id="brand-title">翠冠捕风 · CANOPY LOCK</span>
    <span id="brand-sub">24米立体云林 · 弹性分叶捕舌 · 光学拟态</span>
    <span id="state">ready 0/6 0.7m L0 B100</span>
  </div>
  <div class="hud-bars">
    <span id="hud-prey" class="pill">捕猎 0/6</span>
    <div class="meter">
      <span id="hud-dist">林冠里程 0.7m / 23m</span>
      <div class="track"><div id="dist-fill" class="fill"></div></div>
    </div>
    <div class="meter">
      <span id="hud-bal">抓握体力 100%</span>
      <div class="track"><div id="bal-fill" class="fill" style="width:100%"></div></div>
    </div>
    <div class="top-btns">
      <button id="btn-cam">视角：立体追尾</button>
      <button id="btn-pause" aria-label="暂停">⏸</button>
      <button id="btn-restart-top" aria-label="重开">↻</button>
      <button id="btn-lang">EN</button>
    </div>
  </div>
</header>
<div id="stage-wrap">
  <canvas id="game-canvas"></canvas>
  <div id="reticle-ui" hidden>
    <div id="reticle-ring"></div>
    <div id="reticle-label"></div>
  </div>
  <div id="canopy-banner" hidden></div>
  <div id="hud-stance">稳握栖枝</div>
  <div class="touch-pad">
    <button id="btn-back" class="tbtn">▼ 退守</button>
    <button id="btn-fwd" class="tbtn">▲ 沿枝前行</button>
  </div>
  <div class="touch-act">
    <button id="btn-camo" class="tbtn" aria-pressed="false">拟态隐身</button>
    <button id="btn-switch" class="tbtn">锁定切换</button>
    <button id="btn-strike" class="tbtn" data-ready="false">蓄力捕舌</button>
  </div>
  <div id="overlay">
    <div class="card">
      <h2 id="ov-title">立体雨林生态切片 · 变色龙弹道捕舌</h2>
      <p id="ov-desc"></p>
      <p id="ov-ctrl"></p>
      <button id="btn-primary" class="primary">进入雨林树冠</button>
    </div>
  </div>
</div>
<script>window.__CHAMELEON_GAME_GLB_B64__="${glbBase64}";</script>
<script>${engineCode}</script>
</body>
</html>`;

const artLicenseBanner =
  "\n<!--\n3D Creature Models, Procedural Surface Appearances & Canopy Lock Level Assets · SPDX-License-Identifier: CC-BY-4.0\nThree.js WebGL Runtime · SPDX-License-Identifier: MIT\n" +
  threeLicense +
  "\n-->\n";
const finalHtml = withLicense(html + artLicenseBanner);
for (const p of outPaths) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, finalHtml);
  console.log("Wrote", p, finalHtml.length);
}
