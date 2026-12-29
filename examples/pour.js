// Cloud Tea. A directed edge is one complete decant, never a partial pour.
const directions = [
  {
    id: "jade",
    title: "烟青茶室",
    note: "玻璃壶的液面对应实际水量，青瓷标签写出目标。",
  },
];
const brews = [
  { cap: [7, 4, 3], start: [7, 0, 0], goal: [3, 1, 3] },
  { cap: [9, 5, 4], start: [9, 0, 0], goal: [6, 3, 0] },
  { cap: [8, 5, 3], start: [8, 0, 0], goal: [4, 4, 0] },
  { cap: [12, 8, 5, 3], start: [12, 0, 0, 0], goal: [7, 4, 1, 0] },
];
function decant(cap, vol, from, to) {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= cap.length ||
    to >= cap.length
  )
    return null;
  const n = Math.min(vol[from], cap[to] - vol[to]);
  if (n <= 0) return null;
  const next = vol.slice();
  next[from] -= n;
  next[to] += n;
  return next;
}
// Hot service charges each transferred unit, with one uninsulated source.
const teaHeat = [
  { cold: 1, goal: [2, 2, 3] },
  { cold: 2, goal: [6, 3, 0] },
  { cold: 1, goal: [4, 4, 0] },
  { cold: 0, goal: [8, 0, 4, 0] },
];
function pourCost(v, next, cold = -1) {
  if (cold < 0) return 1;
  return v.reduce(
    (sum, n, j) => sum + Math.max(0, n - next[j]) * (cold === j ? 4 : 1),
    0,
  );
}
function shortestPour(cap, vol, goal, cold = -1) {
  if (
    cap.length !== vol.length ||
    cap.length !== goal.length ||
    cap.length > 5 ||
    cap.some(
      (c, j) =>
        !Number.isInteger(c) ||
        c < 1 ||
        c > 20 ||
        [vol[j], goal[j]].some((q) => !Number.isInteger(q) || q < 0 || q > c),
    )
  )
    throw RangeError("Invalid jar");
  if (vol.reduce((s, n) => s + n, 0) !== goal.reduce((s, n) => s + n, 0))
    return null;
  const distance = new Map([[vol.join(), 0]]),
    queue = [vol],
    seen = new Map([[vol.join(), null]]);
  while (queue.length) {
    if (cold >= 0)
      queue.sort((a, b) => distance.get(a.join()) - distance.get(b.join()));
    const v = queue.shift(),
      key = v.join();
    if (key === goal.join()) {
      const path = [];
      for (let node = seen.get(key); node; node = seen.get(node[0]))
        path.push([node[1], node[2]]);
      Object.defineProperty(path, "cost", { value: distance.get(key) });
      return path.reverse();
    }
    for (let a = 0; a < cap.length; a++)
      for (let b = 0; b < cap.length; b++) {
        const next = decant(cap, v, a, b);
        if (!next) continue;
        const d = distance.get(key) + pourCost(v, next, cold);
        if ((distance.get(next.join()) ?? Infinity) <= d) continue;
        distance.set(next.join(), d);
        seen.set(next.join(), [key, a, b]);
        queue.push(next);
      }
  }
  return null;
}
// Rectangular cross section: integrate the clipped surface across the inner width.
function teaSlope(fill, W, H, pitch) {
  const m = Math.tan(pitch),
    d = (Math.abs(m) * W) / 2;
  const wet = (y) => Math.max(0, y) ** 2 - Math.max(0, y - H) ** 2;
  let lo = -d,
    hi = H + d;
  for (let i = 0; i < 22; i++) {
    const z = (lo + hi) / 2,
      air = d < 1e-6 ? z : (wet(z + d) - wet(z - d)) / (4 * d);
    if (air > H * (1 - fill)) hi = z;
    else lo = z;
  }
  return [lo + d * Math.sign(m), lo - d * Math.sign(m)];
}
function pourPoses() {
  const drink = poseKit(
    [
      { id: 1, ticks: 5 },
      { id: 2, ticks: 17 },
      { id: 1, ticks: 7 },
    ],
    { loop: false },
  );
  const celebrate = poseKit(
    [
      { id: 3, ticks: 9 },
      { id: 4, ticks: 14 },
      { id: 5, ticks: 20 },
      { id: 4, ticks: 12 },
      { id: 0, ticks: 20 },
    ],
    { loop: false },
  );
  const observe = poseKit([
    { id: 0, ticks: 89 },
    { id: 1, ticks: 22 },
  ]);
  // Anchor to the toes, including the asymmetric right wing in the final row.
  const frames = [
    [80, 23, 362, 463, 255, 469],
    [549, 87, 413, 403, 774, 469],
    [1071, 133, 411, 356, 1298, 469],
    [129, 550, 309, 451, 243, 978],
    [536, 497, 396, 504, 713, 978],
    [957, 568, 572, 437, 1244, 978],
  ];
  return (mode, age, reduced) => {
    const pose =
      mode === "pour"
        ? reduced
          ? 2
          : drink.sample(age).frame.id
        : ["end", "served"].includes(mode)
          ? reduced
            ? 5
            : celebrate.sample(age).frame.id
          : ["lost", "empty", "full"].includes(mode)
            ? 3
            : mode === "place"
              ? 1
              : observe.sample(reduced ? 0 : age).frame.id;
    const [x, y, w, h, ax, ay] = frames[pose];
    return { pose, box: [x, y, w, h], pivot: [(ax - x) / w, (ay - y) / h] };
  };
}
function createGame({ ctx: c, input, cue, rect, dot, motion }) {
  const plate = backdropKit("pour"),
    crane = backdropKit("pour-cast"),
    cranePose = pourPoses();
  let servedAt = 0;
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  let W = 1100,
    H = 700,
    p = false,
    stage,
    mode,
    vol,
    level,
    par,
    budget,
    history,
    selected,
    stars,
    hintPath,
    used,
    elapsed,
    cold = -1,
    time = 0,
    transfer,
    buttons = [];
  const jade = "#124c50",
    ink = "#113c49",
    paper = "#fff5dc",
    sun = "#ffc573",
    accent = "#c8543d",
    mint = "#bcf5cb";
  const names = [
    ["新茶", "First flush"],
    ["溪涧", "Creek"],
    ["对饮", "Tea for two"],
    ["晚宴", "Banquet"],
  ];
  const spent = () =>
    history.reduce(
      (n, v, i) => n + pourCost(v, history[i + 1] ?? vol, cold),
      0,
    );
  function start(i, hot = false) {
    stage = i;
    cold = hot ? teaHeat[i].cold : -1;
    level = hot ? { ...brews[i], goal: teaHeat[i].goal } : brews[i];
    vol = level.start.slice();
    par = shortestPour(level.cap, vol, level.goal, cold).cost;
    budget = par + 2;
    mode = "pick";
    selected = null;
    history = [];
    hintPath = null;
    used = false;
    transfer = null;
    elapsed = 0;
  }
  function reset() {
    stars = 0;
    start(0);
  }
  reset();
  function layout(w, h) {
    p = w / h < 1.16;
    W = p ? 480 : 1100;
    H = p ? 850 : 700;
    return { width: W, height: H };
  }
  function action(kind, key) {
    if (kind === "down")
      key = buttons.find(
        (b) =>
          input.x >= b.x &&
          input.y >= b.y &&
          input.x <= b.x + b.w &&
          input.y <= b.y + b.h,
      )?.key;
    else if (kind !== "key") return;
    if (!key) return;
    if (key === "KeyL") {
      zh = !zh;
      return;
    }
    if (mode === "pour") return;
    if (mode === "served" || mode === "end") {
      if (key === "Space" || key === "Enter") {
        if (mode === "end") reset();
        else start(stage + 1);
      }
      return;
    }
    if (
      key === "KeyC" ||
      (mode === "lost" && (key === "Space" || key === "Enter"))
    ) {
      start(stage, cold >= 0);
      return;
    }
    if (key === "KeyT") {
      start(stage, cold < 0);
      return;
    }
    if (key === "Backspace" || key === "KeyU") {
      if (history.length) vol = history.pop();
      selected = null;
      hintPath = null;
      mode = "pick";
      return;
    }
    if (mode === "lost") return;
    if (key === "KeyH") {
      used = true;
      hintPath = shortestPour(level.cap, vol, level.goal, cold);
      mode = "hint";
      selected = null;
      return;
    }
    const j = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(key);
    if (j < 0 || j >= vol.length) return;
    hintPath = null;
    if (selected === j) {
      selected = null;
      mode = "pick";
      return;
    }
    if (selected === null) {
      if (!vol[j]) {
        mode = "empty";
        return;
      }
      selected = j;
      mode = "place";
      cue(310, 455, 45);
      return;
    }
    const next = decant(level.cap, vol, selected, j);
    if (!next) {
      mode = "full";
      cue(180, 73, 72, "miss");
      return;
    }
    history.push(vol);
    transfer = {
      a: selected,
      b: j,
      old: vol,
      delta: vol[selected] - next[selected],
    };
    vol = next;
    selected = null;
    mode = "pour";
    elapsed = 0;
    cue(690, 230, 225);
  }
  function tick(dt) {
    time += dt;
    if (mode !== "pour") return;
    elapsed += dt;
    if (elapsed < 0.47) return;
    if (vol.join() === level.goal.join() && spent() <= budget) {
      mode = stage === 3 ? "end" : "served";
      servedAt = time;
      stars += 1 + (spent() === par ? 1 : 0) + (!used ? 1 : 0);
      cue(423, 725, 175, "success");
    } else if (spent() >= budget) {
      mode = "lost";
      cue(160, 65, 210, "miss");
    } else mode = "pick";
  }
  function txt(s, x, y, z, col = ink, max = W, face = "system-ui") {
    c.fillStyle = col;
    c.font = "700 " + z + "px " + face;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(s, x, y, max);
  }
  function line(x, y, u, v, col, n = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = col;
    c.lineWidth = n;
    c.stroke();
  }
  function grad(y, y2, ...colors) {
    let g = c.createLinearGradient(0, y, 0, y2);
    colors.forEach((v, j) => g.addColorStop(j / (colors.length - 1), v));
    return g;
  }
  function ellipse(x, y, w, h, col, a = 0) {
    c.beginPath();
    c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function button(key, x, y, w, h, title, fill = jade, col = paper) {
    buttons.push({ key, x, y, w, h });
    rect(x, y + 4, w, h, "#813d2858", 10);
    rect(x, y, w, h, fill, 10);
    txt(title, x + w * 0.5, y + h * 0.5, p ? 16 : 18, col, w - 12);
  }
  const rnd = (k) => {
    const x = Math.sin(k * 724.3) * 87918;
    return x - Math.floor(x);
  };
  function vista(y, t) {
    plate.paint(c, 0, p ? 90 : 70, W, y - (p ? 90 : 70), 0.46, 0.4);
    for (let k = 0; k < 16; k++)
      ellipse(
        (k * 89 + t * 17) % W,
        70 + ((k * 37 + t * 11) % (y - 83)),
        6,
        2,
        "#fff4c1",
        t + k,
      );
  }
  function draw() {
    const t = motion ? 0 : time,
      base = p ? 454 : 398,
      n = vol.length,
      gap = (W - 32) / n,
      x = (j) => 16 + (j + 0.5) * gap,
      cap = level.cap;
    const done = ["end", "served"].includes(mode),
      active = mode === "pour",
      frac = active ? Math.min(1, elapsed / 0.47) : 1;
    buttons = [];
    rect(0, 0, W, H, paper);
    vista(base, t);
    rect(
      0,
      base - 60,
      W,
      115,
      grad(base - 60, base + 55, "#86492f", "#a35e40", "#5d2a22"),
    );
    for (let i = 0; i < 36; i++)
      line(
        rnd(i) * W,
        base - 60 + i * 3.2,
        rnd(i) * W + W * 0.22,
        base - 60 + i * 3.2,
        "#742f192e",
        1.5,
      );
    rect(0, base + 42, W, 13, "#593327");
    const bird = cranePose(
      mode,
      active ? elapsed : done ? time - servedAt : t,
      motion,
    );
    const perchX = p ? W - 141 : 16 + (n - 1) * gap,
      perchY = base - (p ? 179 : 39);
    if (p) {
      rect(perchX - 4, perchY, 8, 180, "#784331");
      rect(perchX - 23, perchY - 2, 46, 6, "#4e291d", 2);
    } else ellipse(perchX, perchY + 1, 26, 5, "#401c1f56");
    crane.part(
      c,
      bird.box,
      [perchX, perchY],
      bird.box[2] * (p ? 0.226 : 0.36),
      { pivot: bird.pivot },
    );
    rect(0, 0, W, p ? 93 : 72, ink);
    txt(
      T("云雾茶坊", "CLOUD TEA"),
      p ? 85 : 135,
      p ? 30 : 36,
      p ? 22 : 28,
      paper,
      220,
      "Georgia",
    );
    txt(
      stage + 1 + " / 4   " + names[stage][zh ? 0 : 1],
      p ? 88 : 358,
      p ? 64 : 36,
      p ? 16 : 20,
      mint,
      158,
    );
    txt("★ " + stars + " / 12", W - 150, p ? 43 : 36, 19, sun);
    button("KeyL", W - 74, p ? 22 : 13, 58, 43, T("EN", "中文"), paper, jade);
    button(
      "KeyT",
      p ? 165 : 575,
      p ? 21 : 14,
      p ? 106 : 191,
      44,
      cold < 0 ? T("热茶 +", "Hot tea +") : T("热茶 ✓", "Hot tea ✓"),
      cold < 0 ? jade : sun,
      cold < 0 ? paper : ink,
    );
    const title =
      cold >= 0
        ? T("余热 ", "Heat ") +
          (budget - spent()) +
          T(" · 最低 ", " · Min ") +
          par
        : T(
            "剩余 " +
              (budget - history.length) +
              " 步   ·   最短 " +
              par +
              " 步",
            "Moves left " + (budget - history.length) + "   ·   Optimal " + par,
          );
    rect(W / 2 - 146, p ? 104 : 87, 292, 43, "#fff5dcdd", 18);
    txt(title, W / 2, p ? 126 : 108, p ? 17 : 20);
    const positions = Array.from({ length: n }, (_, i) => i);
    const animated = active && !motion;
    if (animated) positions.push(...positions.splice(transfer.a, 1));
    const progress = animated
      ? Math.max(0, Math.min(1, (frac - 0.22) / 0.55))
      : frac;
    for (const j of positions) {
      const X = x(j),
        J = p ? gap * 0.66 : Math.min(164, gap * 0.59),
        height = 96 + cap[j] * (p ? 11 : 9);
      const target = level.goal[j];
      const focus = selected === j || (active && transfer.a === j),
        raise = focus ? (active ? 18 * Math.sin(frac * Math.PI) : 10) : 0;
      const floor = base - raise,
        top = floor - height;
      const q = active
        ? transfer.old[j] * (1 - progress) + vol[j] * progress
        : vol[j];
      const color = focus ? sun : vol[j] === target ? mint : paper;
      const side = J / 2;
      const moving = animated && transfer.a === j;
      ellipse(X, base + 4, side + 13, 12, "#6731257a");
      ellipse(X, base + 5, side + 10, 9, "#63372a");
      ellipse(X, base + 3, side + 9, 9, "#e6b172");
      ellipse(X, base + 3, side + 6, 8, jade);
      if (q > 0 && !moving) {
        for (let d = -1; d < 2; d++)
          for (let i = 0; i < 15; i++) {
            const f = (i / 15 + t * 0.44 + d * 0.11 + 1) % 1;
            ellipse(
              X + d * side * 0.42 + Math.sin(6 * f + 2 * t + d) * 6,
              top - 6 - 59 * f,
              3 + f * 5,
              6,
              "#fffade42",
            );
          }
      }
      const direction = moving ? Math.sign(transfer.b - j) : 1;
      const lift = moving ? Math.min(1, frac / 0.22, (1 - frac) / 0.23) : 0;
      const u = lift * lift * (3 - 2 * lift);
      const proportion = q / cap[j];
      const slope =
        proportion > 0.5
          ? 2 * (1 - proportion)
          : 0.5 / Math.max(0.015, proportion);
      const pitch =
        u * direction * Math.atan((slope * (height - 16)) / (J - 10));
      c.save();
      if (moving) {
        const tx = x(transfer.b),
          ty = base - (96 + cap[transfer.b] * (p ? 11 : 9));
        const lip = X + side * direction;
        const landing = tx - direction * J * 0.16;
        const dest = Math.max(p ? 189 : 168, ty - 66);
        const px = lip + (landing - lip) * u,
          py = top + (dest - top) * u - 9 * Math.sin(Math.PI * u);
        if (progress > 0 && progress < 1) {
          c.save();
          c.beginPath();
          c.moveTo(px - 1, py);
          c.quadraticCurveTo(tx + direction * 5, py + 16, tx, ty + 6);
          c.lineWidth = 7;
          c.strokeStyle = "#a65d22";
          c.stroke();
          c.lineWidth = 4;
          c.strokeStyle = "#ffd666";
          c.stroke();
          for (let k = 0; k < 7; k++) {
            const f = (frac * 6 + 0.13 * k) % 1;
            ellipse(
              tx + Math.sin(k * 3) * f * 17,
              ty - 11 * Math.sin(Math.PI * f),
              2,
              3,
              "#ffe697",
            );
          }
          c.restore();
        }
        c.translate(px, py);
        c.rotate(pitch);
        const scale = 1 - 0.33 * u;
        c.scale(scale, scale);
        c.translate(-lip, -top);
      }
      const hand = -direction * side * 0.97;
      c.beginPath();
      c.ellipse(
        X + hand,
        floor - height * 0.57,
        p ? 11 : 23,
        height * 0.21,
        0,
        0,
        Math.PI * 2,
      );
      c.lineWidth = 7;
      c.strokeStyle = "#144347";
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = "#dab57e";
      c.stroke();
      rect(X - side - 3, top - 2, J + 6, height + 6, color, 15);
      rect(
        X - side,
        top,
        J,
        height,
        grad(top, floor, "#648e83", "#276565", "#0d494c", "#40796c"),
        12,
      );
      for (const k of [-1, 1]) {
        const x = X + k * side * 0.62;
        line(x, top + 11, x, floor - 8, "#e7eed532", 4);
      }
      const water = ((height - 16) * q) / cap[j];
      if (water > 0 && moving) {
        const [a, b] = teaSlope(proportion, J - 10, height - 16, pitch),
          x1 = X - side + 5,
          x2 = X + side - 5;
        c.save();
        c.beginPath();
        c.rect(x1, top + 9, J - 10, height - 16);
        c.clip();
        c.beginPath();
        c.moveTo(x1, top + 9 + a);
        c.lineTo(x2, top + 9 + b);
        c.lineTo(x2, floor - 7);
        c.lineTo(x1, floor - 7);
        c.closePath();
        c.fillStyle = grad(top, floor, "#ffe07f", "#e69934", "#8d4118");
        c.fill();
        line(x1, top + 9 + a, x2, top + 9 + b, "#fff1ae", 4);
        c.restore();
      } else if (water > 0) {
        rect(
          X - side + 5,
          floor - 7 - water,
          J - 10,
          water,
          grad(top, floor, "#fff092", "#f1ad43", "#9c4618"),
          6,
        );
        ellipse(X, floor - 7 - water + 4, side - 5, 4, "#fff0a9");
        for (let k = 0; k < 6; k++) {
          dot(
            X + (rnd(k + 1) - 0.5) * J * 0.66,
            floor - 9 - water * (0.5 + 0.38 * Math.sin(t + k)),
            1.9,
            "#ffe59998",
          );
        }
      }
      for (let u = 1; u < cap[j]; u++)
        line(
          X + side - 12,
          floor - 7 - (u * (height - 16)) / cap[j],
          X + side - 3,
          floor - 7 - (u * (height - 16)) / cap[j],
          "#fff6cf9c",
          1,
        );
      for (let d of [-1, 1]) {
        const X0 = X + side * d * 0.55;
        line(X0, floor - 9, X0 + d * side * 0.14, floor - 37, "#002f3f96", 2);
        for (let j = 0; j < 5; j++) {
          const f = j / 5;
          ellipse(
            X0 + d * side * f * 0.16,
            floor - 9 - 22 * f,
            6,
            2,
            "#f2d99aaa",
            d * (j % 2 ? 0.45 : -0.46),
          );
        }
      }
      rect(X - side + 7, top + 13, 4, height - 27, "#e5fff154", 2);
      ellipse(X, top, side + 2, 7, color);
      ellipse(X, top + 1, side - 4, 4, ink);
      for (let u = 0; u < 2; u++) {
        const y = u ? floor - 12 : top + 9;
        line(X - side + 5, y, X + side - 5, y, "#ffd38d", 2);
        for (let k = -3; k <= 3; k++)
          ellipse(
            X + k * side * 0.22,
            y + (u ? -4 : 4),
            3.5,
            1.7,
            "#fff1bfbc",
            k * 0.45 + t * 0.18,
          );
      }
      if (j === cold) {
        ellipse(X, top - 19, 23, 12, accent);
        txt("×4", X, top - 19, 16, paper);
      }
      rect(X - side + 4, floor - height * 0.5 - 17, J - 8, 34, "#ffefd3ef", 6);
      txt(
        (active ? Math.round(q) : q) + " / " + cap[j],
        X,
        floor - height * 0.5,
        p ? 17 : 24,
        jade,
        J - 11,
      );
      c.restore();
      txt(String.fromCharCode(65 + j), X, base + 24, 20, paper);
      const mark = vol[j] === target ? "✓ " : "";
      rect(
        X - gap * 0.44,
        base + 69,
        gap * 0.88,
        44,
        vol[j] === target ? jade : "#e9cfac",
        9,
      );
      txt(
        mark + T("目标 ", "Goal ") + target,
        X,
        base + 91,
        p ? 16 : 19,
        vol[j] === target ? paper : ink,
        gap * 0.82,
      );
      buttons.push({
        x: X - gap * 0.5,
        y: base - 248,
        w: gap,
        h: 366,
        key: "Digit" + (j + 1),
      });
    }
    if (motion && active) {
      const a = x(transfer.a),
        b = x(transfer.b);
      line(a, base + 28, b, base + 28, sun, 3);
    }
    const Y = base + (p ? 170 : 152);
    let hint = T(
      "先点出水壶，再点接水壶。",
      "Pick a source, then a destination.",
    );
    if (mode === "place")
      hint = T(
        "从 " + String.fromCharCode(65 + selected) + " 倒入哪只壶？",
        "Pour from " + String.fromCharCode(65 + selected) + " into which jar?",
      );
    if (mode === "empty") hint = T("这只壶已空。", "That jar is empty.");
    if (mode === "full")
      hint = T("目标壶已满，改选另一只。", "That jar is full. Pick another.");
    if (mode === "pour")
      hint = T(
        "转移 " + transfer.delta + " 份茶汤",
        "Moving " + transfer.delta + " units",
      );
    if (mode === "hint") {
      if (!hintPath) hint = T("此路不通，请撤销。", "No route. Undo a move.");
      else
        hint =
          T(
            "从这里最少 " +
              hintPath.cost +
              (cold < 0 ? " 步  ·  " : " 热  ·  "),
            "Remaining minimum " + hintPath.cost + "  ·  ",
          ) + hintPath[0].map((v) => String.fromCharCode(65 + v)).join(" → ");
    }
    if (mode === "lost")
      hint =
        cold >= 0
          ? T("余热耗尽，请撤销。", "Heat spent. Undo a pour.")
          : T("步数用尽，可撤销或重来。", "Out of moves. Undo or retry.");
    if (done)
      hint = T(
        (mode === "end" ? "茶席齐备" : "茶汤已分好") +
          " · 用了 " +
          history.length +
          " 步",
        (mode === "end" ? "All served" : "Tea served") +
          " · " +
          history.length +
          " moves",
      );
    txt(hint, W / 2, Y, p ? 20 : 22, mode === "lost" ? accent : ink, W - 36);
    txt(
      cold >= 0
        ? T(
            "每倒一份耗 1 热，红标壶倒出耗 4 热。",
            "Each unit costs 1 heat, or 4 from the red jar.",
          )
        : done
          ? T(
              "最短解与不用提示各加一星。",
              "Bonus stars for shortest route and no hint.",
            )
          : T(
              "每次必须倒到源壶空或目标壶满。",
              "Each transfer ends when the source empties or the destination fills.",
            ),
      W / 2,
      Y + 34,
      p ? 16 : 18,
      jade,
      W - 26,
    );
    const cy = p ? 724 : 620;
    if (done)
      button(
        "Space",
        18,
        cy,
        W - 36,
        56,
        mode === "end"
          ? T("重新开席", "Play again")
          : T("下一道 →", "Next tea →"),
        jade,
      );
    else {
      const unit = (W - 52) / 3;
      button("KeyU", 16, cy, unit, 56, T("撤销", "Undo"));
      button("KeyH", 26 + unit, cy, unit, 56, T("提示", "Hint"), sun, ink);
      button("KeyC", 36 + unit * 2, cy, unit, 56, T("重来", "Retry"));
    }
    if (p)
      txt(
        T("壶中数字 = 现有量 / 容量", "Jar display = current / capacity"),
        W / 2,
        814,
        16,
        jade,
      );
  }
  return {
    ready: Promise.all([plate.ready, crane.ready]),
    width: W,
    height: H,
    title: T("云雾茶坊", "Cloud Tea"),
    lang: zh ? "zh-CN" : "en",
    hint: T("数字键选壶，U 撤销，H 提示", "1–4 select jars, U undo, H hint"),
    background: ink,
    layout,
    tick,
    action,
    reset,
    draw,
    status: () =>
      [
        stage + 1,
        mode,
        vol.join("-"),
        history.length,
        stars,
        (zh ? "zh" : "en") + (cold >= 0 ? " heat" + spent() : ""),
      ].join(" "),
  };
}
