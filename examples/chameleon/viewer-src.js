import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const b64 = window.__CHAMELEON_GLB_B64__;
const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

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
pipRenderer.toneMappingExposure = 1.02;
pipRenderer.setSize(128, 96, false);

const scene = new THREE.Scene();
const bgPresets = {
  warm: new THREE.Color(0xece9e0),    // Default: Clean Warm-Ivory Softbox Studio
  forest: new THREE.Color(0x162920),  // Canopy branch check
  slate: new THREE.Color(0x1b232c),   // Dark contrast check
};
let bgKey = "warm";
scene.background = bgPresets[bgKey];

const camera = new THREE.PerspectiveCamera(32, 16 / 9, 0.02, 20);
camera.position.set(0.56, 0.25, 0.64);

const pipCamera = new THREE.OrthographicCamera(-0.36, 0.36, 0.27, -0.27, 0.05, 10);
pipCamera.position.set(0.88, 0.42, 0.88);
pipCamera.lookAt(0, 0.085, -0.02);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.085, -0.02);
controls.minDistance = 0.22;
controls.maxDistance = 2.8;

// Diffused Warm Softbox Gallery Lighting (soft wrap, gentle shadows, zero harsh plastic hotspot!)
const hemi = new THREE.HemisphereLight(0xfffdf7, 0xd9d4c5, 1.42);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xfff6ea, 1.32);
keyLight.position.set(1.15, 1.85, 1.35);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 0.2;
keyLight.shadow.camera.far = 5.0;
const sc = 0.46;
keyLight.shadow.camera.left = -sc;
keyLight.shadow.camera.right = sc;
keyLight.shadow.camera.top = sc;
keyLight.shadow.camera.bottom = -sc;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.radius = 4.0;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xf5f8f0, 0.72);
fillLight.position.set(-1.2, 0.55, 1.15);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xf2faef, 0.58);
rimLight.position.set(-0.9, 1.15, -1.35);
scene.add(rimLight);

// Soft Contact-Shadow Receiver Plane (ShadowMaterial blends cleanly onto the warm-ivory backdrop!)
const shadowGeo = new THREE.PlaneGeometry(2.4, 2.4);
shadowGeo.rotateX(-Math.PI / 2);
const shadowMat = new THREE.ShadowMaterial({ opacity: 0.16, color: 0x3b382e });
const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// Subtle ground horizon ring (hidden on forest branch)
const ringGeo = new THREE.RingGeometry(0.275, 0.278, 64);
ringGeo.rotateX(-Math.PI / 2);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xd5d0c2, side: THREE.DoubleSide, transparent: true, opacity: 0.65 });
const groundRing = new THREE.Mesh(ringGeo, ringMat);
groundRing.position.y = 0.0004;
scene.add(groundRing);

// Toggleable Canopy Branch Perch
const branchGroup = new THREE.Group();
const barkMat = new THREE.MeshStandardMaterial({ color: 0x57412d, roughness: 0.92, metalness: 0.0 });
const branchGeo = new THREE.CylinderGeometry(0.036, 0.044, 1.25, 24);
branchGeo.rotateX(Math.PI / 2);
const mainBranch = new THREE.Mesh(branchGeo, barkMat);
mainBranch.position.set(0, -0.034, -0.02);
mainBranch.receiveShadow = true;
branchGroup.add(mainBranch);
const leafMatA = new THREE.MeshStandardMaterial({ color: 0x336b45, roughness: 0.72, side: THREE.DoubleSide });
const leafMatB = new THREE.MeshStandardMaterial({ color: 0x589657, roughness: 0.70, side: THREE.DoubleSide });
const leafGeo = new THREE.SphereGeometry(0.06, 14, 10);
leafGeo.scale(1.5, 0.12, 0.68);
for (const [lx, ly, lz, rx, ry, rz, m] of [
  [-0.20, 0.20, -0.26, 0.3, 0.6, -0.2, leafMatA],
  [0.22, 0.23, -0.30, -0.2, -0.5, 0.3, leafMatB],
  [-0.17, -0.03, 0.30, 0.2, 0.9, 0.4, leafMatB],
  [0.19, 0.05, -0.40, -0.3, 0.4, -0.3, leafMatA],
]) {
  const lf = new THREE.Mesh(leafGeo, m);
  lf.position.set(lx, ly, lz);
  lf.rotation.set(rx, ry, rz);
  branchGroup.add(lf);
}
branchGroup.visible = false;
scene.add(branchGroup);

let mixer = null,
  action = null,
  duration = 3.0,
  totalFrames = 72,
  playing = true,
  speed = 1.0,
  currentTime = 0,
  skelHelper = null,
  modelRoot = null;

const originalMats = new Map();
const clayMat = new THREE.MeshStandardMaterial({
  color: 0xd8d4c9,
  roughness: 0.74,
  metalness: 0.0,
});
const shiftMats = [
  null,
  new THREE.MeshStandardMaterial({ color: 0x9ebc58, roughness: 0.72, metalness: 0.0 }), // Soft warm pistachio-celadon
  new THREE.MeshStandardMaterial({ color: 0xd47b54, roughness: 0.72, metalness: 0.0 }), // Warm terracotta-coral
];
let lookMode = "skin";
let wireOn = false;

const loader = new GLTFLoader();
loader.parse(
  bin.buffer,
  "",
  (gltf) => {
    modelRoot = gltf.scene;
    let triCount = 0,
      boneCount = 0;
    modelRoot.traverse((node) => {
      if (node.isBone) boneCount++;
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
        const m = node.material;
        if (m && m.name && m.name.includes("Skin")) {
          // Enforce velvety matte-translucent skin response in real-time WebGL (no plastic sheen!)
          m.roughness = 0.75;
          m.metalness = 0.0;
          if ("specularIntensity" in m) m.specularIntensity = 0.25;
        }
        originalMats.set(node, m);
        const geo = node.geometry;
        triCount += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
      }
    });
    scene.add(modelRoot);

    skelHelper = new THREE.SkeletonHelper(modelRoot);
    skelHelper.visible = false;
    scene.add(skelHelper);

    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(modelRoot);
      const clip = gltf.animations[0];
      duration = clip.duration || 3.0;
      totalFrames = Math.max(24, Math.round(duration * 24));
      action = mixer.clipAction(clip);
      action.play();
    }
    document.getElementById("stats").textContent =
      `${Math.round(triCount)} 三角面 · ${boneCount} 骨骼 · 周期 ${duration.toFixed(2)}s (${totalFrames}帧)`;
  },
  (err) => {
    document.getElementById("stats").textContent = "GLB parse error: " + err;
  },
);

function applyLook() {
  if (!modelRoot) return;
  modelRoot.traverse((node) => {
    if (!node.isMesh) return;
    const orig = originalMats.get(node);
    const isSkin = orig && orig.name && orig.name.includes("Skin");
    if (lookMode === "clay") node.material = clayMat;
    else if (lookMode === "lime" && isSkin) node.material = shiftMats[1];
    else if (lookMode === "coral" && isSkin) node.material = shiftMats[2];
    else node.material = orig;
    if (node.material) node.material.wireframe = wireOn;
  });
}

function setCameraView(preset) {
  const t = new THREE.Vector3(0, 0.085, -0.02);
  controls.target.copy(t);
  if (preset === "play") camera.position.set(0.56, 0.25, 0.64);
  else if (preset === "side") camera.position.set(0.86, 0.10, -0.02);
  else if (preset === "back") camera.position.set(0.0, 0.16, -0.88);
  else if (preset === "front") camera.position.set(0.0, 0.13, 0.86);
  else if (preset === "top") camera.position.set(0.01, 0.96, -0.02);
  controls.update();
}

const scrubber = document.getElementById("scrub");
const timeLabel = document.getElementById("time-label");
const phaseLabel = document.getElementById("phase-label");

scrubber.addEventListener("input", () => {
  playing = false;
  document.getElementById("btn-play").textContent = "▶ 播放";
  currentTime = (Number(scrubber.value) / 1000) * duration;
  if (mixer && action) mixer.setTime(currentTime);
});

document.getElementById("btn-play").onclick = () => {
  playing = !playing;
  document.getElementById("btn-play").textContent = playing ? "⏸ 暂停" : "▶ 播放";
};

for (const el of document.querySelectorAll("[data-view]")) {
  el.onclick = () => setCameraView(el.dataset.view);
}

for (const el of document.querySelectorAll("[data-look]")) {
  el.onclick = () => {
    lookMode = el.dataset.look;
    for (const b of document.querySelectorAll("[data-look]"))
      b.setAttribute("aria-pressed", String(b === el));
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
  e.currentTarget.textContent = `速度 ${speed}x`;
};

document.getElementById("btn-bg").onclick = () => {
  bgKey = bgKey === "warm" ? "forest" : bgKey === "forest" ? "slate" : "warm";
  scene.background = bgPresets[bgKey];
  const onBranch = bgKey === "forest";
  branchGroup.visible = onBranch;
  shadowPlane.visible = !onBranch;
  groundRing.visible = bgKey === "warm";
  shadowMat.opacity = bgKey === "warm" ? 0.16 : 0.30;
  document.body.dataset.theme = bgKey === "warm" ? "light" : "dark";
};

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    document.getElementById("btn-play").click();
  } else if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
    playing = false;
    document.getElementById("btn-play").textContent = "▶ 播放";
    const step = duration / totalFrames;
    currentTime = (currentTime + (e.code === "ArrowRight" ? step : -step) + duration) % duration;
    if (mixer) mixer.setTime(currentTime);
  }
});

function resize() {
  const wrap = document.getElementById("stage-wrap");
  const w = wrap.clientWidth,
    h = wrap.clientHeight;
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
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
  timeLabel.textContent = `帧 ${String(fIdx).padStart(2, "0")}/${totalFrames} · ${currentTime.toFixed(2)}s`;
  const diagA = u < 0.5;
  phaseLabel.textContent = diagA ? "呼吸步态：左后(LH)+右前(RF) 稳握" : "呼吸步态：右后(RH)+左前(LF) 稳握";

  controls.update();
  renderer.render(scene, camera);
  pipRenderer.render(scene, pipCamera);
}
requestAnimationFrame(frame);
