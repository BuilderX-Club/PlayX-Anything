import Phaser from "phaser";
import { Run, echo, maps, arrows, guide, maxTape, diff, type D } from "./rules";
import { environment, draw, W, H, SX, SY, X, Y } from "./art";
import { ui } from "./messages";
import { Effects } from "playx/effects";
const el = (id: string) => document.getElementById(id)!;
const btn = (id: string) => el(id) as HTMLButtonElement;
const fx = new Effects(),
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const FLAT = false;
const rooms = ["l0", "l1", "l2", "l3", "l4", "l5"] as const;
const rules = ["rule0", "rule1", "rule2", "rule3", "rule4", "rule5"] as const;
const commands = {
  up: "U",
  left: "L",
  right: "R",
  down: "D",
  wait: "W",
  rewind: "E",
  undo: "Z",
  reset: "N",
  levels: "M",
  hint: "H",
} as const;
const keys: Record<string, string> = {
  ArrowUp: "U",
  ArrowDown: "D",
  ArrowLeft: "L",
  ArrowRight: "R",
  Space: "E",
  KeyZ: "Z",
  KeyR: "N",
  KeyW: "W",
  KeyH: "H",
  KeyM: "M",
  Enter: "F",
  Escape: "Q",
};
const memory = "playx-secondheist-v1";
const tiles = Array.from({ length: maxTape }, () =>
  el("tape").appendChild(document.createElement("i")),
);
let g = new Run(),
  stamp = g.state,
  clock = 0,
  ms = 0,
  duration = 140,
  bump = 0,
  dir = 1,
  hinted = -1,
  advice = "",
  menu = false,
  changed = true;
let note:
  | "wall"
  | "ready"
  | "locked"
  | "wrong"
  | "recordLock"
  | "full"
  | "empty"
  | "back"
  | "acquire"
  | "recordMedal"
  | "tap"
  | "" = "";
let medals = 0,
  bests: number[] = maps.map(() => 0);
try {
  const past = JSON.parse(localStorage.getItem(memory) || "null");
  if (
    Array.isArray(past?.bests) &&
    past.bests.length === maps.length &&
    past.bests.every((x: number) => Number.isSafeInteger(x) && x >= 0)
  ) {
    bests = past.bests;
    medals = Number(past.medals) & 63;
  }
} catch {}
const total = () => medals.toString(2).split("1").length - 1;

const replay = () => !!g.state.ghost.length;
let prevFocus: HTMLElement | null = null;
function popup() {
  const modal = el("modal"),
    q = el("menu"),
    s = g.state,
    n = g.room.n;
  const hide = !menu && !s.win && !s.fall;
  if (hide) {
    if (!modal.hidden) {
      modal.hidden = true;
      document.querySelector("main")!.inert = false;
      prevFocus?.focus({ preventScroll: true });
      prevFocus = null;
    }
    return;
  }
  if (modal.hidden) prevFocus = document.activeElement as HTMLElement;
  document.querySelector("main")!.inert = true;
  modal.hidden = false;
  q.replaceChildren();
  function add(id: string, title: string, fn: () => void, style = "") {
    const b = document.createElement("button");
    b.id = id;
    b.textContent = title;
    b.className = style;
    b.onclick = () => {
      fx.unlock();
      fn();
    };
    q.append(b);
    return b;
  }
  if (menu) {
    el("emblem").textContent = "✦";
    el("result").textContent = ui.t("select");
    el("detail").textContent = ui.t("total", { n: total() });
    rooms.forEach((_, i) => {
      const open = i === 0 || bests[i - 1] > 0 || bests[i] > 0;
      const b = add(
        "room" + i,
        (open ? String(i + 1).padStart(2, "0") : "—") +
          (medals & (1 << i) ? " ✦" : bests[i] ? " ✓" : ""),
        () => enter(i),
        "pick",
      );
      b.disabled = !open;
      b.title = open ? ui.t(rooms[i]) : ui.t("lockedroom");
    });
    add(
      "close",
      ui.t("resume"),
      () => {
        menu = false;
        sync();
      },
      "primary",
    );
  } else if (s.fall) {
    el("emblem").textContent = "!";
    el("result").textContent = ui.t("alarm");
    el("detail").textContent = ui.t("recover");
    add("recover", ui.t("undo"), () => input("Z"), "primary");
    add("retry", ui.t("reset"), () => input("N"));
  } else {
    const last = n === rooms.length - 1;
    el("emblem").textContent = s.medal ? "✦  ◆  ✦" : "◆";
    el("result").textContent = ui.t(last ? "win" : "stolen");
    el("detail").textContent =
      ui.t("note", { a: s.line.length, b: s.t, c: bests[n] }) +
      "\n" +
      (last ? ui.t("total", { n: total() }) : ui.t(s.medal ? "gold" : "miss"));
    add("next", ui.t(last ? "select" : "next"), () => input("F"), "primary");
    add("retry", ui.t("again"), () => input("N"));
    if (!last) add("collection", ui.t("menu"), () => input("M"));
  }
  q.querySelector("button:not(:disabled)")?.setAttribute("autofocus", "");
  (q.querySelector(".primary") as HTMLElement)?.focus({ preventScroll: true });
}
function sync() {
  const s = g.state,
    r = g.room,
    n = r.n,
    playing = replay();
  const a = ui.t.bind(ui);
  document.title = el("name").textContent = a("name");
  el("sub").textContent = a("sub");
  el("stageNo").textContent = a("stage") + "　0" + (n + 1) + " / 06";
  el("title").textContent = a(rooms[n]);
  const count = playing ? s.t + s.line.length : s.t;
  el("steps").textContent = a("move", { n: count });
  el("score").textContent = total() + "/6";
  el("score").title = a("seal");
  btn("sound").textContent = a(
    btn("sound").getAttribute("aria-pressed") === "true" ? "off" : "on",
  );
  for (const id of ["undo", "reset", "hint", "wait"] as const)
    el(id).textContent = a(id);
  btn("levels").textContent = a("menu");
  el("coin").textContent = (s.medal ? "✓ " : "") + a("seal");
  el("plate").textContent = a("pressure");
  el("gem").textContent = a("take");
  el("hotkeys").textContent = a("hot");
  el("phase").textContent = a(
    playing ? (s.t >= s.line.length ? "hold" : "play") : "record",
  );
  el("counter").textContent = playing
    ? Math.min(s.t, s.line.length) + " / " + s.line.length
    : s.line.length + " / 8";
  btn("rewind").textContent = a(playing ? "edit" : "rewind");
  btn("undo").disabled = !g.history.length;
  document.body.classList.toggle("duet", playing);
  for (const [i, k] of ["up", "right", "down", "left"].entries())
    btn(k).setAttribute("aria-label", a((["u", "r", "d", "l"] as const)[i]));
  tiles.forEach((tile, i) => {
    tile.className =
      (s.line[i] ? "used " : "") +
      (playing && s.line[i] ? (i < s.t ? "past" : i === s.t ? "now" : "") : "");
    tile.textContent = arrows[s.line[i] as D] || "·";
  });
  let msg: Parameters<typeof ui.t>[0] = note
    ? note
    : playing
      ? n === 0
        ? s.t < 2
          ? "first"
          : "after"
        : "live"
      : s.line.length >= 8
        ? "full"
        : rules[n];
  if (!note && !playing && n < 2 && r.seals.includes(s.p)) msg = "ready";
  if (!note && playing && r.seals.some((i) => i >= 0 && !s.ghost.includes(i)))
    msg = "wrong";
  else if (!note && playing && n === 0)
    msg =
      r.gate(s.p) >= 0 || s.p % 7 > 3
        ? "after"
        : s.t >= s.line.length && echo(s) !== r.seals[0]
          ? "wrong"
          : "first";
  const guideText = el("guide");
  const how: Record<string, string> = {
    U: a("u"),
    L: a("l"),
    D: a("d"),
    R: a("r"),
    W: a("waitword"),
    Z: a("undo"),
    E: a("rewind"),
  };
  guideText.textContent = advice
    ? a("tip", { key: how[advice] ?? a("undo") })
    : a(msg);
  guideText.dataset.type =
    advice || msg === "ready" || msg === "acquire"
      ? "good"
      : ["locked", "wrong", "recordLock", "wall", "full", "empty"].includes(msg)
        ? "bad"
        : "";
  el("state").textContent =
    g.status() +
    (menu ? " menu" : "") +
    (advice ? " tip=" + advice : "") +
    (note ? " " + note : "");
  popup();
}
function enter(level: number) {
  menu = false;
  g = new Run(level);
  stamp = g.state;
  ms = 2000;
  dir = 1;
  note = "";
  advice = "";
  hinted = -1;
  changed = true;
  bump = 0;
  sync();
}
function input(a: string) {
  if (menu) {
    if (a === "M" || a === "Q" || a === "F") {
      menu = false;
      sync();
    }
    return;
  }
  if (a === "M") {
    menu = true;
    sync();
    return;
  }
  if (a === "F" && g.state.win) {
    if (g.room.n === rooms.length - 1) {
      menu = true;
      sync();
    } else enter(g.room.n + 1);
    return;
  }
  if (a === "F" && g.state.fall) a = "Z";
  if ((g.state.win || g.state.fall) && !["Z", "N"].includes(a)) return;
  note = "";
  advice = "";
  hinted = -1;
  const s = g.state;
  if (a === "H") {
    advice = guide(g.room, s);
    hinted = advice in diff ? g.room.move(s.p, advice as D) : -1;
    sync();
    return;
  }
  if (a === "E" && replay()) a = "X";
  if (!"URDLWEZXN".includes(a) || a.length !== 1) return;
  const effect = g.act(a as D | "E" | "Z" | "N" | "X");
  const next = g.state;
  if (next !== s) {
    stamp = s;
    duration =
      effect === "rewind" || effect === "back"
        ? 380
        : effect === "reset"
          ? 1
          : 158;
    ms = 0;
    bump = 0;
    if (a === "R" || a === "L") dir = a === "R" ? 1 : -1;
    if (effect === "reset" || effect === "rewind") dir = 1;
    if (next.win) {
      const n = g.room.n,
        cost = next.t + next.line.length;
      bests[n] = Math.min(bests[n] || Infinity, cost);
      if (next.medal) medals |= 1 << n;
      try {
        localStorage.setItem(memory, JSON.stringify({ medals, bests }));
      } catch {}
    }
    if (effect === "back") note = "back";
    else if (next.medal && !s.medal)
      note = replay() ? "acquire" : "recordMedal";
    fx.play(
      next.fall
        ? "miss"
        : next.win || (next.medal && !s.medal)
          ? "stamp"
          : effect === "rewind"
            ? "jump"
            : "press",
    );
  } else {
    bump = 180;
    fx.play("miss");
    if (effect === "locked")
      note = !replay()
        ? "recordLock"
        : guide(g.room, s) === "Z"
          ? "wrong"
          : "locked";
    else if (effect === "full" || effect === "wall") note = effect;
    else note = "empty";
  }
  sync();
}
class Gallery extends Phaser.Scene {
  private art!: Phaser.Textures.CanvasTexture;
  private bg = document.createElement("canvas");
  create() {
    this.art = this.textures.createCanvas("gallery", W * 1.5, H * 1.5)!;
    this.bg.width = W * 1.5;
    this.bg.height = H * 1.5;
    const ctx = this.bg.getContext("2d")!;
    ctx.scale(1.5, 1.5);
    this.add.image(0, 0, "gallery").setOrigin(0, 0);
    const c = this.game.canvas;
    const controls = new AbortController(),
      opts = { signal: controls.signal };
    for (const id of ["lang", "sound"])
      btn(id).addEventListener("click", () => btn(id).blur(), opts);
    const unbind = ui.bind(btn("lang"), sync);
    for (const [id, act] of Object.entries(commands))
      btn(id).onclick = () => {
        fx.unlock();
        btn(id).blur();
        input(act);
      };
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        if (
          (e.code === "Enter" || (e.code === "Space" && !el("modal").hidden)) &&
          document.activeElement instanceof HTMLButtonElement &&
          document.activeElement.matches(":focus-visible")
        )
          return;
        const a = keys[e.code];
        if (a) {
          e.preventDefault();
          // Do not let a restored touch button consume the next keyboard rewind.
          if (
            el("modal").hidden &&
            document.activeElement instanceof HTMLButtonElement
          )
            document.activeElement.blur();
          fx.unlock();
          input(a);
        }
      },
      opts,
    );
    let finger = -1,
      x = 0,
      y = 0;
    c.addEventListener(
      "pointerdown",
      (e) => {
        if (finger >= 0 || menu || g.state.fall || g.state.win) return;
        finger = e.pointerId;
        x = e.clientX;
        y = e.clientY;
        c.setPointerCapture(finger);
        fx.unlock();
      },
      opts,
    );
    c.addEventListener(
      "pointerup",
      (e) => {
        if (finger !== e.pointerId) return;
        finger = -1;
        const box = c.getBoundingClientRect();
        const dx = e.clientX - x,
          dy = e.clientY - y;
        if (Math.hypot(dx, dy) > Math.max(14, box.width * 0.042)) {
          input(
            Math.abs(dx) > Math.abs(dy)
              ? dx > 0
                ? "R"
                : "L"
              : dy > 0
                ? "D"
                : "U",
          );
          return;
        }
        const i = Math.round((((x - box.left) / box.width) * W - X) / SX);
        const j = Math.round((((y - box.top) / box.height) * H - Y) / SY);
        const delta = j * 7 + i - g.state.p;
        if (
          i >= 0 &&
          i < 7 &&
          j >= 0 &&
          j < 5 &&
          Math.abs(i - (g.state.p % 7)) +
            Math.abs(j - Math.floor(g.state.p / 7)) <=
            1
        )
          input(
            delta === 0
              ? "W"
              : delta === 1
                ? "R"
                : delta === -1
                  ? "L"
                  : delta === 7
                    ? "D"
                    : "U",
          );
        else {
          note = "tap";
          advice = "";
          hinted = -1;
          sync();
        }
      },
      opts,
    );
    c.addEventListener(
      "pointercancel",
      () => {
        finger = -1;
      },
      opts,
    );
    c.addEventListener(
      "lostpointercapture",
      (e) => {
        if (finger === e.pointerId) finger = -1;
      },
      opts,
    );
    window.addEventListener(
      "blur",
      () => {
        finger = -1;
        fx.suspend(true);
      },
      opts,
    );
    window.addEventListener("focus", () => fx.suspend(false), opts);
    document.addEventListener(
      "visibilitychange",
      () => {
        finger = -1;
        fx.suspend(document.hidden);
      },
      opts,
    );
    this.events.once("shutdown", () => {
      controls.abort();
      unbind();
    });
    enter(0);
  }
  update(_time: number, dt: number) {
    if (menu) return;
    if (changed) {
      environment(this.bg.getContext("2d")!, g.room, FLAT);
      changed = false;
    }
    ms += dt;
    clock += dt / 1000;
    bump = Math.max(0, bump - dt);
    const c = this.art.getContext(),
      f = reduced.matches ? 1 : Math.min(1, ms / duration);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.bg, 0, 0);
    c.scale(1.5, 1.5);
    draw(
      c,
      g.room,
      g.state,
      reduced.matches ? 0 : clock,
      stamp,
      1 - (1 - f) ** 2,
      dir,
      reduced.matches ? 0 : (Math.sin(bump * 0.07) * bump) / 180,
      hinted,
      FLAT,
    );
    this.art.refresh();
  }
}
new Phaser.Game({
  parent: "view",
  width: W * 1.5,
  height: H * 1.5,
  type: Phaser.AUTO,
  scene: Gallery,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  audio: { noAudio: true },
  input: { keyboard: false, mouse: false, touch: false },
  banner: false,
  fps: { smoothStep: false },
});
