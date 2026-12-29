// Flight moves toward -Z. Test at the precise moment the plane crosses a gate.
const gates = [
  [0, 0],
  [-1.6, 1.14],
  [1.55, -0.82],
  [1.1, 1.15],
  [-1.05, -0.48],
];
function hits(x, y, gate, flat) {
  return Math.hypot(x - gate[0], flat ? 0 : y - gate[1]) <= 0.97;
}
function flight() {
  const canvas = document.querySelector("canvas"),
    mesh = miniature(canvas);
  const el = (id) => document.getElementById(id),
    card = document.querySelector("article");
  let cn =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const say = (en, zh) => (cn ? zh : en);
  function language() {
    document.documentElement.lang = say("en", "zh-CN");
    const title = say("Sunbeam", "穿越云环");
    document.title = title + " · PlayX-Anything";
    document.querySelector("h1").textContent = title;
    canvas.setAttribute(
      "aria-label",
      say("Fly through five golden rings", "飞过五道金色光环"),
    );
    el("lang").textContent = say("中文", "EN");
    el("reset").textContent = say("Reset", "重置");
    if (!mesh)
      el("message").textContent = say(
        "This flight requires WebGL 2.",
        "飞行需要 WebGL 2。",
      );
  }
  language();
  el("lang").onclick = () => {
    cn = !cn;
    language();
    if (mesh) show();
  };
  if (!mesh) {
    document
      .querySelectorAll("button:not(#lang)")
      .forEach((b) => (b.disabled = true));
    return;
  }
  const { solid, triangle, quad, bake, draw } = mesh;
  const keys = new Set();
  let x,
    y,
    tx,
    ty,
    time,
    total,
    crossed,
    flat = false,
    playing = false,
    feedback = null;
  function show() {
    el("score").textContent =
      total +
      " / 5  " +
      (feedback === null
        ? ""
        : feedback
          ? say("· HIT", "· 命中")
          : say("· MISS", "· 未命中"));
    el("note").textContent = flat
      ? say(
          "← → or drag sideways · Fixed altitude",
          "左右键或横向拖动 · 高度固定",
        )
      : say(
          "Arrow keys or drag · Left / right and up / down",
          "方向键或拖动 · 左右转向，上下调节高度",
        );
    const done = crossed === gates.length;
    el("message").textContent = done
      ? total +
        say(" of 5 rings · ", " / 5 道光环 · ") +
        (total === 5
          ? say("Perfect flight!", "完美飞行！")
          : say("Try another line.", "换条路线再试一次。"))
      : flat
        ? say("Steer through the gold rings.", "瞄准金色光环，操纵飞机穿过去。")
        : say(
            "Match your wings to each ring's position and height.",
            "对准光环的位置和高度，飞过五道光环。",
          );
    el("start").textContent = done
      ? say("Fly again", "再飞一次")
      : say("Take off", "起飞");
  }
  function ready(mode) {
    flat = mode;
    playing = false;
    keys.clear();
    x = y = tx = ty = time = total = crossed = 0;
    feedback = null;
    card.hidden = false;
    el("flat").setAttribute("aria-pressed", String(flat));
    el("free").setAttribute("aria-pressed", String(!flat));
    show();
    paint();
  }
  function go() {
    ready(flat);
    playing = true;
    card.hidden = true;
  }
  el("flat").onclick = () => ready(true);
  el("free").onclick = () => ready(false);
  el("start").onclick = go;
  el("reset").onclick = () => ready(flat);
  addEventListener("keydown", (e) => {
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      keys.add(e.key);
    }
  });
  addEventListener("keyup", (e) => keys.delete(e.key));
  addEventListener("blur", () => keys.clear());
  let origin;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    origin = [e.clientX, e.clientY, x, y];
  };
  canvas.onlostpointercapture = () => (origin = null);
  canvas.onpointermove = (e) => {
    if (!origin || !playing) return;
    tx = origin[2] + ((e.clientX - origin[0]) * 11) / canvas.clientWidth;
    ty = origin[3] - ((e.clientY - origin[1]) * 8) / canvas.clientHeight;
  };
  function tick(dt) {
    if (!playing) return;
    const dx = keys.has("ArrowRight") - keys.has("ArrowLeft"),
      dy = keys.has("ArrowUp") - keys.has("ArrowDown");
    if (dx) tx = x + dx * dt * 3.5;
    if (dy) ty = y + dy * dt * 3.5;
    const px = x,
      py = y;
    const approach = (p, q, lim) =>
      Math.max(
        -lim,
        Math.min(lim, p + Math.max(-dt * 6, Math.min(dt * 6, q - p))),
      );
    x = approach(x, tx, 2.7);
    y = flat ? 0 : approach(y, ty, 1.6);
    const before = time;
    time += dt;
    const crossing = (crossed + 1) * 2.4;
    if (time >= crossing) {
      const k = (crossing - before) / dt;
      const hit = hits(
        px + (x - px) * k,
        py + (y - py) * k,
        gates[crossed],
        flat,
      );
      if (hit) total++;
      feedback = hit;
      crossed++;
      show();
      if (crossed === gates.length) {
        playing = false;
        card.hidden = false;
      }
    }
  }
  function ring(cx, cy, z) {
    const point = (a, r, d) => [
      cx + r * Math.cos(a),
      cy + r * Math.sin(a),
      z + d,
    ];
    for (let i = 0; i < 20; i++) {
      const a = (i * Math.PI) / 10,
        b = a + Math.PI / 10;
      quad(
        point(a, 1.25, 0),
        point(b, 1.25, 0),
        point(b, 1, 0),
        point(a, 1, 0),
        i % 5 ? "ffac18" : "fff6c5",
      );
      quad(
        point(a, 1, 0),
        point(b, 1, 0),
        point(b, 1, -0.23),
        point(a, 1, -0.23),
        "e36723",
      );
    }
  }
  function paint() {
    solid(0, -3.2, -5, 36, 0.1, 36, "70bed0");
    for (let i = 0; i < 10; i++) {
      const z = ((i * 3.3 + time * 3) % 33) - 23;
      for (const side of [-1, 1]) {
        const px = side * (5.5 + 1.35 * Math.sin(i * 37 + side)),
          h = 2.1 + Math.cos(i * 52 + side);
        solid(px, -3.1, z, 3.4, h, 3.8, "99607b", 7, 0.67);
        solid(px, h - 3.11, z, 2.29, 0.19, 2.58, "ffb576", 7, 0.93);
        solid(
          px,
          h - 2.95,
          z,
          1.14,
          1 + (i % 3) * 0.51,
          1.24,
          "42777a",
          6,
          0.05,
        );
      }
    }
    for (let i = 0; i < 18; i++) {
      const z = ((i * 3.1 + time * 3) % 24) - 17;
      const xx = Math.sin(i * 36) * 3.1;
      solid(xx, -3.09, z, 0.14, 0.01, 0.84, "c3f6eb");
    }
    gates.forEach(([cx, cy], i) => {
      const z = 3 * (time - 2.4 * (i + 1));
      if (i >= crossed && z >= -18) ring(cx, flat ? 0 : cy, z);
    });
    // Tapered wings bank toward the turn.
    const roll = Math.max(
      -0.36,
      Math.min(
        0.36,
        (x - tx) * 0.32 +
          (keys.has("ArrowLeft") - keys.has("ArrowRight")) * 0.22,
      ),
    );
    for (const s of [-1, 1]) {
      triangle(
        [x, y, -0.51],
        [x + s * 1.02, y + s * roll, 0.25],
        [x, y, 0.1],
        s > 0 ? "ff6338" : "ff8454",
      );
      triangle(
        [x, y, 0.4],
        [x + s * 0.42, y + s * roll * 0.4, 0.67],
        [x, y, 0.72],
        "ff6338",
      );
      triangle(
        [x + s * 0.04, y + 0.04, 0.69],
        [x, y + 0.4, 0.67],
        [x, y, 0.21],
        "c6372e",
      );
    }
    solid(x, y - 0.08, 0, 0.24, 0.21, 1.41, "fff4cf", 6, 0.75);
    solid(x, y + 0.1, -0.18, 0.2, 0.12, 0.44, "265576", 6, 0.65);
    draw(
      bake(),
      flat
        ? { yaw: 0, tilt: 0.43, target: [0, 0, -3.2], halfHeight: 3.22 }
        : {
            yaw: 0,
            tilt: 0.21,
            target: [x * 0.25, y * 0.24, -2.45],
            halfHeight: 3.96,
            distance: 10,
          },
    );
  }
  let prev = 0;
  function loop(ms) {
    const dt = Math.min((ms - prev) / 1000, 0.05);
    prev = ms;
    if (playing) {
      tick(dt);
      paint();
    }
    requestAnimationFrame(loop);
  }
  ready(false);
  requestAnimationFrame(loop);
}
flight();
