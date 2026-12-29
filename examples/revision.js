// The punchline is the rule: diameter must grow while the ink budget shrinks.
const directions = [
  {
    id: "press",
    title: "午夜丝网印刷",
    note: "纸张颗粒、满版色块、印刷套准标。月亮是一块可移动的油墨。",
  },
  {
    id: "atlas",
    title: "天文台手记",
    note: "圆形星轨、虚线引导与图鉴编号。把同一份矛盾的修改意见画成一张观星图。",
  },
];
function createGame({ ctx: c, rect, dot, text, path, input, cue, look }) {
  const hash = globalThis.location?.hash;
  const cn =
    hash === "#zh" ||
    (hash !== "#en" && /^zh/i.test(globalThis.navigator?.language || "zh"));
  const say = (zh, en) => (cn ? zh : en);

  const night = look === "atlas";
  const paper = night ? "#0f2733" : "#f6efda",
    ink = night ? "#eff4cd" : "#201d1a",
    muted = night ? "#9ab8b6" : "#766951";
  const ground = night ? "#153943" : "#1c294c",
    moon = night ? "#d7e981" : "#ff593e",
    stars = "#fff5ae";
  const mono = "bold 12px monospace",
    body = "bold 15px system-ui",
    left = 24,
    top = 152,
    width = 348;
  const protect = [
    [88, 171],
    [290, 78],
    [195, 279],
  ];
  const asks = [
    say(
      "月亮再大一点，占画面宽度的四成。",
      "Make the moon 40% of the poster width.",
    ),
    say(
      "再大一点，到 54%。三颗星一定要露出来。",
      "Now 54%. Keep all three stars visible.",
    ),
    say(
      "最后一版！月亮占七成宽，油墨别超过两成。",
      "Last one! 70% wide, at most 20% ink.",
    ),
  ];
  let x, y, r, version, shape, grip, msg, finished, clock;
  function reset() {
    x = 174;
    y = 171;
    r = 46;
    version = 0;
    shape = 0;
    grip = null;
    msg = "";
    finished = false;
    clock = 0;
  }
  reset();
  function constrain() {
    r = Math.max(28, Math.min(157, Math.round(r)));
    x = Math.max(r, Math.min(width - r, x));
    y = Math.max(r, Math.min(width - r, y));
  }
  function check() {
    const size = (2 * r) / width,
      area =
        (Math.PI * (r * r - (shape ? (r - 13) ** 2 : 0))) / (width * width);
    const blocked = ([u, v]) => {
      const d = Math.hypot(u - x, v - y);
      return d <= r + 6 && (!shape || d >= r - 19);
    };
    const hidden = version ? protect.map(blocked) : [];
    const issue =
      size < [0.4, 0.54, 0.7][version]
        ? "small"
        : hidden.some(Boolean)
          ? "covered"
          : version === 2 && area > 0.2
            ? "ink"
            : "";
    return { size, area, hidden, issue };
  }
  const advice = {
    small: say("还不够大，向右拖动尺寸杆", "Too small. Drag the slider right."),
    covered: say("星星被挡了，拖动月亮换位置", "Star covered. Move the moon."),
    ink: say(
      "试试换一种印法，减少实心面积",
      "Change the print style to save ink.",
    ),
  };
  function send() {
    if (finished) {
      reset();
      return;
    }
    const q = check();
    if (q.issue) {
      msg = q.issue;
      cue(150, 98);
      return;
    }
    cue(470, 890);
    if (version < 2) {
      version++;
      msg = "";
    } else finished = true;
  }
  function action(type, key) {
    if (type === "cancel" || type === "up") {
      grip = null;
      return;
    }
    if (type === "key") {
      if (key === "Enter") return send();
      if (finished) return;
      if (key === "Space" && version === 2) shape = 1 - shape;
      if (key === "ArrowUp") y -= 7;
      if (key === "ArrowDown") y += 7;
      if (key === "ArrowLeft") x -= 7;
      if (key === "ArrowRight") x += 7;
      if (key === "Equal") r += 4;
      if (key === "Minus") r -= 4;
      msg = "";
      constrain();
      return;
    }
    if (type === "down") {
      if (input.y >= 640 && input.y <= 704) return send();
      if (finished) return;
      msg = "";
      if (input.y >= top && input.y <= top + width)
        grip = [input.x - x, input.y - y];
      if (input.y > 540 && input.y < 601) grip = "size";
      if (input.y >= 601 && input.y < 640 && version === 2) {
        shape = input.x >= 198 ? 1 : 0;
        cue(255, 390);
      }
    }
    if (type === "down" || type === "drag") {
      if (grip === "size") r = 28 + (129 * (input.x - 38)) / 320;
      if (Array.isArray(grip)) {
        x = input.x - grip[0];
        y = input.y - grip[1];
      }
      constrain();
    }
  }
  function star(x, y, k, fill) {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    path("M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10", fill);
    c.restore();
  }
  function draw() {
    const q = check();
    rect(0, 0, 396, 728, paper);
    text(
      say("再改最后一版", "One last revision"),
      24,
      42,
      say("900 30px system-ui", "900 23px system-ui"),
      ink,
    );
    text("V.0" + (version + 1), 371, 45, "bold 16px monospace", ink, "right");
    rect(24, 73, 348, 1, ink);
    text(
      finished
        ? say("甲方 · 18:01", "Client · 18:01")
        : say("甲方 · 17:5", "Client · 17:5") + (version + 7),
      24,
      93,
      mono,
      muted,
    );
    text(
      finished
        ? say(
            "不错！对了，能不能再看下第一版？",
            "Nice! Can we see version one again?",
          )
        : asks[version],
      24,
      122,
      "600 14px system-ui",
      ink,
    );
    c.save();
    c.translate(left, top);
    rect(0, 0, width, width, ground, night ? 18 : 0);
    c.clip();
    if (night) {
      for (let a = 0; a < 7; a++) {
        c.strokeStyle = "#afdfdd47";
        c.beginPath();
        c.ellipse(174, 169, 54 + a * 28, 33 + a * 12, -0.6, 0, 6.29);
        c.stroke();
      }
      for (let i = 0; i < 50; i++)
        dot((71 * i) % 340, (i * 31) % 348, 1.1, "#d6dbbca1");
    } else {
      for (let i = -4; i < 17; i++) {
        c.strokeStyle = "#7887a426";
        c.beginPath();
        c.moveTo(i * 30, 0);
        c.lineTo(i * 30, 348);
        c.stroke();
        rect(0, i * 30, 348, 1, "#7887a426");
      }
    }
    if (version)
      protect.forEach(([a, b], i) => {
        star(a, b, 1.25, stars);
        if (q.hidden[i]) {
          dot(a, b, 14, "#ffbba459");
        }
      });
    if (!shape) dot(x, y, r, moon);
    else {
      c.beginPath();
      c.arc(x, y, r - 6.5, 0, 6.29);
      c.lineWidth = 13;
      c.strokeStyle = moon;
      c.stroke();
      c.lineWidth = 1;
    }
    if (version)
      protect.forEach(([a, b], i) => {
        if (q.hidden[i]) {
          c.strokeStyle = "#fff8ac";
          c.beginPath();
          c.arc(a, b, 11 + Math.sin(clock * 4) * 2, 0, 6.29);
          c.stroke();
        }
      });
    if (!night) {
      for (let i = 0; i < 1200; i++)
        rect((i * 87.235) % 348, (i * 23.91) % 348, 1, 1, "#ffeecc22");
      text("MOON", 16, 34, "italic bold 42px Georgia", "#fbebc9");
      text("WALK", 15, 76, "italic bold 42px Georgia", "#fbebc9");
      text(
        say("月 亮 散 步", "MOON WALK"),
        16,
        321,
        "bold 20px system-ui",
        "#f5e8c6",
      );
      text("10.04   —   10.12", 330, 322, mono, "#f5e8c6", "right");
    } else {
      text(say("月 相  04", "PHASE  04"), 22, 27, "bold 17px serif", "#d2eaba");
      text("ATLAS   /   LUNAR ORBITS", 22, 316, mono, "#d2eaba");
      star(304, 308, 2.4, "#d3ed99");
    }
    c.restore();
    text(
      say("月径 ", "Size ") + Math.floor(q.size * 100) + "%",
      24,
      524,
      body,
      ink,
    );
    text(
      version
        ? say("星星 ", "Stars ") + q.hidden.filter((a) => !a).length + " / 3"
        : say("拖动月亮", "Drag moon"),
      198,
      524,
      body,
      ink,
      "center",
    );
    text(
      say("油墨 ", "Ink ") + (q.area * 100).toFixed(1) + "%",
      372,
      524,
      body,
      ink,
      "right",
    );
    const knob = 38 + (320 * (r - 28)) / 129;
    rect(38, 565, 320, 5, night ? "#487276" : "#d6cbb7", 3);
    rect(38, 565, knob - 38, 5, ink, 3);
    dot(knob, 567, 12, ink);
    dot(knob, 567, 4, paper);
    if (version === 2 && !finished) {
      for (let i = 0; i < 2; i++) {
        rect(
          24 + i * 177,
          601,
          171,
          34,
          i === shape ? ink : night ? "#224355" : "#eae0cc",
          4,
        );
        text(
          i ? say("镂空印", "Outline") : say("实心印", "Solid"),
          109 + i * 177,
          618,
          body,
          i === shape ? paper : ink,
          "center",
        );
      }
    } else
      text(
        finished
          ? say("你的设计已交付。", "Delivered.")
          : say(
              "拖动尺寸杆调整月径，拖动画面改变位置",
              "Drag the slider to resize. Drag the moon to move.",
            ),
        198,
        610,
        "14px system-ui",
        muted,
        "center",
      );
    rect(24, 649, 348, 48, night ? moon : ink, 8);
    text(
      finished
        ? say("回到第一版 ↺", "Version one ↺")
        : say("发给甲方　↗", "Send to client ↗"),
      198,
      673,
      "bold 17px system-ui",
      night ? paper : "#ffefd1",
      "center",
    );
    text(
      advice[msg] || "",
      198,
      712,
      "bold 13px system-ui",
      night ? "#fca88a" : "#b33725",
      "center",
    );
  }
  return {
    width: 396,
    height: 728,
    title: say("再改最后一版", "One last revision"),
    lang: say("zh-CN", "en"),
    hint: say(
      "拖动月亮和尺寸杆，满足客户的全部意见。键盘可用方向键、加减、空格和回车。",
      "Drag to move and resize the moon. Keyboard: arrows, plus, minus, Space and Enter.",
    ),
    action,
    draw,
    reset,
    tick(dt) {
      clock += dt;
    },
    status: () =>
      finished
        ? "recalled " + say("收到第一版请求", "Back to version one")
        : "v" + (version + 1) + " " + msg + " " + (advice[msg] || ""),
  };
}
