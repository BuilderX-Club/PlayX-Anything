import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { build } from "esbuild";
import { withLicense } from "../../skills/playx-anything/scripts/attribution.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const glbPath = process.argv[2] || "out/creature-frog/v2/tree-frog-textured.glb";
const outHtml = process.argv[3] || "out/creature-frog/Tree-Frog-3D-Transfer.html";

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

const viewerEntry = `
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const bin = Uint8Array.from(atob(window.__FROG_GLB_B64__), (c) => c.charCodeAt(0));
const canvas = document.getElementById("main-canvas");
const pipCanvas = document.getElementById("pip-canvas");

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const pipRenderer = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true });
pipRenderer.setPixelRatio(1);
pipRenderer.outputColorSpace = THREE.SRGBColorSpace;
pipRenderer.toneMapping = THREE.NeutralToneMapping || THREE.ACESFilmicToneMapping;
pipRenderer.setSize(128, 96, false);

const scene = new THREE.Scene();
const bgPresets = {
  warm: new THREE.Color(0xece9e0),
  leaf: new THREE.Color(0x162b21),
  slate: new THREE.Color(0x1b232c),
};
let bgKey = "warm";
scene.background = bgPresets[bgKey];

const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.02, 20);
camera.position.set(0.38, 0.22, 0.42);

const pipCamera = new THREE.OrthographicCamera(-0.22, 0.22, 0.165, -0.165, 0.05, 10);
pipCamera.position.set(0.65, 0.36, 0.65);
pipCamera.lookAt(0, 0.075, 0);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.075, 0);
controls.minDistance = 0.16;
controls.maxDistance = 2.0;

scene.add(new THREE.HemisphereLight(0xfffdf7, 0xd9d4c5, 1.42));
const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.35);
keyLight.position.set(1.0, 1.8, 1.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
const sc = 0.34;
keyLight.shadow.camera.left = -sc;
keyLight.shadow.camera.right = sc;
keyLight.shadow.camera.top = sc;
keyLight.shadow.camera.bottom = -sc;
keyLight.shadow.bias = -0.0004;
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xf5f8f0, 0.72);
fillLight.position.set(-1.1, 0.55, 1.1);
scene.add(fillLight);
const rimLight = new THREE.DirectionalLight(0xf2faef, 0.56);
rimLight.position.set(-0.8, 1.1, -1.2);
scene.add(rimLight);

const shadowGeo = new THREE.PlaneGeometry(2.0, 2.0);
shadowGeo.rotateX(-Math.PI / 2);
const shadowMat = new THREE.ShadowMaterial({ opacity: 0.18, color: 0x3b382e });
const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

const lilyGroup = new THREE.Group();
const padGeo = new THREE.CylinderGeometry(0.19, 0.18, 0.008, 36);
const padMat = new THREE.MeshStandardMaterial({ color: 0x2f6e46, roughness: 0.68 });
const padMesh = new THREE.Mesh(padGeo, padMat);
padMesh.position.y = -0.004;
padMesh.receiveShadow = true;
lilyGroup.add(padMesh);
lilyGroup.visible = false;
scene.add(lilyGroup);

let mixer = null, action = null, duration = 2.5, totalFrames = 60, playing = true, speed = 1.0, currentTime = 0, skelHelper = null, modelRoot = null;
const originalMats = new Map();
const clayMat = new THREE.MeshStandardMaterial({ color: 0xd8d4c9, roughness: 0.74, metalness: 0.0 });
let lookMode = "skin", wireOn = false;

new GLTFLoader().parse(bin.buffer, "", (gltf) => {
  modelRoot = gltf.scene;
  let triCount = 0, boneCount = 0;
  modelRoot.traverse((node) => {
    if (node.isBone) boneCount++;
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
      originalMats.set(node, node.material);
      const geo = node.geometry;
      triCount += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
    }
  });
  scene.add(modelRoot);
  skelHelper = new THREE.SkeletonHelper(modelRoot);
  skelHelper.visible = false;
  scene.add(skelHelper);
  if (gltf.animations && gltf.animations.length) {
    mixer = new THREE.AnimationMixer(modelRoot);
    const clip = gltf.animations[0];
    duration = clip.duration || 2.5;
    totalFrames = Math.max(24, Math.round(duration * 24));
    action = mixer.clipAction(clip);
    action.play();
  }
  document.getElementById("stats").textContent = Math.round(triCount) + " 三角面 · " + boneCount + " 骨骼 (无尾两栖拓扑) · 周期 " + duration.toFixed(2) + "s (" + totalFrames + "帧)";
});

function applyLook() {
  if (!modelRoot) return;
  modelRoot.traverse((node) => {
    if (!node.isMesh) return;
    node.material = lookMode === "clay" ? clayMat : originalMats.get(node);
    if (node.material) node.material.wireframe = wireOn;
  });
}

function setCameraView(preset) {
  controls.target.set(0, 0.075, 0);
  if (preset === "play") camera.position.set(0.38, 0.22, 0.42);
  else if (preset === "side") camera.position.set(0.56, 0.10, 0.0);
  else if (preset === "front") camera.position.set(0.0, 0.11, 0.56);
  else if (preset === "back") camera.position.set(0.0, 0.14, -0.56);
  else if (preset === "top") camera.position.set(0.01, 0.62, 0.0);
  controls.update();
}

const scrubber = document.getElementById("scrub");
const timeLabel = document.getElementById("time-label");
const phaseLabel = document.getElementById("phase-label");

scrubber.addEventListener("input", () => {
  playing = false;
  document.getElementById("btn-play").textContent = "▶ 播放";
  currentTime = (Number(scrubber.value) / 1000) * duration;
  if (mixer) mixer.setTime(currentTime);
});
document.getElementById("btn-play").onclick = () => {
  playing = !playing;
  document.getElementById("btn-play").textContent = playing ? "⏸ 暂停" : "▶ 播放";
};
for (const el of document.querySelectorAll("[data-view]")) el.onclick = () => setCameraView(el.dataset.view);
for (const el of document.querySelectorAll("[data-look]")) {
  el.onclick = () => {
    lookMode = el.dataset.look;
    for (const b of document.querySelectorAll("[data-look]")) b.setAttribute("aria-pressed", String(b === el));
    applyLook();
  };
}
document.getElementById("btn-skel").onclick = (e) => {
  if (!skelHelper) return;
  skelHelper.visible = !skelHelper.visible;
  e.currentTarget.setAttribute("aria-pressed", String(skelHelper.visible));
};
document.getElementById("btn-wire").onclick = (e) => {
  wireOn = !wireOn;
  e.currentTarget.setAttribute("aria-pressed", String(wireOn));
  applyLook();
};
document.getElementById("btn-speed").onclick = (e) => {
  speed = speed === 1.0 ? 0.4 : speed === 0.4 ? 0.15 : 1.0;
  e.currentTarget.textContent = "速度 " + speed + "x";
};
document.getElementById("btn-bg").onclick = () => {
  bgKey = bgKey === "warm" ? "leaf" : bgKey === "leaf" ? "slate" : "warm";
  scene.background = bgPresets[bgKey];
  lilyGroup.visible = bgKey === "leaf";
  shadowPlane.visible = bgKey !== "leaf";
  document.body.dataset.theme = bgKey === "warm" ? "light" : "dark";
};
window.addEventListener("keydown", (e) => {
  if (e.code === "Space") { e.preventDefault(); document.getElementById("btn-play").click(); }
  else if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
    playing = false;
    document.getElementById("btn-play").textContent = "▶ 播放";
    const step = duration / totalFrames;
    currentTime = (currentTime + (e.code === "ArrowRight" ? step : -step) + duration) % duration;
    if (mixer) mixer.setTime(currentTime);
  }
});
function resize() {
  const wrap = document.getElementById("stage-wrap");
  camera.aspect = wrap.clientWidth / Math.max(1, wrap.clientHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(wrap.clientWidth, wrap.clientHeight, false);
}
window.addEventListener("resize", resize);
resize();

let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - prev) / 1000);
  prev = now;
  if (mixer && playing) {
    currentTime = (currentTime + dt * speed) % duration;
    mixer.setTime(currentTime);
  }
  const u = duration > 0 ? (currentTime % duration) / duration : 0;
  scrubber.value = String(Math.round(u * 1000));
  const fIdx = Math.floor(u * totalFrames) + 1;
  timeLabel.textContent = "帧 " + String(fIdx).padStart(2, "0") + "/" + totalFrames + " · " + currentTime.toFixed(2) + "s";
  phaseLabel.textContent = u < 0.20 ? "鸣囊呼吸：四足 0mm 锁地" : u < 0.34 ? "蓄力蹲伏：Z 型后腿压缩" : u < 0.72 ? "弹道腾跃：140° 后腿蹬伸 (+8.8cm)" : "前肢缓冲：落地吸收与收腿";
  controls.update();
  renderer.render(scene, camera);
  pipRenderer.render(scene, pipCamera);
}
requestAnimationFrame(frame);
`;

const bundled = await build({
  absWorkingDir: here,
  stdin: { contents: viewerEntry, resolveDir: here, sourcefile: "frog-viewer.js", loader: "js" },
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
const glbBase64 = fs.readFileSync(glbPath).toString("base64");

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'">
<title>PlayX · 跨物种 Skill 复用验证：翡翠树蛙 3D 审核台</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#ece9e0;color:#25302b;font:14px/1.45 system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;height:100vh;overflow:hidden}
header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 18px;background:#f5f3ec;border-bottom:1px solid #d9d4c7}
.brand{display:flex;align-items:center;gap:12px}
.badge{background:#2f6e4e;color:#f7f6f0;font-weight:750;font-size:12px;padding:3px 9px;border-radius:6px}
h1{font-size:15.5px;margin:0;font-weight:750;color:#1f2a25}
#stats{color:#627067;font-size:13px}
.toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
button{background:#ffffff;color:#2c3a33;border:1px solid #cec9bb;border-radius:7px;padding:5px 10px;font:600 12.5px system-ui;cursor:pointer}
button:hover{border-color:#4b7f68;background:#f8faf7}
button[aria-pressed="true"]{background:#2f6e4e;color:#ffffff;border-color:#2f6e4e}
#stage-wrap{position:relative;flex:1;min-height:260px}
#main-canvas{display:block;width:100%;height:100%;outline:none}
.pip-card{position:absolute;top:14px;right:16px;background:#f7f5eee8;border:1px solid #d4cfc1;border-radius:10px;padding:8px 10px;box-shadow:0 6px 20px #2b292218}
.pip-card span{display:block;font-size:11.5px;color:#2f6e4e;font-weight:700;margin-bottom:5px}
#pip-canvas{display:block;width:128px;height:96px;border-radius:6px;border:1px solid #d0cbc0}
.hint-card{position:absolute;left:16px;top:14px;background:#f7f5eedc;border:1px solid #d4cfc1;border-radius:10px;padding:8px 12px;max-width:330px;pointer-events:none}
.hint-card strong{color:#2f6e4e;font-size:12.5px}
.hint-card p{margin:4px 0 0;color:#55635b;font-size:12px}
footer{display:flex;align-items:center;gap:12px;padding:10px 18px;background:#f5f3ec;border-top:1px solid #d9d4c7;flex-wrap:wrap}
input[type=range]{flex:1;min-width:160px;accent-color:#2f6e4e}
#time-label{font-variant-numeric:tabular-nums;font-weight:700;color:#2a3831;min-width:142px}
#phase-label{color:#2f6e4e;font-size:12.5px;font-weight:600;min-width:235px}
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
    <span class="badge">第二物种复用</span>
    <h1>PlayX 通用生物绑定 Skill 验证 · 翡翠树蛙</h1>
    <span id="stats">加载骨骼与网格中…</span>
  </div>
  <div class="toolbar">
    <button data-view="play">斜前 3/4</button>
    <button data-view="side">正侧面</button>
    <button data-view="front">正面</button>
    <button data-view="back">背面</button>
    <button data-view="top">俯视</button>
    <button data-look="skin" aria-pressed="true">润玉树蛙</button>
    <button data-look="clay" aria-pressed="false">温润素模</button>
    <button id="btn-skel" aria-pressed="false">骨骼</button>
    <button id="btn-wire" aria-pressed="false">线框</button>
    <button id="btn-bg">换莲叶台</button>
  </div>
</header>
<div id="stage-wrap">
  <canvas id="main-canvas"></canvas>
  <div class="hint-card">
    <strong>跨物种复用对比要点 (creature_rig.py)</strong>
    <p>无尾扁宽两栖躯干 + 喉部鸣囊缩放 + 1:2.2 Z 型长后腿 + 吸盘趾；<br>拖拽旋转 · 空格暂停 · ←/→ 逐帧检查蹲伏锁地与腾跃伸展</p>
  </div>
  <div class="pip-card">
    <span>游戏实际尺寸 (128×96 px)</span>
    <canvas id="pip-canvas" width="128" height="96"></canvas>
  </div>
</div>
<footer>
  <button id="btn-play">⏸ 暂停</button>
  <button id="btn-speed">速度 1x</button>
  <input id="scrub" type="range" min="0" max="1000" value="0" aria-label="跳跃时间轴">
  <span id="time-label">帧 01/60 · 0.00s</span>
  <span id="phase-label">鸣囊呼吸：四足 0mm 锁地</span>
</footer>
<script>window.__FROG_GLB_B64__="${glbBase64}";</script>
<script>${engineCode}</script>
</body>
</html>`;

const finalHtml = withLicense(
  html +
    "\n<!--\n3D Creature Model & Procedural Surface Appearance · SPDX-License-Identifier: CC-BY-4.0\nThree.js\n" +
    threeLicense +
    "\n-->\n",
);
fs.mkdirSync(path.dirname(outHtml), { recursive: true });
fs.writeFileSync(outHtml, finalHtml);
console.log("Wrote", outHtml, finalHtml.length);
