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
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const pipRenderer = new THREE.WebGLRenderer({ canvas: pipCanvas, antialias: true });
pipRenderer.setPixelRatio(1);
pipRenderer.outputColorSpace = THREE.SRGBColorSpace;
pipRenderer.toneMapping = THREE.ACESFilmicToneMapping;
pipRenderer.setSize(128, 96, false);

const scene = new THREE.Scene();
const bgPresets = {
  studio: new THREE.Color(0x131b26),
  forest: new THREE.Color(0x0d2119),
  paper: new THREE.Color(0xe6e1d3),
};
let bgKey = "studio";
scene.background = bgPresets[bgKey];

const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.02, 20);
camera.position.set(0.62, 0.34, 0.72);

const pipCamera = new THREE.OrthographicCamera(-0.42, 0.42, 0.315, -0.315, 0.05, 10);
pipCamera.position.set(0.95, 0.55, 0.95);
pipCamera.lookAt(0, 0.13, -0.02);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0.13, -0.02);
controls.minDistance = 0.25;
controls.maxDistance = 3.2;

// Three-point studio + canopy lighting
const hemi = new THREE.HemisphereLight(0xdff6ea, 0x2a352c, 0.95);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
keyLight.position.set(1.4, 2.2, 1.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 0.2;
keyLight.shadow.camera.far = 6.0;
const sc = 0.55;
keyLight.shadow.camera.left = -sc;
keyLight.shadow.camera.right = sc;
keyLight.shadow.camera.top = sc;
keyLight.shadow.camera.bottom = -sc;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7ad7ff, 1.15);
rimLight.position.set(-1.5, 1.1, -1.4);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0xb5e8c8, 0.55);
fillLight.position.set(-0.9, 0.4, 1.3);
scene.add(fillLight);

// Ground contact plane + toggleable canopy branch perch (Z=0 in Blender -> Y=0 in glTF)
const groundGeo = new THREE.CircleGeometry(0.62, 48);
groundGeo.rotateX(-Math.PI / 2);
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x1c2735,
  roughness: 0.88,
  metalness: 0.04,
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.PolarGridHelper(0.55, 12, 6, 48, 0x35506b, 0x233447);
grid.position.y = 0.0006;
scene.add(grid);

const branchGroup = new THREE.Group();
const barkMat = new THREE.MeshStandardMaterial({ color: 0x4b3523, roughness: 0.9, metalness: 0.02 });
const branchGeo = new THREE.CylinderGeometry(0.036, 0.044, 1.35, 20);
branchGeo.rotateX(Math.PI / 2);
const mainBranch = new THREE.Mesh(branchGeo, barkMat);
mainBranch.position.set(0, -0.034, -0.02);
mainBranch.receiveShadow = true;
branchGroup.add(mainBranch);
const leafMatA = new THREE.MeshStandardMaterial({ color: 0x245c36, roughness: 0.65, side: THREE.DoubleSide });
const leafMatB = new THREE.MeshStandardMaterial({ color: 0x498f44, roughness: 0.62, side: THREE.DoubleSide });
const leafGeo = new THREE.SphereGeometry(0.065, 12, 8);
leafGeo.scale(1.5, 0.12, 0.68);
for (const [lx, ly, lz, rx, ry, rz, m] of [
  [-0.22, 0.24, -0.28, 0.3, 0.6, -0.2, leafMatA],
  [0.24, 0.28, -0.34, -0.2, -0.5, 0.3, leafMatB],
  [-0.18, -0.04, 0.34, 0.2, 0.9, 0.4, leafMatB],
  [0.20, 0.06, -0.45, -0.3, 0.4, -0.3, leafMatA],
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
  duration = 2.0,
  playing = true,
  speed = 1.0,
  currentTime = 0,
  skelHelper = null,
  modelRoot = null;

const originalMats = new Map();
const clayMat = new THREE.MeshStandardMaterial({
  color: 0xa8ada8,
  roughness: 0.54,
  metalness: 0.04,
});
const shiftMats = [
  null, // default emerald
  new THREE.MeshStandardMaterial({ color: 0xb8cf38, roughness: 0.44, metalness: 0.05 }), // alert lime-gold
  new THREE.MeshStandardMaterial({ color: 0xe65a28, roughness: 0.42, metalness: 0.06 }), // excited coral-crimson
];
let lookMode = "skin"; // "skin" | "clay" | "lime" | "coral"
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
        originalMats.set(node, node.material);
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
      duration = clip.duration || 2.0;
      action = mixer.clipAction(clip);
      action.play();
    }
    document.getElementById("stats").textContent =
      `${Math.round(triCount)} 三角面 · ${boneCount} 骨骼 · 循环 ${duration.toFixed(2)}s`;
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
  const t = new THREE.Vector3(0, 0.13, -0.02);
  controls.target.copy(t);
  if (preset === "play") camera.position.set(0.62, 0.34, 0.72);
  else if (preset === "side") camera.position.set(0.96, 0.15, -0.02);
  else if (preset === "back") camera.position.set(0.0, 0.22, -0.98);
  else if (preset === "front") camera.position.set(0.0, 0.18, 0.96);
  else if (preset === "top") camera.position.set(0.01, 1.08, -0.02);
  controls.update();
}

const scrubber = document.getElementById("scrub");
const timeLabel = document.getElementById("time-label");
const phaseLabel = document.getElementById("phase-label");

scrubber.addEventListener("input", () => {
  playing = false;
  document.getElementById("btn-play").textContent = "▶ 播放";
  currentTime = ( Number(scrubber.value) / 1000 ) * duration;
  if (mixer && action) {
    mixer.setTime(currentTime);
  }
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
  speed = speed === 1.0 ? 0.35 : speed === 0.35 ? 0.15 : 1.0;
  e.currentTarget.textContent = `速度 ${speed}x`;
};

document.getElementById("btn-bg").onclick = () => {
  bgKey = bgKey === "studio" ? "forest" : bgKey === "forest" ? "paper" : "studio";
  scene.background = bgPresets[bgKey];
  const onBranch = bgKey === "forest";
  branchGroup.visible = onBranch;
  ground.visible = !onBranch;
  grid.visible = !onBranch;
  groundMat.color.setHex(bgKey === "paper" ? 0xcfc8b4 : bgKey === "forest" ? 0x163024 : 0x1c2735);
};

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    document.getElementById("btn-play").click();
  } else if (e.code === "ArrowRight" || e.code === "ArrowLeft") {
    playing = false;
    document.getElementById("btn-play").textContent = "▶ 播放";
    const step = duration / 48;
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
  const fIdx = Math.floor(u * 48) + 1;
  timeLabel.textContent = `帧 ${String(fIdx).padStart(2, "0")}/48 · ${currentTime.toFixed(2)}s`;
  const diagA = u < 0.5;
  phaseLabel.textContent = diagA ? "支撑对角：左后(LH) + 右前(RF)" : "支撑对角：右后(RH) + 左前(LF)";

  controls.update();
  renderer.render(scene, camera);
  pipRenderer.render(scene, pipCamera);
}
requestAnimationFrame(frame);
