// Fictional crowd simulator: one interval of lost service when a lane reverses.
const directions = [
  { id: "mint", title: "浅湾枢纽", note: "青瓷砖、黄色候车线、晴天的高架站。" },
  { id: "after", title: "深夜换乘", note: "蓝调时刻，站台灯带和发光路牌。" },
];
const rushHours = [
  {
    title: ["午后换乘", "Day shift"],
    limit: 5,
    flow: [
      [5, 1],
      [5, 1],
      [2, 2],
      [1, 6],
      [1, 6],
      [1, 5],
    ],
  },
  {
    title: ["演出散场", "After the show"],
    limit: 4,
    flow: [
      [5, 2],
      [5, 0],
      [2, 3],
      [1, 7],
      [2, 6],
      [3, 2],
      [6, 1],
      [6, 2],
    ],
  },
  {
    title: ["末班接驳", "Last connection"],
    limit: 6,
    flow: [
      [3, 4],
      [7, 1],
      [2, 4],
      [2, 4],
      [3, 4],
      [7, 1],
      [7, 1],
      [7, 1],
      [5, 3],
      [1, 5],
    ],
  },
];
function nextWave(q, incoming, lane, previous) {
  const cap = [0, 1].map((i) => (i === lane && lane === previous ? 6 : 2));
  const waiting = q.map((v, i) => v + incoming[i]);
  const queue = waiting.map((v, i) => Math.max(0, v - cap[i]));
  return { queue, through: waiting.map((v, i) => v - queue[i]), lane, cap };
}
function rushRun(shift, path) {
  let queue = [1, 1],
    lane = 0,
    peak = 0,
    wait = 0,
    moved = 0;
  const trace = [];
  for (const id of path) {
    const delta = nextWave(queue, shift.flow[trace.length], id, lane);
    queue = delta.queue;
    lane = id;
    wait += queue[0] + queue[1];
    peak = Math.max(peak, ...queue);
    moved += delta.through[0] + delta.through[1];
    trace.push(delta);
  }
  return { trace, queue, lane, peak, wait, moved };
}
// Find the latest recoverable decision. Only reveal the next correction after failure.
function recover(shift, decisions) {
  for (let keep = decisions.length - 1; keep >= 0; keep--) {
    const n = shift.flow.length - keep;
    for (let i = 0; i < 2 ** n; i++) {
      const path = [
        ...decisions.slice(0, keep),
        ...Array.from({ length: n }, (_, b) => (i >> b) & 1),
      ];
      if (rushRun(shift, path).peak <= shift.limit)
        return { keep, lane: path[keep] };
    }
  }
  return { keep: 0, lane: 0 };
}
function createGame({
  settings = {},
  ctx: c,
  rect,
  dot,
  text,
  path,
  cue,
  input,
  look,
  motion,
  still,
}) {
  let en = Number(
    settings.lang
      ? settings.lang === "en"
      : location.hash === "#en" ||
          (location.hash !== "#zh" &&
            (new URLSearchParams(location.search).get("lang") ||
              (/^zh/i.test(globalThis.navigator?.language || "")
                ? "zh"
                : "en")) === "en"),
  );
  const ink = "#112e39",
    cream = "#fff3cd",
    pale = "#faf5df",
    accent = ["#ff753b", "#0a9b9c"];
  const fmt = (cn, english) => (en ? english : cn);
  const mono = "bold 14px monospace",
    bold = "bold 16px system-ui",
    big = "900 24px system-ui";
  const t = (s, x, y, font = bold, color = ink, align = "left") =>
    text(s, x, y, font, color, align);
  const mid = (s, x, y, font = bold, color = ink) =>
    t(s, x, y, font, color, "center");
  let chapter = (settings.start ?? 1) - 1,
    wide = false,
    shift,
    decisions,
    result,
    age,
    clock,
    late,
    fin,
    best = [],
    turn,
    changes,
    advice;
  const restart = () => {
    shift = {
      ...rushHours[chapter],
      limit: rushHours[chapter].limit + (settings.margin ?? 0),
    };
    decisions = [];
    result = rushRun(shift, []);
    age = 2;
    clock = 0;
    fin = "";
    turn = 0;
    changes = 0;
    late = look === "after" || chapter === 2;
  };
  restart();
  function undo(to = decisions.length - 1) {
    if (!decisions.length) return;
    decisions.length = to;
    result = rushRun(shift, decisions);
    turn = decisions.length;
    fin = "";
    changes = 0;
    age = 2;
  }
  function choose(lane) {
    if (fin) return;
    changes = result.lane !== lane;
    decisions.push(lane);
    result = rushRun(shift, decisions);
    turn++;
    age = 0;
    cue(changes ? 205 : 390, changes ? 150 : 540, 84);
    if (result.peak > shift.limit) {
      fin = "jam";
      advice = recover(shift, decisions);
      cue(200, 83, 320, "miss");
    } else if (turn === shift.flow.length) {
      fin = "win";
      cue(453, 972, 220, "success");
      best[chapter] = Math.min(best[chapter] ?? Infinity, result.wait);
    }
  }
  function advance() {
    if (fin === "win") chapter = (chapter + 1) % rushHours.length;
    restart();
  }
  function action(type, k) {
    if (type !== "down" && type !== "key") return;
    const key = type === "key",
      x = input.x,
      y = input.y;
    if (key) {
      if (k === "KeyL") {
        en = 1 - en;
        if (globalThis.document)
          document.documentElement.lang = !en ? "zh-CN" : "en";
        return;
      }
      if (k === "Backspace") {
        undo();
        return;
      }
      if (k === "Enter" && fin) return advance();
      if (k === "ArrowLeft" || k === "Digit1") choose(0);
      if (k === "ArrowRight" || k === "Digit2") choose(1);
      return;
    }
    if (y < 60 && x > (wide ? 880 : 367)) {
      en = 1 - en;
      if (globalThis.document)
        document.documentElement.lang = !en ? "zh-CN" : "en";
      return;
    }
    if (fin) {
      const cx = wide ? 480 : 216,
        cy = wide ? 300 : 400;
      if (y >= cy + 77 && y <= cy + 141) {
        if (x < cx) {
          if (fin === "jam") undo(advice.keep);
          else restart();
        } else advance();
      }
      return;
    }
    if (y < 57 && x > (wide ? 792 : 302)) {
      undo();
      return;
    }
    if (y >= (wide ? 491 : 682) && y <= (wide ? 588 : 768))
      choose(x > (wide ? 480 : 216) ? 1 : 0);
  }
  function person(x, y, palette, scale = 1) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    const shirt = [
        "#f06f47",
        "#f6b834",
        "#225975",
        "#329189",
        "#fce1a1",
        "#7b547f",
      ][palette % 6],
      skin = ["#ffbf81", "#e38c59", "#ffdaa0"][palette % 3];
    c.fillStyle = "#26364139";
    c.beginPath();
    c.ellipse(3, 1, 10, 3, 0, 0, Math.PI * 2);
    c.fill();
    rect(-5, -9, 4, 9, ink, 2);
    rect(1, -9, 4, 9, ink, 2);
    rect(-7, -21, 14, 15, shirt, 4);
    rect(-7, -15, 14, 3, "#ffffff44", 1);
    dot(-0.5, -25, 7.6, skin);
    path(
      "M-8 -26Q-7 -36 0 -34Q9 -33 8 -24L4 -26L-2 -25L-4 -28Z",
      palette % 2 ? "#443042" : "#153346",
    );
    if (palette % 3 === 1) {
      rect(-9, -31, 18, 6, "#e64e27", 3);
      rect(-8, -27, 19, 2, "#f8af3c");
    }
    if (palette % 4 === 2) rect(-6, -18, 12, 11, ink, 3);
    else {
      dot(-3, -24, 1, ink);
      dot(3, -24, 1, ink);
    }
    c.restore();
  }
  function rail() {
    c.beginPath();
    c.rect(0, 0, 620, 385);
    c.clip();
    const sky = late ? "#23335d" : "#87d6d5";
    rect(0, 0, 620, 385, sky);
    dot(486, 52, 33, late ? "#fff8ad" : "#ffe3a0");
    for (let i = 0; i < 19; i++) {
      const y = (late ? 9 : 24) + ((i * 29) % 58);
      rect(i * 35, y, 32, 99, late ? "#374775" : "#70aaae");
      for (let j = 0; j < 4; j++)
        rect(i * 35 + 5 + j * 6, y + 8, 3, 17, late ? "#eda669" : "#9ac6b9");
    }
    for (const x of [0, 160, 333, 510]) {
      rect(x, 0, 9, 116, ink);
      path("M" + x + " 20l51 95h6l-49 -95Z", ink);
    }
    rect(0, 98, 620, 41, "#54666b");
    const shiftX =
      motion || still ? 0 : -(Math.max(0, 1 - age * 1.3) ** 2) * 360;
    for (let i = -2; i < 10; i++) {
      const x = i * 141 + shiftX;
      rect(x, 36, 138, 85, pale, 11);
      rect(x + 2, 46, 134, 42, "#215369", 8);
      for (let j = 0; j < 4; j++) {
        rect(x + 9 + j * 31, 52, 26, 29, late ? "#f6aa68" : "#75b6c5", 4);
        path("M" + (x + 9 + j * 31) + " 52l16 0 -16 22Z", "#ffffff44");
      }
      rect(x + 52, 41, 36, 78, "#a5bec0", 4);
      rect(x + 55, 51, 30, 32, "#174057", 2);
      rect(x + 69, 41, 2, 78, ink);
      rect(x, 97, 138, 10, late ? "#e5865b" : "#138789");
      rect(x + 4, 114, 130, 6, "#658588");
    }
    rect(0, 121, 620, 264, late ? "#78849a" : "#edcc9c");
    for (let j = -5; j < 16; j++)
      path(
        "M" + j * 56 + " 121L" + (j * 104 - 270) + " 390",
        null,
        "#30344628",
        1.4,
      );
    for (let j = 0; j < 9; j++)
      rect(0, 139 + 14 * j + 2.4 * j * j, 620, 2, "#30344619");
    rect(0, 128, 620, 6, gold);
    for (let i = 0; i < 2; i++) {
      const x = 152 + i * 313;
      path("M" + (x - 71) + " 142l142 0 54 244h-250Z", accent[i] + "52");
      for (let j = 0; j < 3; j++) {
        const y = 270 + j * 47;
        path(
          "M" + (x - 39) + " " + y + "l39 -15 39 15v8l-39 -15 -39 15Z",
          "#ffffec9f",
        );
      }
      const incoming = shift.flow[turn]?.[i] || 0;
      const n = result.queue[i] + incoming;
      for (let k = 0; k < n; k++) {
        const row = Math.floor(k / 5),
          col = k % 5;
        person(
          x + (col - 2) * (21 + row * 4) + Math.sin(k * 3) * 4,
          274 + row * 41 + Math.sin(k + clock * 2) * 2,
          k + 3 * i,
          1.19 + 0.1 * row,
        );
      }
      if (!motion && turn && age < 0.78)
        for (let j = 0; j < result.trace.at(-1).through[i]; j++)
          person(x - 44 + 20 * j, 210 - 88 * age + (j % 2) * 8, j + i, 0.97);
      for (const side of [-1, 0, 1]) {
        const a = x + side * 68;
        path("M" + (a - 13) + " 188l13 -18 20 0 -10 18Z", "#e5ebcc");
        rect(a - 13, 188, 23, 42, "#405666");
        path("M" + (a + 10) + " 188l10 -18 0 44 -10 16Z", ink);
        rect(
          a - 9,
          192,
          15,
          8,
          result.lane === i || side < 1 ? "#9bf674" : "#ff7648",
          3,
        );
        if (side !== 1)
          rect(
            a + 11,
            206,
            40,
            4,
            side === 0 && result.lane !== i ? "#a43420" : "#c3eee9",
          );
      }
      rect(x - 74, 143, 147, 29, ink, 5);
      mid(
        (i === 0 ? fmt("橙线", "AMBER") : fmt("青线", "JADE")) +
          "   " +
          n +
          " " +
          fmt("人", "pax"),
        x,
        158,
        "bold 17px system-ui",
        cream,
      );
      rect(x - 66, 347, 131, 28, "#122f3bed", 14);
      mid(
        fmt("滞留 ", "Left ") + result.queue[i] + " / " + shift.limit,
        x,
        361,
        bold,
        result.queue[i] >= shift.limit ? "#ff9970" : white,
      );
    }
    for (const i of [37, 574]) {
      rect(i - 8, 0, 18, 221, ink);
      rect(i - 10, 138, 22, 85, "#52696e", 3);
      rect(i - 10, 158, 22, 8, gold);
    }
    rect(0, 0, 620, 15, ink);
    rect(0, 11, 620, 3, "#f9e6a9");
    rect(221, 0, 178, 45, ink, 3);
    mid(
      "↗　" + fmt("两江站", "LIANGJIANG") + "　↖",
      310,
      25,
      "bold 18px system-ui",
      white,
    );
  }
  const white = "#fffcec",
    gold = "#ffc545";
  function chart(w) {
    rect(0, 0, w, 208, ink, 11);
    t(
      fmt("客流预报", "Arrival forecast"),
      16,
      24,
      "bold 18px system-ui",
      cream,
    );
    const delta = (w - 28) / 3;
    for (let i = 0; i < 3; i++) {
      const x = 14 + delta * i,
        flow = shift.flow[turn + i];
      rect(x, 46, delta - 6, 146, i === 0 ? "#395761" : "#1e3d47", 7);
      mid(
        [fmt("现在", "Now"), "+ 1", "+ 2"][i],
        x + delta / 2 - 3,
        62,
        mono,
        i === 0 ? gold : white,
      );
      if (!flow) continue;
      for (let j = 0; j < 2; j++) {
        const h = flow[j] * 10;
        const xx = x + (j === 0 ? 0.31 : 0.65) * delta;
        rect(xx - 10, 164 - h, 20, h, accent[j], 3);
        mid("+" + flow[j], xx, 150 - h, mono, white);
      }
    }
  }
  function draw() {
    const W = wide ? 960 : 432,
      H = wide ? 600 : 800;
    rect(0, 0, W, H, late ? "#1c2f48" : "#fff2d4");
    const fg = late ? cream : ink;
    t(fmt("换 乘 潮", "FLOW"), 19, 31, "900 25px system-ui", fg);
    t(
      chapter + 1 + "/3  " + shift.title[en],
      en ? 107 : 143,
      32,
      !wide && en ? "bold 13px system-ui" : bold,
      fg,
    );
    if (wide)
      mid(
        fmt("第 ", "Wave ") +
          Math.min(turn + 1, shift.flow.length) +
          " / " +
          shift.flow.length,
        670,
        31,
        big,
        fg,
      );
    else
      mid(
        Math.min(turn + 1, shift.flow.length) + "/" + shift.flow.length,
        284,
        31,
        mono,
        fg,
      );
    for (const [x, s] of [
      [W - 97, "↶"],
      [W - 40, en ? "中" : "EN"],
    ]) {
      rect(x - 23, 12, 46, 38, fg, 9);
      mid(s, x, 32, bold, late ? ink : cream);
    }
    c.save();
    c.translate(wide ? 16 : 0, wide ? 65 : 61);
    if (!wide) c.scale(432 / 620, 432 / 620);
    rail();
    c.restore();
    c.save();
    c.translate(wide ? 651 : 14, wide ? 65 : 344);
    chart(wide ? 294 : 404);
    c.restore();
    const x = wide ? 657 : 19,
      y = wide ? 309 : 583;
    t(
      fmt(
        "每条线放 2 人，加开的一边再放 4 人。",
        "Each lane clears 2. Priority adds 4.",
      ),
      x,
      y,
      "bold 14px system-ui",
      fg,
    );
    t(
      fmt(
        "换向要用一轮，当轮两边都只放 2 人。",
        "Switching costs the bonus this turn.",
      ),
      x,
      y + 24,
      "14px system-ui",
      fg,
    );
    t(
      fmt("任一线滞留超过 ", "Lose above ") +
        shift.limit +
        fmt(" 人就会堵站。", " waiting in either lane."),
      x,
      y + 48,
      "bold 15px system-ui",
      fg,
    );
    const message =
      turn === 0
        ? fmt("看后两波，提前安排加开方向。", "Plan two arrivals ahead.")
        : changes
          ? fmt(
              "正在换向，下一轮恢复加开。",
              "Switching. Bonus returns next turn.",
            )
          : fmt("累计通行 ", "Cleared ") +
            result.moved +
            fmt(" 人", " passengers");
    t(
      message,
      x,
      wide ? 414 : 659,
      "bold 15px system-ui",
      late ? gold : "#b44921",
    );
    if (wide)
      t(
        fmt("← 橙线　　→ 青线　　退格撤回", "← Amber  → Jade  Backspace: undo"),
        24,
        474,
        mono,
        fg,
      );
    for (let i = 0; i < 2; i++) {
      const w = W / 2 - 23,
        a = 16 + i * (W / 2 + 2),
        b = wide ? 496 : 687;
      rect(a, b, w, 89, ink, 13);
      rect(a, b, w, 84, accent[i], 13);
      const keep = result.lane === i;
      mid(
        (keep ? fmt("保持", "Keep") : fmt("切换", "Switch")) +
          " · " +
          (i ? fmt("青线", "Jade") : fmt("橙线", "Amber")),
        a + w / 2,
        b + 29,
        "900 19px system-ui",
        i ? white : ink,
      );
      mid(
        keep
          ? i
            ? fmt("橙 2　青 6", "2   /   6")
            : fmt("橙 6　青 2", "6   /   2")
          : fmt("橙 2　青 2", "2   /   2"),
        a + w / 2,
        b + 59,
        "bold 18px monospace",
        i ? white : ink,
      );
    }
    if (fin) {
      c.save();
      c.translate(W / 2, H / 2);
      rect(-W / 2, -H / 2, W, H, "#091924b8");
      rect(-196, -158, 392, 316, cream, 19);
      mid(
        fin === "win"
          ? fmt("准点收班！", "Shift complete")
          : fmt("站台挤爆了", "Platform full"),
        0,
        -109,
        "900 30px system-ui",
        ink,
      );
      mid(
        fmt("滞留峰值 ", "Peak ") +
          result.peak +
          " / " +
          shift.limit +
          fmt("　累计通行 ", "   Cleared ") +
          result.moved,
        0,
        -62,
        bold,
        ink,
      );
      mid(
        fin === "win"
          ? fmt("累计等待 ", "Total wait ") +
              result.wait +
              fmt(" 人·轮　最佳 ", "   Best ") +
              best[chapter]
          : changes
            ? fmt("换向让加开通道少放了 4 人。", "Switching cost four spaces.")
            : fmt(
                "预报里的高峰，需要提前换向。",
                "Make room before the next peak.",
              ),
        0,
        -24,
        bold,
        ink,
      );
      decisions.forEach((v, i) => {
        rect(-150 + 30 * i, 9, 25, 20, accent[v], 5);
        if (fin === "jam" && i === advice.keep)
          rect(-150 + 30 * i, 33, 25, 4, ink);
      });
      if (fin === "jam") {
        const n = advice.keep + 1;
        mid(
          fmt(
            "从第 " +
              n +
              " 波重试，先选" +
              (advice.lane ? "青" : "橙") +
              "线。",
            "Rewind to wave " +
              n +
              " and choose " +
              (advice.lane ? "Jade." : "Amber."),
          ),
          0,
          53,
          bold,
          ink,
        );
      } else
        mid(
          fmt("色带是你的每一次选择。", "The strip shows your decisions."),
          0,
          52,
          "14px system-ui",
          ink,
        );
      for (let i = 0; i < 2; i++) {
        rect(-171 + i * 177, 77, 164, 54, i ? ink : gold, 10);
        mid(
          i
            ? fin === "jam"
              ? fmt("重新调度", "Restart")
              : chapter === 2
                ? fmt("重玩三班", "Play again")
                : fmt("下一班", "Next shift")
            : fin === "jam"
              ? fmt("回到转折点", "Rewind")
              : fmt("挑战低等待", "Improve"),
          i ? 88 : -89,
          104,
          bold,
          i ? white : ink,
        );
      }
      c.restore();
    }
  }
  return {
    layout(w, h) {
      wide = w / h > 1.18;
      return wide ? { width: 960, height: 600 } : { width: 432, height: 800 };
    },
    width: 432,
    height: 800,
    title: "换乘潮 · Flow",
    lang: !en ? "zh-CN" : "en",
    hint: !en
      ? "点击橙线或青线，给下一波客流分配通道。"
      : "Pick the orange or teal line for each wave. L switches languages.",
    background: ink,
    action,
    reset: restart,
    draw,
    tick(dt) {
      age += dt;
      if (!motion) clock += dt;
    },
    status: () =>
      [
        chapter + 1,
        turn,
        fin || "play",
        result.queue.join(","),
        result.wait,
      ].join(" "),
  };
}
