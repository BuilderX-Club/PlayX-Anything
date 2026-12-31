import { Walk } from "./rules";
import { world } from "./world";
import { createLanguage } from "../../../runtime/language";
import { Effects } from "../../../runtime/effects";
const ui = createLanguage("tail-loop", {
  zh: {
    title: "尾巴画个圈",
    one: "圈住花朵",
    two: "一圈两朵 · 避开刺球",
    three: "一圈三朵 · 绕开中心",
    reset: "重来",
    sound: "音效开",
    mute: "已静音",
    view: "看近景 ↗",
    wide: "回全岛 ↙",
    hint: "提示",
    clear: "擦掉足迹",
    start: "拖动画路线，或按方向键走。绕花一圈，走回足迹。",
    walk: "走回彩色足迹，把花留在圈里。",
    empty: "圈里没有花，再绕大一点。",
    together: "把所有花围在同一个圈里。",
    thorn: "刺球也进圈了！绕开它再画一次。",
    bloom: "花开了！下一圈要把花一起围住。",
    finish: "三关都完成了！继续漫游，试试另一条路线。",
    guide: "沿虚线走一圈。路线可以自己画。",
    erased: "从这里重新起笔。",
    close: "左右拖动，旋转查看 3D 模型",
    fail: "无法启动，请用支持 WebGL 2 的浏览器打开。",
  },
  en: {
    title: "Tail Loop",
    one: "Circle the flower",
    two: "Two blooms · Avoid thorns",
    three: "Three blooms · Skip the centre",
    reset: "Reset",
    sound: "Sound on",
    mute: "Muted",
    view: "Close-up ↗",
    wide: "Island ↙",
    hint: "Hint",
    clear: "Erase trail",
    start:
      "Draw a path or use arrow keys. Loop around the flower and cross your trail.",
    walk: "Cross your trail with the flowers inside.",
    empty: "Empty loop. Try a wider turn.",
    together: "Catch every flower in one loop.",
    thorn: "Thorn inside! Draw around it.",
    bloom: "Island in bloom! Circle the next flowers together.",
    finish: "All three done! Keep roaming and try a new route.",
    guide: "Follow the dotted line or draw your own loop.",
    erased: "Start a fresh trail here.",
    close: "Drag to turn the 3D model",
    fail: "Open in a WebGL 2 browser.",
  },
});
const el = (id: string) => document.getElementById(id)!;
const button = (id: string) => el(id) as HTMLButtonElement;
const canvas = el("map") as HTMLCanvasElement;
const fx = new Effects();
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let g = new Walk(),
  close = false,
  zoom = 0,
  clock = 0,
  last = 0,
  bank = 0,
  stamp = "",
  finger = -1,
  previous = 0,
  heading = 0;
const keys = new Set<string>();
function stop() {
  finger = -1;
  keys.clear();
  g.route = [];
}
function sync() {
  const state = [
    g.level + 1,
    g.petals,
    g.hue,
    close ? "close" : "island",
    g.result,
    g.walking ? "moving" : "idle",
    g.at.x.toFixed(1),
    g.at.z.toFixed(1),
  ].join(" ");
  if (el("state").textContent !== state) el("state").textContent = state;
  document.body.dataset.close = String(close);
  const key = [
    g.result,
    g.level,
    g.notice > 0,
    g.showHint,
    close,
    ui.lang,
  ].join();
  if (key === stamp) return;
  stamp = key;
  document.title = el("name").textContent = ui.t("title");
  el("level").textContent = "0" + (g.level + 1) + " / 03";
  el("goal").textContent = ui.t((["one", "two", "three"] as const)[g.level]);
  button("restart").textContent = ui.t("reset");
  button("hint").textContent = ui.t("hint");
  button("hint").setAttribute("aria-pressed", String(g.showHint));
  button("clear").textContent = ui.t("clear");
  button("sound").textContent = ui.t(
    button("sound").getAttribute("aria-pressed") === "true" ? "mute" : "sound",
  );
  button("view").textContent = ui.t(close ? "wide" : "view");
  const msg = close
    ? "close"
    : g.notice
      ? g.result === "clear"
        ? "erased"
        : g.result
      : g.showHint
        ? "guide"
        : g.result === "start"
          ? "start"
          : "walk";
  el("msg").textContent = ui.t(msg);
  el("msg").dataset.ok =
    g.notice && ["finish", "bloom"].includes(g.result) ? "yes" : "no";
}
async function start() {
  const scene = await world(canvas);
  ui.bind(button("lang"), sync);
  button("restart").onclick = () => {
    stop();
    close = false;
    zoom = 0;
    g = new Walk();
    sync();
  };
  button("clear").onclick = () => {
    stop();
    g.clear();
    sync();
  };
  button("view").onclick = () => {
    stop();
    close = !close;
    if (close) {
      heading = g.direction;
      g.direction = Math.PI / 2;
    } else g.direction = heading;
    sync();
  };
  button("hint").onclick = () => {
    if (close) g.direction = heading;
    close = false;
    g.showHint = !g.showHint;
    sync();
  };
  canvas.onpointerdown = (e) => {
    if (finger !== -1 || e.button !== 0) return;
    fx.unlock();
    fx.play("press");
    finger = e.pointerId;
    previous = e.clientX;
    canvas.setPointerCapture(finger);
    if (!close) g.aim(scene.pick(e.clientX, e.clientY));
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== finger) return;
    if (close) {
      g.direction += (e.clientX - previous) * 0.014;
      previous = e.clientX;
    } else g.aim(scene.pick(e.clientX, e.clientY), true);
  };
  canvas.onpointerup = (e) => {
    if (e.pointerId === finger) finger = -1;
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (e.pointerId === finger) stop();
  };
  const arrows = [
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "KeyA",
    "KeyD",
    "KeyW",
    "KeyS",
  ];
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (arrows.includes(e.code)) {
      e.preventDefault();
      if (close) g.direction = heading;
      close = false;
      keys.add(e.code);
      fx.unlock();
    }
    if (e.repeat) return;
    const id = (
      { KeyR: "restart", KeyC: "clear", KeyH: "hint", KeyM: "view" } as Record<
        string,
        string
      >
    )[e.code];
    if (id) button(id).click();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  const suspend = () => {
    stop();
    last = 0;
    fx.suspend(true);
  };
  window.addEventListener("blur", suspend);
  window.addEventListener("focus", () => fx.suspend(document.hidden));
  document.addEventListener("visibilitychange", () =>
    document.hidden ? suspend() : fx.suspend(false),
  );
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  function frame(now: number) {
    bank += last ? Math.min(100, Math.max(0, now - last)) : 0;
    last = now;
    while (bank >= 1000 / 60 - 0.000001) {
      bank -= 1000 / 60;
      clock += 1 / 60;
      g.step(
        held("ArrowRight", "KeyD") - held("ArrowLeft", "KeyA"),
        held("ArrowDown", "KeyS") - held("ArrowUp", "KeyW"),
      );
      if (g.notice === 92 || g.notice === 148)
        fx.play(g.wave === 0 ? "stamp" : "miss");
      const delta = reduced.matches ? 1 : 0.066;
      zoom = close ? Math.min(1, zoom + delta) : Math.max(0, zoom - delta);
    }
    sync();
    scene.render(g, reduced.matches ? 0 : clock, zoom * zoom * (3 - 2 * zoom));
    requestAnimationFrame(frame);
  }
  scene.render(g, 0, 0);
  sync();
  el("start").hidden = true;
  document.body.dataset.loaded = "yes";
  requestAnimationFrame(frame);
}
start().catch((e) => {
  el("start").textContent = ui.t("fail");
  console.error(e);
});
