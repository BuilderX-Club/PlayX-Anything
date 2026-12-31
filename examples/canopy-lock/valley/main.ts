import { Explore, clamp, terrain, sites, deck } from "./land";
import { world } from "./world";
import { solid } from "./mesh";
import { createLanguage } from "../../../runtime/language";
import { Effects } from "../../../runtime/effects";
const ui = createLanguage("apricot-vale", {
  zh: {
    title: "杏霞漫游",
    sound: "音效开",
    mute: "已静音",
    map: "地图",
    fast: "快跑",
    view: "近看",
    back: "返回",
    paint: "变色",
    aerial: "俯瞰",
    low: "地面",
    above: "拖动转向 · 点地面前往 · 按 B 回到地面",
    help: "方向键走动 · 拖动环视 · 滚轮拉远 · 空格染色",
    mobile: "左手摇杆走动 · 右手拖动环视 · 点地面前往",
    trip: "选择落脚点 · 320 × 320 米",
    photo: "拖动看模型 · 点击返回继续走",
    fail: "请用支持 WebGL 2 的浏览器打开。",
    done: "六种色彩已收集 · 继续自由探索",
    dye: "已采集这里的颜色",
    end: "已到山谷边缘 · 打开地图换个落脚点",
  },
  en: {
    title: "Apricot Vale",
    sound: "Sound on",
    mute: "Muted",
    map: "Map",
    fast: "Run",
    view: "Zoom",
    back: "Back",
    paint: "Dye",
    aerial: "Aerial",
    low: "Ground",
    above: "Drag to look · Tap to move · B to land",
    help: "WASD to walk · Drag to look · Scroll to zoom · Space to dye",
    mobile: "Left stick to walk · Drag right to look · Tap to move",
    trip: "Travel · 320 × 320 m",
    photo: "Drag to orbit · Back to explore",
    fail: "This game needs WebGL 2.",
    done: "Six colours collected · Keep exploring",
    dye: "Local colour sampled",
    end: "Valley edge · Open the map to travel",
  },
});
const el = (id: string) => document.getElementById(id)!;
const canvas = el("scene") as HTMLCanvasElement,
  atlas = el("atlas") as HTMLCanvasElement;
const g = new Explore(),
  fx = new Effects(),
  keys = new Set<string>(),
  coarse = matchMedia("(pointer:coarse)");
let aerial = false,
  open = false,
  photo = false,
  run = false,
  t = 0,
  bank = 0,
  last = 0,
  hint = 7,
  saved = [0, 0, 0],
  stamp = "",
  prevWave = 1;
let stick = -1,
  drag = -1,
  x0 = 0,
  y0 = 0,
  mx = 0,
  my = 0,
  distance = 0,
  sx = 0,
  sy = 0;
const reset = () => {
  stick = drag = -1;
  sx = sy = 0;
  keys.clear();
  g.target = undefined;
  el("knob").style.transform = "";
  el("stick").removeAttribute("style");
};
function drawMap() {
  const c = atlas.getContext("2d")!;
  c.fillStyle = "#dbb997";
  c.fillRect(0, 0, 500, 330);
  for (let i = 0; i < 250; i++)
    for (let j = 0; j < 165; j++) {
      const x = (i / 250) * 320 - 160,
        z = (j / 165) * 320 - 160,
        h = terrain(x, z);
      c.fillStyle = deck(x, z)
        ? "#c4855b"
        : h < 0
          ? "#67989b"
          : h < 3
            ? "#b5b680"
            : h < 12
              ? "#859762"
              : h < 24
                ? "#768355"
                : "#536046";
      c.fillRect(i * 2, j * 2, 2, 2);
    }
  function dot(x: number, z: number, r: number, col: string) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(250 + (x * 500) / 320, 165 + (z * 330) / 320, r, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = "#924f35";
  for (const x of [-36, -19, 0, 32])
    for (const z of [-26, 0, 26]) {
      const a = x === 0 ? -10 : x === -19 ? -30 : x;
      if (x !== -36)
        c.fillRect(
          250 + ((a - 5) * 500) / 320,
          165 + ((z - 11) * 330) / 320,
          15.6,
          23,
        );
    }
  c.strokeStyle = "#ffe9b9";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(252, 153);
  c.lineTo(290, 153);
  c.stroke();
  sites.forEach((s, i) => {
    dot(s.x, s.z, 11, s.tone);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = "bold 13px system-ui";
    c.fillText(String(i + 1), 250 + (s.x * 500) / 320, 170 + (s.z * 330) / 320);
  });
  dot(g.x, g.z, 5, "#fff");
}
function sync() {
  const state = [
    g.area,
    g.found.size,
    photo ? "portrait" : aerial ? "aerial" : "roam",
    g.swim ? "swim" : "land",
    g.speed > 0.05 ? "moving" : "idle",
    Math.round(g.travel),
    g.x.toFixed(1),
    g.z.toFixed(1),
    g.bumped ? "bumped" : "clear",
  ].join(" ");
  if (el("state").textContent !== state) el("state").textContent = state;
  const border = Math.max(Math.abs(g.x), Math.abs(g.z)) > 159.5;
  const key = [
    aerial,
    open,
    photo,
    run,
    ui.lang,
    g.area,
    g.found.size,
    hint > 0,
    g.wave < 0.92,
    border,
  ].join("/");
  if (stamp === key) return;
  stamp = key;
  el("name").textContent = document.title = ui.t("title");
  for (const id of ["map", "fast"] as const) el(id).textContent = ui.t(id);
  el("heading").textContent = ui.t("trip");
  el("sound").textContent = ui.t(
    el("sound").getAttribute("aria-pressed") === "true" ? "mute" : "sound",
  );
  el("view").textContent = ui.t(photo ? "back" : "view");
  el("sky").textContent = ui.t(aerial ? "low" : "aerial");
  el("paint").textContent = ui.t("paint");
  el("fast").setAttribute("aria-pressed", String(run));
  el("travel").hidden = !open;
  el("where").textContent = sites[g.area][ui.lang];
  el("count").textContent =
    g.found.size + "/6 " + (ui.lang === "zh" ? "色" : "hues");
  el("dot").style.background = sites[g.area].tone;
  el("tip").style.opacity =
    photo || hint > 0 || g.wave < 0.92 || border ? "1" : "0";
  el("tip").textContent = ui.t(
    photo
      ? "photo"
      : aerial
        ? "above"
        : border
          ? "end"
          : g.wave < 0.92
            ? g.found.size === 6
              ? "done"
              : "dye"
            : coarse.matches
              ? "mobile"
              : "help",
  );
  if (open) {
    drawMap();
    el("places").replaceChildren(
      ...sites.map((s, i) => {
        const b = document.createElement("button");
        b.id = "place" + i;
        b.textContent =
          i + 1 + " · " + s[ui.lang] + (g.found.has(i) ? " ✓" : "");
        b.onclick = () => {
          g.jump(i);
          open = photo = false;
          hint = 2.3;
          sync();
        };
        return b;
      }),
    );
  }
}
function portrait() {
  aerial = false;
  reset();
  photo = !photo;
  if (photo) {
    saved = [g.yaw, g.pitch, g.facing];
    g.yaw = 0;
    g.pitch = 0.078;
    g.facing = Math.PI / 2;
  } else [g.yaw, g.pitch, g.facing] = saved;
  sync();
}
function map() {
  reset();
  if (photo) portrait();
  open = !open;
  sync();
}
async function init() {
  const view = await world(canvas);
  ui.bind(el("lang"), sync);
  el("sky").onclick = () => {
    reset();
    if (photo) portrait();
    aerial = !aerial;
    hint = 3;
    sync();
  };
  el("view").onclick = portrait;
  el("map").onclick = el("exit").onclick = map;
  el("fast").onclick = () => {
    run = !run;
    sync();
  };
  el("dye").onclick = () => {
    fx.unlock();
    g.dye();
    sync();
  };
  canvas.onpointerdown = (e) => {
    if (open) {
      map();
      return;
    }
    fx.unlock();
    canvas.setPointerCapture(e.pointerId);
    if (
      e.pointerType === "touch" &&
      !photo &&
      e.clientX < innerWidth * 0.42 &&
      e.clientY > innerHeight * 0.44 &&
      stick < 0
    ) {
      stick = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      Object.assign(el("stick").style, {
        display: "block",
        left: x0 - 53 + "px",
        top: y0 - 53 + "px",
      });
    } else if (drag < 0) {
      drag = e.pointerId;
      mx = e.clientX;
      my = e.clientY;
      distance = 0;
    }
  };
  canvas.onpointermove = (e) => {
    if (stick === e.pointerId) {
      const x = e.clientX - x0,
        y = e.clientY - y0,
        d = Math.max(36, Math.hypot(x, y));
      sx = x / d;
      sy = -y / d;
      el("knob").style.transform =
        "translate(" + sx * 36 + "px," + -sy * 36 + "px)";
    } else if (drag === e.pointerId) {
      const dx = e.clientX - mx,
        dy = e.clientY - my;
      distance += Math.abs(dx) + Math.abs(dy);
      if (photo) g.facing += dx * 0.012;
      else g.yaw -= dx * 0.0065;
      g.pitch = clamp(g.pitch + dy * 0.004, 0.035, 1.24);
      mx = e.clientX;
      my = e.clientY;
    }
  };
  function up(e: PointerEvent) {
    if (stick === e.pointerId) {
      stick = -1;
      sx = sy = 0;
      el("knob").style.transform = "";
      el("stick").removeAttribute("style");
    }
    if (drag === e.pointerId) {
      if (distance < 6 && !photo && e.type === "pointerup")
        g.target = view.pick(e.clientX, e.clientY);
      drag = -1;
    }
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      up;
  canvas.onwheel = (e) => {
    e.preventDefault();
    g.range = clamp(g.range + e.deltaY * 0.003, 0.73, 8);
  };
  window.onkeydown = (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
    if (e.repeat) return;
    if (e.code === "KeyM" || (e.code === "Escape" && open)) {
      map();
      return;
    }
    if (open) return;
    if (e.code === "KeyB") el("sky").click();
    if (e.code === "KeyV" || (e.code === "Escape" && photo)) portrait();
    if (e.code === "Space") el("dye").click();
    if (photo && /^(Arrow|Key[ASDW])/.test(e.code)) portrait();
    keys.add(e.code);
  };
  window.onkeyup = (e) => keys.delete(e.code);
  window.onblur = () => {
    reset();
    last = 0;
    fx.suspend(true);
  };
  window.onfocus = () => fx.suspend(false);
  document.onvisibilitychange = () => {
    reset();
    last = 0;
    fx.suspend(document.hidden);
  };
  const press = (a: string, b: string) =>
    Number(keys.has("Arrow" + a) || keys.has("Key" + b));
  function frame(now: number) {
    bank += last ? clamp(now - last, 0, 100) : 0;
    last = now;
    while (bank >= 1000 / 60 - 0.000001) {
      bank -= 1000 / 60;
      t += 1 / 60;
      hint -= 1 / 60;
      if (!open)
        g.tick(
          sx + press("Right", "D") - press("Left", "A"),
          sy + press("Up", "W") - press("Down", "S"),
          run || keys.has("ShiftLeft") || keys.has("ShiftRight"),
          solid,
        );
      if (g.wave < prevWave) fx.play("stamp");
      prevWave = g.wave;
    }
    sync();
    if (!open) view.render(g, t, photo, aerial);
    requestAnimationFrame(frame);
  }
  view.render(g, 0, false);
  sync();
  el("start").hidden = true;
  document.body.dataset.loaded = "yes";
  // Model and texture decoding must finish before the replay sends keydown.
  document.documentElement.dataset.playxArt = "decoded";
  requestAnimationFrame(frame);
}
init().catch((e) => {
  document.documentElement.dataset.playxArt = "failed";
  console.error(e);
  el("start").textContent = ui.t("fail");
});
