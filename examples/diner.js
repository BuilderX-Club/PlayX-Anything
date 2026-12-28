// One dish can satisfy the front of several orders. The shortest shared serving sequence wins.
const directions = [
  {
    id: "mint",
    title: "Orbit Diner",
    note: "A chrome counter over the mint sea.",
  },
  {
    id: "nova",
    title: "Supernova",
    note: "Orange booths in the violet nebula.",
  },
];
const menus = [
  ["01", "20", "21"],
  ["102", "012", "210"],
  ["2012", "1201", "0120"],
  ["20210", "12020", "01202"],
];
function serve(orders, food) {
  return orders.map((s) => (s.startsWith(food) ? s.slice(1) : s));
}
function chef(orders, memo = new Map()) {
  const key = orders.join(":");
  if (!orders.some(Boolean)) return "";
  if (memo.has(key)) return memo.get(key);
  const options = [...new Set(orders.filter(Boolean).map((s) => s[0]))].map(
    (d) => d + chef(serve(orders, d), memo),
  );
  const best = options.sort((a, b) => a.length - b.length)[0];
  memo.set(key, best);
  return best;
}
function createGame({
  ctx: c,
  rect,
  dot,
  text,
  path,
  cue,
  input,
  motion,
  look,
}) {
  const ink = "#1e1739",
    white = "#fff2ce",
    palette = ["#fd684a", "#ffbf34", "#39d6bd"],
    nova = look === "nova";
  const m = toonStage(1200, 600, {
    outline: ink,
    background: "#654999",
    weight: 1.55,
  });
  const { solid: box, ball, bake } = m;
  let stage = 0,
    t = 0,
    age = 0,
    limit,
    orders,
    served = "",
    state,
    happy = [],
    feedback,
    compact = false,
    hint = "",
    cn = location.hash === "#zh";
  const tr = (en, zh) => (cn ? zh : en);
  const foodNames = () =>
    cn ? ["虾卷", "汉堡", "汽水"] : ["Roll", "Burger", "Fizz"];
  const tag = (s, x, y, size = 17, color = ink, align = "center") =>
    text(s, x, y, "900 " + size + "px system-ui", color, align);
  const panel = (x, y, w, h, col, r = 14) => {
    rect(x, y + 4, w, h, ink, r);
    rect(x, y, w, h, ink, r);
    rect(x + 3, y + 3, w - 6, h - 6, col, r - 2);
  };
  function dish(k, x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(r / 22, r / 22);
    if (k === "0") {
      rect(-21, -10, 42, 25, ink, 10);
      rect(-18, -8, 36, 20, white, 9);
      rect(-23, -15, 46, 14, ink, 7);
      rect(-20, -12, 40, 8, palette[0], 4);
      rect(-5, -13, 10, 25, ink, 2);
      path("M18 -6L28 -15V-1Z", palette[0], ink, 2);
    } else if (k === "1") {
      rect(-22, -16, 44, 33, ink, 15);
      rect(-18, -13, 36, 19, palette[1], 11);
      rect(-23, -2, 46, 6, ink, 2);
      rect(-19, 0, 38, 3, "#6baa34", 2);
      rect(-18, 8, 36, 6, "#ef9532", 4);
      for (const i of [-8, 1, 8]) dot(i, i === 1 ? -10 : -7, 1.7, white);
    } else {
      path("M0 -11L4 -21L14 -21", null, ink, 4);
      path("M-15 -10H15L11 17H-11Z", palette[2], ink, 3);
      rect(-19, -14, 38, 7, ink, 3);
      rect(-16, -12, 32, 3, white, 3);
      dot(0, 4, 5, white);
    }
    c.restore();
  }
  function reset() {
    orders = [...menus[stage]];
    limit = chef(orders).length + (stage < 2 ? 1 : 0);
    state = "serve";
    served = "";
    age = 5;
    happy = [];
    feedback = 0;
    hint = "";
  }
  reset();
  function feed(k) {
    if (state !== "serve") return;
    const next = serve(orders, k);
    happy = orders.map((s, i) => (s !== next[i] ? 1 : s ? -1 : 0));
    feedback = happy.filter((v) => v > 0).length;
    age = 0;
    hint = "";
    orders = next;
    served += k;
    cue(feedback ? 240 + 100 * feedback : 120, feedback ? 760 : 90, 130);
    if (!orders.some(Boolean)) state = "won";
    else if (served.length === limit) state = "lost";
  }
  function again() {
    if (state === "won") stage = (stage + 1) % menus.length;
    reset();
  }
  function action(type, key) {
    if (type !== "down" && type !== "key") return;
    const k = type === "key",
      x = input.x,
      y = input.y;
    if (key === "KeyL" || (!k && x > (compact ? 415 : 874) && y < 68)) {
      cn = !cn;
      return;
    }
    if (key === "KeyR" || (!k && y < 68 && x > (compact ? 337 : 781))) {
      reset();
      return;
    }
    if (state !== "serve") {
      if (age < 0.51 || (k && key !== "Enter")) return;
      again();
      return;
    }
    if (
      key === "KeyH" ||
      (!k && y >= (compact ? 443 : 442) && y < (compact ? 563 : 498))
    ) {
      hint = chef(orders)[0];
      return;
    }
    if (k) {
      const digit = "123".indexOf(key.slice(-1));
      if (digit >= 0) feed(String(digit));
    } else if (y >= (compact ? 577 : 500))
      feed(String(Math.min(2, Math.floor(x / (compact ? 160 : 320)))));
  }
  function tick(dt) {
    age += dt;
    t += dt;
  }
  const wall = nova ? "9262bd" : "72c7c7";
  // Set: wall, glazed tiles, two observation windows, benches and food counter.
  box(0, -0.23, 0, 23, 0.23, 17, "fab873");
  for (let i = 0; i < 18; i++)
    for (let j = 0; j < 10; j++)
      if ((i + j) % 2 === 0) box(i - 8.5, 0, j - 5, 1, 0.01, 1, "ffe2a0");
  box(0, 0, -4.5, 22, 7, 0.22, wall);
  box(0, 1.1, -4.35, 22, 0.14, 0.18, "ffce78");
  box(0, 5.35, -4.35, 22, 0.24, 0.18, "fff2bc");
  for (const s of [-1, 1]) {
    box(s * 4.6, 1.62, -4.27, 5.7, 3.2, 0.21, "201b48");
    box(s * 4.6, 1.75, -4.12, 5.42, 2.94, 0.13, "43337e");
    for (let n = 0; n < 32; n++)
      ball(
        s * (2.2 + ((n * 7.527) % 4.9)),
        2 + ((n * 0.831) % 2.44),
        -4.03,
        0.026 + (n % 3) * 0.02,
        0.044,
        0.04,
        "fff4d0",
        5,
      );
    ball(s * 4.48, 3.25, -4, 0.79, 0.79, 0.79, s === 1 ? "ff725d" : "ffd267");
    box(s * 4.48, 3.19, -4, 2.55, 0.083, 2.28, "fff4ac", 22);
    box(s * 4.6, 1.65, -3.85, 5.86, 0.16, 0.66, "ffe9b9");
    for (const x of [2.87, 6.37])
      box(s * x, 1.8, -3.93, 0.086, 2.91, 0.1, "fff6c7");
    for (let i = 0; i < 3; i++) {
      const x = s * (2.45 + i * 2.12);
      box(x, 4.62, -2.85, 0.05, 1.2, 0.05, "2d264b", 8);
      box(x, 4.22, -2.85, 0.86, 0.5, 0.86, "ff7847", 12, 0.29);
      ball(x, 4.21, -2.85, 0.23, 0.19, 0.23, "fff3a7", 8);
    }
    // booth seats
    box(6.26 * s, 0.25, -1, 2.18, 0.54, 3.3, "663662");
    box(6.26 * s, 0.77, -1, 2.18, 0.38, 3.3, "ff7367");
    box(6.94 * s, 0.77, -1, 0.58, 1.53, 3.3, "ff8568");
    box(s * 5.66, 0.12, 3.12, 1.65, 1.68, 1.27, "20a19c");
    box(s * 5.66, 1.8, 3.12, 1.75, 0.13, 1.37, "ffe6b8");
    for (let j = 0; j < 6; j++) {
      const x = s * 5.26 + Math.sin(1.4 * j) * 0.29,
        z = 3.1 + Math.cos(1.4 * j) * 0.27;
      ball(x, 2.04, z, 0.17, 0.49, 0.16, j % 2 ? "469564" : "8fca58", 7);
    }
  }
  box(0, 1.69, -4.22, 3.12, 3.34, 0.18, "2b2143");
  box(0, 1.86, -4.06, 2.88, 2.98, 0.14, "f06b50");
  ball(0, 3.48, -3.85, 1.12, 1.12, 0.15, "fbd25c", 24);
  // bright planet emblem
  ball(0.04, 3.45, -3.69, 0.71, 0.68, 0.11, "ff6b94", 18);
  box(0, 3.34, -3.55, 2, 0.085, 0.85, "fff3bf", 20);
  for (const x of [-3.32, 0, 3.32]) {
    box(x, 0, -0.72, 0.65, 1.15, 0.65, "382c5c", 12);
    box(x, 1.13, -0.72, 1.99, 0.37, 1.87, "fb5456", 16);
  }
  box(0, 0, 1.55, 11, 1.4, 1.98, "135878");
  box(0, 1.39, 1.55, 11.43, 0.2, 2.17, "ffd173");
  box(0, 1.58, 1.55, 11.43, 0.1, 2.18, "ffeec5");
  box(0, 1.69, 1.8, 11.43, 0.04, 0.91, "373656");
  for (let i = -10; i <= 10; i++)
    box(i * 0.52, 1.74, 1.8, 0.47, 0.035, 0.79, "a5cdcf");
  for (let i = -8; i <= 8; i++)
    box(i * 0.64, 0.21, 2.58, 0.4, 1.04, 0.11, i % 2 ? "fd8a45" : "ffd27a");
  const fixed = bake();
  const people = [
    ["fa8c67", "ff5342"],
    ["9bde77", "3363c0"],
    ["af8deb", "f8b648"],
  ];
  function guest(index, react) {
    const x = (index - 1) * 3.32,
      z = -0.58;
    const [skin, suit] = people[index],
      happy = react > 0;
    const lift = m.reaction(t, age, react, index, motion);
    const y = 2.63 + lift;
    ball(x, 1.77 + lift * 0.46, z, 0.69, 0.73, 0.54, suit);
    box(x, 1.93, z + 0.4, 0.64, 0.22, 0.21, "fff0ba", 4);
    ball(x, y, z, 0.91, 0.8, 0.78, skin, 16);
    for (const side of [-1, 1]) {
      const eyeX = x + side * 0.317;
      if (index === 0) {
        box(x + side * 0.54, y + 0.46, z, 0.52, 0.68, 0.54, skin, 5, 0.06);
        box(
          x + side * 0.54,
          y + 0.57,
          z + 0.12,
          0.26,
          0.38,
          0.21,
          "e24a53",
          5,
          0.05,
        );
      }
      if (index === 1) {
        box(x + side * 0.44, y + 0.54, z, 0.081, 0.53, 0.081, "27204e");
        ball(x + side * 0.44, y + 1.09, z, 0.154, 0.154, 0.154, "ffb739", 9);
      }
      if (index === 2) {
        ball(x + side * 0.87, y + 0.02, z, 0.27, 0.47, 0.43, "253167");
        ball(x + side * 1.025, y + 0.02, z, 0.135, 0.32, 0.29, "f9b836");
      }
      if ((!motion && Math.sin(t * 2 + index * 1.75) > 0.996) || happy) {
        ball(eyeX, y + 0.015, z + 0.732, 0.15, 0.037, 0.054, "211b37", 9);
      } else {
        ball(eyeX, y + 0.043, z + 0.711, 0.134, 0.196, 0.094, "211b37", 10);
        ball(eyeX + 0.03, y + 0.095, z + 0.8, 0.035, 0.049, 0.021, "ffffff", 8);
      }
      ball(
        x + side * 0.526,
        y - 0.125,
        z + 0.625,
        0.135,
        0.073,
        0.067,
        "fe607f",
        9,
      );
      const handY = happy
        ? 2.8 + 0.15 * Math.sin(t * 18) * Number(!motion)
        : react < 0
          ? 1.77
          : 1.99 + lift;
      const handX = x + side * (happy ? 1.13 : 0.68);
      ball(handX, handY, z + 0.54, 0.223, 0.251, 0.22, skin, 9);
      ball(
        x + side * (happy ? 0.9 : 0.631),
        happy ? 2.26 : 1.83,
        z + 0.33,
        0.246,
        happy ? 0.54 : 0.28,
        0.2,
        suit,
        9,
      );
    }
    ball(
      x,
      y - 0.206,
      z + 0.754,
      happy ? 0.18 : 0.094,
      happy ? 0.139 : react < 0 ? 0.03 : 0.084,
      0.042,
      "331d42",
    );
    if (index === 2) box(x, y + 0.57, z, 1.59, 0.21, 1.5, "31417a", 14, 0.8);
    return [x, y + 1.12, z];
  }
  function draw() {
    const W = compact ? 480 : 960,
      H = compact ? 710 : 600;
    const w = W,
      h = compact ? 340 : 480,
      top = compact ? 127 : 36;
    const a = motion ? 0 : Math.exp(-age * 6) * Math.sin(11 * age);
    const camera = {
      yaw: -0.17 + 0.075 * a,
      tilt: 0.345 + 0.025 * a,
      target: [0, 2.14, -0.41],
      distance: 16,
      halfHeight: 3.69 - 0.3 * a,
    };
    const tags = [0, 1, 2].map((k) => guest(k, age < 0.86 ? happy[k] || 0 : 0));
    const frame = m.draw(camera, fixed);
    rect(0, 0, W, H, ink);
    const scale = compact ? 0.57 : 0.8;
    const offset = (w - 1200 * scale) / 2;
    c.drawImage(frame, offset, top, 1200 * scale, 600 * scale);
    const boxes = m.labels(
      tags,
      camera,
      { x: offset, y: top, scale, width: W, gap: 8 },
      orders.map((value) =>
        compact ? 137 : Math.max(115, 40 + value.length * 32),
      ),
    );
    for (let k = 0; k < 3; k++) {
      const { x: sx, y: sy, center, width: size } = boxes[k];
      const value = orders[k];
      const y = compact ? 80 : 81;
      path(
        "M" +
          (center - 10) +
          " " +
          (y + 49) +
          "L" +
          sx +
          " " +
          (sy - 4) +
          "L" +
          (center + 12) +
          " " +
          (y + 49) +
          "Z",
        white,
        ink,
        2,
      );
      panel(center - size / 2, y, size, 55, white, 13);
      if (value) {
        const pitch = compact ? 24 : 32;
        for (let i = 0; i < value.length; i++) {
          const x = center + (i - (value.length - 1) / 2) * pitch;
          if (!i) dot(x, y + 28, compact ? 15 : 20, palette[+value[i]] + "a5");
          dish(value[i], x, y + 28, (compact ? 11 : 14) * (i ? 0.81 : 1.08));
        }
      } else tag("✓", center, y + 27, 28, "#008954");
      if (age < 0.8 && happy[k] > 0) {
        tag("♥", sx + 25, sy + 12 - (motion ? 0 : age * 42), 31, "#fe2f65");
        dish(
          served.at(-1),
          sx,
          top + scale * (461 - 100 * Math.min(1, age * 2)),
          21,
        );
      }
    }
    rect(0, 0, W, 65, ink);
    tag(
      compact ? "ORBIT" : "ORBIT DINER",
      18,
      32,
      compact ? 22 : 30,
      white,
      "left",
    );
    tag(stage + 1 + "/4", compact ? 141 : 302, 33, 19, "#899cff");
    tag(
      tr("Plates ", "剩余 ") + (limit - served.length) + " / " + limit,
      compact ? 253 : 558,
      32,
      compact ? 17 : 23,
      white,
    );
    for (const [x, s] of [
      [W - 114, "↺"],
      [W - 42, cn ? "EN" : "中"],
    ]) {
      rect(x - 29, 12, 58, 41, "#433568", 12);
      tag(s, x, 32, 19, white);
    }
    if (compact) {
      rect(0, 463, W, 49, ink);
      tag(tr("Plates served", "已上菜"), 78, 487, 15, white);
      for (let i = 0; i < limit; i++) {
        dot(167 + i * 41, 487, 16, "#524475");
        if (served[i]) dish(served[i], 167 + i * 41, 487, 12);
      }
    }
    const bar = compact ? 509 : 440;
    rect(0, bar, W, H - bar, ink);
    const message = hint
      ? tr("Try ", "试试 ") + foodNames()[+hint]
      : age < 1.4 && served
        ? feedback
          ? tr("Served × ", "同时满足 × ") + feedback
          : tr("No matches!", "没人要这道菜！")
        : tr(
            "Match the first dish. One tray can feed several guests.",
            "按从左到右的顺序上菜，同一道可同时满足多人。",
          );
    tag(
      compact && !cn && !hint && !(age < 1.4 && served)
        ? "Match leftmost dishes together."
        : message,
      W / 2,
      bar + 27,
      compact ? 17 : 20,
      white,
    );
    for (let k = 0; k < 3; k++) {
      const width = W / 3,
        x = width * k + 9;
      panel(x, bar + 59, width - 18, compact ? 91 : 76, palette[k]);
      dish(
        String(k),
        x + width * 0.5 - (compact ? 9 : 66),
        bar + (compact ? 88 : 96),
        22,
      );
      tag(
        foodNames()[k],
        x + width * 0.5 + (compact ? -9 : 13),
        bar + (compact ? 125 : 96),
        compact ? 17 : 21,
      );
      if (!compact) tag(String(k + 1), x + width - 50, bar + 96, 16);
    }
    if (compact)
      tag(
        tr("Tap the instruction for a hint.", "点说明看提示"),
        W / 2,
        H - 25,
        15,
        "#c6b1ff",
      );
    if (!compact)
      tag(tr("H · hint", "H 提示"), W - 65, bar + 28, 14, "#d4c8ff");
    if (state !== "serve" && age > 0.5) {
      rect(0, 0, W, H, "#18112e99");
      panel(W / 2 - 202, H / 2 - 106, 404, 212, white, 22);
      tag(
        state === "won"
          ? tr("Service complete!", "完美收工！")
          : tr("Out of plates", "盘子用完了"),
        W / 2,
        H / 2 - 58,
        29,
      );
      tag(
        tr("Used ", "本轮 ") +
          served.length +
          tr("  /  Best possible ", " 盘 · 最优 ") +
          chef(menus[stage]).length,
        W / 2,
        H / 2 - 9,
        19,
      );
      tag(
        state === "won"
          ? stage === menus.length - 1
            ? tr("All shifts done · Play again", "四班完成 · 再来一轮")
            : tr("Tap for next shift →", "点一下继续 →")
          : tr("Tap to retry ↻", "点一下重试 ↻"),
        W / 2,
        H / 2 + 49,
        20,
        "#7d4099",
      );
    }
  }
  return {
    title: "Orbit Diner",
    width: 960,
    height: 600,
    layout(w, h) {
      compact = w / h < 1.18;
      return compact
        ? { width: 480, height: 710 }
        : { width: 960, height: 600 };
    },
    hint: "1 2 3 serve · H hint · R reset · L language",
    reset,
    action,
    tick,
    draw,
    status: () => [stage + 1, state, served.length, orders.join("/")].join(" "),
  };
}
