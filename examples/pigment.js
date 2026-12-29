// A wet brush always has a direction. Keep a model independent of device resolution.
const directions = [
  { id: "weather", title: "风过原野", note: "笔触、云层和潮汐" },
];
function strokeMap(i, blending = false) {
  const paths = [
    [
      [0.09, 0.58],
      [0.3, 0.47],
      [0.5, 0.53],
      [0.71, 0.42],
      [0.91, 0.49],
    ],
    [
      [0.09, 0.31],
      [0.26, 0.39],
      [0.41, 0.61],
      [0.54, 0.64],
      [0.67, 0.48],
      [0.77, 0.3],
      [0.91, 0.35],
    ],
    [
      [0.1, 0.63],
      [0.22, 0.41],
      [0.4, 0.29],
      [0.58, 0.35],
      [0.65, 0.53],
      [0.54, 0.67],
      [0.35, 0.64],
      [0.33, 0.5],
      [0.46, 0.45],
    ],
  ];
  const stops = paths[i],
    total = stops.length;
  const s = {
    next: 0,
    spent: 0,
    phase: "seek",
    last: null,
    tiles: [],
    limit: [1.29, 1.52, 1.86][i],
  };
  // A pair of pigment wells straddles each leg. Either detour is within reach.
  function wells(k) {
    if (!blending || k <= 0 || k >= total) return [];
    const [x, y] = stops[k - 1],
      [a, b] = stops[k],
      d = Math.hypot(a - x, b - y);
    return [-1, 1].map((side, n) => [
      (a + x) / 2 - (side * (b - y) * 0.052) / d,
      (y + b) / 2 + (side * (a - x) * 0.052) / d,
      (n + k + i) % 2,
    ]);
  }
  if (blending) s.limit += 0.35;
  s.tone = -1;
  const target = (k) => (k + Math.floor(k / 2) + i) % 2;
  function add(x, y) {
    if (!["seek", "paint"].includes(s.phase)) return;
    const [a, b] = stops[s.next],
      dist = Math.hypot(x - a, y - b);
    if (!s.next && dist > 0.068) return;
    if (s.last) {
      const d = Math.hypot(x - s.last[0], y - s.last[1]);
      if (d < 0.002) return;
      s.spent += d;
      if (s.spent > s.limit) {
        s.phase = "dry";
        return;
      }
    }
    s.last = [x, y];
    s.tiles.push([x, y, s.next]);
    s.phase = "paint";
    if (blending && s.next) {
      for (const [wx, wy, dye] of wells(s.next)) {
        if (Math.hypot(x - wx, y - wy) < 0.037) s.tone = dye;
      }
      if (s.tone !== target(s.next)) return;
    }
    if (dist < 0.058) {
      s.tone = -1;
      s.next++;
      if (s.next === total) s.phase = "print";
    }
  }
  function release() {
    if (s.phase === "paint") s.phase = "lifted";
  }
  return { s, stops, add, release, wells, target };
}
function swallowCues() {
  const wing = poseKit([
    { id: 0, ticks: 5 },
    { id: 1, ticks: 4 },
    { id: 2, ticks: 7 },
    { id: 3, ticks: 4 },
    { id: 4, ticks: 5 },
    { id: 5, ticks: 4 },
    { id: 2, ticks: 5 },
    { id: 1, ticks: 4 },
  ]);
  const takeoff = tweenKit([
    [0, 0, 0],
    [0.12, 1, -4],
    [0.29, 5, 13],
    [0.65, 0, 0],
  ]);
  const leave = tweenKit([
    [0, 0, 0],
    [0.18, 6, 16],
    [0.61, 86, 78],
    [1.1, 240, 131],
  ]);
  return (phase, time, age, reduced) => {
    if (reduced) return { id: 2, dx: 0, lift: 0 };
    const down = phase === "lifted" || phase === "dry";
    const [dx, lift] =
      phase === "print" ? leave.sample(age) : takeoff.sample(age);
    const tempo = phase === "seek" ? 0.72 : 1.35;
    return { id: down ? 2 : wing.sample(time * tempo).frame.id, dx, lift };
  };
}
function createGame({ ctx: c, input, rect, dot, text, cue, motion }) {
  const { PI, sin, cos } = Math;
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b),
    navy = "#141e33",
    cream = "#fff1c5";
  const books = [
    [
      "#16365b",
      "#56859c",
      "#f6a86a",
      "#ffd686",
      "#305e65",
      "#214457",
      "#16333c",
      "#f1c65b",
      "#fcf1d5",
    ],
    [
      "#202555",
      "#934d70",
      "#df7a5b",
      "#ffcd87",
      "#973f47",
      "#572c45",
      "#352043",
      "#f8b040",
      "#ffe099",
    ],
    [
      "#0a193d",
      "#143868",
      "#218489",
      "#74b79a",
      "#1c6e82",
      "#193055",
      "#101e3c",
      "#4db9ab",
      "#ffdb76",
    ],
  ];
  let w = 960,
    h = 600,
    k,
    t = 0,
    map,
    picture,
    held = false,
    quiet = false,
    hover = [0, 0];
  const names = [
    ["山野来信", "Golden range"],
    ["日暮风谷", "Crimson valley"],
    ["星涡", "Whorl of stars"],
  ];
  let mixing = false;
  const swallow = backdropKit("pigment-cast"),
    flap = swallowCues();
  let touched = -2;
  const brush = ribbonKit(c);
  function change() {
    mixing = !mixing;
    page(k);
  }
  function page(n) {
    k = n;
    map = strokeMap(k, mixing);
    touched = -2;
    picture = null;
    held = false;
    quiet = false;
  }
  function reset() {
    mixing = false;
    page(0);
  }
  reset();
  const meadow = backdropKit("pigment");
  function drawArt() {
    const el = document.createElement("canvas");
    el.width = w * 2;
    el.height = h * 2;
    const b = el.getContext("2d");
    b.scale(2, 2);
    const pal = books[k];
    let seed = 9727 + k;
    function rnd() {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function mark(x, y, a, size, thick, color) {
      b.beginPath();
      b.ellipse(x, y, size, thick, a, 0, 2 * PI);
      b.fillStyle = color;
      b.fill();
    }
    let grad = b.createLinearGradient(0, 0, 0, h * 0.57);
    pal.slice(0, 4).forEach((v, j) => grad.addColorStop(j / 3, v));
    b.fillStyle = grad;
    b.fillRect(0, 0, w, h);
    const X = w * (k === 1 ? 0.28 : 0.71),
      Y = h * 0.28,
      scale = Math.min(w, h) / 560;
    function angle(x, y) {
      let d = Math.hypot(x - X, y - Y);
      return Math.atan2(x - X, Y - y) + 0.42 * sin(d / 54 + x * 0.008);
    }
    for (let j = 0; j < 15500; j++) {
      let x = rnd() * w,
        y = rnd() * h * 0.67,
        d = Math.hypot(x - X, y - Y);
      let a = angle(x, y),
        u = sin(d / (11 + 2 * k) + sin(x * 0.018) * 1.6 + cos(y * 0.04) * 1.7);
      b.globalAlpha = 0.06 + rnd() * 0.36;
      mark(
        x,
        y,
        a,
        scale * (4 + 17 * rnd()),
        scale * (0.5 + 1.7 * rnd()),
        pal[u > 0.51 ? 3 : u < -0.35 ? 0 : 1],
      );
    }
    b.globalAlpha = 1;
    let glow = b.createRadialGradient(X, Y, 3, X, Y, 128 * scale);
    glow.addColorStop(0, pal[8]);
    glow.addColorStop(1, pal[8] + "00");
    mark(X, Y, 0, 128 * scale, 128 * scale, glow);
    mark(X, Y, 0, 31 * scale, 31 * scale, pal[8]);
    for (let j = 0; j < 235; j++) {
      let a = rnd() * 2 * PI,
        d = scale * (37 + rnd() * 39);
      mark(X + d * cos(a), Y + d * sin(a), a + 1.57, 8 * rnd(), 1, pal[8]);
    }
    if (k === 2)
      for (let j = 0; j < 97; j++) {
        const x = rnd() * w,
          y = rnd() * h * 0.53;
        mark(x, y, 0, 2, 2, cream);
        mark(x, y, 0, 6, 0.5, cream);
        mark(x, y, 1.57, 6, 0.5, cream);
      }
    for (let layer = 0; layer < 4; layer++) {
      const col = pal[Math.min(6, 4 + layer)];
      for (let x = 0; x < w + 1; x += 2) {
        const y =
          h *
            (0.54 +
              layer * 0.073 +
              0.069 * sin(x * 0.01 + layer * 4 + k) +
              0.027 * cos(x * 0.028 + layer)) +
          rnd() * 8;
        b.fillStyle = col;
        b.fillRect(x, y, 3, h);
        b.globalAlpha = 0.5;
        mark(x, y + 0.5, 0, 7, 1.2, pal[3]);
        b.globalAlpha = 1;
        if (layer > 0 && rnd() < 0.34) {
          let top = y - 10 - rnd() * 35;
          for (let q = 0; q < 16; q++)
            mark(x + sin(q) * 2, top + q * 2, 1.25, 8, q * 0.35, col);
        }
      }
    }
    for (let j = 0; j < 7800; j++) {
      const x = rnd() * w,
        y = (0.74 + rnd() * 0.26) * h;
      const f = (y / h - 0.74) * 3.8;
      b.globalAlpha = 0.18 + 0.73 * rnd();
      mark(
        x,
        y,
        1 + 1.4 * f + sin(x * 0.028) * 0.64,
        4 + 7 * f,
        1 + rnd() * 2,
        pal[rnd() > 0.78 ? 7 : 4 + Math.floor(rnd() * 3)],
      );
    }
    b.globalAlpha = 1;
    picture = el;
  }
  function action(type, key) {
    if (type === "key" && key === "KeyB" && !held) {
      change();
      return;
    }
    if (type === "key" && key === "KeyL") {
      zh = !zh;
      return;
    }
    if (type === "key" && (key === "Enter" || key === "Space")) {
      if (map.s.phase === "print") page((k + 1) % 3);
      else page(k);
      return;
    }
    let x = input.x / w,
      y = input.y / h;
    if (type === "down") {
      if (input.x > w - 180 && input.x < w - 78 && input.y < 78) {
        change();
        return;
      }
      if (x > 0.82 && y < 0.12) {
        zh = !zh;
        return;
      }
      if (y > 0.84) {
        if (x < 0.27) page(k);
        else if (map.s.phase === "print") page((k + 1) % 3);
        else if (["dry", "lifted"].includes(map.s.phase)) page(k);
        return;
      }
      if (map.s.phase === "print") {
        quiet = !quiet;
        return;
      }
      held = true;
    }
    if (type === "up" || type === "cancel") {
      held = false;
      map.release();
      return;
    }
    if (held && ["down", "drag"].includes(type)) {
      const before = map.s.next;
      map.add(x, y);
      if (before !== map.s.next) {
        touched = t;
        cue(353 + map.s.next * 21, 520, 56);
      }
    }
  }
  function trace() {
    const tiles = map.s.tiles;
    const ribbon = brush.sample(
      tiles.map(([x, y]) => [x * w, y * h]),
      3,
      600,
    );
    const width = (u) =>
      (14 + 4 * sin(26 * u)) * Math.pow(Math.max(0, sin(PI * u)), 0.3);
    brush.paint(ribbon, books[k][7], width);
    for (let i = -4; i <= 4; i++)
      brush.paint(
        ribbon,
        i % 2 ? "#ffffcd9a" : "#c550233d",
        (u) => width(u) * 0.046,
        (u) => width(u) * i * 0.13,
      );
    for (let i = 1; i < tiles.length; i += 3) {
      let [x, y, n] = tiles[i],
        last = tiles[i - 1];
      const a = Math.atan2((y - last[1]) * h, (x - last[0]) * w);
      const r = 6 + 3 * sin(i * 0.34);
      c.fillStyle = books[k][n % 2 ? 8 : 7];
      c.beginPath();
      c.ellipse(x * w, y * h, 10, r, a, 0, 2 * PI);
      c.fill();
      for (let j = -2; j <= 2; j++) {
        let f = j * 4 + sin(i * 7 + j) * 1.4;
        c.fillStyle = j % 2 ? "#fffadbb8" : books[k][7] + "aa";
        c.beginPath();
        c.ellipse(
          x * w + sin(a) * f,
          y * h - cos(a) * f,
          6,
          0.68,
          a,
          0,
          2 * PI,
        );
        c.fill();
      }
    }
  }
  function draw() {
    if (!picture) drawArt();
    c.drawImage(picture, 0, 0, w, h);
    c.save();
    c.globalCompositeOperation = k === 0 ? "source-over" : "soft-light";
    c.globalAlpha = k === 0 ? 0.94 : 0.6;
    meadow.paint(c, 0, 0, w, h, 0.56, 0.47);
    c.restore();
    // Moving seed heads are rooted to the foreground, never to the paper texture.
    for (let i = 0; i < 46; i++) {
      const x = (37 + i * 153.715) % w,
        y = h - 74;
      const height = 59 + ((i * 93.7) % 89),
        sway = 24 * sin(t * 1.76 + x * 0.017) + height * 0.28;
      const stem = brush.sample(
        [
          [x, y],
          [x + sway * 0.22, y - height * 0.55],
          [x + sway, y - height],
        ],
        6,
      );
      const col = books[k][i % 3 ? 7 : 5];
      brush.paint(stem, col, (u) => 1.1 + 1.7 * (1 - u));
      for (let j = 0; j < 7; j++) {
        const a = stem[Math.floor((0.7 + 0.04 * j) * (stem.length - 1))];
        c.beginPath();
        c.ellipse(
          a.x + (j % 2 ? 2 : -2),
          a.y,
          5.7,
          1.8,
          -1.22 + (j % 2 ? 0.6 : -0.27),
          0,
          PI * 2,
        );
        c.fillStyle = col;
        c.fill();
      }
    }
    const { s, stops } = map;
    // Scattered directional marks move with the prevailing current.
    for (let j = 0; j < 36; j++) {
      let a = ((j * 97 + t * 22) % (w + 60)) - 30,
        b =
          h * (0.23 + (0.56 * ((j * 37) % 41)) / 41) +
          sin(0.019 * a + j + t) * 7;
      const strand = brush.sample(
        [
          [a - 22, b - 4],
          [a - 12, b - 2],
          [a, b],
          [a + 11, b - 3],
        ],
        5,
      );
      brush.paint(
        strand,
        j % 2 ? "#fff4b575" : "#6ca9d682",
        (u) => 2.8 * sin(PI * u),
      );
    }
    trace();
    if (s.phase !== "print" || (!motion && !quiet && t - touched < 1.1)) {
      const [px, py] = s.last || stops[0],
        last = s.tiles.at(-2);
      const travel = last
        ? Math.atan2((py - last[1]) * h, (px - last[0]) * w)
        : -0.14;
      const { id, dx, lift } = flap(s.phase, t, t - touched, motion);
      // Keep the breast on the guide path. Only the tip of the brush hits a node.
      const bw = w < 600 ? 77 : 103;
      const x = Math.min(w - bw * 0.46, Math.max(bw * 0.55, px * w + 11)) + dx;
      const y = Math.max(117, py * h - (w < 600 ? 63 : 76)) - lift;
      const flip = cos(travel) < 0 && s.phase !== "print";
      c.save();
      c.imageSmoothingQuality = "high";
      swallow.part(
        c,
        [(id % 3) * 512, Math.floor(id / 3) * 512, 512, 512],
        [x, y],
        bw,
        {
          pivot: [0.572, id < 3 ? 0.664 : 0.426],
          angle: motion ? 0 : 0.23 * sin(travel) * (flip ? -1 : 1),
          flip,
        },
      );
      c.restore();
    }
    if (s.phase === "print" && quiet) return;
    const narrow = w < 600;
    const font = (n) => "700 " + n + "px system-ui";
    const label = (v, x, y, n = 17, col = cream, align = "center") =>
      text(v, x, y, font(n), col, align);
    const full = s.phase === "print";
    if (!full)
      stops.forEach(([x, y], j) => {
        if (j < s.next) return;
        let focus = j === s.next;
        c.beginPath();
        c.arc(x * w, y * h, focus ? 21 + sin(t * 4) * 2 : 15, 0, PI * 2);
        c.strokeStyle = focus ? cream : "#ffffff96";
        c.lineWidth = focus ? 4 : 1.5;
        c.stroke();
        dot(x * w, y * h, 14, focus ? cream : navy);
        label(j + 1, x * w, y * h, 16, focus ? navy : cream);
      });
    rect(15, 16, narrow ? 252 : 342, 50, navy, 5);
    label(
      "0" + (k + 1) + " / 03   " + T(...names[k]),
      30,
      41,
      18,
      cream,
      "left",
    );
    const hues = ["#ffe669", "#83eaff"];
    if (mixing && !full)
      for (const [x, y, dye] of map.wells(s.next)) {
        dot(x * w, y * h, 13, navy);
        dot(x * w, y * h, 9, hues[dye]);
        if (s.tone === dye) dot(x * w, y * h, 4, navy);
      }
    rect(w - 178, 16, 96, 50, mixing ? "#704535" : navy, 6);
    label(mixing ? T("调色 ✓", "Mix ✓") : T("调色", "Mix"), w - 130, 41, 16);
    rect(w - 73, 16, 58, 50, navy, 5);
    label(T("EN", "中文"), w - 44, 41, 16);
    rect(13, h - 103, w - 26, 90, navy, 10);
    rect(28, h - 91, w - 56, 5, "#46536a", 2);
    rect(
      28,
      h - 91,
      (w - 56) * Math.max(0, 1 - s.spent / s.limit),
      5,
      books[k][7],
      2,
    );
    const tip = {
      seek: T("按住 1，依次划过亮点", "Hold 1 and trace the numbered stars"),
      paint: T("不要松手，留意余墨", "Keep drawing. Watch the ink."),
      lifted: T("断笔了 · 点击下方重画", "Pen lifted. Tap below to retry."),
      dry: T("墨水用尽 · 重画", "Out of ink. Try a shorter line."),
      print: T("点画面隐藏界面，即可保存", "Tap art to hide controls and save"),
    };
    if (mixing) {
      const want = map.target(s.next);
      tip.seek = T(
        "从 1 出发，每段先沾指定颜色再到下一点",
        "Start at 1. Pick up the requested dye on each leg.",
      );
      tip.paint =
        s.tone === want
          ? T("已沾色 · 飞向下一点", "Dye ready. Fly to the next star.")
          : want
            ? T("先沾蓝，再到下一点", "Take blue before the next star.")
            : T("先沾黄，再到下一点", "Take gold before the next star.");
    }
    label(tip[s.phase], w / 2, h - 64, narrow ? 15 : 17);
    label(T("↺ 重画", "↺ Retry"), 68, h - 33, 16);
    label(
      full
        ? k === 2
          ? T("再画一遍", "Restart")
          : T("下一幅 →", "Next →")
        : T("余墨 ", "Ink ") +
            Math.max(0, Math.round(100 - (100 * s.spent) / s.limit)) +
            "%",
      w - 95,
      h - 33,
      17,
      books[k][7],
    );
  }
  return {
    title: T("风的留白", "Ink in the Wind"),
    hint: T("一笔连接星点", "Connect stars in one stroke"),
    lang: zh ? "zh-CN" : "en",
    width: w,
    height: h,
    dragStep: 4,
    background: navy,
    ready: Promise.all([meadow.ready, swallow.ready]),
    reset,
    action,
    draw,
    tick(dt) {
      if (!motion) t += dt;
    },
    layout(a, b) {
      const n = a / b < 1.14;
      w = n ? 460 : 960;
      h = n ? 768 : 600;
      picture = null;
      return { width: w, height: h };
    },
    status: () =>
      [
        map.s.phase,
        k + 1,
        map.s.next,
        quiet ? "hidden" : "visible",
        mixing ? "mix" : "free",
      ].join(" "),
  };
}
