// Whalewind. Compressed time and imaginary units for an arcade glider.
const directions = [
  { id: "coral", title: "鲸落薄暮", note: "大块暮云与金粉海面。" },
  { id: "night", title: "深海蓝时", note: "冷调星夜的灯塔航道。" },
];
function liftRules(level = 0) {
  const route = [
    {
      distance: 660,
      wind: 0,
      height: 119,
      time: 14,
      columns: [[217, 54, 39]],
      lee: 480,
    },
    {
      distance: 895,
      wind: -14,
      height: 80,
      time: 19,
      columns: [
        [201, 58, 43],
        [585, 44, 42],
      ],
      lee: 443,
    },
    {
      distance: 1200,
      wind: -24,
      height: 76,
      time: 27,
      columns: [
        [238, 57, 46],
        [704, 56, 48],
        [980, 39, 35],
      ],
      lee: 524,
    },
  ][level];
  const state = {
    x: 0,
    h: route.height,
    v: 76,
    target: 2,
    circle: false,
    stall: 0,
    phase: "ready",
    seconds: route.time,
    elapsed: 0,
    vertical: 0,
    wet: false,
    released: -10,
  };
  function air(x, h) {
    let lift = 0;
    for (const [center, width, power] of route.columns)
      lift += power * Math.exp(-(((x - center) / width) ** 2));
    return (
      lift * Math.max(0, 1 - h / 420) -
      9 * Math.exp(-(((x - route.lee) / 63) ** 2))
    );
  }
  function polar(v) {
    return v < 30 ? 55 + 2 * (30 - v) : 9 + 0.0048 * (v - 47) ** 2;
  }
  function command(a) {
    const s = state;
    if (a === "water") {
      if (s.phase === "ready") s.wet = !s.wet;
      else if (s.phase === "fly" && s.wet) {
        s.wet = false;
        s.released = s.elapsed;
      }
      return;
    }
    if (
      (s.phase !== "ready" && s.phase !== "fly") ||
      !["launch", "slower", "faster", "turn"].includes(a)
    )
      return;
    s.phase = "fly";
    if (a === "turn") s.circle = !s.circle;
    if (a === "slower") s.target = Math.max(0, s.target - 1);
    if (a === "faster") s.target = Math.min(3, s.target + 1);
  }
  function tick(dt) {
    const s = state;
    if (s.phase !== "fly") return;
    s.elapsed += dt;
    s.seconds = Math.max(0, route.time - s.elapsed);
    const scale = s.wet ? 1.2 : 1;
    s.v +=
      ([18, 48, 76, 108][s.target] * scale - s.v) * (1 - Math.exp(-4 * dt));
    s.stall = s.v < 30 * scale ? s.stall + dt : 0;
    const ground = s.circle ? 0 : Math.max(0, s.v + route.wind);
    s.vertical =
      air(s.x, s.h) - scale * polar(s.v / scale) - (s.circle ? 3 : 0);
    s.x += dt * ground;
    s.h = Math.min(345, s.h + s.vertical * dt);
    if (s.stall > 1.15) s.phase = "stall";
    else if (s.h <= 0) s.phase = "water";
    else if (s.x >= route.distance) {
      s.x = route.distance;
      s.phase = "win";
    } else if (s.seconds <= 0) s.phase = "fog";
  }
  return { route, state, air, polar, command, tick };
}
function createGame({
  ctx: c,
  input,
  path,
  text,
  rect,
  dot,
  cue,
  motion,
  look,
}) {
  const plate = backdropKit("lift"),
    cast = backdropKit("lift-cast");
  const cells = [
    [24, 135, 587, 179],
    [658, 94, 568, 260],
    [27, 451, 584, 288],
    [659, 511, 568, 242],
    [27, 903, 584, 256],
    [637, 891, 588, 249],
  ];
  // Register at the eye. Let fins and flukes extend naturally beyond the resting outline.
  const eyes = [
    [490, 186],
    [1106, 166],
    [488, 582],
    [1106, 587],
    [485, 992],
    [1107, 956],
  ];
  const swim = poseKit(
    [
      [0, 20],
      [1, 14],
      [2, 18],
      [1, 11],
      [0, 13],
      [3, 15],
      [4, 18],
      [3, 11],
    ].map(([id, ticks]) => ({ id, ticks })),
  );
  let swimTime = 0;
  const { PI, cos, sin } = Math,
    ink = "#172339",
    cream = "#fff4d6",
    accent = "#ffb566",
    mint = "#5ef6dc",
    rose = "#f0726f";
  let zh =
    globalThis.location?.hash === "#zh" ||
    (globalThis.location?.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  let game,
    s,
    W = 960,
    H = 600,
    sea,
    t = 0,
    portrait = false,
    level = 0,
    trail = [];
  function start(i) {
    level = i;
    swimTime = 0;
    game = liftRules(i);
    s = game.state;

    trail = [];
  }
  start(0);
  const reset = () => start(level);
  function transform() {
    sea = portrait ? 550 : 410;
  }
  transform();
  function line(color, w, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function print(q, x, y, sz = 17, color = cream, align = "left") {
    text(q, x, y, "bold " + sz + "px system-ui", color, align);
  }
  const sx = (u) => 54 + ((W - 108) * u) / game.route.distance;
  const sy = (h) => sea - 17 - h * ((sea - 122) / 345);
  function action(type, key) {
    if (type === "down") {
      if (input.y < 65 && input.x > W - 70) key = "KeyL";
      else if (input.x < 174 && Math.abs(input.y - H + 171) < 24) key = "KeyB";
      else if (input.y > H - 100) {
        const j = Math.floor((input.x / W) * 4);
        key = ["ArrowLeft", "ArrowRight", "KeyR", "Space"][j];
      } else key = "Space";
    } else if (type !== "key") return;
    if (key === "KeyL") {
      zh = !zh;
      return;
    }
    if (key === "KeyR") {
      reset();
      return;
    }
    if (s.phase !== "ready" && s.phase !== "fly") {
      if (key === "Space" || key === "Enter")
        start(s.phase === "win" ? (level + 1) % 3 : level);
      return;
    }
    let cmd = {
      KeyB: "water",
      ArrowLeft: "slower",
      ArrowRight: "faster",
      Space: s.phase === "ready" ? "launch" : "turn",
      Enter: s.phase === "ready" ? "launch" : "turn",
    }[key];
    if (!cmd) return;
    game.command(cmd);
    cue(s.circle ? 520 : 320, 590, 58);
  }
  function tick(dt) {
    if (!motion) {
      t += dt;
      swimTime += dt * (s.circle ? 1.48 : s.stall ? 0.6 : 1);
    }
    if (s.phase !== "fly") return;
    game.tick(dt);
    if (s.phase !== "fly")
      cue(
        s.phase === "win" ? 390 : 160,
        s.phase === "win" ? 880 : 51,
        220,
        s.phase === "win" ? "success" : "miss",
      );
    trail.push([sx(s.x), sy(s.h)]);
    if (trail.length > 90) trail.shift();
  }
  function gradient(a, b, ...colors) {
    const g = c.createLinearGradient(0, a, 0, b);
    colors.forEach((v, j) => g.addColorStop(j / (colors.length - 1), v));
    return g;
  }
  function background() {
    const bottom = H - 148;
    plate.paint(c, 0, 66, W, bottom - 66, 0.52, 1);
    if (level === 2 || look === "night")
      rect(0, 66, W, bottom - 66, "#15134278");
    else if (level === 1) rect(0, 66, W, bottom - 66, "#45598426");
    for (let j = 0; j < 42; j++) {
      const x = W * 0.37 + sin(j * 571 + t * 0.84) * 74,
        y = sea - 5 + j * 1.2;
      line("#ffe8a96a", 1.4, x, y, x + 21 + 10 * sin(j + t), y);
    }
    rect(
      0,
      bottom - 40,
      W,
      40,
      gradient(bottom - 40, bottom, "#17233900", "#172339dc"),
    );
  }
  function whale() {
    const id =
      s.phase === "win"
        ? 5
        : s.phase === "water" || s.phase === "stall"
          ? 4
          : motion
            ? s.circle
              ? 2
              : 0
            : swim.sample(swimTime).frame.id;
    const box = cells[id],
      eye = eyes[id];
    const pivot = [(eye[0] - box[0]) / box[2], (eye[1] - box[1]) / box[3]];
    const scale = portrait ? 0.56 : 0.702;
    const x = W * (0.62 + (0.115 * s.x) / game.route.distance),
      y = sea * 0.493 + sin(swimTime * 3.14) * 8;
    cast.part(c, box, [x, y], box[2] * scale, {
      pivot,
      angle: s.phase === "water" ? 0.17 : s.circle ? -0.075 : 0,
    });
    if (!motion && s.circle)
      for (let j = 0; j < 18; j++) {
        const p = (t * 0.93 + j / 18) % 1;
        dot(
          x - 53 - p * 12 * sin(j * 17),
          y - 33 - p * 51,
          1.25 + p * 1.52,
          "#fff4cf92",
        );
      }
  }
  function aircraft() {
    let x = sx(s.x),
      y = sy(s.h);
    if (s.circle) {
      x += 12 * sin(s.elapsed * 3);
      y += 3 * cos(s.elapsed * 3);
    }
    trail.forEach(([u, v], i) => {
      if (!(i % 3)) dot(u, v, (2.5 * i) / 90, "#fff8d9a6");
    });
    c.save();
    c.translate(x, y);
    c.rotate(-Math.atan2(s.vertical, s.v) * 0.55);
    const bank = s.circle ? 0.58 + 0.38 * sin(s.elapsed * 3) : 0.91;
    c.scale(portrait ? 0.65 : 1, portrait ? 0.65 : 1);
    c.save();
    c.translate(0, 12);
    const bob = sin(t * 3) * 1.3,
      dive = Math.min(1, Math.max(-1, -s.vertical / 20)),
      bend = s.circle ? 9 : 0;
    line(ink, 2, -19, -23, -2, 11, 23, -23);
    line(ink, 2, 5, -22, 18, 7, 4, 7);
    line(ink, 6, -6, 9, -16, 12 + bend * 0.3, -27, 9 + dive * 7);
    line("#9d432d", 4, -26, 9 + dive * 7, -30, 11 + dive * 7);
    path("M-12 4Q-6 -4 7 2L12 10Q-6 21 -14 10Z", "#d74c31", ink, 1.3);
    line("#edb355", 2, -9, 6, 2, 11);
    line(ink, 5, 3, 4, 9, 9 + bend * 0.4, 17, 6);
    line(rose, 3, 3, 4, 9, 9 + bend * 0.4, 17, 6);
    dot(17, 6, 2.6, cream);
    if (s.wet) {
      rect(-8, 13, 17, 8, ink, 3);
      rect(-6, 14, 13, 5, mint, 2);
    }
    for (let j = 0; j < 29; j++) {
      const p = s.elapsed - s.released - j * 0.013;
      if (p > 0 && p < 1.2)
        dot(-p * 92 + sin(j) * 6, 16 + 48 * p * p + j * 0.35, 2.4 - p, mint);
    }
    c.save();
    c.translate(6, -3 + bob);
    c.rotate(dive * 0.45);
    dot(0, 0, 8.6, ink);
    dot(0, 0, 7.5, accent);
    rect(1, -3, 8, 7, "#2c5365", 3);
    line(cream, 1.3, 3, -2, 7, -2);
    dot(-5, 2, 3, rose);
    path("M-6 -6Q-3 -8 2 -6L-2 -4Z", cream);
    c.restore();
    line(
      rose,
      3,
      4,
      4,
      -11,
      5,
      -21,
      4 + sin(t * 11) * 3,
      -38,
      6 + sin(t * 9) * 4,
    );
    c.restore();
    c.save();
    c.translate(0, -11);
    c.scale(1, bank);
    path("M-53 -24L53 0L-40 22L-19 0Z", cream, ink, 2.4);
    path("M-46 -20L41 0L-22 -1Z", "#ec6248");
    path("M-18 1L50 0L-38 20Z", "#ffd352");
    for (let j = 0; j < 4; j++)
      line("#722d5570", 1, -18 + j * 13, 0, -44 + j * 18, -20 + j * 4.7);
    line(ink, 2, -45, -20, -21, 0, -37, 19);
    c.restore();
    line("#e4eaf0", 1, -18, -10, -36, -18, -45, -13, -59, -18);
    c.restore();
  }
  function draw() {
    background();
    c.lineCap = "round";
    whale();
    const R = game.route,
      px = sx(s.x),
      py = sy(s.h);
    for (const [j, [x, w]] of R.columns.entries()) {
      let a = sx(x),
        width = sx(w) - sx(0);
      rect(
        a - width,
        100,
        width * 2,
        sea - 100,
        gradient(100, sea, "#74ffff00", "#a4feda6e", "#7ff8ec26"),
      );
      for (let k = 0; k < 18; k++) {
        const v = (t * 0.32 + k * 0.279) % 1,
          X = a + sin(11 * v + k) * width * (1 - v * 0.55),
          y = sea - 13 - (sea - 126) * v;
        line("#b3ffffb0", 1.6, X, y, X + 3, y - 12);
      }
      for (let y = 167; y < sea - 30; y += 64)
        line("#c4ffe5", 2, a - 7, y + 6, a, y, a + 7, y + 6);
      dot(a, sea, 5, mint);
    }
    const lx = sx(R.lee);
    for (let y = 194; y < sea - 15; y += 52)
      line("#ff8f68", 3, lx - 6, y, lx, y + 6, lx + 6, y);
    const finish = sx(R.distance);
    c.save();
    c.translate(finish, sea - 83);
    c.rotate(0.16 * sin(t * 2));
    const beam = c.createLinearGradient(0, 0, -190, 0);
    beam.addColorStop(0, "#ffdc89bf");
    beam.addColorStop(1, "#ffe9bf00");
    path("M0 0L-190 -41L-190 29Z", beam);
    c.restore();
    line(cream, 3, finish, sea, finish, sea - 108);
    rect(finish - 14, sea - 74, 28, 73, cream, 2);
    rect(finish - 15, sea - 47, 30, 21, rose);
    rect(finish - 17, sea - 91, 34, 19, ink);
    rect(finish - 13, sea - 88, 26, 10, accent);
    dot(finish, sea - 100, 7, accent);
    dot(finish, sea - 100, 4, cream);
    for (let j = 0; j < 3; j++)
      rect(finish - 3, sea - 68 + j * 19, 6, 10, ink, 3);
    line(ink, 2, finish - 22, sea - 75, finish + 22, sea - 75);
    for (let j = -3; j <= 3; j++)
      line(ink, 1, finish + j * 7, sea - 75, finish + j * 7, sea - 80);
    for (let j = 0; j < 30; j++)
      line(
        "#ffcb8660",
        1.6,
        finish - 18 + sin(j) * 19,
        sea + j * 1.1,
        finish + 14 + sin(t + j) * 19,
        sea + j * 1.1,
      );
    aircraft();
    rect(0, 0, W, 67, ink);
    print(T("风鲸航线", "Whalewind"), 20, 33, portrait ? 23 : 26);
    print("0" + (level + 1) + " / 03", W * 0.43, 33, 15, mint);
    print(
      T("雾来前 ", "Fog in ") + Math.ceil(s.seconds) + "s",
      W - 87,
      33,
      17,
      s.seconds <= 4 ? rose : cream,
      "right",
    );
    rect(W - 66, 12, 50, 42, "#304763", 7);
    print(T("EN", "中"), W - 41, 33, 17, cream, "center");
    let status = T(
      "飞到灯塔 · 绿箭头上升，红箭头下沉",
      "Reach the beacon · green lifts, red sinks",
    );
    if (s.phase === "fly")
      status = s.stall
        ? T("失速！立刻加速", "Stall! Speed up")
        : s.circle
          ? T("盘旋中 · 再按一次恢复前进", "Circling · tap again to advance")
          : game.air(s.x, s.h) > 15
            ? T("气流上升，适合盘旋", "Lift! Circle to climb")
            : T("顺着云路向前", "Follow the sky lane");
    if (s.phase === "water")
      status = T(
        "迫降海面 · 先在绿箭头处盘旋",
        "Splashdown · circle in green lift",
      );
    if (s.phase === "fog")
      status = T(
        "雾已封航 · 少绕几圈再来",
        "Fogbound · spend less time circling",
      );
    if (s.phase === "stall")
      status = T("失速迫降 · 空速过低", "Stall · speed too low");
    if (s.phase === "win")
      status =
        level === 2
          ? T("鲸群已归航！", "The pod is home!")
          : T("已抵达灯塔，准备下一程", "Beacon reached · next voyage");
    const sw = portrait ? 418 : 482;
    rect(W / 2 - sw / 2, 81, sw, 40, "#11213bd9", 20);
    print(status, W / 2, 101, 16, cream, "center");
    rect(0, H - 148, W, 148, ink);
    const info = [
      T("高度 ", "Alt ") + Math.floor(Math.max(0, s.h)),
      T("升降 ", "V/S ") + (s.vertical > 0 ? "+" : "") + Math.round(s.vertical),
      T("空速 ", "Air ") + Math.round(s.v),
      T("剩余 ", "Left ") + Math.ceil(R.distance - s.x),
    ];
    info.forEach((q, j) =>
      print(
        q,
        (W * (j + 0.5)) / 4,
        H - 117,
        portrait ? 16 : 20,
        j === 1 ? (s.vertical >= 0 ? mint : rose) : cream,
        "center",
      ),
    );
    rect(12, H - 191, 156, 40, s.wet ? mint : "#324264", 12);
    print(
      s.wet
        ? T("卸下水载", "Drop ballast")
        : s.phase === "ready"
          ? T("加水配重", "Add ballast")
          : T("轻载", "Light"),
      90,
      H - 171,
      16,
      s.wet ? ink : cream,
      "center",
    );
    print(
      T("逆风 ", "Headwind ") +
        -R.wind +
        (s.wet
          ? T(" · 高速，爬升慢，失速 36", " · Fast, weak climb · stall 36")
          : T(" · 水载提速，爬升变慢", " · Ballast trades climb for speed")),
      W / 2 + 84,
      H - 171,
      portrait ? 13 : 16,
      cream,
      "center",
    );
    const buttons = [
      T("− 减速", "− Slow"),
      T("+ 加速", "+ Fast"),
      T("重来", "Reset"),
      s.phase === "ready"
        ? T("起飞", "Fly")
        : s.phase === "fly"
          ? s.circle
            ? T("直飞", "Go")
            : T("盘旋", "Circle")
          : s.phase === "win"
            ? level === 2
              ? T("再玩", "Replay")
              : T("下一程", "Next")
            : T("重试", "Retry"),
    ];
    buttons.forEach((b, j) => {
      let x = (j * W) / 4 + 7,
        y = H - 87,
        w = W / 4 - 14;
      rect(x, y, w, 62, j === 3 ? accent : "#2b4260", 14);
      print(
        b,
        x + w / 2,
        y + 30,
        portrait ? 18 : 20,
        j === 3 ? ink : cream,
        "center",
      );
    });
  }
  return {
    ready: Promise.all([plate.ready, cast.ready]),
    title: T("风鲸航线", "Whalewind"),
    hint: T("飞向灯塔", "Fly to the beacon"),
    lang: zh ? "zh-CN" : "en",
    width: W,
    height: H,
    action,
    tick,
    draw,
    reset,
    layout(w, h) {
      portrait = w / h < 1.2;
      W = portrait ? 480 : 960;
      H = portrait ? 760 : 600;
      transform();
      return { width: W, height: H };
    },
    status: () =>
      [
        s.phase,
        level + 1,
        s.target,
        s.circle ? "turn" : "go",
        zh ? "zh" : "en",
        s.wet ? "wet" : "light",
      ].join(" "),
  };
}
