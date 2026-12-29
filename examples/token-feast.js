// Token Feast · a one-button comedy about trying to empty a quota before it refills.
// The rules have no rendering or input-device dependencies.
function feastRules(fire = () => {}) {
  const s = {};
  function wave(n) {
    Object.assign(s, {
      phase: "play",
      wave: n,
      limit: Math.min(18, 11 + 2 * n),
      total: 0,
      served: 0,
      stomach: 0,
      burp: 0,
      bonus: 0,
      wait: 0,
      lock: 0,
      window: Math.max(5.6, 8 - (n - 1) * 0.25),
      burpLength: 0.77,
      gulpSize: 5,
    });
    s.total = s.limit;
    s.left = s.window;
  }
  function reset() {
    Object.assign(s, {
      time: 0,
      points: 0,
      streak: 0,
      bestCombo: 0,
      misses: 0,
      perfect: 0,
    });
    wave(1);
    s.phase = "ready";
  }
  function tick(dt) {
    if (s.phase === "over" || s.phase === "ready") return;
    s.time += dt;
    if (s.phase === "refill") {
      s.wait -= dt;
      if (s.wait <= 0) {
        wave(s.wave + 1);
        fire("next");
      }
      return;
    }
    s.lock = Math.max(0, s.lock - dt);
    s.bonus = Math.max(0, s.bonus - dt);
    if (s.burp > 0) {
      s.burp = Math.max(0, s.burp - dt);
      if (s.burp === 0) {
        s.bonus = 0.41;
        s.stomach = 0;
        fire("open");
      }
    }
    s.left = Math.max(0, s.left - dt);
    if (s.left <= 1e-6) lose();
  }
  function lose() {
    s.left = 0;
    s.phase = "over";
    s.wait = 0;
    s.burp = 0;
    s.bonus = 0;
    fire("over");
  }
  function tap() {
    if (s.phase === "ready") {
      s.phase = "play";
      fire("start");
    }
    if (s.phase !== "play" || s.lock > 0) return false;
    if (s.burp > 0) {
      s.misses++;
      s.streak = 0;
      s.lock = 0.25;
      s.left = Math.max(0, s.left - 0.65);
      fire("oops");
      if (!s.left) lose();
      return false;
    }
    const good = s.bonus > 0;
    s.bonus = 0;
    if (good) s.perfect++;
    s.lock = 0.072;
    s.streak++;
    s.bestCombo = Math.max(s.streak, s.bestCombo);
    s.stomach++;
    const count = Math.min(s.total, good ? 2 : 1);
    s.total -= count;
    s.served += count;
    s.points += count * 10 + Math.min(10, s.streak - 1);
    fire(good ? "perfect" : "feed", count);
    if (!s.total) {
      s.phase = "refill";
      s.points += Math.floor(s.left * 10);
      s.wait = 1.18;
      fire("clear");
    } else if (s.stomach === s.gulpSize) {
      s.burp = s.burpLength = [0.77, 0.66, 0.85, 0.71][
        (s.wave + Math.floor(s.served / 5) - 2) % 4
      ];
      s.gulpSize = [4, 5, 6, 5][(s.wave + s.served) % 4];
      fire("closed");
    }
    return true;
  }
  reset();
  return { s, tick, tap, reset };
}

function createGame({ ctx: c, input, sound, motion, still }) {
  const ink = "#14264c",
    cream = "#fff8df",
    paper = "#fffef6",
    honey = "#ffc02c",
    pink = "#ff6784",
    rose = "#e62a51";
  const {
    part: P,
    clip,
    shade: G,
    paint: D,
    oval: E,
    star: S,
    eye,
  } = mascotKit(c, { ink, line: 7 });
  const juice = feedbackKit({ reduced: motion, capacity: 115 });
  const { pulse, sample } = juice;
  const { sin, cos, PI } = Math,
    tau = PI * 2,
    clamp = (n, l = 0, h = 1) => Math.max(l, Math.min(h, n));
  const no = (d, f) => D(d, f, null);
  const stroke = (d, col, w) => D(d, null, col, w);
  const rect = (x, y, w, h, r, f, st = null, ln = 5) => {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    D(p, f, st, ln);
    return p;
  };
  const twig = (x, y, r, f) => S(x, y, r, f, null, 0, 4, 0.34);
  function txt(
    str,
    x,
    y,
    size,
    f = ink,
    edge = null,
    bw = 4,
    align = "center",
    squeeze = 1000,
  ) {
    c.font =
      "1000 " +
      size +
      "px 'Arial Rounded MT Bold','PingFang SC','Microsoft YaHei',system-ui,sans-serif";
    c.lineJoin = "round";
    c.textAlign = align;
    c.textBaseline = "middle";
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = bw;
      c.strokeText(str, x, y, squeeze);
    }
    c.fillStyle = f;
    c.fillText(str, x, y, squeeze);
  }
  let W = 1200,
    H = 700,
    portrait = false,
    pause = false,
    mute = false,
    cn = true,
    record = 0,
    high = false,
    t = 0,
    anchorTime = 0,
    game,
    layer,
    scene,
    flight = [],
    mouth,
    launch,
    btn,
    delay = 0,
    swallow = 0,
    pops = [],
    buttons = [];
  const langKey = "feast.language",
    bestKey = "feast.high";
  try {
    record = Number(localStorage.getItem(bestKey)) || 0;
    cn =
      (localStorage.getItem(langKey) ||
        (/^zh/i.test(navigator.language) ? "zh" : "en")) === "zh";
    mute = localStorage.getItem("feast.mute") === "1";
  } catch {}
  if (location.hash === "#en" || location.hash === "#zh")
    cn = location.hash === "#zh";
  const T = (a, b) => (cn ? a : b),
    play = (k) => {
      if (!mute) sound(k);
    };
  const model = feastRules(event);
  game = model.s;
  function eventsClear() {
    juice.clear();
    flight = [];
    pops = [];
    swallow = 0;
  }
  function pop(str, x, y, col) {
    pops.push({ str, x, y, col, age: 0 });
    if (pops.length > 5) pops.shift();
  }
  function event(k, count) {
    if (k === "start") anchorTime = t;

    if (k === "feed" || k === "perfect") {
      pulse("press", 0.27);
      pulse("arm", 0.265);
      pulse("meter", 0.24);
      play("tap");
      const bonus = k === "perfect";
      for (let j = 0; j < count; j++)
        flight.push({
          age: -j * 0.062,
          bonus,
          rnd: Math.random(),
          duration: motion ? 0.015 : 0.195,
        });
      juice.emit(launch.x, launch.y, {
        kind: "burst",
        count: bonus ? 12 : 6,
        cone: 2.8,
        angle: -PI * 0.61,
        gravity: 580,
        speed: 282,
        life: 0.31,
        palette: [honey, cream, "#ff784d"],
        size: 11,
      });
      if (bonus) {
        pulse("reward", 0.5);
        play("bonus");
        pop(
          T("神投 ×2", "PERFECT ×2"),
          W * 0.52,
          portrait ? H * 0.47 : 344,
          "#ffe652",
        );
      }
    }
    if (k === "oops") {
      pulse("recoil", 0.46);
      pulse("press", 0.18);
      pulse("arm", 0.26);
      pulse("shake", 0.24);
      play("miss");
      pop(
        T("噎住了 −0.65秒", "OOPS −0.65s"),
        W * 0.51,
        portrait ? H * 0.45 : 313,
        "#ff9396",
      );
      juice.emit(mouth.x + 24, mouth.y, {
        count: 12,
        angle: -0.42,
        cone: 2.1,
        speed: 300,
        life: 0.44,
        palette: ["#fff0b1", "#ef835d"],
        size: 15,
      });
    }
    if (k === "closed") pulse("hold", 0.4);
    if (k === "open") {
      pulse("ready", 0.42);
      play("bonus");
    }
    if (k === "clear") {
      pulse("win", 1.12);
      play("finish");
      juice.emit(W * 0.5, H * 0.53, {
        count: 58,
        angle: -PI / 2,
        cone: 2.92,
        speed: 730,
        gravity: 1020,
        life: 1.1,
        size: 25,
        palette: [honey, paper, pink, "#56fcf0"],
      });
    }
    if (k === "next") {
      pulse("meter", 0.36);
      play("bonus");
    }
    if (k === "over") {
      delay = 0.5;
      high = game.points > record;
      record = Math.max(record, game.points);
      play("miss");
      try {
        localStorage.setItem(bestKey, String(record));
      } catch {}
    }
  }
  function reset() {
    model.reset();
    eventsClear();
    pause = false;
    high = false;
    delay = 0;
  }
  function act() {
    if (game.phase === "over") {
      if (delay > 0) return;
      reset();
      model.tap();
      return;
    }
    model.tap();
  }
  function action(kind, key) {
    if (kind === "key") {
      if (key === "KeyL") toggleLang();
      if (key === "KeyM") toggleMute();
      if (key === "KeyP" || key === "Escape") togglePause();
      if (key === "Space" || key === "Enter") {
        if (pause) togglePause();
        else act();
      }
    }
    if (kind !== "down") return;
    for (const b of buttons)
      if (Math.hypot(input.x - b.x, input.y - b.y) < b.r) {
        b.fn();
        return;
      }
    if (pause) {
      togglePause();
      return;
    }
    if (
      game.phase === "over" &&
      (Math.abs(input.x - W / 2) > 179 ||
        Math.abs(input.y - (H / 2 + 138)) > 52)
    )
      return;
    act();
  }
  function toggleLang() {
    cn = !cn;
    document.documentElement.lang = cn ? "zh-CN" : "en";
    document.title = T("Token 大胃王", "Token Feast");
    try {
      localStorage.setItem(langKey, cn ? "zh" : "en");
    } catch {}
  }
  function toggleMute() {
    mute = !mute;
    if (!mute) play("chomp");
    try {
      localStorage.setItem("feast.mute", mute ? "1" : "0");
    } catch {}
  }
  function togglePause() {
    if (game.phase === "play" || game.phase === "refill") pause = !pause;
  }
  function layout(w, h) {
    portrait = w / h < 1.16;
    W = portrait ? 700 : 1200;
    H = portrait ? Math.round(clamp((W * h) / w, 975, 1550)) : 700;

    scene = portrait
      ? {
          ax: 227,
          ay: 394 + (H - 975) * 0.27,
          as: clamp((H - 655) / 850, 0.65, 0.94),
          gx: 486,
          gy: H - 270 - 181 * clamp((H - 606) / 810, 0.65, 0.95),
          gs: clamp((H - 606) / 810, 0.65, 0.95),
          ground: H - 270,
        }
      : { ax: 301, ay: 343, as: 1, gx: 924, gy: 330, gs: 1, ground: 515 };
    const { ax, ay, as } = scene;
    mouth = { x: ax + 80 * as, y: ay + 48 * as };
    launch = { x: portrait ? 245 : 672, y: scene.ground - 13 };
    btn = { x: portrait ? 350 : 714, y: portrait ? H - 169 : 558 };
    layer = null;
    flight = [];
    pops = [];
    juice.clear();
    return { width: W, height: H };
  }
  function tick(dt) {
    if (pause) return;
    delay = Math.max(0, delay - dt);
    model.tick(dt);
    juice.tick(dt);
    for (let i = flight.length - 1; i >= 0; i--) {
      const f = flight[i];
      f.age += dt;
      if (f.age >= f.duration) {
        flight.splice(i, 1);
        swallow = 0.16;
        pulse("chew", 0.31);
        pulse("cheek", 0.36);
        play("chomp");
        juice.emit(mouth.x, mouth.y, {
          kind: "crumb",
          count: 8,
          speed: 174,
          angle: -0.8,
          cone: 3,
          size: 9,
          life: 0.32,
          gravity: 680,
          palette: ["#fff6b3", "#ffa738", "#ffc943"],
        });
      }
    }
    swallow = Math.max(0, swallow - dt);
    pops = pops.filter((a) => (a.age += dt) < 0.59);
  }

  function snowTown() {
    const y = scene.ground;
    c.fillStyle = G(0, y, "#29b6fc", "#69e3ff", "#cbf9fc", "#ffeabe");
    c.fillRect(-26, -30, W + 52, H + 80);
    for (let k = 0; k < 18; k++)
      P(W * 0.5, y * 0.86, k * 0.35, 1, 1, () =>
        no("M0 0 L-60 -1090 L90 -1090Z", "#ffffff16"),
      );
    function cloud(x, v, s) {
      P(x, v, 0, s, s, () => {
        const p = no(
          "M-183 25Q-180 1 -134 4Q-142 -39 -85 -39C-80 -130 28 -139 52 -72Q121 -98 129 -22Q178 -29 184 15L185 27Z",
          "#fff1c0",
        );
        clip(p, () => {
          E(0, -60, 201, 73, "#fffef4");
          E(-52, -26, 54, 45, "#fffef4");
          E(52, -24, 64, 43, "#fffef4");
        });
        E(112, 43, 52, 5, "#fffdea");
      });
    }
    cloud(80, y * 0.488, 1.15);
    cloud(W - 82, y * 0.41, 1.16);
    cloud(W * 0.52, y * 0.58, 0.77);
    for (let k = -2; k <= 8; k++) {
      const x = k * 202 + 64,
        h = (k % 2 ? 176 : 125) + (portrait ? 56 : 0);
      P(x, y - 74, 0, 1, h / 164, () => {
        no("M-199 66L-38 -138Q-8 -181 20 -143L164 56Z", "#62b7de");
        no(
          "M-28 -151Q-6 -180 19 -145L161 56L88 60L-10 -81L-45 -36L-6 -122Z",
          "#509bcd",
        );
        no(
          "M-98 -61 L-34 -144Q-8 -174 13 -153L77 -66L23 -87L17 -73L-18 -97L-47 -64L-59 -83Z",
          "#e1faff",
        );
      });
    }
    function pine(x, v, s) {
      P(x, v, 0, s, s, () => {
        for (let i = 0; i < 3; i++)
          P(0, -i * 31, 0, 1 - i * 0.17, 1 - i * 0.13, () => {
            D(
              "M-43 0Q-51 -4 -44 -13L-9 -67Q0 -81 9 -67L44 -13Q54 -2 40 1Q-4 16 -43 0Z",
              "#158ca6",
              "#267b9c",
              3,
            );
            no(
              "M-41 -25Q-43 -28 -39 -35L-9 -78Q0 -88 9 -78L36 -38Q49 -22 33 -23L22 -26Q12 -11 3 -26Q-6 -20 -11 -32Q-21 -16 -30 -27Q-37 -22 -41 -25",
              "#c4eef5",
            );
            no(
              "M-35 -34L-6 -79Q0 -85 7 -78L25 -53L2 -61Q-23 -32 -35 -34",
              paper,
            );
          });
      });
    }
    function house(x, v, s, red) {
      P(x, v, 0, s, s, () => {
        rect(-64, -90, 128, 91, 5, "#efae69", "#657da9", 5);
        rect(19, -158, 24, 50, 6, "#c3675c", "#745279", 4);
        rect(13, -162, 34, 13, 7, paper);
        D(
          "M-72 -86L-16 -145Q0 -163 17 -144L75 -86Z",
          red ? "#e4585b" : "#4479c3",
          "#545084",
          5,
        );
        stroke("M-73 -96L-12 -155Q0 -165 12 -155L72 -96", "#cbf4ff", 19);
        stroke("M-74 -101L-12 -159Q0 -169 12 -159L72 -100", paper, 12);
        E(0, -116, 10, 10, honey, "#856387", 4);
        for (let i of [-1, 0, 1]) {
          rect(i * 38 - 11, -68, 23, 30, 4, "#ffea8b", "#bd6858", 5);
          stroke("M" + i * 38 + " -65v26m-10 -13h20", "#e2835e", 3);
        }
        rect(-67, -15, 135, 15, 6, paper);
      });
    }
    E(W * 0.53, y - 3, W * 0.9, 141, "#d2f7ff");
    for (let j = -1; j < 17; j++)
      pine(j * 89, y - 37 - (j % 3) * 12, 0.52 + 0.14 * (j % 4));
    for (let j of [0, 1, 2, 3, 4, 5])
      house(j * 213 + 37, y - 41 + (j % 2) * 24, 0.68 + 0.08 * (j % 3), j % 2);
    E(W * 0.54, y + 63, W * 0.8, 135, "#fafff6");
    pine(-13, y + 36, 2.33);
    pine(W - 4, y + 21, 2.64);
    for (let i = 0; i < 10; i++)
      E(i * 157, y + 21 + sin(i) * 12, 94, 49, i % 2 ? "#bde8fc" : "#dcf7ff");
    for (let i = 0; i < 32; i++)
      twig(
        (i * 378) % W,
        113 + ((i * 61) % (y - 135)),
        4 + (i % 6),
        "#ffffffca",
      );
    for (let j of [-1, 1])
      P(j < 0 ? 0 : W, 0, 0, -j, 1, () => {
        stroke("M-22 130Q122 206 297 25", "#347798", 5);
        for (let i = 0; i < 6; i++) {
          const a = i * 0.14,
            x = -22 + 288 * a + 31 * a * a,
            Y = 130 + 152 * a - 257 * a * a;
          P(x, Y, 0.37 - a, 1, 1, () => {
            rect(-6, 0, 12, 14, 4, "#38608d");
            E(0, 20, 10, 14, [pink, honey, "#7ff5d0"][i % 3], "#35698b", 3);
            E(-3, 15, 3, 4, paper);
          });
        }
      });
  }
  function scenery(t) {
    if (!layer) {
      snowTown();
      layer = document.createElement("canvas");
      layer.width = c.canvas.width;
      layer.height = c.canvas.height;
      layer.getContext("2d").drawImage(c.canvas, 0, 0);
    } else c.drawImage(layer, 0, 0, W, H);
    for (let j = 0; j < 38; j++) {
      let x = (j * 387.23 + cos(t * 0.67 + j) * 24 + W) % W,
        y =
          ((j * 83.26 + ((t * (17 + 8 * (j % 4))) % (scene.ground + 30))) %
            (scene.ground + 30)) -
          10;
      if (j % 6) E(x, y, 2 + (j % 4), 2 + (j % 4), "#ffffffbe");
      else twig(x, y, 8 + 3 * sin(t * 3 + j), "#ffffff");
    }
  }
  function bun(x, y, size, angle = 0, wrapped = false) {
    P(x, y, angle, size / 40, size / 40, () => {
      E(0, 3, 39, 38, "#d4682f", ink, 5);
      E(0, -3, 38, 36, G(-37, 34, "#fff599", "#ffb632", "#ffa031"), ink, 4);
      E(0, -3, 28, 26, "#e57b24", "#ffe76b", 3);
      E(0, -1, 25, 22, "#ffc542");
      for (let i = 0; i < 12; i++)
        E(
          sin((i * PI) / 6) * 32,
          -3 + cos((i * PI) / 6) * 30,
          1.9,
          1.9,
          "#be5d24",
        );
      if (wrapped) S(0, -3, 20, cream, "#ac5026", 3);
      else txt("T", 0, -6, 35, "#fff7b3", "#bd622b", 5);
      stroke("M-25 -24Q-13 -36 1 -34", "#fffbc8", 4);
      twig(25, -26, 10, paper);
    });
  }
  function sparkle(x, y, s = 1) {
    P(x, y, 0, s, s, () => {
      S(0, 0, 24, honey, ink, 3.9, 4, 0.39);
      S(-2, -3, 14, "#fffca1", null, 0, 4, 0.35);
    });
  }
  function blush(x, y, rot = 0) {
    P(x, y, rot, 1, 1, () => {
      E(0, 0, 22, 10, "#ff7c88");
      E(-6, -3, 9, 3, "#ffaca0");
      stroke("M-8 4l4 -8M1 4l4 -8", "#ffccae", 2.4);
    });
  }
  function horn(x, y, angle, flip) {
    P(x, y, angle, flip, 1, () => {
      const d = D(
        "M-29 20C-29 1 -17 -23 11 -60Q26 -79 31 -55C38 -19 35 2 25 28Z",
        G(-65, 17, "#fff490", "#ffb427", "#fb6931"),
        ink,
        7,
      );
      clip(d, () => {
        stroke("M-13 -33Q17 -38 35 -25M-22 -6Q10 -13 36 1", "#dd6231", 5);
        stroke("M6 -42L20 -57", "#fffde2", 7);
      });
    });
  }
  function claw(x, y, rot, scale) {
    P(x, y, rot, scale, scale, () => {
      D(
        "M-49 4C-52 -22 -32 -36 -9 -36C26 -36 51 -22 48 3C49 25 29 31 17 23Q5 39 -12 25Q-40 36 -49 4Z",
        G(-35, 33, "#90ffde", "#2ed4bf", "#189eab"),
        ink,
        7,
      );
      for (const a of [-27, 0, 27])
        D("M" + (a - 7) + " 9q9 -9 14 0l-6 17q-4 6 -8 -1Z", cream, ink, 3);
    });
  }

  function dragon(t, ax, ay, size) {
    const bite = sample("chew", "spring"),
      cheek = sample("cheek", "swell"),
      bad = sample("recoil", "spring"),
      puff = game.burp > 0,
      blink = !motion && t % 3.24 > 3.11;
    const lost = game.phase === "over",
      happy = game.phase === "refill",
      wide = game.bonus > 0,
      almost = game.stomach === game.gulpSize - 1;
    const dy =
      sin(t * 3.3) * 5 + 9 * bite - 34 * bad - 26 * sample("win", "swell");
    P(
      ax,
      ay + dy,
      -0.043 + 0.015 * cos(t * 3) - 0.08 * bad + 0.06 * bite,
      size * (1 + 0.046 * bite),
      size * (1 - 0.073 * bite),
      () => {
        // Tail has its own hinge. The upper fin moves out of phase with its tip.
        P(-81, 122, 0.14 * sin(t * 3.3), 1, 1, () => {
          D(
            "M38 -12C-118 16 -128 7 -147 -61Q-149 -82 -163 -68C-211 6 -146 104 8 74Z",
            G(-70, 71, "#7affd7", "#31ccbc", "#177c9b"),
          );
          D(
            "M-157 -38Q-187 -64 -176 -103Q-163 -95 -139 -83Q-115 -74 -117 -52Q-128 -36 -157 -38Z",
            "#ffb925",
          );
          stroke("M-177 -13Q-176 24 -134 38", "#6afff0", 8);
        });
        P(-111, 59, 0.23 * sin(t * 6.5), 1, 1, () => {
          D(
            "M8 47Q-73 53 -101 25L-79 19Q-120 4 -119 -44Q-48 -51 -3 5Z",
            G(-49, 46, "#fff697", "#ffbb31", "#ff8743"),
          );
          stroke("M-113 -39Q-73 -26 -46 16L-85 19", "#df6525", 6);
          stroke("M-76 -19L-65 -12", cream, 6);
        });
        D(
          "M-137 59C-191 159 -122 216 0 220C142 223 174 166 137 78Z",
          G(74, 209, "#02aaab", "#0fc6b8", "#00678a"),
        );
        E(20, 156, 88, 62, cream, ink, 6);
        stroke("M-14 147L50 147M-18 173L55 173", "#ffd39d", 5);
        // Scarf, badge and moving ear fins
        D(
          "M-138 64Q-33 132 145 71Q178 87 161 114Q64 159 -131 123Q-159 117 -138 64Z",
          G(77, 143, "#fa8271", "#f63046", "#bb1648"),
        );
        stroke("M-106 92Q-36 124 69 117", "#ff9d72", 7);
        P(41, 136, 0.12 * sin(t * 4.3), 1, 1, () => {
          E(0, 0, 27, 26, honey, ink, 5);
          E(0, 0, 20, 19, "#ffed86", "#ea8239", 3);
          txt("AI", 0, -1, 20, ink);
        });
        P(
          0,
          0,
          0.028 * sin(t * 2.2) + 0.03 * bite,
          1 + 0.06 * cheek + (puff ? 0.052 : 0),
          1 - 0.03 * cheek + (puff ? 0.015 : 0),
          () => {
            P(-119, -51, 0.15 * sin(t * 4.1), 1, 1, () => {
              D(
                "M-2 -35Q-45 -90 -112 -78Q-115 -35 -98 -7Q-80 21 -4 20Z",
                G(-85, 10, "#2ce2ba", "#00aaa8"),
              );
              D("M-38 -22Q-56 -49 -97 -60Q-91 -17 -55 -8Z", "#ffaf68", ink, 5);
            });
            P(118, -66, -0.08 * cos(t * 4), 1, 1, () =>
              D("M-26 -5C-9 -58 17 -80 69 -77C66 -15 36 -7 -26 -5Z", "#1dd5bb"),
            );
            horn(102, -105, 0.23, 1);
            horn(-86, -118, -0.33, -1);
            D(
              "M-26 -117Q-57 -149 -24 -187Q4 -188 12 -163Q34 -168 50 -144L39 -103Z",
              "#38e1bd",
            );
            const head = D(
              "M-164 -37C-154 -112 -82 -152 12 -149C95 -148 159 -107 170 -26C181 -3 203 20 190 59C173 115 97 120 17 114C-79 109 -166 100 -175 43Q-183 -3 -164 -37Z",
              G(-148, 104, "#86ffe1", "#28e4bf", "#0fb7ba", "#008b9f"),
              ink,
              8,
            );
            clip(head, () => {
              no(
                "M-187 4Q-172 70 -68 74Q83 100 196 42L211 146H-200Z",
                "#017d9a81",
              );
              no(
                "M-155 -63Q-58 -170 72 -131C-18 -145 -82 -104 -155 -63",
                "#cdfff3",
              );
              for (const [x, y, rx, ry] of [
                [-87, -105, 23, 8],
                [-120, -84, 10, 5],
                [32, -131, 23, 4],
              ])
                E(x, y, rx, ry, "#e9fffb", null, 0, -0.41);
              for (const [x, y] of [
                [-133, -27],
                [-147, 2],
                [-118, -9],
                [-125, 14],
              ])
                E(x, y, 8, 6, "#1296a8");
              const muzzle = no(
                "M-134 74C-114 34 -68 22 -4 25Q43 -19 114 7Q184 15 202 56L196 121L34 135L-109 105Z",
                G(6, 117, "#fffdee", "#ffefb4"),
              );
              no("M-105 87Q98 119 180 72L194 117L12 137Z", "#ffca71");
            });
            D(head, null, ink, 8);
            const shut = blink || puff || happy || lost;
            for (const [i, x, y] of [
              [-1, -33, -29],
              [1, 126, -39],
            ]) {
              const oy = y + sin(t * 3) * 1.6;
              if (lost) {
                stroke("M" + (x - 13) + " " + oy + "q16 16 32 0", ink, 8);
                E(x + 10, oy + 20, 5, 9, "#86ecff", ink, 2);
              } else if (puff) {
                P(x, oy, 0, i, 1, () => stroke("M17 -13L-9 0L17 14", ink, 8));
              } else
                eye(x, oy, i < 0 ? 35 : 28, {
                  open: shut ? 0 : wide ? 1 : 0.93,
                  lookX: 0.78,
                  lookY: 0.33,
                  iris: ["#0b2950", "#1c89a1", "#88ffdb"],
                  ratio: 0.76,
                  tilt: i * 0.07,
                  side: i,
                });
              P(x - 2, y - (i === -1 ? 48 : 39) + bad * 15, 0, i, 1, () =>
                stroke("M-9 -1Q3 -8 16 -1", ink, 5),
              );
            }
            blush(-78, 11, -0.09);
            blush(151, 1, 0.09);
            if (wide || happy) {
              sparkle(-109, -91, 0.7);
              sparkle(170, -86, 0.71);
            }
            E(53, 2, 4, 6, "#16506a", null, 0, 0.45);
            E(77, -1, 4, 6, "#16506a", null, 0, -0.45);
            P(60, 43 + 2 * sin(t * 4), -0.061, 1, 1, () => {
              if (puff) {
                E(-42, 10, 32, 23, "#fff0b4");
                E(54, 5, 31, 23, "#fff0b4");
                stroke("M-7 -13Q11 -2 -3 5Q13 11 -2 22", ink, 6);
                stroke("M-49 -2Q-66 7 -52 20M56 -7Q75 6 62 16", "#ef9a56", 4);
              } else if (lost) {
                stroke("M-24 16Q3 -2 30 14", ink, 6);
              } else if (swallow > 0.055 && !happy) {
                stroke("M-37 3Q-17 20 0 3Q21 20 42 -1", ink, 7);
              } else {
                P(
                  0,
                  6,
                  0,
                  wide ? 1.11 : 1,
                  wide || happy ? 1.18 : 0.94 + 0.065 * sin(t * 6),
                  () => {
                    const hole = D(
                      "M-57 -26Q-3 -12 55 -29C66 -26 54 36 15 46C-21 55 -46 30 -56 9Q-64 -19 -57 -26Z",
                      "#60234a",
                      ink,
                      6,
                    );
                    clip(hole, () => {
                      E(3, 46, 52, 30, "#eb436b");
                      E(13, 38, 41, 22, "#ff8395");
                      D(
                        "M-45 -26Q-35 26 -22 -21M24 -23Q37 18 47 -30",
                        paper,
                        ink,
                        4,
                      );
                    });
                    D(hole, null, ink, 6);
                  },
                );
              }
            });
            // Huge headphones with rotating star dial
            stroke(
              "M-147 -19C-149 -100 -101 -162 -18 -163Q43 -164 80 -138",
              ink,
              20,
            );
            stroke(
              "M-147 -19C-149 -100 -101 -162 -18 -163Q43 -164 80 -138",
              "#ffba2e",
              10,
            );
            P(-155, -10, -0.18 + sin(t * 4) * 0.025, 1, 1, () => {
              rect(-41, -58, 87, 119, 36, "#172950", ink, 7);
              rect(
                -50,
                -56,
                80,
                111,
                36,
                G(-44, 48, "#fff789", "#ffb926", "#f37828"),
                ink,
                6,
              );
              rect(-39, -43, 58, 83, 26, "#fff1a6", "#d36624", 4);
              S(-10, -3, 26, "#ffb31e", ink, 4, 5, 0.54);
              stroke("M-36 -22Q-34 -38 -14 -39", paper, 6);
            });
          },
        );
        claw(-88, 149 + sin(t * 5) * 4 + 10 * bite, -0.15, 1);
        claw(140, 138 + cos(t * 5) * 4 - 14 * bite, 0.18, 0.89);
        if (puff || almost)
          P(169 + bad * 12, -83, 0, 1, 1, () => {
            D("M0 0Q-24 31 -11 43C5 56 25 42 11 19Z", "#95f5ff", ink, 4);
            E(-3, 30, 4, 7, paper);
          });
      },
    );
  }

  function keeper(t, gx, gy, scale) {
    const btnHit = sample("arm", "spring"),
      kick = sample("recoil", "spring"),
      hooray = sample("win", "swell");
    const excited = game.phase === "refill" || game.bonus > 0,
      puff = game.burp > 0,
      over = game.phase === "over";
    const lift = sin(t * 3.2) * 3 + btnHit * 10 - kick * 27 - hooray * 20;
    const hair = G(-70, 135, "#723346", "#441f43", "#281f4b");
    function paw(x, y, rot, s = 1) {
      P(x, y, rot, s, s, () => {
        D(
          "M-29 18Q-55 4 -47 -21Q-40 -47 -5 -45Q25 -44 32 -17C65 -27 54 16 28 25Q0 37 -29 18Z",
          G(-47, 30, "#ffae59", "#ff6034", "#cf2d32"),
        );
        stroke("M-36 -21Q-31 -34 -16 -34", "#ffd39a", 5);
        stroke("M27 -15Q18 -6 21 4", ink, 4.5);
        rect(-38, 17, 73, 25, 12, cream, ink, 6);
        stroke("M-26 24L-24 33M-8 24L-6 33M11 24L13 33", "#efac8b", 3);
        S(-4, -8, 16, cream, "#982c3d", 3);
      });
    }
    P(gx, gy, 0, scale, scale, () => {
      P(83, 122, 0.073 * sin(t * 2.6) - btnHit * 0.12, 1, 1, () => {
        const tail = D(
          "M-22 76Q147 89 146 -40C145 -133 218 -154 230 -69Q254 110 80 115L-18 104Z",
          G(-114, 95, "#ffb648", "#ff642a", "#bf2a42"),
        );
        clip(tail, () => {
          no("M111 -85Q161 -35 239 -42L240 -88L165 -154L125 -120Z", "#fff4cb");
          stroke(
            "M132 -21Q185 2 247 -8M120 28Q169 63 229 60M82 73Q113 90 138 144",
            "#88303c",
            22,
          );
          stroke("M212 -89Q224 -71 222 -25", "#ffda8b", 6);
        });
        D(tail, null, ink, 6);
      });
      // Scarf ends and plaits overlap the coat and follow head movement.
      P(61, 72, 0.12 * sin(t * 5) - btnHit * 0.15, 1, 1, () => {
        D(
          "M-36 13Q36 -10 103 13Q127 23 146 12Q144 23 159 50Q82 61 49 43L-15 54Z",
          "#00aa9e",
        );
        stroke("M109 18L113 50M124 18L129 51", "#ffdc79", 6);
      });
      D(
        "M-101 84Q-29 39 54 73Q106 100 114 209L-137 208Q-133 137 -101 84Z",
        G(75, 195, "#ffb230", "#ff7642", "#ef4040"),
      );
      D("M-77 114L39 104L57 200H-93Z", "#fff0cc", ink, 5);
      D(
        "M-112 95Q-28 143 71 86Q104 110 72 133Q-19 172 -115 129Q-132 107 -112 95Z",
        G(89, 149, "#7ff7d2", "#1dcec1", "#0685a8"),
      );
      stroke("M-100 113Q-51 136 14 122", "#baffda", 7);
      P(-21, 143, 0.11 * sin(t * 4) + btnHit * 0.22, 1, 1, () => {
        E(0, 0, 19, 20, honey, ink, 5);
        E(-6, -8, 5, 4, cream);
        E(0, 6, 5, 5, ink);
        stroke("M0 6L0 15", ink, 3);
      });
      // Head and hood, separate flexible ear tips.
      P(
        0,
        lift,
        0.028 * sin(t * 2.5) + btnHit * 0.063 - 0.05 * kick,
        1,
        1,
        () => {
          for (let j of [-1, 1])
            P(
              j < 0 ? -111 : 110,
              -116,
              j * (0.57 + 0.07 * sin(t * 4 + j) + 0.22 * btnHit),
              j,
              1,
              () => {
                D(
                  "M-43 15C-76 -56 -36 -84 6 -87C52 -94 65 -74 57 -22Q50 10 23 24Z",
                  G(-86, 8, "#ffad56", "#fc6132", "#b52a3f"),
                );
                D(
                  "M-23 -23Q-33 -59 9 -65Q45 -73 39 -34L32 -7Z",
                  "#ffdfaa",
                  "#9a353a",
                  5,
                );
                no("M-11 -35Q23 -69 28 -45L19 -22Z", "#fa8f7b");
                stroke("M-32 -58Q-23 -78 6 -77", "#ffe5b4", 6);
              },
            );
          D(
            "M-147 -55Q-174 31 -120 98Q-106 106 -119 124Q-58 125 -50 72L70 79Q128 139 158 98Q143 97 147 73Q187 -18 156 -60Z",
            hair,
          );
          const hood = D(
            "M-174 1C-187 -105 -114 -176 -5 -181C103 -192 199 -129 186 -19C178 83 148 100 78 104L-94 84Q-167 69 -174 1Z",
            G(-189, 105, "#ffb647", "#ff672e", "#df393e", "#9b263b"),
            ink,
            8,
          );
          clip(hood, () => {
            no(
              "M-205 9Q-184 -176 6 -176Q146 -170 173 -68Q120 -147 12 -142Q-160 -136 -147 57Z",
              "#ffba59",
            );
            no("M136 -117Q183 5 102 61L82 125L184 78L197 -57Z", "#c31f3f8c");
            no(
              "M-182 -59Q-137 -143 -53 -115Q-91 -77 -153 -40ZM180 -40Q142 -135 56 -124Q108 -89 165 -5Z",
              "#fff1cb",
            );
            stroke("M-98 -139Q-77 -155 -42 -159", "#ffefd1", 9);
            E(-22, -163, 9, 4, "#fff7bf", null, 0, -0.15);
            for (let j of [-1, 1]) {
              E(j * 60, -111, 24, 18, "#843742", null, 0, j * 0.25);
              E(j * 60, -112, 8.6, 10, ink);
              E(j * 58 - 2, -116, 3.4, 3.5, paper);
              E(j * 41, -139, 12, 6, cream, null, 0, j * 0.32);
            }
            E(-7, -99, 30, 16, "#fff4ce");
            D(
              "M-18 -106Q-9 -111 3 -107Q9 -103 -6 -96Q-21 -100 -18 -106Z",
              ink,
              ink,
              2,
            );
            stroke("M-7 -98Q-15 -87 -22 -94M-7 -98Q0 -87 7 -95", ink, 3);
            stroke(
              "M-174 -12L-152 -16M155 -21L187 -25M147 -5L180 2",
              "#773041",
              9,
            );
          });
          D(hood, null, ink, 8);
          D(
            "M-157 -5C-154 -73 -89 -81 -30 -79Q82 -90 130 -42C174 17 112 103 46 110Q-66 132 -123 83Q-169 54 -157 -5Z",
            "#fff1d6",
            ink,
            6,
          );
          D(
            "M-146 -1C-122 -77 -76 -58 -10 -70Q111 -72 127 -12Q150 95 27 100Q-38 121 -113 76Q-150 51 -146 -1Z",
            hair,
            ink,
            5,
          );
          // Face
          const face = D(
            "M-126 -8C-136 53 -124 109 -25 112Q61 117 92 83Q126 80 132 53Q138 24 104 19L75 -37L-88 -42Z",
            G(-14, 111, "#ffb68d", "#ffe1bf", "#fff0cb"),
            ink,
            6,
          );
          clip(face, () => {
            no(
              "M-141 -10Q-107 31 -78 10L-82 25Q-25 17 9 -6Q41 25 90 20L80 -26L-142 -40Z",
              "#eb977b91",
            );
            E(102, 50, 12, 13, "#fcab92");
          });
          const blink = t % 3.8 > 3.66,
            joy = excited && game.phase === "refill";
          for (let j of [-1, 1]) {
            const xx = j < 0 ? -83 : 22,
              yy = j < 0 ? 35 : 37;
            if (kick > 0.33 || over)
              P(xx, yy, 0, j, 1, () => stroke("M18 -13L-11 0L20 14", ink, 7.5));
            else
              eye(xx, yy, j < 0 ? 31 : 37, {
                side: j,
                ratio: 0.77,
                tilt: j * 0.03,
                open: blink || joy ? 0 : puff ? 0.83 : 1,
                lookX: -0.65,
                lookY: 0.24 + 0.42 * btnHit,
                lashes: 2,
                iris: ["#351636", "#ac451d", "#ffdf55"],
              });
            if (!over)
              P(xx, yy - 47, 0, j, 1, () =>
                stroke(
                  puff ? "M-12 4Q4 -10 15 -5" : "M-17 1Q0 -5 15 -7",
                  ink,
                  4.5,
                ),
              );
          }
          blush(-107, 68, 0.18);
          blush(65, 69, -0.13);
          if (over || puff) E(-35, 83, 8, 9, "#8b3d3d", ink, 4);
          else
            P(
              -34,
              79,
              0,
              1,
              0.86 + hooray * 0.42 + 0.23 * btnHit + 0.075 * sin(t * 6),
              () => {
                const sm = D(
                  "M-23 -4Q2 2 23 -6Q21 22 2 22Q-16 22 -23 -4Z",
                  "#872541",
                  ink,
                  4.3,
                );
                clip(sm, () => {
                  E(6, 21, 19, 12, pink);
                  no("M-20 -5L-9 -2L-14 6Z", paper);
                });
                D(sm, null, ink, 4);
              },
            );
          // Side lock, plait and the hair's banded highlights.
          const fringe = D(
            "M-139 -3Q-134 -60 -63 -63Q59 -86 106 -20Q129 12 100 66Q70 64 73 9Q39 3 8 -28Q-8 1 -62 3L-48 -21Q-85 12 -121 1L-131 38Z",
            G(-59, 46, "#52253a", "#873f43", "#45243c"),
            ink,
            5.8,
          );
          clip(fringe, () => {
            no(
              "M-132 -27Q-21 -74 49 -49Q-49 -65 -113 -13L-106 -30L-148 -4Z",
              "#cb6f50",
            );
            no("M29 -58Q84 -47 101 15L103 -2L111 17L127 -16Z", "#ab5146");
            stroke("M-58 -39Q-34 -53 -17 -53M47 -35L65 -22", "#f69060", 5);
          });
          P(103, 57, 0.2 * sin(t * 4.4) - btnHit * 0.42, 1, 1, () => {
            for (let j = 0; j < 3; j++)
              E(j % 2 ? 11 : 2, j * 22, 19, 18, "#743647", ink, 5);
            rect(-12, 49, 32, 14, 6, "#73f8cd", ink, 4);
            D(
              "M-3 63Q-8 87 -25 85Q6 112 24 91Q17 89 16 66Z",
              "#70334a",
              ink,
              5,
            );
          });
          P(98, -13, 0.22, 1, 1, () => {
            D(
              "M-5 -4Q-37 -31 -41 -17Q-43 15 -28 19L-1 7Q31 27 35 9Q40 -32 26 -29L-4 -8Z",
              "#26daca",
              ink,
              5,
            );
            S(-5, 0, 23, honey, ink, 5);
            twig(-8, -6, 7, paper);
          });
        },
      );
      const h = btnHit;
      // Resting arm follows the raised shoulder.
      D("M51 142Q108 108 132 146Q161 195 96 195L58 181Z", "#ef5536", ink, 6);
      paw(106, 139 + lift * 0.5, -0.28 - 0.25 * hooray, 0.86);
      const a = -166 - 21 * h,
        b = 97 + 64 * h - 25 * hooray + lift * 0.4;
      const elbow = bendArm([-65, 156], [a, b + 13], 62, 63, -1);
      for (const [col, r] of [
        [ink, 76],
        ["#ff7b37", 62],
      ]) {
        c.beginPath();
        c.moveTo(-65, 156);
        c.quadraticCurveTo(elbow[0], elbow[1], a, b + 11);
        c.lineWidth = r;
        c.lineCap = "round";
        c.strokeStyle = col;
        c.stroke();
      }
      paw(a, b, -0.38 - 0.41 * h + sin(t * 3) * 0.055, 1.05);
    });
  }
  const { bend: bendArm } = directionKit(false);

  function counter(y) {
    rect(
      -14,
      y,
      W + 28,
      H - y + 24,
      0,
      G(y, H, "#ffa652", "#e27031", "#b3392b"),
      ink,
      8,
    );
    for (let j = 0; j < 16; j++)
      stroke("M" + (j * 90 - 38) + " " + y + "l-32 250", "#b2472c", 4);
    for (let j = 0; j < 30; j++) {
      const x = (j * 293) % W,
        h = y + ((j * 17) % (H - y));
      stroke("M" + x + " " + h + "q-57 -10 -81 0", "#ffcc684d", 4);
    }
    rect(
      -10,
      y - 6,
      W + 20,
      42,
      13,
      G(y, y + 42, "#fff0af", "#ffbc62"),
      ink,
      6,
    );
    rect(-10, y + 5, W + 20, 5, 1, "#fff9c7");
    const x = portrait ? 82 : 219,
      k = portrait ? 0.54 : 1;
    P(x, y + 35, -0.035, k, k, () => {
      for (let j = -2; j < 3; j++)
        bun(j * 49, -28 + 7 * Math.abs(j), 39, j * 0.4);
      for (let j = -1; j <= 1; j++)
        bun(j * 51, -64 + 12 * Math.abs(j), 38, -j * 0.33);
      bun(-6, -92, 33, -0.14);
      D(
        "M-141 -18L-120 62Q-115 79 -87 79H89Q120 77 122 61L143 -18Z",
        G(-20, 80, "#12869f", "#054e79"),
        ink,
        6,
      );
      rect(-148, -27, 296, 29, 13, G(-30, 0, "#adfff2", "#0fd6b5"), ink, 6);
      for (let j = -2; j <= 2; j++)
        rect(j * 49 - 14, 13, 27, 49, 8, "#084064", "#2f87a1", 3);
      rect(-80, 5, 160, 52, 13, cream, ink, 5);
      txt("TOKENS", 1, 30, 29, ink);
    });
    for (let j = 0; j < 3; j++) {
      let x = (portrait ? W - 87 : W - 129) + j * 38;
      for (let k = 0; k <= j; k++)
        bun(x - 39 + sin(j + k) * 6, y + 56 - 27 * k, 28, k * 0.29);
    }
  }
  function bubble(x, y, t) {
    const warning = game.burp > 0,
      bonus = game.bonus > 0,
      clear = game.phase === "refill";
    const msg =
      game.phase === "ready"
        ? T("再来一口！", "Feed me!")
        : warning
          ? T("嗝… 停！", "BURP! Wait")
          : bonus
            ? T("双倍！", "Double!")
            : clear
              ? T("又满了?!", "Full again?!")
              : game.stomach === game.gulpSize - 1
                ? T("还有一口", "One left!")
                : game.left < 2
                  ? T("冲鸭！", "Hurry!")
                  : game.streak > 5
                    ? T("真香！", "YUM!")
                    : T("要加餐！", "More!");
    const s =
      1 + 0.12 * sample("ready", "spring") + 0.14 * sample("hold", "spring");
    P(x, y + 2 * sin(t * 3), -0.056, s, s, () => {
      const d =
        "M-70 -40H69Q99 -39 99 -9V10Q99 39 70 39H-27L-64 61L-57 39H-71Q-99 36 -99 8V-8Q-99 -40 -70 -40Z";
      P(0, 5, 0, 1, 1, () => no(d, "#12437242"));
      D(
        d,
        warning ? "#ffe4bc" : bonus || clear ? "#ffea73" : "#fffef4",
        ink,
        6,
      );
      txt(msg, 0, -1, 33, warning ? rose : ink, null, 0, "center", 170);
      if (game.phase === "play" && !warning) {
        const n = game.gulpSize;
        for (let i = 0; i < n; i++) {
          const x = (i - (n - 1) / 2) * 20;
          E(x, 57, 8, 8, i < game.stomach ? honey : paper, ink, 3);
          if (i < game.stomach) E(x - 2, 55, 2, 2, paper);
        }
      }
      if (warning) {
        rect(-43, 51, 111, 13, 7, ink);
        rect(
          -40,
          54,
          Math.max(1, 105 * clamp(1 - game.burp / game.burpLength)),
          7,
          4,
          "#59f2c0",
        );
      }
    });
  }
  function title(x, y, s) {
    P(x, y, -0.068, s, s, () => {
      c.transform(1, 0, -0.07, 1, 0, 0);
      const word = (str, a, sz, max, col) => {
        txt(str, a, 7, sz, ink, ink, 16, "left", max);
        txt(str, a, 0, sz, col, ink, 13, "left", max);
        txt(str, a, 0, sz, col, col, 2, "left", max);
      };
      word("Token", 0, 58, 163, G(-26, 25, "#fff090", "#ffbd15"));
      word(T("大胃王", "FEAST!"), 166, 49, 167, paper);
      S(337, -25, 13, honey, ink, 4);
      twig(-7, -24, 9, paper);
    });
  }
  function gauge(t) {
    let x = portrait ? W / 2 : 602,
      y = portrait ? 185 : 66,
      span = portrait ? 523 : 442;
    let remaining = game.left,
      bar = game.phase === "over" ? 1 : game.total / game.limit,
      warning = game.burp > 0,
      bonus = game.bonus > 0,
      clear = game.phase === "refill";
    P(x, y, 0, portrait ? 1.12 : 1, portrait ? 1.12 : 1, () => {
      const col = remaining < 2.1 && !clear ? "#ff6556" : paper;
      P(-66, -20, -0.16, 1, 1, () => {
        rect(-6, -26, 13, 12, 3, honey, ink, 3);
        E(0, 0, 20, 20, honey, ink, 4);
        E(0, 0, 14, 14, cream, ink, 2);
        c.rotate((1 - remaining / game.window) * tau);
        stroke("M0 -10V0L7 3", ink, 3);
      });
      txt(remaining.toFixed(1), 9, -21, 52, col, ink, 9);
      txt("s", 69, -12, 32, col, ink, 7);
    });
    const b = y + 39;
    rect(x - span / 2, b - 22, span, 45, 23, "#102a51", ink, 4);
    rect(x - span / 2 + 5, b - 19, span - 10, 16, 10, "#40649066");
    const width = span - 192,
      xx = x - span / 2 + 108;
    txt(
      T("剩余额度", "QUOTA"),
      x - span / 2 + 56,
      b - 1,
      19,
      paper,
      null,
      0,
      "center",
      92,
    );
    const mask = rect(xx, b - 13, width, 26, 12, "#091f40", "#1d4978", 3);
    clip(mask, () => {
      if (bar > 0)
        rect(
          xx,
          b - 13,
          width * bar,
          26,
          5,
          G(
            b - 11,
            b + 12,
            warning ? "#ffb581" : "#afffcb",
            warning ? "#ff6631" : "#48f295",
            warning ? "#ea3450" : "#0bbb88",
          ),
        );
      if (bar > 0)
        rect(xx + 3, b - 9, Math.max(1, width * bar - 7), 5, 3, "#ffffff84");
      for (let j = 1; j < 10; j++)
        rect(xx + (j * width) / 10 - 1.5, b - 14, 3, 30, 0, "#071d4199");
    });
    P(
      x + span / 2 - 42,
      b,
      0,
      1 + 0.14 * sample("meter", "swell"),
      1 + 0.14 * sample("meter", "swell"),
      () => {
        txt(Math.ceil(bar * 100) + "%", 0, -1, 21, paper);
      },
    );
  }
  function ui(t) {
    title(35, portrait ? 68 : 72, portrait ? 0.87 : 0.98);
    const ax = W - 29,
      top = portrait ? 55 : 60,
      k = portrait ? 60 : 63;
    function circle(x, y, fn, draw, active = true) {
      P(x, y, 0, 1, 1, () => {
        E(0, 4, 26, 26, "#15396781");
        E(0, 0, 26, 26, G(-21, 21, "#ffffff", "#fff8df"), ink, 4);
        draw();
      });
      if (active) buttons.push({ x, y, r: 29, fn });
    }
    circle(ax - 18, top, togglePause, () => {
      if (pause) D("M-8 -13L14 0L-8 13Z", ink, ink, 2);
      else for (let j of [-1, 1]) rect(7 * j - 3.5, -11, 7, 23, 2, ink);
    });
    circle(ax - 18 - k, top, toggleMute, () => {
      no("M-15 -6H-9L-1 -12V12L-9 6H-15Z", ink);
      stroke(
        mute ? "M4 -5L14 5M14 -5L4 5" : "M4 -5Q9 0 4 5M9 -10Q20 0 9 10",
        ink,
        3.7,
      );
    });
    circle(ax - 18 - k * 2, top, toggleLang, () =>
      txt(T("EN", "中"), 0, 0, 20, ink),
    );
    const w = portrait ? 143 : 166,
      rx = ax - k * 2 - w / 2 - 59;
    rect(rx - w / 2, top - 23, w, 46, 24, "#193967", ink, 4);
    P(rx - w / 2 + 30, top, 0.08, 0.82, 0.82, () => {
      stroke(
        "M-12 -9Q-25 -14 -19 -1Q-16 5 -9 5M12 -9Q25 -14 18 0Q15 7 9 6",
        "#ffcb35",
        4,
      );
      no(
        "M-14 -14H14Q15 4 3 9V14H11V18H-11V14H-3V9Q-15 4 -14 -14",
        G(-14, 18, "#ffef76", "#ffad18"),
      );
      twig(0, -4, 7, cream);
    });
    txt(String(record), rx + 14, top - 1, 22, paper, null, 0, "center", w - 60);
    gauge(t);
  }
  function button(t) {
    const hold = game.burp > 0,
      win = game.phase === "refill",
      bonus = game.bonus > 0;
    const amount = sample("press", "spring"),
      size = portrait ? 1.09 : 1;
    P(btn.x, btn.y, 0, size, size, () => {
      E(0, 42, 211, 45, "#6123387c");
      rect(-194, -32, 388, 101, 49, "#29527a", ink, 8);
      rect(-182, -39, 364, 88, 44, "#76e5df", ink, 6);
      rect(-182, 0, 364, 51, 24, "#397490", ink, 4);
      stroke("M-160 36H159", "#689cc2", 4);
      for (let j of [-1, 1]) {
        E(j * 172, 20, 6, 6, "#173461");
        E(j * 172 - 1, 19, 3, 3, "#7ad2ec");
      }
      P(0, amount * 15, 0, 1 + 0.052 * amount, 1 - 0.09 * amount, () => {
        rect(-168, -52, 336, 89, 40, hold ? "#39477d" : "#af1335", ink, 7);
        rect(
          -168,
          -64,
          336,
          86,
          43,
          G(
            -63,
            21,
            ...(hold
              ? ["#d1cddd", "#919aca", "#7781b1"]
              : bonus
                ? ["#fff48a", "#ffb720", "#f68715"]
                : ["#ffa769", "#ff4d34", "#fa243a"]),
          ),
          ink,
          6,
        );
        stroke("M-149 -39Q-140 -55 -114 -54H102", "#fff3cf", 5);
        stroke(
          "M-143 1Q-128 16 -90 15H107Q133 14 143 3",
          hold ? "#646f98" : "#ff7640",
          5,
        );
        let label = hold
          ? T("停 手 !", "WAIT!")
          : win
            ? T("清 空 !", "CLEAR!")
            : bonus
              ? T("双 倍 !", "2× NOW!")
              : T("投 喂 !", "FEED!");
        txt(
          label,
          13,
          -16,
          48,
          hold ? "#4b5087" : "#c52132",
          null,
          0,
          "center",
          194,
        );
        txt(label, 13, -21, 48, paper, paper, 1, "center", 194);
        if (hold) {
          rect(-111, -37, 9, 30, 2, cream);
          rect(-96, -37, 9, 30, 2, cream);
        } else bun(-106, -20, 22, 0.1, true);
        if (!hold && !win) {
          for (let side of [-1, 1])
            P(side * (195 + 4 * sin(t * 6)), -23, 0, side, 1, () => {
              for (let j = -1; j < 2; j++)
                P(0, j * 19, 0.53 * j, 1, 1, () =>
                  D("M0 0L32 -8L32 8Z", "#ffe45d", ink, 4),
                );
            });
        }
      });
    });
  }

  function ribbon() {
    const ready = game.phase === "ready",
      hold = game.burp > 0,
      win = game.phase === "refill";
    const txt1 = ready
      ? portrait
        ? T("连点投喂，重置前用光额度！", "Tap to use it all before reset!")
        : T(
            "连按空格或点屏幕，重置前喂光额度！",
            "Tap or press SPACE to empty the quota!",
          )
      : hold
        ? T("先别喂！等它张嘴再按", "Wait until its mouth opens!")
        : win
          ? T("额度清空！免费重置又来了…", "Empty! Another free reset…")
          : game.bonus > 0
            ? T("快按！这一口算两块！", "Tap now for a double bite!")
            : T(
                "连按投喂 · 它打嗝时停手",
                "Keep tapping · Pause when it burps",
              );
    const w = portrait ? 600 : 602,
      h = portrait ? 61 : 48,
      y = H - (portrait ? 55 : 35);
    rect(W / 2 - w / 2, y - h / 2, w, h, h / 2, "#13274ae8", "#fed778", 3);
    txt(
      txt1,
      W / 2,
      y - 1,
      portrait ? 24 : 22,
      hold ? "#ffdc5d" : paper,
      null,
      0,
      "center",
      w - 40,
    );
    if (!portrait) {
      txt(
        T("第 " + game.wave + " 轮", "ROUND " + game.wave),
        130,
        y - 1,
        25,
        cream,
        ink,
        6,
      );
      txt(game.points + " PT", W - 126, y - 1, 26, cream, ink, 6);
    } else {
      txt(
        T("第 " + game.wave + " 轮", "ROUND " + game.wave),
        103,
        143,
        24,
        cream,
        ink,
        6,
      );
      txt(game.points + " PT", W - 101, 143, 25, cream, ink, 6);
    }
  }

  function overlay() {
    c.save();
    c.fillStyle = "#0a224472";
    c.fillRect(0, 0, W, H);
    const end = game.phase === "over",
      cy = H / 2;
    P(W / 2, cy, 0, 1, 1, () => {
      rect(-266, -199, 532, 416, 44, "#124276a0");
      rect(
        -266,
        -212,
        532,
        414,
        44,
        G(-150, 160, "#fffff6", "#ffebbf"),
        ink,
        9,
      );
      rect(-252, -198, 504, 386, 37, null, "#ffc651", 5);
      rect(
        -230,
        -238,
        460,
        108,
        40,
        G(-225, -133, "#4ae6db", "#13acc5"),
        ink,
        7,
      );
      txt(
        end ? T("额度重置了！", "RESET TIME!") : T("暂停一下", "PAUSED"),
        0,
        -185,
        46,
        paper,
        ink,
        8,
        "center",
        430,
      );
      if (end) {
        txt(
          high ? T("新纪录！", "NEW BEST!") : T("得分", "SCORE"),
          0,
          -90,
          24,
          "#b85425",
        );
        txt(String(game.points), 0, -26, 81, honey, ink, 10);
        txt(
          T(
            "第 " +
              game.wave +
              " 轮   ·   " +
              game.bestCombo +
              " 连击   ·   " +
              game.perfect +
              " 次双倍",
            "Round " +
              game.wave +
              "  ·  " +
              game.bestCombo +
              " combo  ·  " +
              game.perfect +
              " double",
          ),
          0,
          40,
          23,
          ink,
          null,
          0,
          "center",
          455,
        );
        txt(
          T(
            "还剩 " + game.total + " 块没喂完，下一轮再战！",
            game.total + " cookies left. Try again!",
          ),
          0,
          82,
          18,
          "#804c50",
        );
      } else {
        txt(
          T("连按投喂，打嗝时停手。", "Tap to feed. Pause for burps."),
          0,
          -56,
          27,
          ink,
          null,
          0,
          "center",
          467,
        );
        txt(
          T("张嘴时抢按一下，双倍消耗。", "Tap as it opens for a double bite."),
          0,
          -3,
          24,
          ink,
          null,
          0,
          "center",
          467,
        );
        txt(
          T("点击继续   ·   R 重新开始", "Tap to resume · R to restart"),
          0,
          60,
          19,
          "#804c50",
        );
      }
      rect(-167, 107, 334, 75, 35, "#c23430", ink, 6);
      rect(-167, 101, 334, 69, 34, G(101, 170, "#ff925b", "#ff3938"), ink, 6);
      txt(
        end ? T("再来一局", "REPLAY") : T("继续", "RESUME"),
        0,
        133,
        33,
        paper,
        ink,
        4,
      );
    });
    c.restore();
  }
  function draw() {
    if (!scene) layout(W, H);
    const ready = game.phase === "ready";
    t =
      motion || still
        ? 0
        : ready
          ? performance.now() / 1000
          : anchorTime + game.time;
    buttons = [];
    const { ax, ay, as, gx, gy, gs, ground: y } = scene,
      shake = sample("shake", "spring");
    scenery(t);
    c.save();
    c.translate(shake * 6, shake * 5);
    if (!portrait) {
      sparkle(82, 238, 0.68);
      sparkle(629, 394, 0.55);
      sparkle(1149, 286, 0.64);
    }
    {
      dragon(t, ax, ay, as);
      keeper(t, gx, gy, gs);
    }
    if (ready) {
      for (let j = 0; j < 3; j++) {
        let u = (j + 0.4) / 3.35;
        const x = portrait ? mouth.x + 168 + u * 75 : mouth.x + 107 + u * 237,
          y = portrait
            ? mouth.y - 44 + u * 115
            : mouth.y - 35 - 83 * sin(u * 2.78);
        bun(
          x,
          y + 6 * sin(t * 4 + j),
          22 + j * 4,
          -0.5 + j * 0.46 + sin(t * 4 + j) * 0.09,
        );
      }
    } else {
      for (const f of flight) {
        if (f.age < 0) continue;
        const u = clamp(f.age / f.duration),
          x =
            launch.x * (1 - u) +
            mouth.x * u +
            (portrait ? -126 : 24) * sin(PI * u),
          y =
            launch.y * (1 - u) +
            mouth.y * u -
            (portrait ? 90 : 138) * sin(PI * u);
        for (let k = 1; k < 4; k++)
          E(x + k * 14, y + k * 6, 13 - k * 3, 10 - k * 2, "#fffbd69c");
        bun(x, y, 33 - 11 * u, f.rnd * 0.5 + u * 4.6, f.bonus);
      }
    }
    counter(y);
    button(t);
    const press = sample("press", "impact");
    if (press > 0) {
      P(btn.x, btn.y - 16, 0, 1, 1, () => {
        c.globalAlpha = press;
        for (const side of [-1, 1])
          for (let k = -1; k <= 1; k++)
            P(side * 172, k * 25, k * 0.49 * side, side, 1, () =>
              stroke(
                "M12 0L" + (68 + 24 * (1 - press)) + " 0",
                k === 0 ? cream : honey,
                6,
              ),
            );
      });
    }
    c.restore();
    bubble(portrait ? W - 152 : 616, portrait ? ay - 56 : 196, t);
    if (game.phase === "play" && game.streak >= 2) {
      const k =
        1 + 0.21 * sample("cheek", "swell") + 0.23 * sample("reward", "swell");
      const x = portrait ? 133 : 552,
        yy = portrait ? gy - 45 : 445;
      P(x, yy, -0.116, k, k, () => {
        txt("×" + game.streak, 0, 0, 48, "#ffe656", ink, 9);
        txt("COMBO", 0, 36, 19, cream, ink, 6);
      });
    }
    if (game.phase === "refill") {
      P(W / 2, portrait ? H / 2 : 332, -0.1, 1, 1, () => {
        txt(T("吃光啦！", "ALL GONE!"), 0, 4, 78, ink, ink, 16);
        txt(T("吃光啦！", "ALL GONE!"), 0, -3, 78, honey, ink, 10);
      });
    }
    for (let p of juice.particles) {
      c.save();
      c.globalAlpha = clamp((1 - p.time / p.ttl) * 2);
      const r = p.size * (1 - (0.6 * p.time) / p.ttl);
      if (p.kind === "crumb")
        E(p.x, p.y, r, r * 0.73, p.color, "#bb5a24", 2, p.angle);
      else S(p.x, p.y, r, p.color, ink, 2, 5, 0.5, p.angle);
      c.restore();
    }
    for (const p of pops) {
      c.save();
      c.globalAlpha = clamp((0.59 - p.age) * 5);
      txt(
        p.str,
        p.x,
        p.y - (motion ? 0 : 68 * p.age),
        portrait ? 34 : 36,
        p.col,
        ink,
        8,
      );
      c.restore();
    }
    ui(t);
    ribbon();
    if (pause || game.phase === "over") {
      buttons = [];
      overlay();
    }
  }
  return {
    width: W,
    height: H,
    lang: T("zh-CN", "en"),
    title: T("Token 大胃王", "Token Feast"),
    hint: T(
      "空格连按投喂，打嗝时停手，P 暂停，R 重来，L 切换语言",
      "Tap to feed. Stop during burps. P pause, R restart, L language.",
    ),
    background: "#122949",
    layout,
    action,
    draw,
    tick,
    reset,
    status: () =>
      [
        pause ? "pause" : game.phase,
        game.wave,
        game.total,
        game.streak,
        game.burp > 0 ? "burp" : game.bonus > 0 ? "double" : "eat",
        game.points,
        game.misses,
        game.perfect,
      ].join(" "),
  };
}
