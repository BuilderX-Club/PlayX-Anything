// Brine Bay. A fictional island with a deterministic teaching atmosphere.
const directions = [
  { id: "blue", title: "湖蓝盐田", note: "青绿海面与珊瑚红屋顶。" },
  { id: "print", title: "靛青航海图", note: "靛蓝山体、铜色帆面。" },
];
function brineRules(seed = 0) {
  // Each tide starts with the same readings. The gradients differ.
  const tides = [
    [4, -23, -1, 10],
    [-4, 20, 1, -20],
    [-6, 22, 4, -38],
    [2, -12, 2, 18],
    [-3, 18, 1, -20],
    [3, -15, 2, 22],
  ];
  const state = {
    day: 0,
    samples: 0,
    beds: 2,
    hold: false,
    brine: 0,
    pump: false,
    total: 0,
    phase: "plan",
    target: 39,
    report: null,
  };
  const s = state;
  function reading(day, step) {
    const index = (seed + day) % tides.length;
    const [dp, dc, dw, dr] = tides[index],
      f = step / 2;
    // The afternoon can reverse a noon trend. Costly extra readings resolve it.
    if (step === 1 && (index === 2 || index === 4 || index === 5))
      return { p: 1010.5, cloud: 56, wind: 5, direction: 99 };
    return {
      p: 1012 + dp * f,
      cloud: Math.max(0, Math.min(100, 45 + dc * f)),
      wind: 4 + dw * f,
      direction: 96 + dr * f,
    };
  }
  function project() {
    if (!s.samples) return null;
    const a = reading(s.day, 0),
      b = reading(s.day, s.samples);
    return Object.fromEntries(
      Object.keys(a).map((k) => [k, a[k] + ((b[k] - a[k]) * 4) / s.samples]),
    );
  }
  function outcome(a) {
    if (a.wind >= 10 && a.p < 1012) return "gale";
    if (a.p < 1012 && a.cloud >= 70) return "rain";
    return "fair";
  }
  function commit() {
    if (s.phase !== "plan") return;
    const sky = reading(s.day, 4),
      weather = outcome(sky);
    let crop = s.beds * { fair: 4, rain: -2, gale: -4 }[weather] + (3 - s.beds);
    const pump = s.pump ? (sky.wind >= 10 ? -6 : sky.wind >= 6 ? 4 : -2) : 0;
    // Only open beds expose stored brine. A sunny harvest can mature one batch per bed.
    const used = Math.min(s.beds, s.brine);
    if (weather !== "fair") s.brine -= used;
    else if (s.hold) {
      const save = Math.min(3 - s.brine, s.beds);
      s.brine += save;
      crop -= save * 2;
    } else {
      s.brine -= used;
      crop += 4 * used;
    }
    s.hold = false;
    const net = crop + pump - s.samples;
    s.total += net;
    s.report = { weather, sky, net, crop, pump, fee: s.samples };
    s.phase = s.day < 5 ? "report" : s.total >= s.target ? "won" : "lost";
  }
  function action(cmd) {
    if (s.phase === "report") {
      if (cmd === "send") {
        s.day++;
        s.samples = 0;
        s.phase = "plan";
        s.report = null;
      }
      return;
    }
    if (s.phase !== "plan") return;
    if (cmd === "store") s.hold = !s.hold;
    if (cmd === "sample") s.samples = Math.min(2, s.samples + 1);
    if (cmd === "beds") s.beds = (s.beds + 1) % 4;
    if (cmd === "pump") s.pump = !s.pump;
    if (cmd === "send") commit();
  }
  return { state, reading, project, outcome, action };
}
// Source poses were drawn together, not snapped to a machine grid.
// Measured full-body rectangles followed by front boot, ground and blade X.
// Keep a common source-pixel scale, including for the crouched work pose.
function saltPerformance() {
  const cels = [
    // x, y, width, height, planted ankle x, sole y, rake tip x
    [70, 1, 303, 414, 218, 405, 309],
    [480, 1, 294, 414, 631, 405, 716],
    [895, 1, 302, 414, 1048, 405, 1137],
    [25, 420, 361, 407, 241, 809, 332],
    [408, 420, 444, 407, 654, 809, 801],
    [872, 420, 316, 407, 1072, 809, 1130],
    [69, 832, 306, 421, 242, 1239, 312],
    [418, 832, 414, 421, 657, 1239, 766],
    [920, 832, 277, 421, 1050, 1239, 1129],
  ].map(([x, y, w, h, heel, sole, blade], id) => ({
    id,
    box: [x, y, w, h],
    pivot: [(heel - x) / w, (sole - y) / h],
    blade: [(blade - x) / w, (sole - y) / h],
  }));
  const sheet = (entries, loop = false) =>
    poseKit(
      entries.map(([id, ticks]) => ({ ...cels[id], ticks })),
      { loop },
    );
  const books = {
    idle: sheet(
      [
        [0, 104],
        [1, 28],
        [0, 66],
        [3, 10],
        [4, 12],
        [3, 6],
        [5, 13],
        [0, 55],
      ],
      true,
    ),
    read: sheet([
      [1, 8],
      [2, 42],
      [1, 10],
      [0, 13],
    ]),
    work: sheet([
      [3, 8],
      [4, 13],
      [3, 5],
      [5, 12],
      [0, 10],
    ]),
    brace: sheet([
      [1, 5],
      [7, 35],
      [2, 14],
      [1, 8],
      [0, 10],
    ]),
    gain: sheet([
      [3, 5],
      [4, 8],
      [3, 4],
      [5, 7],
      [6, 24],
    ]),
    gale: sheet([
      [2, 6],
      [1, 5],
      [7, 32],
    ]),
    loss: sheet([
      [1, 11],
      [8, 41],
    ]),
    safe: sheet([
      [1, 12],
      [0, 35],
    ]),
  };
  // A report is held until acknowledged. Reading and work hand back to idle.
  function select(cmd, s) {
    if (s.phase === "won") return "gain";
    if (s.phase === "lost") return "loss";
    if (s.report)
      return s.report.weather === "gale"
        ? "gale"
        : s.report.net > 0
          ? "gain"
          : s.report.net < 0
            ? "loss"
            : "safe";
    if (cmd === "sample") return "read";
    if (cmd === "pump") return s.pump ? "brace" : "read";
    return cmd === "beds" || cmd === "store" ? "work" : "idle";
  }
  const still = {
    idle: 0,
    read: 2,
    work: 3,
    brace: 7,
    gain: 6,
    gale: 7,
    loss: 8,
    safe: 0,
  };
  function sample(name, age, reduced = false) {
    if (reduced) return { frame: cels[still[name]], u: 0 };
    const book = books[name],
      pose = book.sample(age);
    if (pose.done && ["read", "work", "brace"].includes(name))
      return books.idle.sample(age - book.duration);
    return pose;
  }
  return { select, sample, cels };
}
function createGame({
  ctx: c,
  path,
  input,
  text,
  rect,
  dot,
  cue,
  motion,
  look,
}) {
  const plate = backdropKit("fronts");
  const cast = backdropKit("fronts-cast"),
    actor = saltPerformance();
  let gesture = "idle",
    elapsed = 0;
  let zh =
    globalThis.location?.hash === "#zh" ||
    (globalThis.location?.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const { PI, sin } = Math;
  const ink = "#123a46",
    paper = "#fff6dc",
    wood = "#a75838",
    mint = "#68efd9",
    hot = "#ed6440";
  let seed = 0,
    g,
    s,
    W = 960,
    H = 600,
    portrait = false,
    t = 0,
    angle = 0,
    past,
    blend = 1;
  const panel = () => (portrait ? 316 : 270);
  const weatherName = (w) =>
    ({
      fair: T("晴", "Clear"),
      rain: T("雨", "Rain"),
      gale: T("风暴", "Gale"),
    })[w];
  const measure = () => (s.report ? s.report.sky : g.reading(s.day, s.samples));
  function start() {
    gesture = "idle";
    elapsed = 0;
    g = brineRules(seed);
    s = g.state;
    past = measure();
    blend = 1;
  }
  start();
  function action(kind, key) {
    if (kind === "down") {
      if (input.x > W - 66 && input.y < 62) key = "KeyL";
      else if (input.x > W - 160 && input.y >= 61 && input.y <= 116)
        key = "KeyB";
      else if (input.y >= H - (portrait ? 146 : 85)) {
        const index = portrait
          ? (input.y < H - 75 ? 0 : 2) + (input.x > W / 2 ? 1 : 0)
          : Math.floor((input.x / W) * 4);
        key = ["Digit1", "Digit2", "Digit3", "Space"][index];
      } else return;
    } else if (kind !== "key") return;
    if (key === "KeyL") {
      zh = !zh;
      return;
    }
    const cmd = {
      KeyB: "store",
      Digit1: "sample",
      Digit2: "beds",
      Digit3: "pump",
      Space: "send",
      Enter: "send",
    }[key];
    if (!cmd) return;
    if (s.phase === "won" || s.phase === "lost") {
      if (cmd === "send") {
        seed = (seed + 1) % 6;
        start();
      }
      return;
    }
    if (s.phase === "report" && cmd !== "send") return;
    past = measure();
    g.action(cmd);
    gesture = actor.select(cmd, s);
    elapsed = 0;
    blend = motion ? 1 : 0;
    cue(cmd === "send" ? 300 : 600, s.report?.net < 0 ? 95 : 800, 120);
  }
  function tick(dt) {
    if (!motion) {
      t += dt;
      angle += dt * (s.pump ? 1 : 0.05) * measure().wind * 0.41;
    }
    elapsed += dt;
    blend = Math.min(1, blend + dt * 2.7);
  }
  function line(color, w, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function poly(color, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.fillStyle = color;
    c.fill();
  }
  function label(q, x, y, size = 15, color = ink, align = "left") {
    text(q, x, y, "bold " + size + "px system-ui", color, align);
  }
  function drawWorker(bottom) {
    // The landing, cast and work surface share a single ground line.
    const { frame, u } = actor.sample(gesture, elapsed, motion);
    const scale = portrait ? 0.412 : 0.444;
    const deck = bottom - 24,
      edge = W * 0.4 - 3,
      ankle = portrait ? 106 : W * 0.246;
    c.save();
    c.translate(0, deck);
    path(
      "M0 -1L" + edge + " -1L" + (edge - 9) + " 25L0 25Z",
      "#654232",
      "#3b3535",
      1.5,
    );
    for (let j = 0; j < 3; j++) {
      let y = 6 + j * 7;
      line("#aa7152", 1.25, 0, y, edge - y * 0.38, y);
      for (let k = 0; k < 8; k++) {
        let x = (k * 51 + j * 83) % Math.max(10, edge - 55);
        line("#cb8c5544", 1, x, y - 2, x + 10, y - 3, x + 28, y - 2);
      }
    }
    for (let j = 0; j < edge; j += 34) {
      const w = Math.min(edge - j, 34);
      poly("#c68e57", j, -8, j + w - 4, -8, j + w, 3, j, 3);
      line("#ffe1a2", 1.5, j, 2, j + w, 2);
      dot(j + 6, 0, 1.35, "#513b2e");
    }
    for (let j = 0; j < s.brine; j++) {
      c.save();
      c.translate(12 + 16 * j, 22);
      path(
        "M-6 0Q-9 -13 -3 -17L-5 -20L4 -20L2 -17Q9 -12 6 0Z",
        "#f4ce7e",
        "#784c37",
        1.4,
      );
      line("#b05b32", 2, -6, -10, 6, -10);
      dot(1, -7, 2.5, "#694232");
      c.restore();
    }
    c.beginPath();
    c.ellipse(ankle - 24, -0.5, portrait ? 45 : 53, 3, 0, 0, 2 * PI);
    c.fillStyle = "#4a2e365e";
    c.fill();
    // A low drying ridge gives the paddle a visible contact surface.
    c.save();
    c.translate(ankle + (portrait ? 46 : 59), -0.6);
    path(
      "M-26 0L-20 -2Q-12 -2 -9 -5Q-5 -9 1 -7L3 -9L11 -5L21 -3L26 0Z",
      "#fff5db",
      "#b58962",
      0.8,
    );
    path("M-8 -1L1 -7L11 -5L24 0Z", "#dac59e");
    c.restore();
    const local = cast.part(c, frame.box, [ankle, 0], frame.box[2] * scale, {
      pivot: frame.pivot,
    });
    // A full pose owns its tool. Secondary salt flecks follow the blade, never the hand.
    if (!motion && (frame.id === 4 || frame.id === 5)) {
      const [x, y] = local(...frame.blade);
      for (let j = 0; j < 9; j++) {
        const q = Math.min(1, u * 1.3 - j * 0.04);
        if (q > 0 && q < 1)
          dot(
            x + q * (j - 2) * (frame.id === 4 ? 3 : -3),
            y - sin(q * PI) * (6 + j),
            1.4 * (1 - q) + 0.55,
            paper,
          );
      }
    }
    c.restore();
  }
  function sky() {
    const m = measure();
    const read = (k) => past[k] + (m[k] - past[k]) * blend;
    const thick = read("cloud") / 100,
      wind = read("wind");
    const d = panel(),
      h = d - 82;
    plate.paint(c, 0, 57, W, d - 57, 0.5, 0.38);
    const clouds = c.createLinearGradient(0, 54, 0, d);
    clouds.addColorStop(0, "rgba(21,40,77," + 0.78 * thick ** 2 + ")");
    clouds.addColorStop(1, "rgba(34,48,83," + 0.37 * thick ** 2 + ")");
    rect(0, 57, W, d - 57, clouds);
    if (look === "print") rect(0, 57, W, d - 57, "#2428583b");
    for (let j = 0; j < 7; j++) {
      const x = ((j * 14 + t * wind * 3) % (W + 120)) - 64,
        y = 92 + (j % 3) * 13 + 3 * sin(j + t),
        wing = 6 * sin(t * 4 + j);
      line("#3c4958", 1.6, x - 6, y + wing, x, y, x + 7, y + wing);
    }
    // Working pump stands on the near bank. The older hillside mill is a landmark.
    const M = W * 0.88,
      y = h - 16;
    c.save();
    c.translate(M, y);
    line(ink, 6, -21, 72, -1, -4, 18, 72);
    line("#ce8553", 2, -22, 72, -2, -4, 17, 72);
    for (let j = 0; j < 4; j++)
      line("#514138", 2, -6 - j * 3, 17 + j * 11, 9 + j * 2, 28 + j * 11);
    c.rotate(angle);
    for (let j = 0; j < 9; j++) {
      c.rotate((2 * PI) / 9);
      path(
        "M6 -1L33 -5L39 8L9 4Z",
        s.pump ? "#fcc460" : "#efe4c1",
        "#513932",
        1.3,
      );
      line("#b1785d", 2, 17, 1, 34, 5);
    }
    dot(0, 0, 8, ink);
    dot(0, 0, 5, s.pump ? hot : paper);
    c.restore();
    if (s.pump)
      for (let n = 0; n < 12; n++) {
        const z = (n / 12 + t * 1.7) % 1;
        dot(M - 17 - z * 28, y + 64 - sin(z * PI) * 12, 2, "#ccfff6");
      }
    for (let j = 0; j < 3; j++) {
      const w = portrait ? 75 : 113,
        x = W * 0.4 + j * (w + 6),
        Y = h + 21;
      poly("#694737", x, Y, x + w, Y, x + w + 21, Y + 49, x - 13, Y + 49);
      poly("#d4935d", x, Y, x + w, Y, x + w + 21, Y + 43, x - 13, Y + 43);
      for (let b = 0; b < 9; b++)
        line("#765d40", 1.3, x - 10 + b * 13, Y + 44, x - 9 + b * 13, Y + 48);
      poly(
        j < s.beds ? (j < s.brine ? "#fda88e" : "#a0eedf") : "#345266",
        x + 4,
        Y + 4,
        x + w - 4,
        Y + 4,
        x + w + 15,
        Y + 42,
        x - 7,
        Y + 42,
      );
      if (j < s.beds) {
        for (let p = 0; p < 2; p++) {
          let a = x + 17 + p * (w * 0.42);
          c.save();
          c.translate(a, Y + 31);
          c.scale(portrait ? 0.86 : 1.1, 1);
          path("M-18 -1L-6 -2L2 -20L20 3L6 7L-7 6Z", "#20607242");
          path(
            "M-18 -2L-12 -5L-8 -12L-4 -13L0 -20L6 -19L8 -15L11 -14L19 0Q1 4 -18 -2Z",
            "#fff9d6",
          );
          path("M1 -19L7 -16L12 -9L17 -3L17 0L4 2L6 -5Z", "#d8b399");
          for (let q = 0; q < 14; q++)
            dot(
              sin(q * 57) * (4 + q * 0.8),
              -16 + q,
              1.1,
              q % 2 ? "#ffdca2" : paper,
            );
          c.restore();
        }
      } else {
        for (let p = 0; p < 7; p++)
          line("#758b88", 2, x + 1, Y + 6 + p * 5, x + w, Y + 6 + p * 5);
      }
    }
    drawWorker(d);
    const pole = W * (portrait ? 0.52 : 0.76);
    line(ink, 3, pole, h + 1, pole, 115);
    c.save();
    c.translate(pole, 121);
    c.rotate(((read("direction") - 90) * PI) / 180);
    for (let j = 0; j < 7; j++) {
      let x = j * 8,
        y = sin(j * 0.89 - 6 * t) * j * 0.45 + j * (10 - wind) * 0.35;
      rect(x, y, 9, 16 - j, j % 2 ? paper : hot);
    }
    c.restore();
    if (thick > 0.64)
      rect(
        0,
        57,
        W,
        d - 57,
        "rgba(26,46,78," + Math.min(0.2, (thick - 0.64) * 0.42) + ")",
      );
    if (s.report && s.report.weather !== "fair")
      for (let j = 0; j < 108; j++) {
        let x = (j * 337 + t * wind * 18) % W,
          Y = (j * 113 + t * 360) % d;
        line("#e7fcff9a", 1.5, x, Y, x + wind, Y + 15);
      }
  }
  function draw() {
    sky();
    rect(0, 0, W, 57, ink);
    label(T("晒盐湾值班簿", "Brine Bay"), 16, 28, portrait ? 18 : 23, paper);
    label("0" + (s.day + 1) + " / 06", W * 0.43, 28, 16, mint);
    label(
      T("盐 ", "Salt ") + s.total + " / " + s.target,
      W - 77,
      28,
      17,
      s.total < 0 ? "#ffa685" : paper,
      "right",
    );
    rect(W - 61, 8, 50, 41, "#2e5360", 8);
    label(T("EN", "中"), W - 36, 28, 16, paper, "center");
    rect(W - 154, 66, 143, 44, s.hold ? hot : ink, 10);
    label(
      (s.hold ? T("留卤", "Store") : T("收盐", "Collect")) +
        " · " +
        s.brine +
        "/3",
      W - 83,
      88,
      16,
      paper,
      "center",
    );
    const p = panel(),
      narrow = portrait;
    rect(0, p, W, H - p, paper);
    const w = W / 3;
    for (let j = 0; j < 3; j++) {
      const x = w * j + 14,
        key = ["p", "cloud", "wind"][j],
        last = measure()[key];
      const unit = ["hPa", "%", ""][j];
      label(
        [T("气压", "Pressure"), T("云量", "Clouds"), T("风速", "Wind")][j],
        x,
        p + 21,
        15,
      );
      label(last + unit, x + w - 27, p + 21, narrow ? 14 : 17, ink, "right");
      const xx = (k) => x + 9 + ((w - 43) * k) / 3;
      const yy = (v) => p + 74 - (v - [1012, 45, 4][j]) * [3, 0.66, 4.1][j];
      for (let k = 0; k <= 3; k++) {
        const value = k === 3 ? g.reading(s.day, 4) : g.reading(s.day, k);
        line("#e5d7b8", 1, xx(k), p + 39, xx(k), p + 109);
        label(
          ["06", "12", "18", T("明早", "Next")][k],
          xx(k),
          p + 119,
          12,
          k === 3 ? wood : ink,
          "center",
        );
        if (k <= s.samples || (s.report && k === 3)) {
          const Y = yy(value[key]),
            X = xx(k);
          if (k > 0) {
            const prev = k === 3 ? s.samples : k - 1;
            line("#328285", 3, xx(prev), yy(g.reading(s.day, prev)[key]), X, Y);
          }
          dot(X, Y, 4.5, k === 3 ? hot : ink);
        } else label("?", xx(k), p + 74, 17, "#ad987c", "center");
      }
      if (j < 2) rect(w * (j + 1), p + 14, 1, 117, "#dbcead");
    }
    const panelY = p + 139;
    const forecast = g.project();
    let msg, detail, note;
    if (s.report) {
      const a = s.report,
        signed = (v) => (v >= 0 ? "+" : "") + v;
      msg =
        T("明早 · ", "Next · ") +
        weatherName(a.weather) +
        "   " +
        signed(a.net);
      detail =
        T("盐田 ", "Beds ") +
        signed(a.crop) +
        T("   风泵 ", "   Mill ") +
        signed(a.pump) +
        T("   观测 −", "   Readings −") +
        a.fee;
      note =
        s.phase === "won"
          ? T("盐船满载出港！", "Ship loaded!")
          : s.phase === "lost"
            ? T("盐量不足，重开一季。", "Shortfall. Try a new season.")
            : T("点下一天继续", "Continue to the next day");
    } else {
      msg = forecast
        ? (s.samples === 1 && forecast.p === 1006
            ? T("未定 ", "Risk ")
            : T("趋势 ", "Trend ")) +
          forecast.p +
          " hPa  ·  " +
          Math.max(0, Math.min(100, Math.round(forecast.cloud))) +
          "%  ·  " +
          T("风 ", "Wind ") +
          forecast.wind
        : T(
            "先观测，再决定明天怎么晒。",
            "Observe first. Plan tomorrow’s harvest.",
          );
      detail = T(
        "降压且云量 ≥70% 有雨，低压风速 ≥10 为风暴。",
        "Falling + cloud ≥70% = rain. Low + wind ≥10 = gale.",
      );
      note = T(
        "观测 −1。风泵 6–9 得 4，低风 −2，强风 −6。",
        "Read −1. Mill 6–9 +4, below −2, above −6.",
      );
    }
    if ((s.hold || s.brine) && s.phase === "plan")
      note = T(
        "晴天留卤每格扣2，下次晴收加4。雨淋损失，盖好保留。",
        "Store −2 now, clear harvest +4 later. Cover in rain.",
      );
    rect(12, panelY, W - 24, narrow ? 116 : 94, "#e5e2ca", 10);
    label(msg, W / 2, panelY + 20, 18, ink, "center");
    label(
      detail,
      W / 2,
      panelY + (narrow ? 51 : 47),
      narrow ? 14 : 15,
      ink,
      "center",
    );
    label(
      note,
      W / 2,
      panelY + (narrow ? 81 : 71),
      narrow ? 14 : 15,
      wood,
      "center",
    );
    if (narrow) {
      label(
        T(
          "开一格：晴 +4，雨 −2，风暴 −4。盖好 +1。",
          "Open: sun +4, rain −2, gale −4. Closed +1.",
        ),
        W / 2,
        p + 278,
        15,
        ink,
        "center",
      );
    }
    const arr = [
      s.samples === 2
        ? T("已到傍晚", "Dusk")
        : T("观测 ", "Read ") + (s.samples ? "18:00" : "12:00"),
      T("开田 ", "Beds ") + s.beds + " / 3",
      T("风泵 ", "Mill ") + (s.pump ? T("开", "On") : T("关", "Off")),
      s.phase === "report"
        ? T("下一天", "Next day")
        : s.phase === "plan"
          ? T("执行", "Harvest")
          : T("新一季", "Replay"),
    ];
    if (!narrow)
      label(
        T(
          "开一格：晴 +4，雨 −2，风暴 −4。盖好 +1。",
          "Open: sun +4, rain −2, gale −4. Closed +1.",
        ),
        W / 2,
        p + 247,
        14,
        ink,
        "center",
      );
    arr.forEach((q, j) => {
      const w = narrow ? W / 2 : W / 4,
        x = (j % (narrow ? 2 : 4)) * w + 9,
        y = H - 73 - (narrow && j < 2 ? 70 : 0);
      const off =
        j !== 3 && (s.phase !== "plan" || (j === 0 && s.samples === 2));
      rect(x, y, w - 18, 58, j === 3 ? hot : off ? "#c2c8b6" : ink, 10);
      label(q, x + w / 2 - 9, y + 29, 18, off ? ink : paper, "center");
    });
  }
  return {
    ready: Promise.all([plate.ready, cast.ready]),
    width: W,
    height: H,
    title: T("晒盐湾值班簿", "Brine Bay"),
    lang: zh ? "zh-CN" : "en",
    hint: T("观测趋势，安排晒盐", "Watch trends and harvest salt"),
    action,
    tick,
    draw,
    reset: () => {
      seed = 0;
      start();
    },
    layout(w, h) {
      portrait = w / h < 1.23;
      W = portrait ? 480 : 960;
      H = portrait ? 760 : 600;
      return { width: W, height: H };
    },
    status: () =>
      [
        s.phase,
        s.day + 1,
        s.samples,
        s.beds,
        +s.pump,
        s.total,
        s.report?.weather ?? "wait",
        zh ? "zh" : "en",
        s.hold ? "store" : "take",
        s.brine,
      ].join(" "),
  };
}
