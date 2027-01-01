import { Explore, terrain, sites, deck } from "./land";
import { world } from "./world";
import { solid } from "./mesh";
import { createLanguage } from "../../../runtime/language";
import { Effects } from "../../../runtime/effects";
import { Clock, STEP, WalkInput, clamp } from "../../../runtime/walk";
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
  clock = new Clock(),
  coarse = matchMedia("(pointer:coarse)");
let aerial = false,
  open = false,
  photo = false,
  run = false,
  hint = 7,
  saved = [0, 0, 0],
  stamp = "",
  prevWave = 1;
let input: WalkInput;
const reset = () => {
  input.release();
  g.target = undefined;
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
  input.walking = !photo;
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
  const view = await world(canvas, g);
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
  input = new WalkInput(
    canvas,
    {
      press() {
        if (open) {
          map();
          return false;
        }
        fx.unlock();
      },
      lift: () => fx.unlock(),
      look(dx, dy) {
        if (photo) g.facing += dx * 0.012;
        else g.yaw -= dx * 0.0065;
        g.pitch = clamp(g.pitch + dy * 0.004, 0.035, 1.24);
      },
      tap(x, y) {
        if (!photo) g.target = view.pick(x, y);
      },
      zoom(delta) {
        g.range = clamp(g.range + delta * 0.003, 0.73, 8);
      },
      key(code) {
        if (code === "KeyM" || (code === "Escape" && open)) {
          map();
          return true;
        }
        if (open) return true;
        if (code === "KeyB") el("sky").click();
        if (code === "KeyV" || (code === "Escape" && photo)) portrait();
        if (code === "Space") el("dye").click();
        if (photo && /^(Arrow|Key[ASDW])/.test(code)) portrait();
      },
      pause(paused) {
        g.target = undefined;
        clock.pause();
        fx.suspend(paused);
      },
    },
    el("stick"),
  );
  function frame(now: number) {
    clock.run(now, () => {
      hint -= STEP;
      if (!open) g.tick(input.aside, input.ahead, run || input.run, solid);
      if (g.wave < prevWave) fx.play("stamp");
      prevWave = g.wave;
    });
    sync();
    if (!open) view.render(clock.time, photo, aerial);
    requestAnimationFrame(frame);
  }
  view.render(0, false);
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
