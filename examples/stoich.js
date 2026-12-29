// Stardust Foundry. Fictional sun and moon tokens obey integer conservation.
const directions = [
  { id: "umber", title: "琥珀炉心", note: "铜管和蓝绿色玻璃标出星砂的流向。" },
];
const dies = [
  {
    stamp: ["双星彩", "Twin stars"],
    parts: [
      [2, 0],
      [0, 1],
      [1, 1],
    ],
    bins: [3, 3],
    order: 4,
  },
  {
    stamp: ["日蚀针", "Solar pin"],
    parts: [
      [1, 0],
      [0, 2],
      [2, 1],
    ],
    bins: [7, 2],
    order: 4,
  },
  {
    stamp: ["月桥牌", "Moon arch"],
    parts: [
      [2, 1],
      [0, 2],
      [1, 1],
    ],
    bins: [3, 2],
    order: 8,
  },
  {
    stamp: ["归航章", "Homebound"],
    parts: [
      [1, 2],
      [2, 0],
      [2, 3],
    ],
    bins: [12, 1],
    order: 8,
  },
];
// A second contract consumes the same bins before the main die.
const tandemStock = [
  [4, 5],
  [5, 4],
  [3, 6],
  [6, 3],
];
function assay(die, counts, topUp, mix = 0, stock = [0, 0]) {
  if (
    ![0, 1, 2].includes(topUp) ||
    counts.length !== 3 ||
    counts.some((n) => !Number.isInteger(n) || n < 1 || n > 6)
  )
    throw RangeError("Invalid batch settings");
  const [x, y, z] = counts,
    [a, b, p] = die.parts;
  const totals = [0, 1].map((k) => [x * a[k] + y * b[k], z * p[k]]);
  const balanced = totals.every((t) => t[0] === t[1]);
  function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
  }
  const primitive = gcd(gcd(x, y), z) === 1;
  const brass = mix - 1,
    silver = 3 - brass;
  const cost = mix ? [2 * brass + silver, brass + 2 * silver] : [0, 0];
  const bins = die.bins.map(
    (v, j) => v + (topUp === j + 1 ? 1 : 0) + (mix ? stock[j] - cost[j] : 0),
  );
  if (bins.some((n) => n < 0))
    return { totals, balanced, primitive, bins, pass: false, short: true };
  if (!balanced || !primitive)
    return { totals, balanced, primitive, bins, pass: false };
  const capacities = [Math.floor(bins[0] / x), Math.floor(bins[1] / y)];
  const batches = Math.min(...capacities),
    yieldCount = batches * z;
  const left = bins.map((n, i) => n - batches * counts[i]);
  return {
    totals,
    balanced,
    primitive,
    bins,
    capacities,
    batches,
    yieldCount,
    left,
    pass: yieldCount === die.order,
  };
}
function stoichPoses() {
  const launch = tweenKit([
    [0, 0, 0],
    [0.11, 2, 0],
    [0.34, -11, -2],
    [0.58, -7, 0],
    [0.83, -12, 2],
    [1.2, 0, 0],
    [1.32, 0, 0],
  ]);
  const wing = poseKit(
    [
      { id: 0, ticks: 6 },
      { id: 4, ticks: 10 },
      { id: 5, ticks: 12 },
      { id: 4, ticks: 12 },
      { id: 5, ticks: 18 },
      { id: 4, ticks: 11 },
      { id: 0, ticks: 11 },
    ],
    { loop: false },
  );
  const frames = [
    [105, 12, 311, 444, 259, 444],
    [586, 10, 332, 447, 744, 440],
    [1087, 42, 404, 407, 1250, 428],
    [69, 520, 354, 478, 242, 973],
    [475, 465, 484, 487, 701, 924],
    [964, 540, 558, 414, 1231, 924],
  ];
  return (mode, gaze, age, reduced) => {
    const moving = mode === "cast";
    const pose = moving
      ? reduced
        ? 4
        : wing.sample(age).frame.id
      : ["reduce", "short", "unbalanced"].includes(mode)
        ? 3
        : ["seal", "end"].includes(mode)
          ? 5
          : gaze < -0.2
            ? 1
            : gaze > 0.2
              ? 2
              : 0;
    const [x, y, w, h, ax, ay] = frames[pose];
    const [dy, dx] = moving && !reduced ? launch.sample(age) : [0, 0];
    return {
      box: [x, y, w, h],
      pose,
      pivot: [(ax - x) / w, (ay - y) / h],
      dy,
      dx,
    };
  };
}
function createGame({ ctx: c, dot, rect, text, input, cue, motion }) {
  const plate = backdropKit("stoich"),
    bronze = backdropKit("stoich-cast"),
    owl = stoichPoses();
  let zh =
      location.hash === "#zh" ||
      (location.hash !== "#en" && /^zh/i.test(navigator.language)),
    T = (a, b) => (zh ? a : b);
  const ink = "#1a131d",
    dark = "#2d1e29",
    orange = "#ff9650",
    gold = "#ffd383",
    paper = "#ffefcd",
    aqua = "#77e8d5",
    red = "#ff806f",
    rust = "#935437";
  let w = 1100,
    h = 724,
    small = false,
    stage,
    die,
    counts,
    topUp,
    mode,
    mix = 0,
    gaze = 0,
    attend = 0,
    time = 0,
    age = 0,
    stars,
    errors,
    buttons = [];
  function start(i) {
    stage = i;
    die = dies[i];
    gaze = attend = 0;
    mix = 0;
    counts = [1, 1, 1];
    topUp = 0;
    mode = "edit";
    age = 0;
    errors = 0;
  }
  function reset() {
    stars = 0;
    start(0);
  }
  reset();
  function layout(W, H) {
    small = W / H < 1.18;
    w = small ? 480 : 1100;
    h = small ? 860 : 724;
    return { width: w, height: h };
  }
  const current = () => assay(die, counts, topUp, mix, tandemStock[stage]);
  function action(type, key) {
    if (type === "down")
      key = buttons.find(
        (b) =>
          input.x >= b.x &&
          input.y >= b.y &&
          input.x <= b.x + b.w &&
          input.y <= b.y + b.h,
      )?.key;
    else if (type !== "key") return;
    if (!key) return;
    if (key === "KeyL") {
      zh = !zh;
      return;
    }
    if (mode === "cast") return;
    const send = key === "Enter" || key === "Space";
    if (mode === "seal" || mode === "end") {
      if (send) {
        if (mode === "end") reset();
        else start(stage + 1);
      }
      return;
    }
    if (send) {
      const r = current();
      age = 0;
      if (!r.pass) {
        mode = !r.balanced ? "unbalanced" : !r.primitive ? "reduce" : "short";
        errors++;
        cue(165, 82, 140, "miss");
      } else {
        mode = "cast";
        cue(290, 590, 110);
      }
      return;
    }
    const i = ["Digit1", "Digit2", "Digit3"].indexOf(key);
    if (i >= 0 || key === "KeyA" || key === "KeyB")
      attend = i >= 0 ? i - 1 : key === "KeyA" ? -1 : 0;
    if (key === "KeyM") mix = (mix + 1) % 5;
    else if (i >= 0) counts[i] = (counts[i] % 6) + 1;
    else if (key === "KeyA" || key === "KeyB") {
      const dest = key === "KeyA" ? 1 : 2;
      topUp = topUp === dest ? 0 : dest;
    } else if (key === "KeyC") {
      counts = [1, 1, 1];
      topUp = 0;
    } else return;
    mode = "edit";
    cue(340, 500, 45);
  }
  function tick(dt) {
    time += dt;
    age += dt;
    gaze += ((mode === "cast" ? 1 : attend) - gaze) * (1 - Math.exp(-dt * 7));
    if (mode === "cast" && age >= 1.32) {
      stars += errors === 0 ? 2 : 1;
      mode = stage === dies.length - 1 ? "end" : "seal";
      cue(460, 730, 190, "success");
    }
  }
  function label(
    str,
    x,
    y,
    size,
    color = paper,
    max = w,
    face = "system-ui",
    weight = 730,
  ) {
    c.fillStyle = color;
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.font = weight + " " + size + "px " + face;
    c.fillText(str, x, y, max);
  }
  function stroke(points, col, width = 2, fill = false) {
    c.beginPath();
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let i = 0; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    if (fill) {
      c.fillStyle = col;
      c.fill();
    } else {
      c.lineWidth = width;
      c.strokeStyle = col;
      c.stroke();
    }
  }
  function grad(y, y2, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y2);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function glow(x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    rect(x - r, y - r, r * 2, r * 2, g);
  }
  function cog(x, y, r, t, n, col) {
    c.save();
    c.translate(x, y);
    c.rotate(t);
    for (let j = 0; j < n; j++) {
      c.rotate((Math.PI * 2) / n);
      rect(-r * 0.09, -r, r * 0.18, r * 0.25, col);
    }
    dot(0, 0, 0.85 * r, col);
    dot(0, 0, 0.7 * r, dark);
    for (let j = 0; j < 6; j++) {
      c.rotate(Math.PI / 3);
      rect(-r * 0.06, 0, r * 0.12, r * 0.75, col);
    }
    dot(0, 0, r * 0.26, col);
    dot(0, 0, r * 0.15, ink);
    c.restore();
  }
  function token(x, y, j, r) {
    if (!j) {
      dot(x, y, r + 2, "#633639");
      dot(x, y, r, orange);
      dot(x, y, r * 0.66, gold);
      dot(x - r * 0.23, y - r * 0.3, r * 0.18, paper);
    } else {
      stroke(
        [x, y - r * 1.28, x + r, y, x, y + r * 1.28, x - r, y],
        "#164457",
        0,
        true,
      );
      stroke(
        [x, y - r * 1.05, x + r * 0.81, y, x, y + r * 1.05, x - r * 0.81, y],
        aqua,
        0,
        true,
      );
      stroke(
        [x, y - r * 0.75, x + r * 0.52, y, x, y + 0.65 * r],
        "#fff9dd",
        0,
        true,
      );
    }
  }
  function cap(x, y, W) {
    rect(
      x - W / 2,
      y - 7,
      W,
      14,
      grad(y - 7, y + 7, "#b56b38", gold, "#813f28", "#4b2730"),
      3,
    );
    for (let s of [-1, 1]) dot(x + s * (W / 2 - 9), y, 2.6, ink);
  }
  function brass(x, y, W, H) {
    rect(x, y, W, H, rust, 11);
    rect(
      x + 2,
      y + 2,
      W - 4,
      H - 4,
      grad(y, y + H, "#4c302d", "#291928", ink),
      10,
    );
    for (const s of [-1, 1])
      for (const d of [-1, 1])
        dot(
          x + W / 2 + s * (W / 2 - 9),
          y + H / 2 + d * (H / 2 - 9),
          2.3,
          "#c07e50",
        );
  }
  function button(key, x, y, W, H, str, lit = false) {
    buttons.push({ x, y, w: W, h: H, key });
    rect(x, y + 4, W, H, lit ? "#a36436" : "#4a3034", 10);
    rect(x, y, W, H, lit ? gold : "#644032", 10);
    label(
      str,
      x + W / 2,
      y + H / 2,
      small ? 16 : 19,
      lit ? ink : paper,
      W - 14,
    );
  }
  function automaton(x, y) {
    const { box, pivot, dy, dx } = owl(
      mode,
      motion ? attend : gaze,
      age,
      motion,
    );
    const zoom = small ? 0.184 : 0.218;
    cap(x, y + 2, small ? 43 : 64);
    bronze.part(c, box, [x + dx, y + dy], box[2] * zoom, { pivot });
  }
  function draw() {
    const r = current(),
      t = motion ? 0 : time,
      s = small ? 1 : 1.4,
      chamber = small ? 218 : 208,
      dy = small ? 394 : 385,
      full = mode === "seal" || mode === "end";
    buttons = [];
    rect(0, 0, w, h, grad(0, h, "#301c23", "#502f27", "#1a1721", "#130e18"));
    plate.paint(c, 0, 68, w, dy - 62, 0.52, 0.52);
    rect(
      0,
      68,
      w,
      dy - 62,
      grad(68, dy, "#36211633", "#361c1407", "#140f18ea"),
    );
    if (mode === "cast") glow(w * 0.78, 194, 215, "#ff783b83");
    cap(w / 2, 78, w + 8);
    rect(0, 0, w, 72, ink);
    label(
      T("星砂铸造局", "STAR FOUNDRY"),
      small ? 90 : 152,
      small ? 25 : 39,
      small ? 21 : 28,
      gold,
      small ? 168 : 272,
      "Georgia",
      900,
    );
    label(
      "0" + (stage + 1) + " / 04   " + die.stamp[zh ? 0 : 1],
      small ? 94 : 450,
      small ? 53 : 38,
      small ? 16 : 22,
      paper,
    );
    label(
      "★ " + stars + " / 8",
      w - (small ? 136 : 191),
      36,
      small ? 16 : 21,
      gold,
    );
    button(
      "KeyM",
      small ? 187 : 602,
      14,
      small ? 107 : 194,
      43,
      mix
        ? T("铜", "C ") + (mix - 1) + T(" 银", " S ") + (4 - mix) + " ↻"
        : T("加副单 +", "Side job +"),
      !!mix,
    );
    button("KeyL", w - 70, 14, 55, 43, T("EN", "中文"));
    const X = (i) => (w * (i + 0.5)) / 3,
      W = small ? 121 : 235;
    for (let j = 0; j < 3; j++) {
      const x = X(j),
        parts = die.parts[j],
        a = parts[0],
        b = parts[1],
        k = a + b,
        lit = j === 2 ? full || mode === "cast" : true;
      const width = small ? 106 : 185;
      // Piston stroke and paired clamp jaws follow chamber state.
      const pressure = motion
        ? 0
        : mode === "cast"
          ? Math.sin(age * 2.37)
          : 0.13 + 0.12 * Math.sin(t * 1.9 + j);
      for (const k of [-1, 1]) {
        const X = x + k * (width * 0.5 + 5);
        rect(
          X - 5,
          chamber - 86,
          10,
          147,
          grad(chamber - 80, chamber + 60, "#b27151", "#f4b364", "#713827"),
          3,
        );
        rect(X - 2, chamber - 68, 4, 112, "#4a1e24");
        rect(
          X - 1,
          chamber + 44 - 103 * pressure,
          2,
          103 * pressure,
          j === 2 ? orange : aqua,
        );
        for (let n = 0; n < 6; n++)
          rect(X - 4, chamber - 64 + n * 19, 8, 1, "#ffead890");
      }
      const y = chamber - 118 + pressure * 18;
      rect(x - 17, 80, 34, y - 73, grad(80, y, "#79432e", gold, "#301520"));
      rect(x - 28, y, 56, 14, "#382021", 3);
      rect(x - 23, y + 2, 46, 6, orange, 2);
      for (let k = 0; k < 7; k++) rect(x - 18 + 6 * k, y + 9, 3, 5, gold);
      if (mode === "cast" && !motion)
        for (let n = 0; n < 18; n++) {
          const a = (age * 2 + n * 0.317) % 1,
            b = Math.sin(n * 11);
          stroke(
            [
              x + b * a * width,
              chamber + 50 - a * 83,
              x + b * (a + 0.06) * width,
              chamber + 47 - a * 83,
            ],
            n % 2 ? orange : gold,
            2,
          );
        }
      glow(x, chamber - 8, width * 0.9, j === 2 ? "#f5a03496" : "#24efd760");
      rect(x - width / 2, chamber - 91, width, 164, "#160f18", 25);
      rect(
        x - width / 2 + 4,
        chamber - 88,
        width - 8,
        153,
        grad(
          chamber - 90,
          chamber + 61,
          "#6b7d6e",
          "#15353c",
          "#0e1d27",
          "#754228",
        ),
        23,
      );
      rect(x - width / 2 + 12, chamber - 71, 7, 98, "#dafbff28", 3);
      for (const k of [-1, 1]) {
        for (let i = 0; i < 7; i++)
          rect(
            x + k * (width / 2 - 9) - 3,
            chamber - 58 + 16 * i,
            6,
            2,
            "#febc8587",
          );
        const X = x + k * (width / 2 - 5);
        stroke(
          [
            X,
            chamber - 79,
            X + k * 4,
            chamber - 45,
            X + k * 4,
            chamber + 30,
            X,
            chamber + 53,
          ],
          "#eeb978",
          2,
        );
      }
      c.beginPath();
      c.moveTo(x - width * 0.36, chamber - 63);
      c.bezierCurveTo(
        x - width * 0.1,
        chamber - 79,
        x + width * 0.37,
        chamber - 65,
        x + width * 0.42,
        chamber - 42,
      );
      c.quadraticCurveTo(
        x + width * 0.33,
        chamber - 55,
        x - width * 0.36,
        chamber - 57,
      );
      c.fillStyle = "#ffffe534";
      c.fill();
      cap(x, chamber - 82, width + 14);
      cap(x, chamber + 55, width + 14);
      label(
        ["A", "B", T("成品", "OUT")][j],
        x,
        chamber - 49,
        small ? 17 : 18,
        gold,
      );
      for (let n = 0; n < k; n++) {
        const angle = (n * 2 * Math.PI) / k + t * 0.43,
          rad = k === 1 ? 0 : k === 2 ? 17 : small ? 25 : 30;
        token(
          x + Math.cos(angle) * rad,
          chamber + Math.sin(angle) * rad + 2 * Math.sin(t * 2 + n),
          n < a ? 0 : 1,
          small ? 10 : 14,
        );
      }
      if (lit)
        for (let n = 0; n < 7; n++) {
          const phase = (t * 0.33 + n * 0.31) % 1;
          dot(
            x + Math.sin(n * 23 + t) * width * 0.35,
            chamber + 36 - phase * 94,
            1.6,
            "#ffd86a97",
          );
        }
      for (const sign of [-1, 1]) {
        const X = x + sign * (width * 0.5 + 3),
          Y = chamber - 37 + 64 * pressure;
        stroke(
          [X, Y, X - sign * 17, Y - 5, X - sign * (19 + 6 * pressure), Y + 8],
          ink,
          9,
        );
        stroke(
          [X, Y, X - sign * 17, Y - 5, X - sign * (19 + 6 * pressure), Y + 8],
          gold,
          4,
        );
        dot(X, Y, 6, rust);
        dot(X, Y, 3, gold);
      }
      const fY = chamber + 102;
      button(
        "Digit" + (j + 1),
        x - W / 2,
        fY - 24,
        W,
        50,
        "× " + counts[j] + "   ↻",
        true,
      );
      label(
        j === 2 ? T("每批产量", "Per batch") : T("库存 ", "Stock ") + r.bins[j],
        x,
        small ? 366 : 355,
        small ? 16 : 18,
        j < 2 && topUp === j + 1 ? aqua : paper,
      );
    }
    for (let j = 1; j <= 2; j++) {
      const x = (j * w) / 3,
        gearY = chamber + (small ? 7 : 21);
      cog(x, gearY, small ? 22 : 38, (j === 1 ? t : -t) * 0.7, 12, "#be8448");
      dot(x, gearY, small ? 16 : 24, ink);
      label(j === 1 ? "+" : "→", x, gearY, small ? 20 : 28, gold);
    }
    automaton((w * 2) / 3, chamber - (small ? 21 : 23));
    if (mode === "cast") {
      const u = Math.min(1, age / 1.1);
      for (let j = 0; j < 2; j++)
        for (let k = 0; k < counts[j]; k++) {
          const v = Math.max(0, Math.min(1, u * 1.75 - k * 0.12));
          for (let type = 0; type < 2; type++)
            for (let piece = 0; piece < die.parts[j][type]; piece++)
              token(
                X(j) + (X(2) - X(j)) * v + piece * 12,
                chamber - 60 * Math.sin(v * Math.PI) + type * 11,
                type,
                5,
              );
        }
    }
    brass(14, dy, w - 28, small ? 134 : 104);
    label(
      T("每批守恒 · 原料与成品", "BALANCE · INPUT vs OUTPUT"),
      w / 2,
      dy + 22,
      small ? 15 : 17,
      gold,
    );
    r.totals.forEach(([a, b], j) => {
      const x = w * (j ? 0.702 : 0.298);
      token(x - (small ? 65 : 97), dy + 57, j, small ? 10 : 13);
      label(
        a + " " + (a === b ? "=" : "≠") + " " + b,
        x + 12,
        dy + 57,
        small ? 21 : 24,
        a === b ? aqua : red,
      );
    });
    const batch =
      r.batches === undefined
        ? T(
            "系数从 1 到 6 循环，找最小整数比。",
            "Cycle the multipliers from 1 to 6. Find the smallest whole-number ratio.",
          )
        : T(
            "可铸 " +
              r.batches +
              " 批  ·  产 " +
              r.yieldCount +
              " 件  ·  余料 " +
              r.left.join(" / "),
            r.batches +
              " batches  ·  " +
              r.yieldCount +
              " items  ·  left " +
              r.left.join(" / "),
          );
    label(
      batch,
      w / 2,
      dy + (small ? 101 : 86),
      small ? 16 : 16,
      paper,
      w - 60,
    );
    const y = small ? 558 : 515,
      side = small ? 16 : 34,
      BW = (w - 2 * side - 24) / 2;
    label(
      T(
        "目标 " + die.order + " 件 · 只允许补一份原料",
        "Order " + die.order + " items · One bonus input",
      ),
      w / 2,
      y,
      small ? 19 : 21,
      gold,
    );
    for (let i = 0; i < 2; i++)
      button(
        i ? "KeyB" : "KeyA",
        side + i * (BW + 24),
        y + 23,
        BW,
        small ? 52 : 44,
        (topUp === i + 1 ? "✓ " : "") +
          T("补料 ", "Add ") +
          (i ? "B" : "A") +
          " +1",
        topUp === i + 1,
      );
    let hint = {
      edit: T(
        "点金色系数，配平圆珠与晶钻。",
        "Balance the circles and diamonds with the multipliers.",
      ),
      unbalanced: T(
        "数量不守恒。分别比较两种星砂。",
        "Check the circle and diamond totals separately.",
      ),
      reduce: T(
        "可以继续约分，请用最小整数比。",
        "Reduce the multipliers to their lowest terms.",
      ),
      short: T(
        "原料不足。把补料给限制产量的一侧。",
        "Feed the input that limits production.",
      ),
      cast: T("熔炉运转中…", "Foundry running…"),
      seal: T("印章铸成！", "Order fulfilled!"),
      end: T("四份订单全部交付！", "All four orders delivered!"),
    }[mode];
    if (mix && mode === "edit")
      hint = T(
        "副单共 3 件。铜耗 2A+1B，银耗 1A+2B。",
        "Make three. Copper takes 2A+1B, silver takes 1A+2B.",
      );
    if (mix && r.short)
      hint = T(
        "副单已超支，点顶部切换铜银配额。",
        "Side order overdrawn. Change the mix above.",
      );
    label(
      hint,
      w / 2,
      small ? 688 : 612,
      small ? 17 : 18,
      ["unbalanced", "short", "reduce"].includes(mode) ? red : aqua,
      w - 36,
    );
    if (mix && !full)
      label(
        T("扣副单前 A/B 库存 ", "A/B before side order ") +
          die.bins
            .map((v, j) => v + tandemStock[stage][j] + Number(topUp === j + 1))
            .join(" / "),
        w / 2,
        small ? 719 : 641,
        16,
        gold,
      );
    else if (r.capacities && !full)
      label(
        T(
          "库存可供 A " +
            r.capacities[0] +
            " 批 ／ B " +
            r.capacities[1] +
            " 批",
          "Stock covers A " +
            r.capacities[0] +
            " batches / B " +
            r.capacities[1],
        ),
        w / 2,
        small ? 719 : 641,
        small ? 16 : 15,
      );
    if (full)
      label(
        T(
          "本关试错 " + errors + " 次  ·  首次成功可得两星",
          errors + " misses · First try earns two stars",
        ),
        w / 2,
        small ? 719 : 641,
        small ? 15 : 16,
      );
    if (full)
      button(
        "Space",
        18,
        small ? 758 : 664,
        w - 36,
        small ? 65 : 46,
        mode === "seal"
          ? T("下一份订单 →", "Next order →")
          : T("重新开炉", "Play again"),
        true,
      );
    else {
      button(
        "KeyC",
        18,
        small ? 758 : 664,
        small ? 132 : 216,
        small ? 65 : 46,
        T("重置配比", "Reset ratio"),
      );
      button(
        "Space",
        small ? 164 : 254,
        small ? 758 : 664,
        w - (small ? 182 : 272),
        small ? 65 : 46,
        T("开炉验收", "Cast order"),
        true,
      );
    }
    if (small)
      label(
        T("虚构星砂 · 计数游戏", "Fictional tokens · counting game"),
        w / 2,
        842,
        13,
        "#ddad8e",
      );
  }
  return {
    ready: Promise.all([plate.ready, bronze.ready]),
    width: w,
    height: h,
    background: ink,
    title: T("星砂铸造局", "Stardust Foundry"),
    hint: T(
      "1、2、3 改系数，A/B 补料，空格开炉",
      "1–3 multipliers, A/B input, Space cast",
    ),
    lang: zh ? "zh-CN" : "en",
    draw,
    tick,
    action,
    layout,
    reset,
    status: () =>
      [
        stage + 1,
        mode,
        counts.join(""),
        topUp,
        stars,
        (zh ? "zh" : "en") + (mix ? " mix" + mix : ""),
      ].join(" "),
  };
}
