import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createCanopyEcosystem, TOTAL_PATH_METERS, BRIDGE_GAPS } from "./world.js";

// ---------------------------------------------------------------------------
// 1. Bilingual Naturalist Copy & Synthesized Rainforest Bio-Audio (0 Network)
// ---------------------------------------------------------------------------
let lang = (navigator.language || "zh").toLowerCase().startsWith("zh") ? "zh" : "en";
const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const COPY = {
  zh: {
    title: "翠冠捕风 · CANOPY LOCK",
    sub: "24米立体云林 · 弹性分叶捕舌 · 光学拟态",
    startBtn: "进入雨林树冠 (Space / 点击)",
    restartBtn: "重新挑战 (R)",
    resumeBtn: "继续探索 (P)",
    langBtn: "EN",
    camNames: ["视角：立体追尾", "视角：微距越肩", "视角：林冠广角"],
    moveFwd: "▲ 前行",
    moveBack: "▼ 退守",
    camoBtn: "拟态隐身",
    switchBtn: "锁定切换",
    strikeBtn: "蓄力捕舌",
    braced: "稳握栖枝 · 双目快速测距 / 抗阵风",
    creeping: "沿枝潜行中 · 松开即稳握",
    camoOn: "光学拟态已激活 · 豆娘不惊 / 胡蜂不袭",
    gustWarn: "林隙山风渐起 — 停步稳握栖枝或借树瘤牵引",
    gustActive: "山风吹袭树冠 — 保持稳握避免滑脱！",
    needPrey1: "需先捕食至少 2 只林间昆虫补充体力，方可牵引第一道古藤卷梢",
    needPrey2: "需累计捕食 6 只昆虫，方可牵引冠顶古藤卷梢",
    bridge1Ready: "体力充沛！瞄准断枝上方【古藤卷梢】发射长舌牵引搭桥",
    bridge2Ready: "已捕满 6 只猎物！牵引第二道【古藤卷梢】通往金兰冠顶",
    crownHint: "冠顶藤桥已通 — 沿主枝攀上【附生金兰栖台】！",
    hornetSting: "正面触碰警戒赤褐胡蜂毒针！抓握体力 -34%（可先击碎琥珀松脂囊困住胡蜂）",
    resinSplash: "琥珀松脂迸裂！附近赤褐胡蜂已被黏脂困缚，可安全捕食！",
    dewSplash: "晨露花萼迸散甘雾！抓握体力恢复 +28%，翠影豆娘被吸引靠近",
    knotZip: "长舌卷握古木树瘤 — 借力牵引跃迁！",
    spooked: "翠影豆娘受惊闪避！开启【拟态】或按住蓄力远距狙击",
    gustSlip: "山风中强行移动导致抓握滑脱",
    introH: "立体雨林生态切片 · 变色龙弹道捕舌",
    introP:
      "攀行 24 米三维云雾巨木树冠（低层苔枝 → 云涧风口 → 金兰冠顶）。\n" +
      "• 【弹性分叶长舌】：轻点瞬发快捕；按住蓄力使双目炮塔合焦，射程扩展至 2.1 米并触发精准捕食。\n" +
      "• 【多用途舌钩】：除捕食金蝉与翠影豆娘外，可牵引【古藤卷梢】搭桥、卷握【古木树瘤】快速跃迁、击碎【晨露花萼】回体力、击破【琥珀松脂囊】困住赤褐胡蜂。\n" +
      "• 【光学拟态与立体视角】：按 Shift/C 开启树皮拟态靠近警觉豆娘；右键拖拽或按 V 切换微距越肩/立体追尾视角。",
    ctrlP:
      "桌面：W/D/↑/→ 沿枝前行 · S/A/↓/← 后退 · 鼠标瞄准（按住左键或 Space 蓄力，松开弹射长舌）· Shift/C 拟态 · 右键拖拽环视 / V 切视角 · R 重开\n" +
      "触屏：左下前行/退守 · 单指拖拽画面环视或点选猎物 · 右下切换目标/拟态/按住蓄力松开捕舌",
    winH: "登顶附生金兰栖台 · 树冠狩猎完成",
    failH: "抓握体力耗尽 · 滑落林冠",
  },
  en: {
    title: "CANOPY LOCK · CLOUD FOREST",
    sub: "24m 3D Arboreal Trail · Elastic Bi-Lobed Tongue · Active Camo",
    startBtn: "Enter Cloud Forest (Space / Tap)",
    restartBtn: "Try Again (R)",
    resumeBtn: "Resume (P)",
    langBtn: "中文",
    camNames: ["Cam: 3D Chase", "Cam: Macro Aim", "Cam: Wide Canopy"],
    moveFwd: "▲ Climb",
    moveBack: "▼ Back",
    camoBtn: "Camo",
    switchBtn: "Target",
    strikeBtn: "TONGUE",
    braced: "Braced Grip · Fast Stereo Ranging & Wind-Proof",
    creeping: "Climbing Limb · Release to Brace",
    camoOn: "Active Bark Camouflage · Damselflies Calm",
    gustWarn: "Mountain Wind Rising — Brace or Grapple a Bark Knot",
    gustActive: "Canopy Wind Gusting — Hold Grip!",
    needPrey1: "Catch at least 2 forest insects first to pull the 1st Rattan Shoot",
    needPrey2: "Catch 6 insects total to pull the Crown Rattan Shoot",
    bridge1Ready: "Strength ready! Aim & grapple the [Coiled Rattan Shoot] ahead",
    bridge2Ready: "6 Prey Caught! Grapple the 2nd [Rattan Shoot] to the Crown",
    crownHint: "Crown Rattan Bridged — Climb onto the [Golden Orchid Sanctuary]!",
    hornetSting: "Struck Hornet Stinger! Grip -34% (Snap an Amber Resin Pod to trap it!)",
    resinSplash: "Amber Resin Burst! Nearby Vespa Hornets coated & grounded!",
    dewSplash: "Morning-Dew Calyx Burst! Grip +28% & Damselflies lured closer",
    knotZip: "Tongue Anchored on Bark Knot — Zipping Forward!",
    spooked: "Damselfly Spooked! Activate [Camo] or Hold to Charge from afar",
    gustSlip: "Lost footing moving unbraced in mountain wind",
    introH: "3D Cloud-Forest Arboreal Expedition",
    introP:
      "Traverse a 24-meter 3D emergent rainforest canopy across 3 elevation tiers.\n" +
      "• [Elastic Bi-Lobed Tongue]: Tap for quick snap; Hold to charge stereo eye focus (extending range to 2.1m & high-velocity precision snatch).\n" +
      "• [Multi-Use Grapple]: Pull down Coiled Rattan Shoots to bridge chasms, zip to Mossy Bark Knots, pop Morning-Dew Calyxes, and burst Amber Resin Pods to ground Vespa Hornets.\n" +
      "• [Active Camo & 3D Camera]: Press Shift/C to blend skin with bark; Right-drag to orbit or V to switch 3D perspectives.",
    ctrlP:
      "Desktop: W/D/Arrows climb · Mouse aim (Hold Click or Space to charge, release to fire) · Shift/C Camo · Right-drag orbit / V camera · R restart\n" +
      "Touch: Bottom-left climb pad · Drag sky to look / Tap targets · Hold & release TONGUE button",
    winH: "Golden Orchid Crown Reached · Expedition Complete",
    failH: "Grip Exhausted · Slipped into Canopy Mist",
  },
};
const T = (k) => COPY[lang][k] ?? k;

const TARGET_LABELS = {
  cicada: { zh: "林间金蝉", en: "Forest Cicada" },
  damselfly: { zh: "翠影豆娘", en: "Emerald Damselfly" },
  hornet: { zh: "赤褐胡蜂", en: "Vespa Hornet" },
  hornet_trapped: { zh: "被困胡蜂(可捕)", en: "Resin-Trapped Hornet" },
  rattan: { zh: "古藤卷梢(搭桥)", en: "Rattan Vine Shoot" },
  knot_anchor: { zh: "古木树瘤(牵引)", en: "Bark-Knot Grapple" },
  dew_calyx: { zh: "晨露花萼(回体)", en: "Morning-Dew Calyx" },
  resin_pod: { zh: "琥珀松脂囊(困蜂)", en: "Amber Resin Pod" },
};

let audioCtx = null;
function playBioSound(kind) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    if (kind === "whip") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(210, t0);
      osc.frequency.exponentialRampToValueAtTime(690, t0 + 0.065);
      gain.gain.setValueAtTime(0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.085);
      osc.start(t0);
      osc.stop(t0 + 0.085);
    } else if (kind === "stick") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, t0);
      osc.frequency.exponentialRampToValueAtTime(260, t0 + 0.07);
      gain.gain.setValueAtTime(0.13, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
      osc.start(t0);
      osc.stop(t0 + 0.08);
    } else if (kind === "gulp") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440, t0);
      osc.frequency.setValueAtTime(660, t0 + 0.05);
      gain.gain.setValueAtTime(0.11, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    } else if (kind === "creak") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(140, t0);
      osc.frequency.linearRampToValueAtTime(235, t0 + 0.24);
      gain.gain.setValueAtTime(0.13, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.26);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    } else if (kind === "hurt") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(155, t0);
      osc.frequency.linearRampToValueAtTime(84, t0 + 0.24);
      gain.gain.setValueAtTime(0.12, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
      osc.start(t0);
      osc.stop(t0 + 0.25);
    } else if (kind === "win") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(392.0, t0);
      osc.frequency.setValueAtTime(493.88, t0 + 0.10);
      osc.frequency.setValueAtTime(587.33, t0 + 0.20);
      osc.frequency.setValueAtTime(783.99, t0 + 0.32);
      gain.gain.setValueAtTime(0.13, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.62);
      osc.start(t0);
      osc.stop(t0 + 0.62);
    }
  } catch {
    // Muted or headless runner
  }
}

// ---------------------------------------------------------------------------
// 2. Three.js Renderer, Natural Forest Lighting & 24m Canopy Ecosystem
// ---------------------------------------------------------------------------
const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 95);

// Naturalistic Montane Rainforest Illumination (Warm Canopy Sun + Humid Moss Bounce)
const hemiLight = new THREE.HemisphereLight(0xeef4e8, 0x3b4a38, 1.35);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 16;
sunLight.shadow.camera.left = -3.2;
sunLight.shadow.camera.right = 3.2;
sunLight.shadow.camera.top = 3.2;
sunLight.shadow.camera.bottom = -3.2;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

const rimLight = new THREE.DirectionalLight(0xcbe0d4, 0.62);
rimLight.position.set(-8, 9, -10);
scene.add(rimLight);

const eco = createCanopyEcosystem(scene);

// ---------------------------------------------------------------------------
// 3. Load Independent 3D Chameleon v6 + Bone Overrides + Loaded Tongue Tip
// ---------------------------------------------------------------------------
const playerAnchor = new THREE.Group();
playerAnchor.matrixAutoUpdate = true;
eco.world.add(playerAnchor);

const modelHolder = new THREE.Group();
playerAnchor.add(modelHolder);

let mixer = null;
let walkClipDuration = 3.0;
let skinMaterial = null;
const baseSkinColor = new THREE.Color(1, 1, 1);
const rigBones = { eyeL: null, eyeR: null, head: null, neck: null, jaw: null };

// Subtle fleshy pre-launch tongue pad visible inside open jaws during charge!
const preTonguePad = new THREE.Mesh(
  new THREE.SphereGeometry(0.011, 10, 8),
  new THREE.MeshStandardMaterial({ color: 0xc95e58, roughness: 0.16 }),
);
preTonguePad.scale.set(0.9, 0.72, 1.35);
preTonguePad.visible = false;
eco.world.add(preTonguePad);

// Impact dew / mucus micro-droplet burst particles
const splashParticles = [];
const splashGeo = new THREE.SphereGeometry(0.007, 6, 6);
const splashMat = new THREE.MeshBasicMaterial({ color: 0xf4f0d8, transparent: true, opacity: 0.85 });
for (let i = 0; i < 14; i++) {
  const sp = new THREE.Mesh(splashGeo, splashMat);
  sp.visible = false;
  eco.world.add(sp);
  splashParticles.push({ mesh: sp, vel: new THREE.Vector3(), life: 0 });
}

function triggerDropletSplash(posW, hex = 0xf4f0d8) {
  splashMat.color.setHex(hex);
  for (let i = 0; i < splashParticles.length; i++) {
    const p = splashParticles[i];
    const a = (i / splashParticles.length) * Math.PI * 2;
    const elev = ((i % 3) - 1) * 0.45;
    p.mesh.position.copy(posW);
    p.mesh.visible = true;
    p.vel.set(Math.cos(a) * 0.85, 0.45 + elev, Math.sin(a) * 0.85);
    p.life = 0.28;
  }
}

const glbBytes = Uint8Array.from(atob(window.__CHAMELEON_GAME_GLB_B64__), (c) => c.charCodeAt(0));
new GLTFLoader().parse(
  glbBytes.buffer,
  "",
  (gltf) => {
    const root = gltf.scene;
    root.traverse((n) => {
      if (n.isBone) {
        if (n.name === "eye_turret.L") rigBones.eyeL = n;
        else if (n.name === "eye_turret.R") rigBones.eyeR = n;
        else if (n.name === "head") rigBones.head = n;
        else if (n.name === "neck") rigBones.neck = n;
        else if (n.name === "jaw") rigBones.jaw = n;
      }
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
        if (n.material && n.material.name && n.material.name.includes("Skin")) {
          n.material.roughness = 0.72;
          n.material.metalness = 0.0;
          skinMaterial = n.material;
          baseSkinColor.copy(n.material.color);
        }
      }
    });
    modelHolder.add(root);
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(root);
      const clip = gltf.animations[0];
      walkClipDuration = clip.duration || 3.0;
      mixer.clipAction(clip).play();
      mixer.setTime(0);
    }
    canvas.dataset.model = "ready";
  },
  (err) => console.error("GLB parse error:", err),
);

// Subtle Diegetic Optical Stereo Sightlines & 3D Depth Drop-Filament (understated naturalist look, NOT neon!)
function makeFineLine(hex, opacity = 0.35) {
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0.1, 0)]);
  const mat = new THREE.LineBasicMaterial({ color: hex, transparent: true, opacity, depthWrite: false });
  const ln = new THREE.Line(geo, mat);
  ln.frustumCulled = false;
  eco.world.add(ln);
  return ln;
}
const sightLineL = makeFineLine(0xdce8d0, 0.32);
const sightLineR = makeFineLine(0xe8dfc2, 0.32);
const depthDropLine = makeFineLine(0xc9d6c0, 0.28);

const depthAnchorDot = new THREE.Mesh(
  new THREE.RingGeometry(0.018, 0.028, 18),
  new THREE.MeshBasicMaterial({ color: 0xdbe6cf, side: THREE.DoubleSide, transparent: true, opacity: 0.45 }),
);
eco.world.add(depthAnchorDot);

// ---------------------------------------------------------------------------
// 4. Populate 3D Spatial Canopy Ecosystem Across All 3 Elevation Zones (0..24m)
// ---------------------------------------------------------------------------
// Each target is positioned in true 3D branch-relative cylindrical space:
// (s along highway, latOffset along branch.right, upOffset along branch.normal)!
const ECOSYSTEM_SPECS = [
  // Zone 1 (0..7.5m — Lower Moss Bough): Cicadas, Dew Calyx, Knot Anchor, Skittish Damselfly
  { id: "cicada_1", kind: "cicada", s: 2.1, lat: 0.28, up: 0.32, ampLat: 0.18, ampUp: 0.07, freq: 1.3, phase: 0.2 },
  { id: "cicada_2", kind: "cicada", s: 3.9, lat: 0.30, up: 0.34, ampLat: 0.18, ampUp: 0.07, freq: 1.5, phase: 1.3 },
  { id: "resin_0", kind: "resin_pod", s: 4.4, lat: -0.24, up: 0.18 },
  { id: "hornet_0", kind: "hornet", s: 4.7, lat: -0.34, up: 0.44, ampLat: 0.22, ampUp: 0.06, freq: 1.35, phase: 0.1 },
  { id: "knot_1", kind: "knot_anchor", s: 5.5, lat: 0.0, up: 0.05, destS: 6.85 },
  { id: "damsel_1", kind: "damselfly", s: 6.4, lat: 0.38, up: 0.44, ampLat: 0.24, ampUp: 0.09, freq: 1.9, phase: 2.1, skittish: true },

  // Zone 2 (9.2..15.7m — Mid-Canopy Ravine): Dew Calyx, Damselflies, Cicadas, Knot Anchor across gusty span
  { id: "dew_1", kind: "dew_calyx", s: 10.2, lat: -0.22, up: 0.22 },
  { id: "damsel_2", kind: "damselfly", s: 10.9, lat: -0.42, up: 0.48, ampLat: 0.26, ampUp: 0.10, freq: 2.05, phase: 0.7, skittish: true },
  { id: "cicada_3", kind: "cicada", s: 12.1, lat: 0.32, up: 0.35, ampLat: 0.16, ampUp: 0.07, freq: 1.45, phase: 2.8 },
  { id: "knot_2", kind: "knot_anchor", s: 13.8, lat: 0.0, up: 0.05, destS: 15.15 },
  { id: "damsel_3", kind: "damselfly", s: 14.7, lat: 0.35, up: 0.42, ampLat: 0.22, ampUp: 0.08, freq: 1.85, phase: 1.7, skittish: true },
  { id: "cicada_4", kind: "cicada", s: 15.3, lat: -0.28, up: 0.34, ampLat: 0.15, ampUp: 0.06, freq: 1.6, phase: 3.5 },

  // Zone 3 (17.4..23.2m — Upper Sun-Orchid Crown): Amber Resin Pod + Patrolling Vespa Hornets + Crown Prey!
  { id: "resin_1", kind: "resin_pod", s: 18.5, lat: 0.24, up: 0.18 },
  { id: "hornet_1", kind: "hornet", s: 19.0, lat: 0.18, up: 0.36, ampLat: 0.32, ampUp: 0.07, freq: 1.4, phase: 0.4 },
  { id: "damsel_4", kind: "damselfly", s: 20.1, lat: -0.36, up: 0.42, ampLat: 0.22, ampUp: 0.08, freq: 1.95, phase: 2.4, skittish: true },
  { id: "hornet_2", kind: "hornet", s: 21.1, lat: -0.20, up: 0.38, ampLat: 0.28, ampUp: 0.06, freq: 1.55, phase: 1.9 },
  { id: "cicada_5", kind: "cicada", s: 21.7, lat: 0.26, up: 0.32, ampLat: 0.15, ampUp: 0.06, freq: 1.4, phase: 0.9 },
];

const entities = [];
for (const sp of ECOSYSTEM_SPECS) {
  const isProp = sp.kind === "knot_anchor" || sp.kind === "dew_calyx" || sp.kind === "resin_pod";
  const mesh = isProp ? eco.buildEcologicalProp(sp.kind) : eco.buildArticulatedInsect(sp.kind);
  const fr = eco.sampleBranchFrame(sp.s);
  const home = fr.surface
    .clone()
    .addScaledVector(fr.right, sp.lat)
    .addScaledVector(fr.normal, sp.up);
  mesh.position.copy(home);
  if (isProp) {
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), fr.normal);
  }
  eco.world.add(mesh);
  entities.push({
    ...sp,
    isProp,
    mesh,
    frame: fr,
    home,
    pos: home.clone(),
    prevPos: home.clone(),
    alive: true,
    trappedTimer: 0,
    guarded: sp.kind === "hornet",
    evadeOffset: new THREE.Vector3(),
  });
}

// Register the 2 Coiled Rattan Shoot Bridges as interactive grapple targets
const bridgeTargets = eco.rattanBridges.map((rb, idx) => ({
  id: rb.id,
  kind: "rattan",
  bridgeIndex: idx,
  bridgeRef: rb,
  s: rb.sStart,
  isProp: true,
  alive: true,
  guarded: false,
  pos: rb.getTipWorld(),
}));

// ---------------------------------------------------------------------------
// 5. Core Game State, Multi-Stage Ballistic Tongue & 3D Camera Controller
// ---------------------------------------------------------------------------
const REQUIRED_PREY_TOTAL = 6;
const QUICK_TONGUE_RANGE = 1.45;
const CHARGED_TONGUE_RANGE = 2.25;

const state = {
  mode: "ready", // "ready" | "play" | "pause" | "win" | "fail"
  time: 0,
  s: 0.65, // Current arc-length position along the 24.0m 3D canopy highway!
  facing: 1, // +1 climbing forward toward summit, -1 backing down
  walkPhase: 0.15,
  braced: true,
  camo: false,
  balance: 100,
  caught: 0,
  combo: 0,
  score: 0,
  shots: 0,
  hits: 0,
  selectedId: "cicada_1",
  charging: false,
  charge: 0, // 0..1 active hyoid charge
  stereoLock: 0, // 0..100 passive + charged binocular triangulation
  dewLureTimer: 0,
  zipFromS: 0,
  zipToS: 0,
  zipProgress: -1,
  gustClock: 0,
  gustPhase: "calm",
  camPreset: 0, // 0 = 3D Oblique Chase, 1 = Macro Over-Shoulder, 2 = Wide Canopy
  camYawOffset: 0.0,
  camPitchOffset: 0.0,
  failReason: "",
  toast: "",
  toastTimer: 0,
  swallowPulse: 0,
  tongue: {
    active: false,
    phase: "idle", // "idle" | "out" | "stick" | "back"
    t: 0,
    durOut: 0.08,
    durStick: 0.068,
    durBack: 0.135,
    chargedShot: false,
    targetEnt: null,
    hitWorld: new THREE.Vector3(),
    tipWorld: new THREE.Vector3(),
  },
};

const keys = { fwd: false, back: false, orbitL: false, orbitR: false, strikeHeld: false };

function showToast(msg, sec = 2.1) {
  state.toast = msg;
  state.toastTimer = sec;
}

function getPlayerMouthWorld() {
  const fr = eco.sampleBranchFrame(state.s);
  const fwd = fr.tangent.clone().multiplyScalar(state.facing);
  return fr.surface.clone().addScaledVector(fr.normal, 0.114).addScaledVector(fwd, 0.242);
}

function getPlayerEyesWorld() {
  const fr = eco.sampleBranchFrame(state.s);
  const fwd = fr.tangent.clone().multiplyScalar(state.facing);
  const lat = new THREE.Vector3().crossVectors(fr.normal, fwd).normalize();
  const base = fr.surface.clone().addScaledVector(fr.normal, 0.145).addScaledVector(fwd, 0.194);
  return [base.clone().addScaledVector(lat, 0.026), base.clone().addScaledVector(lat, -0.026)];
}

function allActiveCandidates() {
  const out = [];
  for (const e of entities) {
    if (!e.alive) continue;
    if (e.kind === "knot_anchor" && state.s >= e.destS - 0.35) continue;
    out.push(e);
  }
  for (const bt of bridgeTargets) {
    if (!bt.bridgeRef.lowered) {
      bt.pos.copy(bt.bridgeRef.getTipWorld());
      out.push(bt);
    }
  }
  return out;
}

function selectSmartTarget(cycleNext = false, manualLock = false) {
  const mouth = getPlayerMouthWorld();
  const list = allActiveCandidates();
  if (!list.length) return null;

  const nearby = list
    .map((e) => {
      const d = e.pos.distanceTo(mouth);
      const behindPen = (e.s ?? state.s) < state.s - 0.65 ? 0.55 : 0.0;
      const bridgeBonus =
        e.kind === "rattan" && state.caught >= e.bridgeRef.reqPrey && Math.abs(e.s - state.s) < 1.65 ? -1.4 : 0.0;
      const guardPen = e.kind === "hornet" && e.guarded && e.trappedTimer <= 0 ? 0.95 : 0.0;
      return { e, d, score: d + behindPen + bridgeBonus + guardPen };
    })
    .filter((item) => item.d <= CHARGED_TONGUE_RANGE * 1.45)
    .sort((a, b) => a.score - b.score);

  const pool = nearby.length ? nearby.map((x) => x.e) : list;
  if (cycleNext) {
    const idx = pool.findIndex((e) => e.id === state.selectedId);
    const chosen = pool[(idx + 1) % pool.length];
    state.selectedId = chosen.id;
    state.manualTarget = true;
    state.stereoLock = Math.min(state.stereoLock, 28);
    return chosen;
  }

  // Auto-focus ready chasm bridge when standing right at the broken limb edge!
  if (!state.manualTarget && !state.charging && nearby.length && nearby[0].e.kind === "rattan" && state.caught >= nearby[0].e.bridgeRef.reqPrey && Math.abs(nearby[0].e.s - state.s) < 1.25) {
    state.selectedId = nearby[0].e.id;
    return nearby[0].e;
  }

  const existing = pool.find((e) => e.id === state.selectedId);
  const maxKeep = state.manualTarget || state.charging ? CHARGED_TONGUE_RANGE * 1.35 : 1.75;
  if (existing && existing.pos.distanceTo(mouth) <= maxKeep) {
    return existing;
  }
  state.manualTarget = manualLock;
  state.selectedId = pool[0].id;
  return pool[0];
}

function resetExpedition(playNow = true) {
  clearHeld();
  state.mode = playNow ? "play" : "ready";
  state.time = 0;
  state.s = 0.65;
  state.facing = 1;
  state.walkPhase = 0.15;
  state.braced = true;
  state.camo = false;
  state.balance = 100;
  state.caught = 0;
  state.combo = 0;
  state.score = 0;
  state.shots = 0;
  state.hits = 0;
  state.selectedId = "cicada_1";
  state.manualTarget = false;
  state.charging = false;
  state.charge = 0;
  state.stereoLock = 0;
  state.dewLureTimer = 0;
  state.zipProgress = -1;
  state.gustClock = 0;
  state.gustPhase = "calm";
  state.camYawOffset = 0;
  state.camPitchOffset = 0;
  state.failReason = "";
  state.toast = "";
  state.toastTimer = 0;
  state.swallowPulse = 0;
  state.tongue.active = false;
  state.tongue.phase = "idle";
  eco.tongueMesh.visible = false;
  preTonguePad.visible = false;

  for (const rb of eco.rattanBridges) {
    rb.lowered = false;
    rb.anim = 0;
    rb.hinge.rotation.z = 0.92;
  }
  for (const bt of bridgeTargets) bt.alive = true;

  for (const e of entities) {
    e.alive = true;
    e.trappedTimer = 0;
    e.evadeOffset.set(0, 0, 0);
    e.pos.copy(e.home);
    e.prevPos.copy(e.home);
    e.mesh.visible = true;
    e.mesh.scale.setScalar(e.isProp ? 1.0 : 1.22);
    e.mesh.position.copy(e.home);
  }
  syncOverlayDOM();
  syncHudDOM();
}

function beginTongueCharge() {
  keys.strikeHeld = true;
  if (state.mode !== "play" || state.tongue.active) return;
  state.charging = true;
}

function releaseTongueStrike() {
  keys.strikeHeld = false;
  if (state.mode !== "play" || state.tongue.active) return;
  const tgt = selectSmartTarget(false);
  const wasCharging = state.charging;
  state.charging = false;
  state.manualTarget = false;
  preTonguePad.visible = false;

  const isCharged = (wasCharging && state.charge >= 0.35) || state.stereoLock >= 78;
  const maxRange = isCharged ? CHARGED_TONGUE_RANGE : QUICK_TONGUE_RANGE;
  state.charge = 0;
  const mouth = getPlayerMouthWorld();
  state.shots++;

  // Orient chameleon along branch toward target if target is clearly behind/ahead
  if (tgt) {
    const fr = eco.sampleBranchFrame(state.s);
    const along = tgt.pos.clone().sub(fr.surface).dot(fr.tangent);
    if (Math.abs(along) > 0.12) state.facing = along >= 0 ? 1 : -1;
  }

  const mouthNow = getPlayerMouthWorld();
  const dist = tgt ? mouthNow.distanceTo(tgt.pos) : 99;

  state.tongue.active = true;
  state.tongue.phase = "out";
  state.tongue.t = 0;
  state.tongue.chargedShot = isCharged;
  state.tongue.durOut = isCharged ? 0.068 : 0.088;
  state.tongue.durStick = 0.068;

  if (tgt && dist <= maxRange) {
    // Skittish Emerald Damselfly evasion check if player is NOT camouflaged AND fired an uncharged hasty shot from close!
    if (tgt.skittish && !state.camo && !isCharged && state.stereoLock < 68 && state.dewLureTimer <= 0) {
      tgt.evadeOffset.set((Math.random() - 0.5) * 0.45, 0.32, (Math.random() - 0.5) * 0.45);
      state.tongue.targetEnt = null;
      state.tongue.hitWorld.copy(tgt.pos);
      state.tongue.durBack = 0.11;
      state.combo = 0;
      showToast(T("spooked"), 2.0);
    } else {
      state.tongue.targetEnt = tgt;
      state.tongue.hitWorld.copy(tgt.pos);
      state.tongue.durBack = tgt.kind === "rattan" || tgt.kind === "knot_anchor" ? 0.24 : 0.135;
    }
  } else {
    // Out-of-range exploratory tongue snap along forward sightline (zero cheap self-damage!)
    const fr = eco.sampleBranchFrame(state.s);
    const fwd = fr.tangent.clone().multiplyScalar(state.facing).addScaledVector(fr.normal, 0.28).normalize();
    const reach = tgt ? Math.min(maxRange, dist) : 1.1;
    const aimDir = tgt ? tgt.pos.clone().sub(mouthNow).normalize() : fwd;
    state.tongue.targetEnt = null;
    state.tongue.hitWorld.copy(mouthNow).addScaledVector(aimDir, reach);
    state.tongue.durBack = 0.11;
    if (tgt && dist > maxRange) {
      showToast(
        lang === "zh"
          ? `距离 ${Math.round(dist * 100)}cm — 按住蓄力可延伸射程至 225cm，或向前靠近`
          : `Distance ${Math.round(dist * 100)}cm — Hold to charge (225cm range) or climb closer`,
        1.7,
      );
    }
  }
  playBioSound("whip");
}

function resolveTongueContact(tgt, isCharged) {
  if (!tgt) return;

  if (tgt.kind === "rattan") {
    const rb = tgt.bridgeRef;
    if (state.caught < rb.reqPrey) {
      showToast(rb.id === "rattan_1" ? T("needPrey1") : T("needPrey2"), 2.2);
      return;
    }
    rb.lowered = true;
    tgt.alive = false;
    state.hits++;
    state.score += 400;
    triggerDropletSplash(tgt.pos, 0xdbe8c5);
    playBioSound("creak");
    showToast(rb.id === "rattan_1" ? (lang === "zh" ? "第一道古藤卷梢已牵引搭通！" : "1st Rattan Bridge Lowered!") : T("crownHint"), 2.4);
    return;
  }

  if (tgt.kind === "knot_anchor") {
    state.hits++;
    state.zipFromS = state.s;
    state.zipToS = tgt.destS;
    state.zipProgress = 0.0;
    state.balance = Math.min(100, state.balance + 10);
    triggerDropletSplash(tgt.pos, 0xd5e3c4);
    playBioSound("stick");
    showToast(T("knotZip"), 1.6);
    return;
  }

  if (tgt.kind === "dew_calyx" && tgt.alive) {
    tgt.alive = false;
    tgt.mesh.visible = false;
    state.hits++;
    state.balance = Math.min(100, state.balance + 28);
    state.dewLureTimer = 7.0;
    state.score += 180;
    triggerDropletSplash(tgt.pos, 0xdff5ea);
    playBioSound("stick");
    showToast(T("dewSplash"), 2.3);
    return;
  }

  if (tgt.kind === "resin_pod" && tgt.alive) {
    tgt.alive = false;
    tgt.mesh.visible = false;
    state.hits++;
    state.score += 240;
    triggerDropletSplash(tgt.pos, 0xf2b349);
    playBioSound("stick");
    // Coat & ground all nearby Vespa Hornets in sticky amber resin!
    for (const h of entities) {
      if (h.kind === "hornet" && h.alive && Math.abs(h.s - tgt.s) < 3.6) {
        h.trappedTimer = 8.5;
        h.guarded = false;
      }
    }
    showToast(T("resinSplash"), 2.5);
    return;
  }

  if (tgt.kind === "hornet" && tgt.alive) {
    if (tgt.guarded && tgt.trappedTimer <= 0) {
      state.combo = 0;
      applyGripLoss(34, T("hornetSting"));
      return;
    }
    // Trapped or unguarded hornet successfully snatched!
    tgt.alive = false;
    state.caught++;
    state.hits++;
    state.combo++;
    state.score += 460 + state.combo * 40;
    state.balance = Math.min(100, state.balance + 18);
    triggerDropletSplash(tgt.pos, 0xf2c66d);
    playBioSound("stick");
    return;
  }

  if (tgt.alive) {
    tgt.alive = false;
    state.caught++;
    state.hits++;
    state.combo++;
    const basePts = tgt.kind === "damselfly" ? 320 : 220;
    const focusBonus = isCharged ? 1.5 : 1.0;
    state.score += Math.round(basePts * focusBonus) + state.combo * 30;
    state.balance = Math.min(100, state.balance + (isCharged ? 16 : 11));
    triggerDropletSplash(tgt.pos, 0xf5f0d5);
    playBioSound("stick");

    if (state.caught === 2 && !eco.rattanBridges[0].lowered) {
      showToast(T("bridge1Ready"), 2.5);
    } else if (state.caught === REQUIRED_PREY_TOTAL && !eco.rattanBridges[1].lowered) {
      showToast(T("bridge2Ready"), 2.6);
    }
  }
}

function applyGripLoss(amount, reason) {
  state.balance = Math.max(0, state.balance - amount);
  showToast(reason, 2.0);
  playBioSound("hurt");
  if (state.balance <= 0.01) {
    state.balance = 0;
    state.mode = "fail";
    state.failReason = reason;
    state.tongue.active = false;
    eco.tongueMesh.visible = false;
    syncOverlayDOM();
  }
}

// ---------------------------------------------------------------------------
// 6. Naturalist HUD, 3D Screen Reticle & Desktop/Touch Input Wiring
// ---------------------------------------------------------------------------
const elState = document.getElementById("state");
const elPrey = document.getElementById("hud-prey");
const elDist = document.getElementById("hud-dist");
const elDistFill = document.getElementById("dist-fill");
const elBal = document.getElementById("hud-bal");
const elBalFill = document.getElementById("bal-fill");
const elStance = document.getElementById("hud-stance");
const elBanner = document.getElementById("canopy-banner");
const elReticle = document.getElementById("reticle-ui");
const elReticleRing = document.getElementById("reticle-ring");
const elReticleLabel = document.getElementById("reticle-label");
const elOverlay = document.getElementById("overlay");
const elOvTitle = document.getElementById("ov-title");
const elOvDesc = document.getElementById("ov-desc");
const elOvCtrl = document.getElementById("ov-ctrl");
const elBtnPrimary = document.getElementById("btn-primary");
const elBtnCam = document.getElementById("btn-cam");
const elBtnLang = document.getElementById("btn-lang");
const elBtnPause = document.getElementById("btn-pause");
const elBtnRestartTop = document.getElementById("btn-restart-top");
const elBtnFwd = document.getElementById("btn-fwd");
const elBtnBack = document.getElementById("btn-back");
const elBtnCamo = document.getElementById("btn-camo");
const elBtnSwitch = document.getElementById("btn-switch");
const elBtnStrike = document.getElementById("btn-strike");

function refreshLanguageUI() {
  document.getElementById("brand-title").textContent = T("title");
  document.getElementById("brand-sub").textContent = T("sub");
  elBtnLang.textContent = T("langBtn");
  elBtnCam.textContent = COPY[lang].camNames[state.camPreset];
  elBtnFwd.textContent = T("moveFwd");
  elBtnBack.textContent = T("moveBack");
  elBtnCamo.textContent = T("camoBtn");
  elBtnSwitch.textContent = T("switchBtn");
  elBtnStrike.textContent = T("strikeBtn");
  syncOverlayDOM();
  syncHudDOM();
}

function syncOverlayDOM() {
  if (state.mode === "play") {
    elOverlay.hidden = true;
    return;
  }
  elOverlay.hidden = false;
  if (state.mode === "ready") {
    elOvTitle.textContent = T("introH");
    elOvDesc.textContent = T("introP");
    elOvCtrl.textContent = T("ctrlP");
  } else if (state.mode === "pause") {
    elOvTitle.textContent = lang === "zh" ? "雨林探索已暂停" : "Expedition Paused";
    elOvDesc.textContent =
      lang === "zh"
        ? `当前海拔路程 ${state.s.toFixed(1)} / ${TOTAL_PATH_METERS}m · 已捕猎 ${state.caught} 只昆虫`
        : `Elevation trail ${state.s.toFixed(1)} / ${TOTAL_PATH_METERS}m · Prey caught: ${state.caught}`;
    elOvCtrl.textContent = T("ctrlP");
  } else if (state.mode === "win") {
    const acc = state.shots > 0 ? Math.round((state.hits / state.shots) * 100) : 100;
    const total = state.score + Math.round(state.balance * 6);
    elOvTitle.textContent = T("winH");
    elOvDesc.textContent =
      lang === "zh"
        ? `穿越 24 米三维云雾巨木林冠，成功捕猎 ${state.caught} 只昆虫并攀上附生金兰栖台！\n舌击有效率 ${acc}% · 剩余抓握体力 ${Math.round(state.balance)}% · 生态总评 ${total} 分`
        : `Traversed 24m of 3D cloud-forest canopy, caught ${state.caught} insects, and reached the Golden Orchid Crown!\nTongue Accuracy ${acc}% · Grip Stamina ${Math.round(state.balance)}% · Score ${total}`;
    elOvCtrl.textContent = "";
  } else if (state.mode === "fail") {
    elOvTitle.textContent = T("failH");
    elOvDesc.textContent =
      lang === "zh"
        ? `原因：${state.failReason}\n技巧：松开移动键即可稳握抗风；按 Shift/C 开启拟态靠近豆娘；先击碎琥珀松脂囊即可困住赤褐胡蜂。`
        : `Cause: ${state.failReason}\nTip: Release movement to brace against wind; toggle Camo (Shift/C) near damselflies; burst Amber Resin Pods to ground hornets.`;
    elOvCtrl.textContent = "";
  }
  elOvCtrl.hidden = !elOvCtrl.textContent;
  elBtnPrimary.textContent =
    state.mode === "ready" ? T("startBtn") : state.mode === "pause" ? T("resumeBtn") : T("restartBtn");
}

function syncHudDOM() {
  const b1 = eco.rattanBridges[0].lowered ? "bridge1" : "";
  const b2 = eco.rattanBridges[1].lowered ? "bridge2" : "";
  const lockInt = Math.round(Math.max(state.stereoLock, state.charge * 100));
  const balInt = Math.round(state.balance);
  const sMeters = state.s.toFixed(1);
  elState.textContent = `${state.mode} ${state.caught}/${REQUIRED_PREY_TOTAL} ${sMeters}m L${lockInt} B${balInt}${b1 ? " " + b1 : ""}${b2 ? " " + b2 : ""} ${state.charging?"charging":"idle"} shots=${state.shots}`;

  elPrey.textContent = (lang === "zh" ? "捕猎 " : "Prey ") + `${state.caught}/${REQUIRED_PREY_TOTAL}`;
  const pctTrail = Math.min(100, Math.round((state.s / 22.8) * 100));
  elDist.textContent = (lang === "zh" ? "林冠里程 " : "Trail ") + `${sMeters}m / 23m`;
  elDistFill.style.width = `${pctTrail}%`;

  elBal.textContent = (lang === "zh" ? "抓握体力 " : "Grip ") + `${balInt}%`;
  elBalFill.style.width = `${balInt}%`;
  elBalFill.style.background = balInt > 45 ? "#5b9e6d" : balInt > 22 ? "#d69238" : "#c94a38";

  elStance.textContent = state.camo ? T("camoOn") : state.braced ? T("braced") : T("creeping");
  elBtnCamo.setAttribute("aria-pressed", String(state.camo));
  elBtnStrike.dataset.ready = lockInt >= 65 || state.charging ? "true" : "false";

  let msg = "";
  if (state.toastTimer > 0) msg = state.toast;
  else if (state.gustPhase === "gust") msg = T("gustActive");
  else if (state.gustPhase === "warn") msg = T("gustWarn");
  elBanner.textContent = msg;
  elBanner.hidden = !msg;
}

elBtnPrimary.addEventListener("click", () => {
  if (state.mode === "ready" || state.mode === "pause") {
    state.mode = "play";
    syncOverlayDOM();
    syncHudDOM();
  } else {
    resetExpedition(true);
  }
});
elBtnCam.addEventListener("click", () => {
  state.camPreset = (state.camPreset + 1) % 3;
  state.camYawOffset = 0;
  state.camPitchOffset = 0;
  elBtnCam.textContent = COPY[lang].camNames[state.camPreset];
});
elBtnLang.addEventListener("click", () => {
  lang = lang === "zh" ? "en" : "zh";
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  refreshLanguageUI();
});
elBtnPause.addEventListener("click", () => {
  if (state.mode === "play") {clearHeld();state.mode = "pause";}
  else if (state.mode === "pause") state.mode = "play";
  syncOverlayDOM();
  syncHudDOM();
});
elBtnRestartTop.addEventListener("click", () => resetExpedition(true));
elBtnCamo.addEventListener("click", () => {
  if (state.mode === "ready") state.mode = "play";
  state.camo = !state.camo;
  syncOverlayDOM();
  syncHudDOM();
});
elBtnSwitch.addEventListener("click", () => {
  if (state.mode === "ready") state.mode = "play";
  selectSmartTarget(true);
  syncOverlayDOM();
  syncHudDOM();
});

function bindHoldMove(btn, keyName) {
  const down = (e) => {
    e.preventDefault();
    if (state.mode === "ready") {
      state.mode = "play";
      syncOverlayDOM();
    }
    if (btn.dataset.pointer !== undefined) return;
    btn.setPointerCapture(e.pointerId);
    btn.dataset.pointer = String(e.pointerId);
    keys[keyName] = true;
    btn.dataset.held = "true";
  };
  const up = (e) => {
    e.preventDefault();
    if (btn.dataset.pointer !== String(e.pointerId)) return;
    delete btn.dataset.pointer;
    keys[keyName] = false;
    btn.dataset.held = "false";
  };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("lostpointercapture", up);
}
bindHoldMove(elBtnFwd, "fwd");
bindHoldMove(elBtnBack, "back");

let strikePointer = null;
function pressStrike(e) {
  if (strikePointer !== null || state.mode !== "play") return;
  e.currentTarget.setPointerCapture(e.pointerId);
  strikePointer = e.pointerId;
  beginTongueCharge();
}
function cancelStrike() {
  strikePointer = null;
  keys.strikeHeld = state.charging = false;
  state.charge = 0;
  preTonguePad.visible = false;
}
function clearHeld() {
  cancelStrike();
  orbitDrag = null;
  for (const key of Object.keys(keys)) keys[key] = false;
  for (const btn of [elBtnFwd, elBtnBack]) {
    delete btn.dataset.pointer;
    btn.dataset.held = "false";
  }
}
elBtnStrike.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  pressStrike(e);
});
function cancelPointer(e) {
  if (e.pointerId === strikePointer) cancelStrike();
  if (e.pointerId === orbitDrag?.id) orbitDrag = null;
}
window.addEventListener("pointercancel", cancelPointer);
window.addEventListener("lostpointercapture", cancelPointer);
window.addEventListener("blur", clearHeld);
document.addEventListener("visibilitychange",()=>{if(document.hidden) clearHeld()});

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.code === "KeyD" || e.code === "KeyW" || e.code === "ArrowRight" || e.code === "ArrowUp") keys.fwd = true;
  else if (e.code === "KeyA" || e.code === "KeyS" || e.code === "ArrowLeft" || e.code === "ArrowDown") keys.back = true;
  else if (e.code === "KeyQ") keys.orbitL = true;
  else if (e.code === "KeyE") keys.orbitR = true;
  else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyC") {
    state.camo = !state.camo;
    syncHudDOM();
  } else if (e.code === "KeyV") {
    elBtnCam.click();
  } else if (e.code === "KeyP") {
    elBtnPause.click();
  } else if (e.code === "KeyR") {
    resetExpedition(true);
  } else if (e.code === "Tab") {
    e.preventDefault();
    selectSmartTarget(true);
  } else if (e.code === "Space" || e.code === "KeyJ" || e.code === "Enter") {
    e.preventDefault();
    if (state.mode === "ready" || state.mode === "pause") {
      state.mode = "play";
      syncOverlayDOM();
    } else if (state.mode === "win" || state.mode === "fail") {
      resetExpedition(true);
    } else {
      beginTongueCharge();
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "KeyD" || e.code === "KeyW" || e.code === "ArrowRight" || e.code === "ArrowUp") keys.fwd = false;
  else if (e.code === "KeyA" || e.code === "KeyS" || e.code === "ArrowLeft" || e.code === "ArrowDown") keys.back = false;
  else if (e.code === "KeyQ") keys.orbitL = false;
  else if (e.code === "KeyE") keys.orbitR = false;
  else if (e.code === "Space" || e.code === "KeyJ" || e.code === "Enter") {
    if (strikePointer === null && keys.strikeHeld) releaseTongueStrike();
  }
});

// 3D Screen-Space Target Picking + Free Right-Drag / Sky-Drag 3D Camera Orbit!
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
let orbitDrag = null;

function findTargetNearScreenXY(clientX, clientY, radiusPx = 68) {
  const rect = canvas.getBoundingClientRect();
  const mouth = getPlayerMouthWorld();
  let best = null;
  let bestScore = radiusPx;
  for (const ent of allActiveCandidates()) {
    if (ent.pos.distanceTo(mouth) > CHARGED_TONGUE_RANGE * 1.55) continue;
    const proj = ent.pos.clone().project(camera);
    if (proj.z > 1) continue;
    const sx = ((proj.x + 1) * 0.5) * rect.width + rect.left;
    const sy = ((-proj.y + 1) * 0.5) * rect.height + rect.top;
    const dPx = Math.hypot(sx - clientX, sy - clientY);
    if (dPx < bestScore) {
      bestScore = dPx;
      best = ent;
    }
  }
  return best;
}

canvas.addEventListener("pointermove", (e) => {
  if (orbitDrag && e.pointerId === orbitDrag.id) {
    const dx = e.clientX - orbitDrag.x;
    const dy = e.clientY - orbitDrag.y;
    orbitDrag.x = e.clientX;
    orbitDrag.y = e.clientY;
    orbitDrag.moved += Math.hypot(dx, dy);
    state.camYawOffset = Math.max(-1.15, Math.min(1.15, state.camYawOffset - dx * 0.0055));
    state.camPitchOffset = Math.max(-0.45, Math.min(0.55, state.camPitchOffset + dy * 0.0045));
    return;
  }
  if (e.pointerType === "mouse" && state.mode === "play") {
    const hovered = findTargetNearScreenXY(e.clientX, e.clientY, 74);
    if (hovered && hovered.id !== state.selectedId) {
      state.selectedId = hovered.id;
      state.stereoLock = Math.min(state.stereoLock, 32);
    }
  }
});

canvas.addEventListener("pointerdown", (e) => {
  if (state.mode === "ready") {
    state.mode = "play";
    syncOverlayDOM();
    return;
  }
  if (state.mode !== "play") return;

  if (e.button === 2) {
    orbitDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, rightBtn: true };
    return;
  }

  const picked = findTargetNearScreenXY(e.clientX, e.clientY, 82);
  if (picked) {
    if (picked.id !== state.selectedId) {
      state.selectedId = picked.id;
      state.stereoLock = Math.min(state.stereoLock, 32);
      state.manualTarget = true;
    }
    pressStrike(e);
  } else {
    // Dragging open rainforest sky orbits the 3D camera smoothly!
    orbitDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, rightBtn: false };
  }
});

window.addEventListener("pointerup", (e) => {
  if (orbitDrag && e.pointerId === orbitDrag.id) {
    const wasTap = !orbitDrag.rightBtn && orbitDrag.moved < 10;
    orbitDrag = null;
    if (wasTap && state.mode === "play") {
      beginTongueCharge();
      releaseTongueStrike();
    }
    return;
  }
  if (strikePointer === e.pointerId) {
    strikePointer = null;
    if (keys.strikeHeld) releaseTongueStrike();
  }
});

// ---------------------------------------------------------------------------
// 7. Real-Time 3D Canopy Simulation, Tongue Whip Physics & 3D Chase Camera
// ---------------------------------------------------------------------------
function resize() {
  const wrap = document.getElementById("stage-wrap");
  const w = Math.max(300, wrap.clientWidth);
  const h = Math.max(240, wrap.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener("resize", resize);
resize();

const smoothedCamPos = new THREE.Vector3(-3.0, 0.8, 1.8);
const smoothedCamLook = new THREE.Vector3(0.4, 0.4, 0.2);
const tmpMat4 = new THREE.Matrix4();
const tmpSkinTint = new THREE.Color();
let prevNow = null;

function maxAllowedS() {
  if (!eco.rattanBridges[0].lowered) return BRIDGE_GAPS[0].sStart - 0.22;
  if (!eco.rattanBridges[1].lowered) return BRIDGE_GAPS[1].sStart - 0.22;
  return 23.15;
}

function stepSimulation(dt) {
  state.time += dt;
  if (state.toastTimer > 0) state.toastTimer = Math.max(0, state.toastTimer - dt);
  if (state.dewLureTimer > 0) state.dewLureTimer = Math.max(0, state.dewLureTimer - dt);
  if (state.swallowPulse > 0) state.swallowPulse = Math.max(0, state.swallowPulse - dt * 3.2);

  if (keys.orbitL) state.camYawOffset = Math.max(-1.15, state.camYawOffset - 1.35 * dt);
  if (keys.orbitR) state.camYawOffset = Math.min(1.15, state.camYawOffset + 1.35 * dt);

  // 1. Montane Canopy Wind Gusts (active primarily in Mid-Canopy Ravine & Upper Crown, s > 4.2m)
  state.gustClock = (state.gustClock + dt) % 12.0;
  if (state.s > 4.2 && state.gustClock >= 8.2 && state.gustClock < 9.8) state.gustPhase = "warn";
  else if (state.s > 4.2 && state.gustClock >= 9.8) state.gustPhase = "gust";
  else state.gustPhase = "calm";

  const windAmp = state.gustPhase === "gust" ? 0.085 : state.gustPhase === "warn" ? 0.032 : 0.014;
  if (!reducedMotion) {
    for (const sf of eco.swayingFoliage) {
      sf.obj.rotation.z = sf.baseRotZ + Math.sin(state.time * (state.gustPhase === "gust" ? 5.2 : 1.7) + sf.phase) * windAmp;
    }
  }

  // 2. Bark-Knot Zip Grapple Glide OR Normal 3D Branch Climbing
  if (state.zipProgress >= 0) {
    state.zipProgress = Math.min(1, state.zipProgress + dt * 2.8);
    const ease = 1 - Math.pow(1 - state.zipProgress, 2.4);
    state.s = state.zipFromS + (state.zipToS - state.zipFromS) * ease;
    state.walkPhase = (state.walkPhase + dt * 2.6) % 1.0;
    state.braced = true;
    if (state.zipProgress >= 1) state.zipProgress = -1;
  } else {
    const moveDir = (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0);
    if (moveDir !== 0 && !state.tongue.active) {
      state.braced = false;
      state.facing = moveDir > 0 ? 1 : -1;
      const climbSpeed = state.camo ? 1.18 : 1.68; // 1.68 m/s traverses 24m smoothly in ~14s of pure climbing!
      const nextS = Math.max(0.35, Math.min(maxAllowedS(), state.s + moveDir * climbSpeed * dt));
      const dS = Math.abs(nextS - state.s);
      state.s = nextS;
      state.walkPhase = (state.walkPhase + dS * 1.95) % 1.0;
    } else {
      state.braced = !state.tongue.active;
    }
  }

  // Wind gust grip check vs calm braced stamina recovery
  if (state.gustPhase === "gust" && !state.braced && state.zipProgress < 0) {
    state.balance = Math.max(0, state.balance - 30 * dt);
    if (state.toastTimer <= 0) showToast(T("gustSlip"), 0.9);
    if (state.balance <= 0.01) {
      state.balance = 0;
      state.mode = "fail";
      state.failReason = T("gustSlip");
      playBioSound("hurt");
      syncOverlayDOM();
      return;
    }
  } else if (state.braced && state.gustPhase !== "gust") {
    state.balance = Math.min(100, state.balance + 5.5 * dt);
  }

  // 3. Animate Rattan Vine Bridges Lowering
  for (const rb of eco.rattanBridges) {
    if (rb.lowered && rb.anim < 1) {
      rb.anim = Math.min(1, rb.anim + dt * 2.5);
      const ease = 1 - Math.pow(1 - rb.anim, 3);
      rb.hinge.rotation.z = 0.92 * (1 - ease);
    }
  }

  // 4. Update 3D Articulated Insects (3D flight orbits, wingbeat kinematics, dew lure, resin trap, hornet patrol)
  const playerMouth = getPlayerMouthWorld();
  for (const e of entities) {
    if (!e.alive || e.isProp) continue;
    e.prevPos.copy(e.pos);

    if (e.trappedTimer > 0) {
      e.trappedTimer = Math.max(0, e.trappedTimer - dt);
      e.guarded = false;
      // Coated in amber resin: hovers low & sluggishly right above the branch!
      const lowPos = e.frame.surface.clone().addScaledVector(e.frame.normal, 0.14).addScaledVector(e.frame.right, e.lat * 0.45);
      e.pos.lerp(lowPos, 0.12);
    } else {
      e.evadeOffset.multiplyScalar(Math.max(0, 1 - dt * 1.6));
      const t = state.time * e.freq + e.phase;
      const dLat = Math.sin(t) * e.ampLat;
      const dUp = Math.cos(t * 1.35) * e.ampUp;
      const dTan = Math.sin(t * 0.85) * 0.22;
      e.pos
        .copy(e.home)
        .addScaledVector(e.frame.right, dLat)
        .addScaledVector(e.frame.normal, dUp)
        .addScaledVector(e.frame.tangent, dTan)
        .add(e.evadeOffset);

      // Morning-Dew Calyx mist gently lures nearby damselflies closer to the chameleon!
      if (e.kind === "damselfly" && state.dewLureTimer > 0 && e.pos.distanceTo(playerMouth) < 3.4) {
        const lureSpot = playerMouth.clone().add(new THREE.Vector3(0, 0.26, 0));
        e.pos.lerp(lureSpot, 0.35 * dt);
      }

      if (e.kind === "hornet") {
        // Vespa hornet alternates 3.4s aggressive stinger-curled patrol / 2.2s calm hover
        e.guarded = (state.time + e.phase) % 5.6 < 3.4;
        // If player walks uncamouflaged directly under an aggressive hornet (< 0.34m), it stings!
        if (e.guarded && !state.camo && e.pos.distanceTo(playerMouth) < 0.29) {
          e.evadeOffset.set(0, 0.36, 0);
          applyGripLoss(24, T("hornetSting"));
        }
      }
    }

    e.mesh.position.copy(e.pos);
    // Orient insect smoothly along its 3D flight velocity vector!
    const vel = e.pos.clone().sub(e.prevPos);
    if (vel.lengthSq() > 1e-7) {
      const yaw = Math.atan2(-vel.z, vel.x);
      e.mesh.rotation.y += (yaw - e.mesh.rotation.y) * 0.18;
    }
    e.mesh.rotation.z = e.kind === "hornet" && e.guarded ? 0.38 : 0.04;

    // Realistic high-frequency 4-wing figure-8 flap
    const wingSpeed = e.trappedTimer > 0 ? 10 : e.kind === "damselfly" ? 30 : 46;
    if (e.mesh.userData.wings) {
      for (const w of e.mesh.userData.wings) {
        const ph = state.time * wingSpeed + w.pairIdx * 0.85;
        w.pivot.rotation.z = Math.sin(ph) * 0.52;
      }
    }
  }

  // Droplet splash particle physics
  for (const p of splashParticles) {
    if (p.life > 0) {
      p.life -= dt;
      p.vel.y -= 3.2 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(Math.max(0.1, p.life / 0.28));
      if (p.life <= 0) p.mesh.visible = false;
    }
  }

  // 5. Active Hyoid Charge & Binocular Stereo Rangefinding (with seamless input buffering!)
  if (keys.strikeHeld && !state.tongue.active && !state.charging) {
    state.charging = true;
  }
  const tgt = selectSmartTarget(false);
  if (state.charging) {
    state.charge = Math.min(1.0, state.charge + dt * 2.1);
  }
  if (tgt && tgt.pos.distanceTo(playerMouth) <= CHARGED_TONGUE_RANGE * 1.25) {
    const rate = state.charging ? 210 : state.braced ? 128 : 58;
    state.stereoLock = Math.min(100, state.stereoLock + rate * dt);
  } else {
    state.stereoLock = Math.max(0, state.stereoLock - 65 * dt);
  }

  // 6. 4-Phase Ballistic Sculpted 3D Tongue Kinematics
  if (state.tongue.active) {
    state.tongue.t += dt;
    const tn = state.tongue;
    const fr = eco.sampleBranchFrame(state.s);
    const liveHit = tn.targetEnt ? tn.targetEnt.pos : tn.hitWorld;

    if (tn.phase === "out") {
      const u = Math.min(1, tn.t / tn.durOut);
      const easeOut = 1 - Math.pow(1 - u, 2.2);
      tn.tipWorld.copy(playerMouth).lerp(liveHit, easeOut);
      eco.updateSculptedTongue(playerMouth, tn.tipWorld, fr.normal, u * 1.5, 0.036 * (1 - u), u * 0.5, 0.3);
      if (u >= 1) {
        tn.phase = "stick";
        tn.t = 0;
        resolveTongueContact(tn.targetEnt, tn.chargedShot);
      }
    } else if (tn.phase === "stick") {
      const u = Math.min(1, tn.t / tn.durStick);
      tn.tipWorld.copy(liveHit);
      eco.updateSculptedTongue(playerMouth, tn.tipWorld, fr.normal, 1.5, 0.006 * (1 - u), 1.0, 0.85);
      if (u >= 1) {
        tn.phase = "back";
        tn.t = 0;
      }
    } else if (tn.phase === "back") {
      const u = Math.min(1, tn.t / tn.durBack);
      const isHeavyAnchor = tn.targetEnt && (tn.targetEnt.kind === "rattan" || tn.targetEnt.kind === "knot_anchor");
      if (isHeavyAnchor) {
        // Stays taut on the rattan tendril / bark knot for the first 55% of pull, then snaps back cleanly!
        const releaseU = u < 0.55 ? 0 : (u - 0.55) / 0.45;
        const tipAnchor = tn.targetEnt.kind === "rattan" ? tn.targetEnt.bridgeRef.getTipWorld() : liveHit;
        tn.tipWorld.copy(tipAnchor).lerp(playerMouth, releaseU);
        eco.updateSculptedTongue(playerMouth, tn.tipWorld, fr.normal, 2.0, 0.0, 1 - releaseU, 1.0 - releaseU * 0.5);
      } else {
        const easeIn = u * u;
        tn.tipWorld.copy(liveHit).lerp(playerMouth, easeIn);
        eco.updateSculptedTongue(playerMouth, tn.tipWorld, fr.normal, 2.0 + u, 0.008 * (1 - u), 0.7 * (1 - u), 0.75);
        // Reel captured 3D articulated insect right into the jaws!
        if (tn.targetEnt && !tn.targetEnt.isProp && !tn.targetEnt.alive) {
          tn.targetEnt.mesh.position.copy(tn.tipWorld);
          tn.targetEnt.mesh.scale.setScalar(1.22 * Math.max(0.18, 1 - easeIn * 0.85));
        }
      }
      if (u >= 1) {
        tn.active = false;
        tn.phase = "idle";
        eco.tongueMesh.visible = false;
        if (tn.targetEnt && !tn.targetEnt.isProp && !tn.targetEnt.alive) {
          tn.targetEnt.mesh.visible = false;
          state.swallowPulse = 1.0;
          playBioSound("gulp");
        }
        state.stereoLock = Math.min(state.stereoLock, 35);
      }
    }
  }

  // 7. Crown Victory Check: Reached Epiphytic Golden Orchid Sanctuary (s >= 22.35 m)
  if (state.s >= 22.35 && state.mode === "play") {
    state.mode = "win";
    playBioSound("win");
    syncOverlayDOM();
  }
}

function updateChameleonAnd3DCamera() {
  const fr = eco.sampleBranchFrame(state.s);
  const fwd = fr.tangent.clone().multiplyScalar(state.facing);
  const leftAxis = new THREE.Vector3().crossVectors(fr.normal, fwd).normalize();

  // Align 3D Chameleon smoothly onto the exact 3D curving branch normal & tangent!
  playerAnchor.position.copy(fr.surface);
  tmpMat4.makeBasis(leftAxis, fr.normal, fwd);
  const targetQuat = new THREE.Quaternion().setFromRotationMatrix(tmpMat4);
  playerAnchor.quaternion.slerp(targetQuat, 0.24);

  if (mixer) {
    mixer.setTime(state.walkPhase * walkClipDuration);
  }

  const mouthW = getPlayerMouthWorld();
  const tgt = allActiveCandidates().find((e) => e.id === state.selectedId);

  // Loaded tongue pad peeking inside jaws during charge
  if (state.charging && !state.tongue.active) {
    preTonguePad.visible = true;
    preTonguePad.position.copy(mouthW).addScaledVector(fwd, 0.012 + state.charge * 0.018);
    preTonguePad.quaternion.copy(playerAnchor.quaternion);
  } else {
    preTonguePad.visible = false;
  }

  // Real-Time 3D Dual-Turret Eye Convergence, Head Aiming, Jaw Opening & Swallow Throat Pulse
  if (rigBones.jaw) {
    const jawOpen = state.tongue.active ? 0.46 : state.charging ? 0.14 + 0.24 * state.charge : 0.0;
    rigBones.jaw.rotation.x += jawOpen;
  }
  if (rigBones.neck && (state.charging || state.swallowPulse > 0)) {
    const swell = 1.0 + 0.11 * state.charge + 0.13 * Math.sin(state.swallowPulse * Math.PI);
    rigBones.neck.scale.set(swell, 1.0, swell);
  } else if (rigBones.neck) {
    rigBones.neck.scale.set(1, 1, 1);
  }

  if (tgt && rigBones.eyeL && rigBones.eyeR) {
    const toTgt = tgt.pos.clone().sub(mouthW);
    const localForward = toTgt.dot(fwd);
    const localUp = toTgt.dot(fr.normal);
    const localLeft = toTgt.dot(leftAxis);
    const pitch = Math.max(-0.55, Math.min(0.62, Math.atan2(localUp, Math.max(0.14, Math.abs(localForward)))));
    const yaw = Math.max(-0.65, Math.min(0.65, Math.atan2(localLeft, Math.max(0.14, localForward))));
    const focus = Math.max(state.stereoLock / 100, state.charge);
    const scanL = (1 - focus) * 0.36 * Math.sin(state.time * 2.4);
    const scanR = (1 - focus) * 0.36 * Math.cos(state.time * 1.9 + 1.2);

    if (rigBones.head) {
      rigBones.head.rotation.x += -pitch * 0.28;
      rigBones.head.rotation.z += yaw * 0.22;
    }
    rigBones.eyeL.rotation.x += -pitch * 0.56 + scanL * 0.4;
    rigBones.eyeL.rotation.z += yaw * 0.45 + 0.20 * focus + scanL;
    rigBones.eyeR.rotation.x += -pitch * 0.56 + scanR * 0.4;
    rigBones.eyeR.rotation.z += yaw * 0.45 - 0.20 * focus + scanR;

    // Subtle Stereo Ranging Rays & 3D Vertical Depth Drop-Filament onto branch level
    const [eL, eR] = getPlayerEyesWorld();
    sightLineL.visible = focus > 0.18;
    sightLineR.visible = focus > 0.18;
    sightLineL.geometry.setFromPoints([eL, tgt.pos]);
    sightLineR.geometry.setFromPoints([eR, tgt.pos]);
    sightLineL.material.opacity = 0.08 + 0.26 * focus;
    sightLineR.material.opacity = 0.08 + 0.26 * focus;

    const tgtRefFrame = eco.sampleBranchFrame(tgt.s ?? state.s);
    const dropPt = new THREE.Vector3(tgt.pos.x, tgtRefFrame.surface.y, tgt.pos.z);
    depthDropLine.visible = true;
    depthDropLine.geometry.setFromPoints([tgt.pos, dropPt]);
    depthAnchorDot.visible = true;
    depthAnchorDot.position.copy(dropPt);
    depthAnchorDot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));

    // Project 3D target to 2D screen reticle with ecological label & distance in cm!
    const proj = tgt.pos.clone().project(camera);
    if (proj.z < 1 && state.mode === "play") {
      const wrap = document.getElementById("stage-wrap");
      const sx = (proj.x * 0.5 + 0.5) * wrap.clientWidth;
      const sy = (-proj.y * 0.5 + 0.5) * wrap.clientHeight;
      const distM = mouthW.distanceTo(tgt.pos);
      const activeRange = state.charging || state.stereoLock >= 78 ? CHARGED_TONGUE_RANGE : QUICK_TONGUE_RANGE;
      const inReach = distM <= activeRange;
      const isDanger = tgt.kind === "hornet" && tgt.guarded && tgt.trappedTimer <= 0;
      const labelKey = tgt.kind === "hornet" && tgt.trappedTimer > 0 ? "hornet_trapped" : tgt.kind;
      const spName = TARGET_LABELS[labelKey]?.[lang] || tgt.kind;

      elReticle.hidden = false;
      elReticle.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
      const shrink = 1.24 - 0.34 * focus;
      elReticleRing.style.transform = `translate(-50%, -50%) scale(${shrink.toFixed(2)})`;
      elReticleRing.style.borderColor = isDanger ? "#d95b43" : inReach ? "#9be0a8" : "#d9c796";
      elReticleLabel.textContent = `${spName} · ${Math.round(distM * 100)}cm`;
    } else {
      elReticle.hidden = true;
    }
  } else {
    sightLineL.visible = false;
    sightLineR.visible = false;
    depthDropLine.visible = false;
    depthAnchorDot.visible = false;
    elReticle.hidden = true;
  }

  // Adaptive Chameleon Skin Chromatic Camouflage & Physiological State
  if (skinMaterial) {
    if (state.camo) {
      // Natural mottled bark-olive stealth tone matching surrounding mossy hardwood
      if (state.s < 8.5) tmpSkinTint.setRGB(0.68, 0.82, 0.62);
      else if (state.s < 16.5) tmpSkinTint.setRGB(0.74, 0.70, 0.56);
      else tmpSkinTint.setRGB(0.84, 0.82, 0.58);
    } else if (state.balance < 35) {
      tmpSkinTint.setRGB(1.08, 0.82, 0.74);
    } else if (state.charging) {
      tmpSkinTint.setRGB(1.06, 1.08, 0.86);
    } else {
      tmpSkinTint.copy(baseSkinColor);
    }
    skinMaterial.color.lerp(tmpSkinTint, 0.12);
  }

  // Keep directional sun shadow centered around the chameleon across all 24 meters!
  sunLight.position.set(fr.surface.x + 3.5, fr.surface.y + 6.5, fr.surface.z + 4.0);
  sunLight.target.position.copy(fr.surface);

  // True 3D Spatial Perspective Camera with 3 Naturalist Presets + Orbit Offset + Portrait Adaptation!
  const isPortrait = camera.aspect < 1.0;
  const pScale = isPortrait ? 1.48 : 1.0;
  let backDist = 1.28 * pScale,
    upDist = 0.52 * pScale,
    sideDist = 1.02 * pScale,
    lookAhead = 0.88,
    baseFov = 41;
  if (state.camPreset === 1) {
    // Macro Over-Shoulder Aim
    backDist = 0.72 * pScale;
    upDist = 0.30 * pScale;
    sideDist = 0.42 * pScale;
    lookAhead = 1.35;
    baseFov = 38;
  } else if (state.camPreset === 2) {
    // Wide Canopy Vista
    backDist = 1.95 * pScale;
    upDist = 0.88 * pScale;
    sideDist = 1.65 * pScale;
    lookAhead = 1.15;
    baseFov = 45;
  }

  // Fit both hunter and prey into narrow viewports during the strike.
  if (isPortrait) {
    baseFov += Math.min(24, (1 / camera.aspect - 1) * 26);
    lookAhead *= 0.62;
  }
  // Charge optical focus micro-zoom!
  const targetFov = baseFov - state.charge * 3.2;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * 0.18;
    camera.updateProjectionMatrix();
  }

  const rawOffset = fr.tangent
    .clone()
    .multiplyScalar(-backDist)
    .addScaledVector(fr.normal, upDist)
    .addScaledVector(fr.right, sideDist);
  rawOffset.applyAxisAngle(fr.normal, state.camYawOffset);
  rawOffset.y += state.camPitchOffset * 0.9;

  const desiredCamPos = fr.surface.clone().add(rawOffset);
  const desiredLook = fr.surface
    .clone()
    .addScaledVector(fr.tangent, lookAhead * state.facing)
    .addScaledVector(fr.normal, 0.18);
  if (tgt && (state.charging || state.camPreset === 1)) {
    desiredLook.lerp(tgt.pos, 0.28);
  }

  smoothedCamPos.lerp(desiredCamPos, 0.11);
  smoothedCamLook.lerp(desiredLook, 0.14);
  camera.position.copy(smoothedCamPos);
  camera.lookAt(smoothedCamLook);
}

function frame(now) {
  requestAnimationFrame(frame);
  if (prevNow === null) prevNow = now;
  const dt = Math.min(0.05, Math.max(0.0, (now - prevNow) / 1000));
  prevNow = now;

  if (state.mode === "play") {
    stepSimulation(dt);
  }
  updateChameleonAnd3DCamera();
  syncHudDOM();
  renderer.render(scene, camera);
}

refreshLanguageUI();
resetExpedition(false);
// Snap camera cleanly on frame 0
const f0 = eco.sampleBranchFrame(state.s);
smoothedCamPos.copy(f0.surface).add(new THREE.Vector3(-1.2, 0.6, 1.2));
smoothedCamLook.copy(f0.surface).add(new THREE.Vector3(0.8, 0.2, 0));
requestAnimationFrame(frame);
