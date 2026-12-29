import * as T from "three";
import {
  V,
  at,
  base,
  section,
  bend,
  goal,
  rand,
  range,
  mix,
  clamp,
  tau,
} from "./track.js";
import { car, environment, halo } from "./garage.js";
import { world } from "./world.js";
const $ = (id) => document.getElementById(id),
  text = (id, txt) => {
    const el = $(id);
    if (el.textContent !== txt) el.textContent = txt;
  };
const languageKey = "playx:jialing:lang";
function prefersChinese() {
  if (["#zh", "#en"].includes(location.hash)) return location.hash === "#zh";
  try {
    const lang = localStorage.getItem(languageKey);
    if (lang === "zh" || lang === "en") return lang === "zh";
  } catch {}
  return /^zh/i.test(navigator.language);
}
let zh = prefersChinese(),
  t = (cn, en) => (zh ? cn : en),
  storage = "playx:jialing:v1";
const coarse = matchMedia("(pointer:coarse)").matches;
const keys = new Set(),
  pressed = (key) => keys.has(key);
const renderer = new T.WebGLRenderer({
  canvas: $("sim"),
  antialias: true,
  alpha: false,
  powerPreference: "high-performance",
});
const halfFloat = renderer.extensions.has("EXT_color_buffer_float");
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(59, innerWidth / innerHeight, 0.09, 3200),
  mirror = cam.clone();
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
const vp = new T.Matrix4(),
  clock = { value: 0 },
  reflect = new T.WebGLRenderTarget(576, 284, {
    type: halfFloat ? T.HalfFloatType : T.UnsignedByteType,
  }),
  colorFrame = new T.WebGLRenderTarget(1, 1, {
    type: halfFloat ? T.HalfFloatType : T.UnsignedByteType,
  });
const env = environment();
scene.environment = env;
scene.environmentIntensity = 1.4;
scene.fog = new T.FogExp2(0x746c87, 0.00112);
const hemi = new T.HemisphereLight(0xcadfff, 0x6a6770, 1.23);
scene.add(hemi);
const sun = new T.DirectionalLight(0xffe6c4, 2.2);
sun.position.set(-120, 87, 33);
scene.add(sun);
const { sky, road, sea, glows } = world(scene, reflect, vp, clock);
const paint = [0x1db7db, 0xff4d15, 0xffce22, 0xe4e8fa, 0xb359ff];
const racers = paint.map((c, i) => {
    const a = car(c, !i, i);
    scene.add(a.group);
    return a;
  }),
  hero = racers[0];
const tireMist = [];
for (let i = 0; i < 48; i++) {
  const p = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color: 0xbde2ff,
      opacity: 0.32,
      transparent: true,
      depthWrite: false,
    }),
  );
  scene.add(p);
  p.visible = false;
  tireMist.push(p);
}
const fxScene = new T.Scene(),
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const shader = new T.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: {
    map: { value: colorFrame.texture },
    pixels: { value: new T.Vector2() },
    blur: { value: 0 },
    boost: { value: 0 },
    exposure: { value: 1.11 },
  },
  vertexShader:
    "varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `
 varying vec2 q;uniform sampler2D map;uniform vec2 pixels;uniform float blur,boost,exposure;
 vec3 glow(vec2 offset){vec3 v=texture2D(map,q+offset*pixels).rgb;return max(v-.85,0.);}
 void main(){
 vec2 d=q-vec2(.5,.475);float r=length(d);
 vec3 v=texture2D(map,q).rgb;
 vec2 m=blur*d*(smoothstep(.24,.6,r)+smoothstep(.14,.38,abs(d.x)))*.012;
 v=(v*4.+texture2D(map,q+m).rgb+texture2D(map,q+m*2.).rgb+texture2D(map,q+m*3.).rgb+texture2D(map,q-m).rgb)/8.;
 vec3 light=glow(vec2(2,2))+glow(vec2(2,-2))+glow(vec2(-2,2))+glow(vec2(-2,-2));
 light+=.52*(glow(vec2(6.,0))+glow(vec2(-6.,0))+glow(vec2(0,5.))+glow(vec2(0,-5.)));
 v+=.072*light;
 v*=exposure*(1.-.44*r*r);v=vec3(v.r*1.025,v.g,v.b*1.065);
 v+=boost*smoothstep(.32,.72,r)*vec3(.0,.11,.19);
 gl_FragColor=vec4(v,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
});
fxScene.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
let phase = "home",
  view = 0,
  quality = !halfFloat ? 0 : coarse ? 1 : 2,
  speed = 0,
  pos = 0,
  offset = 0,
  lateral = 0,
  yaw = 0,
  steer = 0,
  shock = 0,
  drifting = false,
  boost = false,
  fuel = 65,
  elapsed = 0,
  cooldown = 0,
  freeze = 0,
  notice = "",
  timer = 0,
  finishRank = 0,
  place = 5,
  mute = false,
  audio,
  noise,
  engine,
  gain,
  hum,
  filter,
  wind,
  engine2,
  portrait = false,
  best = 0;
try {
  best = +localStorage.getItem(storage) || 0;
} catch {}
let timeString = (a) =>
  (Math.floor(a / 60) + "").padStart(2, "0") +
  ":" +
  (Math.floor(a % 60) + "").padStart(2, "0") +
  "." +
  ((Math.floor(a * 100) % 100) + "").padStart(2, "0");
function soundStart() {
  if (mute || !window.AudioContext) return;
  if (audio) {
    audio.resume().catch(() => {});
    return;
  }
  try {
    audio = new AudioContext();
    gain = audio.createGain();
    gain.gain.value = 0;
    engine = audio.createOscillator();
    engine2 = audio.createOscillator();
    filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 390;
    engine.type = "sawtooth";
    engine2.type = "triangle";
    engine.connect(filter);
    engine2.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    engine.start();
    engine2.start();
    noise = audio.createBufferSource();
    noise.buffer = audio.createBuffer(
      1,
      audio.sampleRate * 2,
      audio.sampleRate,
    );
    const a = noise.buffer.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    noise.loop = true;
    wind = audio.createGain();
    wind.gain.value = 0;
    hum = audio.createBiquadFilter();
    hum.type = "bandpass";
    hum.frequency.value = 1200;
    noise.connect(hum);
    hum.connect(wind);
    wind.connect(audio.destination);
    noise.start();
  } catch {
    mute = true;
  }
}
function tone(f, sec) {
  if (mute || !audio) return;
  let o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = f;
  o.connect(g);
  g.connect(audio.destination);
  g.gain.value = 0.085;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + sec);
  o.start();
  o.stop(audio.currentTime + sec);
}
function gear() {
  return Math.min(6, 1 + Math.floor(speed / 11));
}
function sounds() {
  if (!audio || !gain) return;
  const active = phase === "race" && !mute,
    now = audio.currentTime,
    rpm = 48 + (speed - (gear() - 1) * 8.7) * 6.8;
  gain.gain.setTargetAtTime(active ? 0.064 : 0, now, 0.054);
  engine.frequency.setTargetAtTime(rpm, now, 0.09);
  engine2.frequency.setTargetAtTime(rpm * 1.51, now, 0.086);
  filter.frequency.setTargetAtTime(
    200 + speed * 12 + (boost ? 430 : 0),
    now,
    0.1,
  );
  wind.gain.setTargetAtTime(
    active
      ? speed * 0.001 +
          (drifting ? 0.085 : 0) +
          (boost ? 0.1 : 0) +
          shock * 0.19
      : 0,
    now,
    0.07,
  );
  hum.frequency.setTargetAtTime(drifting ? 2900 : 590 + speed * 5, now, 0.09);
}
function resize() {
  portrait = innerWidth / innerHeight < 1.06;
  const dpr = Math.min(
    devicePixelRatio,
    [0.85, 1.1, 1.6][quality],
    Math.sqrt([640000, 1360000, 2400000][quality] / innerWidth / innerHeight),
  );
  const w = Math.floor(innerWidth * dpr),
    h = Math.floor(innerHeight * dpr);
  renderer.setSize(w, h, false);
  colorFrame.setSize(w, h);
  shader.uniforms.pixels.value.set(1 / w, 1 / h);
  reflect.setSize(
    Math.max(256, Math.floor(w * 0.5)),
    Math.max(144, Math.floor(h * 0.5)),
  );
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();
const roadNames = [
  ["千厮门大桥", "洪崖洞", "嘉陵江滨江路", "临江隧道", "江畔高架"],
  ["QIANSIMEN BRIDGE", "HONGYA CAVE", "RIVERSIDE", "RIVER TUNNEL", "SKYWAY"],
];
function show() {
  const home = phase === "home",
    end = phase === "end",
    halt = phase === "pause";
  $("menu").hidden = !(home || end || halt);
  $("hud").hidden = home || end || halt;
  $("pause").hidden = phase !== "race";
  $("lang").hidden = $("menu").hidden;
  $("again").hidden = home;
  $("center").hidden = phase !== "count";
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = t("嘉陵夜驰", "Jialing Rush");
  text("posname", t("排名", "POSITION"));
  $("pause").setAttribute("aria-label", t("暂停", "Pause"));
  $("sim").setAttribute(
    "aria-label",
    t(
      "嘉陵夜驰，按回车开始，方向键驾驶",
      "Jialing Rush. Press Enter to start and steer with arrow keys.",
    ),
  );
  text(
    "title",
    end
      ? finishRank === 1
        ? t("冲线冠军", "VICTORY")
        : t("竞速完成", "FINISH")
      : halt
        ? t("比赛暂停", "PAUSED")
        : t("嘉陵夜驰", "JIALING"),
  );
  text(
    "english",
    end
      ? timeString(elapsed)
      : halt
        ? timeString(elapsed)
        : t("JIALING  RUSH", "RUSH   /   CHONGQING"),
  );
  text(
    "tag",
    end
      ? "RACE RESULT   /   P" + finishRank
      : "CHONGQING   •   01   /   SPRINT",
  );
  text(
    "route",
    end
      ? t(
          "最终排名　" + finishRank + " / 5",
          "POSITION  " + finishRank + " / 5",
        )
      : t(
          "千厮门大桥　›　洪崖洞　›　嘉陵江滨江路",
          "QIANSIMEN  ›  HONGYA  ›  RIVERSIDE",
        ),
  );
  text(
    "spec",
    "2.88 KM   /   " +
      t(
        "5 车竞速　·　雨后黄昏　·　虚构封闭赛道",
        "5 RACERS  ·  WET DUSK  ·  FICTIONAL CLOSED COURSE",
      ),
  );
  $("start").innerHTML =
    (end
      ? t("再跑一次", "RACE AGAIN")
      : halt
        ? t("继续比赛", "RESUME")
        : t("开始竞速", "START RACE")) + " <b>❯❯</b>";
  text("again", end ? t("返回", "Home") : t("重新开始", "Restart"));
  text("best", best ? t("个人最佳　", "BEST    ") + timeString(best) : "");
  text(
    "quality",
    t("画质 ", "FX ") +
      [t("流畅", "Low"), t("均衡", "Mid"), t("高", "High")][quality],
  );
  text("lang", t("EN", "中文"));
  text("cam", t("视角 ", "Cam ") + (view + 1));
  text("audio", mute ? t("静音", "Muted") : t("声音", "Sound"));
  text("padSlide", t("漂移", "Drift"));
  text("padBrake", t("刹车", "Brake"));
  $("help").innerHTML =
    coarse || innerWidth < 761
      ? t(
          "自动加速　·　按住方向转弯，配合漂移积攒氮气",
          "Auto throttle · Steer and drift to charge nitro",
        )
      : [
          ["A D", t("转向", "Steer")],
          ["W S", t("加速 / 制动", "Gas / Brake")],
          ["SPACE", t("漂移", "Drift")],
          ["SHIFT", t("氮气", "Nitro")],
          ["R", t("重开", "Restart")],
        ]
          .map(
            ([key, name]) => "<span><kbd>" + key + "</kbd>" + name + "</span>",
          )
          .join("");
}
function reset() {
  speed = 0;
  pos = 0;
  offset = 1.75;
  lateral = yaw = steer = shock = 0;
  boost = drifting = false;
  fuel = 65;
  elapsed = cooldown = timer = 0;
  place = 5;
  keys.clear();
  for (let i = 1; i < 5; i++) {
    let a = racers[i];
    Object.assign(a, {
      pos: i * 7 + 3,
      lane: [0, -2.3, 5.9, -6.2, 1.8][i],
      vel: 0,
      shake: 0,
      done: false,
    });
  }
  for (let f of tireMist) f.visible = false;
}
function start() {
  soundStart();
  if (phase === "pause") {
    phase = "race";
    show();
    return;
  }
  reset();
  phase = "count";
  freeze = 2.5;
  text("center", "3");
  show();
  tone(360, 0.17);
}
function pause() {
  if (phase === "race") {
    phase = "pause";
    keys.clear();
    show();
    sounds();
  } else if (phase === "pause") start();
}
function hit(force, msg) {
  if (cooldown > 0) return;
  shock = force;
  cooldown = 0.72;
  speed *= 1 - 0.4 * force;
  notice = msg;
  timer = 0.9;
  tone(90, 0.18);
}
function turnCam() {
  view = (view + 1) % 3;
  show();
}
$("start").onclick = start;
$("again").onclick = () => {
  if (phase === "end") {
    phase = "home";
    reset();
    show();
  } else {
    phase = "home";
    start();
  }
};
$("pause").onclick = pause;
$("cam").onclick = turnCam;
$("lang").onclick = () => {
  zh = !zh;
  try {
    localStorage.setItem(languageKey, zh ? "zh" : "en");
  } catch {}
  show();
};
$("quality").onclick = () => {
  quality = (quality + 1) % 3;
  resize();
  show();
};
$("audio").onclick = () => {
  mute = !mute;
  if (!mute) soundStart();
  sounds();
  show();
};
window.addEventListener("blur", () => {
  keys.clear();
  if (phase === "race") pause();
});
window.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.code;
  if (
    [
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Space",
      "Enter",
    ].includes(k)
  )
    e.preventDefault();
  if (!e.repeat) {
    if (k === "Enter" && phase !== "race" && phase !== "count") {
      start();
      return;
    }
    if (k === "KeyR") {
      phase = "home";
      start();
      return;
    }
    if (k === "Escape" || k === "KeyP") pause();
    if (k === "KeyV") turnCam();
    if (k === "KeyM") $("audio").click();
  }
  keys.add(k);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
for (let b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    keys.add(b.dataset.key);
    b.classList.add("on");
  };
  b.onlostpointercapture =
    b.onpointercancel =
    b.onpointerup =
      () => {
        keys.delete(b.dataset.key);
        b.classList.remove("on");
      };
}
const map = $("map").getContext("2d");
function gps() {
  const xy = (s) => {
    const { x, z } = base(s).p;
    return [384 + x * 0.205, 37 + z * 0.244];
  };
  map.clearRect(0, 0, 540, 332);
  map.lineCap = "round";
  map.lineJoin = "round";
  for (let i = 0; i < 3; i++) {
    const end = i === 2 ? pos : goal;
    map.strokeStyle = ["#041327bd", "#eeeeff9d", "#77ffed"][i];
    map.lineWidth = i === 0 ? 17 : 7;
    map.beginPath();
    for (let d = 0; d <= end; d += 8) map.lineTo(...xy(d));
    map.stroke();
  }
  for (let s of [goal, ...racers.slice(1).map((a) => a.pos), pos]) {
    const [x, y] = xy(s);
    map.fillStyle = s === goal ? "#ffe25c" : s === pos ? "#4af2ea" : "#ff713d";
    map.beginPath();
    map.arc(x, y, s === pos ? 12 : 8, 0, tau);
    map.fill();
    map.lineWidth = 3;
    map.strokeStyle = "#081531";
    map.stroke();
  }
}
const turns = [
  [742, 1, 95],
  [2035, 1, 135],
  [2203, -1, 120],
  [2370, -1, 145],
  [2472, 1, 132],
];
function hud() {
  const dash = $("hud").dataset;
  dash.metres = pos.toFixed(1);
  dash.lane = offset.toFixed(2);
  dash.drift = drifting ? "1" : "0";
  dash.nitro = boost ? "1" : "0";
  text("pos", place);
  text("time", timeString(elapsed));
  text(
    "sector",
    roadNames[zh ? 0 : 1][section(pos)] +
      "  ·  " +
      Math.round(goal - pos) +
      " m",
  );
  text("gear", gear());
  text("speed", Math.round(speed * 3.6));
  text("fuel", Math.round(fuel) + "%");
  $("progress").style.width = (100 * pos) / goal + "%";
  $("nitro").firstElementChild.style.width = fuel + "%";
  let warn = turns.find(
    ([s]) => s > pos - 55 && s - pos < Math.max(135, 3.5 * speed),
  );
  text(
    "turn",
    warn
      ? (warn[1] > 0 ? "↱  " : "↰  ") +
          t(warn[1] > 0 ? "右弯" : "左弯", warn[1] > 0 ? "RIGHT" : "LEFT") +
          "  " +
          (warn[0] - pos > 10
            ? Math.ceil((warn[0] - pos) / 10) * 10 + " m"
            : warn[2] + " KM/H")
      : "",
  );
  text(
    "info",
    timer > 0
      ? notice
      : boost
        ? "NITRO"
        : drifting
          ? t("漂移充能", "DRIFT +")
          : elapsed < 3
            ? t("按住 W 加速 · SHIFT 氮气", "W TO ACCELERATE · SHIFT BOOST")
            : "",
  );
  if ((coarse || innerWidth < 761) && elapsed < 3)
    text("info", t("自动加速", "AUTO THROTTLE"));
  gps();
}
function physics(dt) {
  if (phase === "count") {
    const old = Math.ceil(freeze);
    freeze -= dt;
    if (freeze <= 0) {
      phase = "race";
      show();
      notice = t("出发！", "GO!");
      timer = 1.1;
      tone(770, 0.4);
    } else if (Math.ceil(freeze) !== old) {
      text("center", Math.ceil(freeze));
      tone(370, 0.14);
    }
  }
  if (phase !== "race") return;
  elapsed += dt;
  timer -= dt;
  shock = Math.max(0, shock - dt * 2.5);
  cooldown -= dt;
  const wheel =
    Number(pressed("ArrowRight") || pressed("KeyD")) -
    Number(pressed("ArrowLeft") || pressed("KeyA"));
  const brake = pressed("ArrowDown") || pressed("KeyS"),
    throttle =
      coarse || innerWidth < 761 || pressed("ArrowUp") || pressed("KeyW");
  const driftKey = pressed("Space"),
    cur = bend(pos + 3);
  boost = (pressed("ShiftLeft") || pressed("ShiftRight")) && fuel > 1 && !brake;
  drifting = driftKey && Math.abs(wheel) > 0 && speed > 14 && !boost;
  steer += (wheel - steer) * Math.min(1, dt * 8);
  fuel = clamp(fuel + (drifting ? 24 : boost ? -27 : 1.35) * dt, 0, 100);
  const drag = 0.00255 * speed * speed + 1.4;
  speed = clamp(
    speed +
      dt *
        (brake
          ? -22
          : boost
            ? 18 - drag
            : throttle
              ? 11.8 - drag - (drifting ? 4 : 0)
              : -drag - 0.9),
    0,
    77,
  );
  let centrifugal = cur * speed * speed * 0.64;
  const aim =
    steer * (3.4 + speed * 0.14 + (drifting ? 3 : 0)) -
    centrifugal * (drifting ? 0.15 : 0.34);
  lateral += (aim - lateral) * Math.min(1, dt * (drifting ? 4.1 : 8.6));
  if (speed < 1) lateral = 0;
  offset += lateral * dt * clamp(speed / 12);
  yaw +=
    (-Math.atan2(lateral, Math.max(12, speed)) * 0.67 -
      steer * (drifting ? 0.335 : 0.038) -
      yaw) *
    Math.min(1, dt * 9);
  if (Math.abs(offset) > 8.25) {
    offset = Math.sign(offset) * 8.23;
    lateral *= -0.44;
    hit(0.86, t("擦碰护栏", "BARRIER"));
  }
  pos += speed * dt * (1 - 0.17 * Math.abs(yaw));
  for (let i = 1; i < 5; i++) {
    const op = racers[i],
      turn = Math.abs(bend(op.pos + 48));
    const cap = Math.min(
      42 +
        i * 3.65 +
        Math.sin(0.7 * elapsed + i) * 2.6 +
        clamp((pos - op.pos) / 18, -4, 5),
      Math.sqrt(22 / Math.max(0.001, turn)),
    );
    op.vel = clamp(
      op.vel + dt * (op.vel > cap ? -16 : 8.8 + i * 0.4),
      0,
      cap + 3,
    );
    op.pos += op.vel * dt;
    op.lane += dt * Math.sin(elapsed * 0.53 + 2 * i) * 0.74;
    op.lane = clamp(op.lane, -7.3, 7.3);
    let gap = pos - op.pos,
      side = offset - op.lane;
    if (!op.done && op.pos >= goal) op.done = true;
    if (op.pos > goal + 82) op.vel = 0;
    if (Math.abs(gap) < 4.53 && Math.abs(side) < 2.12 && op.pos < goal + 20) {
      if (gap < 0 && Math.abs(side) < 1.85 && gap < -3.4) {
        pos = op.pos - 4.55;
        speed = Math.min(speed, op.vel + 1);
      } else {
        let d = Math.sign(side) || 1;
        offset = clamp(op.lane + 2.16 * d, -8.2, 8.2);
        lateral = d * 3;
        op.lane -= 0.22 * d;
      }
      hit(0.43, t("车辆碰擦", "CONTACT"));
    }
  }
  place = 1 + racers.slice(1).filter((a) => a.pos > pos).length;
  if (pos >= goal) {
    pos = goal;
    finishRank = place;
    hud();
    phase = "end";
    boost = false;
    if (!best || elapsed < best) {
      best = elapsed;
      try {
        localStorage.setItem(storage, "" + best);
      } catch {}
    }
    tone(520, 0.39);
    show();
  }
}

const center = V(),
  heading = V(),
  target = V(),
  ghostCam = V();
const lowMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
let prev = 0,
  accum = 0,
  frame = 0;
function render(dt) {
  const home = phase === "home",
    moving = phase === "race";
  const s = home ? 140 : pos,
    o = home ? 0.4 : offset;
  for (let i = 0; i < racers.length; i++) {
    const a = racers[i],
      l = i === 0 ? s : home ? s + 12 + i * 9 : a.pos,
      x = i === 0 ? o : a.lane;
    a.group.visible = Math.abs(l - s) < 280 && (!i || l < goal + 67);
    if (!a.group.visible) continue;
    const basis = base(l);
    a.group.position.copy(at(l, x, 0.025));
    a.group.rotation.order = "YXZ";
    a.group.rotation.y =
      basis.angle + (i === 0 ? yaw : -Math.cos(elapsed * 0.53 + 2 * i) * 0.014);
    a.group.rotation.x = -Math.asin(basis.u.y);
    a.body.rotation.z = i === 0 ? steer * clamp(speed / 970, 0, 0.048) : 0;
    if (moving)
      a.wheels.forEach(
        (w) => (w.rotation.x += (dt * (i ? a.vel : speed)) / 0.39),
      );
    for (let lamp of a.brakes)
      lamp.material.opacity =
        pressed("ArrowDown") || pressed("KeyS") ? 1.58 : 0.44;
    for (let e of a.exhaust) {
      e.visible = boost && moving;
      e.material.uniforms.t.value = clock.value * 53;
    }
  }
  center.copy(hero.group.position);
  heading.copy(base(s).u);
  const side = base(s).side;
  const parallax = lowMotion ? 0 : Math.sin(clock.value * 0.34);
  if (home || phase === "end") {
    const distance = portrait ? 8.3 : 6.48;
    cam.position
      .copy(center)
      .addScaledVector(heading, -distance)
      .addScaledVector(side, portrait ? 1.3 : 1.95 + 0.14 * parallax);
    cam.position.y += portrait ? 1.85 : 1.34 + 0.137 * parallax;
    target
      .copy(center)
      .addScaledVector(heading, 3.4)
      .addScaledVector(side, portrait ? -0.72 : -3.58);
    target.y += portrait ? 2.66 : 1.84;
    cam.fov = portrait ? 60 : 49;
  } else {
    const pull = portrait ? 9.6 : view === 0 ? 6.8 : view === 1 ? 9.85 : -1.94;
    const lift = portrait ? 3.07 : view === 0 ? 2.24 : view === 1 ? 4.06 : 1.22;
    cam.position.copy(at(s - pull, o - yaw * (view === 2 ? 0 : 1.22), lift));
    target.copy(at(s + 10, o - yaw * 1.8, view === 2 ? 0.84 : 0.13));
    cam.fov =
      (portrait ? 63 : view === 2 ? 66 : 52) + speed * 0.081 + (boost ? 4 : 0);
    if (shock > 0 && !lowMotion)
      cam.position.x += Math.sin(clock.value * 126) * shock * 0.08;
  }
  cam.updateProjectionMatrix();
  cam.lookAt(target);
  cam.updateMatrixWorld();
  sky.position.copy(cam.position);
  const tube = s > 1586 && s < 1885;
  shader.uniforms.exposure.value = tube ? 1.4 : 1.05;
  shader.uniforms.blur.value =
    lowMotion || !moving ? 0 : clamp((speed - 30) / 44) * 0.47;
  shader.uniforms.boost.value = boost && moving ? 1 : 0;
  const ru = road.material.uniforms;
  ru.car.value.copy(center);
  ru.dir.value.copy(heading);
  const wetEffects = quality !== 0;
  ru.wetMirror.value = wetEffects ? 1 : 0;
  const intense = moving && speed > 7;
  for (let i = 0; i < tireMist.length; i++) {
    const el = tireMist[i];
    el.visible = intense;
    if (!intense) continue;
    const age = (clock.value * 2 + i * 0.31723) % 1,
      spread = drifting ? 1.25 : 0.55;
    el.position
      .copy(center)
      .addScaledVector(heading, -1.47 - age * 4.36)
      .addScaledVector(
        side,
        (i % 2 ? 1 : -1) * (0.9 + age * spread) +
          Math.sin(i * 117.1) * 0.31 +
          age * yaw * 6,
      );
    el.position.y += 0.06 + age * (drifting ? 1.32 : 0.61);
    el.material.opacity =
      (1 - age) * clamp(speed / 50) * (drifting ? 0.4 : 0.152);
    el.scale.setScalar(0.24 + age * 2.68);
  }
  if (wetEffects && (quality === 2 || frame % 2 === 0 || frame < 3)) {
    const ly = center.y - 0.03;
    mirror.position.copy(cam.position);
    mirror.position.y = 2 * ly - mirror.position.y;
    mirror.aspect = cam.aspect;
    mirror.fov = cam.fov;
    mirror.updateProjectionMatrix();
    ghostCam.copy(target);
    ghostCam.y = 2 * ly - target.y;
    mirror.lookAt(ghostCam);
    mirror.updateMatrixWorld();
    vp.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    road.visible = false;
    sea.visible = false;
    hero.group.visible = false;
    renderer.setRenderTarget(reflect);
    renderer.render(scene, mirror);
    road.visible = true;
    sea.visible = true;
    hero.group.visible = true;
  }
  if (quality === 0) {
    renderer.setRenderTarget(null);
    renderer.render(scene, cam);
  } else {
    renderer.setRenderTarget(colorFrame);
    renderer.render(scene, cam);
    renderer.setRenderTarget(null);
    renderer.render(fxScene, ortho);
  }
  $("splash").style.opacity = shock;
  sounds();
  if (!$("hud").hidden) hud();
}
function loop(ts) {
  const dt = Math.max(0, Math.min(0.12, (ts - prev) / 1000 || 0));
  prev = ts;
  if (phase !== "pause" && phase !== "end") clock.value += dt;
  accum += dt;
  while (accum >= 1 / 120) {
    physics(1 / 120);
    accum -= 1 / 120;
  }
  render(dt);
  frame++;
  if (frame === 1) $("loading").hidden = true;
  requestAnimationFrame(loop);
}
reset();
show();
requestAnimationFrame(loop);
