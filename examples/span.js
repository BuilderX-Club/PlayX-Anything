// Cloudline Works. Nondimensional classroom puzzle, not a design tool.
const directions = [
  { id: "amber", title: "金霞栈道", note: "雪峰与晚霞的暖色石版画。" },
  { id: "indigo", title: "靛蓝夜班", note: "月色、亮窗与星点。" },
];
function spanLab() {
  const stages = [
    { n: 3, height: 0.82, axles: [[1, 0]], budget: 3, sag: 0.03 },
    {
      n: 4,
      height: 0.67,
      axles: [
        [0.91, 0],
        [0.31, 0.93],
      ],
      budget: 6,
      sag: 0.05,
    },
    {
      n: 5,
      height: 0.86,
      axles: [
        [1, 0],
        [0.65, 1.22],
      ],
      budget: 14,
      sag: 0.0415,
    },
  ];
  function make({ n, height }) {
    const nodes = [],
      bars = [];
    for (let i = 0; i <= n; i++) nodes.push([i, 0]);
    for (let i = 0; i < n; i++) nodes.push([i + 0.5, height]);
    for (let i = 0; i < n; i++) bars.push([i, i + 1]);
    for (let i = 0; i < n - 1; i++) bars.push([n + 1 + i, n + 2 + i]);
    for (let i = 0; i < n; i++) bars.push([i, n + 1 + i], [n + 1 + i, i + 1]);
    return { nodes, bars, n };
  }
  // Symmetric positive-definite reduced stiffness matrix. Singular means
  // a free mechanism; no fictitious springs are added to stabilize it.
  function solve(frame, metal, loads) {
    const { nodes, bars, n } = frame,
      count = nodes.length * 2;
    const rows = Array.from(
      { length: count },
      () => new Float64Array(count + 1),
    );
    for (const [node, weight] of loads) rows[node * 2 + 1][count] -= weight;
    const members = bars.map(([a, b], i) => {
      const dx = nodes[b][0] - nodes[a][0],
        dy = nodes[b][1] - nodes[a][1],
        l = Math.hypot(dx, dy);
      const ids = [a * 2, a * 2 + 1, b * 2, b * 2 + 1],
        q = [-dx / l, -dy / l, dx / l, dy / l];
      const k = (metal.has(i) ? 420 : 112) / l;
      for (let r = 0; r < 4; r++)
        for (let j = 0; j < 4; j++) rows[ids[r]][ids[j]] += k * q[r] * q[j];
      return { ids, q, l, k };
    });
    // Pin on the left, roller on the right.
    for (const lock of [0, 1, n * 2 + 1]) {
      for (const row of rows) row[lock] = 0;
      rows[lock].fill(0);
      rows[lock][lock] = 1;
    }
    for (let p = 0; p < count; p++) {
      if (!(rows[p][p] > 1e-8)) return null;
      for (let i = p + 1; i < count; i++) {
        const m = rows[i][p] / rows[p][p];
        if (m === 0) continue;
        for (let j = p; j <= count; j++) rows[i][j] -= m * rows[p][j];
      }
    }
    const u = new Float64Array(count);
    for (let p = count - 1; p >= 0; p--) {
      let v = rows[p][count];
      for (let i = p + 1; i < count; i++) v -= rows[p][i] * u[i];
      u[p] = v / rows[p][p];
    }
    const forces = [],
      ratios = [];
    let worst = 0;
    for (const [j, { ids, q, l, k }] of members.entries()) {
      const force = k * ids.reduce((sum, id, r) => sum + u[id] * q[r], 0);
      const capacity = metal.has(j)
        ? force >= 0
          ? 3.2
          : 3.2 / (l * l)
        : force >= 0
          ? 1.08
          : 0.77 / (l * l);
      forces.push(force);
      ratios.push(Math.abs(force) / capacity);
      if (ratios[j] > ratios[worst]) worst = j;
    }
    return { forces, ratios, worst, u };
  }
  function loads(stage, x) {
    const result = [];
    for (const [w, gap] of stage.axles) {
      const t = x - gap,
        i = Math.floor(t),
        fraction = t - i;
      if (t < 0 || t > stage.n) continue;
      result.push([i, w * (1 - fraction)]);
      if (fraction > 0) result.push([i + 1, w * fraction]);
    }
    return result;
  }
  function analyse(stage, metal, x) {
    return solve(make(stage), metal, loads(stage, x));
  }
  return { stages, make, loads, analyse, solve };
}

// Every axle transfers load linearly between adjacent pins. Between consecutive
// node crossings the displacement and member forces are affine, so inspecting
// both ends catches the extrema even when frame times skip a short peak.
function spanJourney(stage, metal, lab) {
  const frame = lab.make(stage),
    last = stage.n + Math.max(...stage.axles.map((x) => x[1]));
  const knots = [
    ...new Set(
      stage.axles.flatMap(([, gap]) =>
        Array.from({ length: stage.n + 1 }, (_, i) => gap + i),
      ),
    ),
  ].sort((a, b) => a - b);
  function sample(x) {
    const r = lab.solve(frame, metal, lab.loads(stage, x));
    const sag =
      Math.max(
        ...Array.from({ length: stage.n + 1 }, (_, i) => -r.u[2 * i + 1]),
      ) / stage.sag;
    const peak = r.ratios[r.worst];
    return {
      ...r,
      x,
      sag,
      peak,
      reason:
        peak > 1 + 1e-8
          ? r.forces[r.worst] < 0
            ? "buckle"
            : "tear"
          : sag > 1 + 1e-8
            ? "sag"
            : "",
    };
  }
  const checks = knots.map(sample);
  const maxima = frame.bars.map((_, j) =>
    Math.max(...checks.map((r) => r.ratios[j])),
  );
  const sag = Math.max(...checks.map((r) => r.sag));
  const first = checks.find((r) => r.reason);
  return { frame, last, sample, maxima, sag, first };
}

function createGame({ ctx: c, path, text, input, cue, motion, look }) {
  const plate = backdropKit("span"),
    cast = backdropKit("span-cast");
  const cells = [
    [16, 37, 591, 355],
    [643, 37, 592, 355],
    [12, 456, 595, 355],
    [643, 456, 591, 355],
    [16, 871, 591, 357],
    [651, 894, 573, 333],
  ];
  const travel = poseKit([
    { id: 1, ticks: 9 },
    { id: 2, ticks: 16 },
  ]);

  function rect(x, y, w, h, col, r = 0) {
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function dot(x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  const lab = spanLab(),
    { PI, sin, cos } = Math;
  const ink = "#172d36",
    cream = "#fff1cd",
    yellow = "#ffbd43",
    red = "#bf382b",
    blue = "#116676";
  let zh =
    globalThis.location?.hash === "#zh" ||
    (globalThis.location?.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  let tall = false,
    i,
    S,
    steel,
    J,
    r,
    mode,
    t = 0,
    msg,
    highlight,
    W = 960,
    H = 600,
    portrait = false,
    drag = false;
  const keyIds = "123456789ABCDEFGHIJ";
  const cap = (v, a, b) => Math.max(a, Math.min(b, v));
  const left = () => (portrait ? 32 : 115);
  const dx = () => (W - 2 * left()) / S.n;
  const deck = () => (portrait ? 337 : 349);
  const controls = () => (portrait ? 476 : 426);
  const barSize = () => (portrait ? 31 : 34);
  function calculate(x) {
    J = spanJourney(S, steel, lab);
    r = J.sample(x);
  }
  function start(level) {
    i = level;
    tall = false;
    S = lab.stages[i];
    steel = new Set();
    mode = "edit";
    msg = "";
    highlight = -1;
    drag = false;
    calculate(S.n * 0.5);
  }
  start(0);
  function reset() {
    start(i);
  }
  function toggle(j) {
    if (!J.frame.bars[j]) return;
    if (mode === "fail") mode = "edit";
    if (mode !== "edit") return;
    highlight = j;
    if (steel.has(j)) steel.delete(j);
    else if (steel.size >= S.budget) {
      msg = "limit";
      cue(110, 80, 70);
      return;
    } else steel.add(j);
    calculate(r.x);
    msg = "chosen";
    cue(260 + 20 * j, 540, 70);
  }
  function reshape() {
    if (mode === "run" || mode === "done") return;
    tall = !tall;
    mode = "edit";
    S = { ...lab.stages[i], height: lab.stages[i].height * (tall ? 1.18 : 1) };
    calculate(r.x);
    msg = "frame";
    cue(180, tall ? 650 : 285, 160);
  }
  function proceed() {
    drag = false;
    if (mode === "fail") {
      mode = "edit";
      msg = "";
      return;
    }
    if (mode === "done") {
      start((i + 1) % lab.stages.length);
      return;
    }
    if (mode === "edit") {
      mode = "run";
      r = J.sample(-0.5);
      highlight = -1;
      msg = "";
      cue(440, 740, 150);
    }
  }
  function tick(dt) {
    if (!motion) t += dt;
    if (mode !== "run") return;
    const x = r.x + dt * 2;
    r = J.sample(x);
    if (r.reason || (J.first && x >= J.first.x)) {
      if (!r.reason) r = J.first;
      mode = "fail";
      highlight = r.reason === "sag" ? -1 : r.worst;
      cue(168, 45, 290, "miss");
    } else if (x >= J.last + 0.55) {
      mode = "done";
      cue(410, 920, 200, "success");
    }
  }
  function node(j) {
    let [x, y] = J.frame.nodes[j],
      m = dx(),
      scale = Math.min(3, 31 / (Math.max(0.01, S.sag * r.sag) * m));
    return [
      left() + m * (x + scale * r.u[2 * j]),
      deck() - m * (y + scale * r.u[2 * j + 1]),
    ];
  }
  function anchor(j) {
    const [a, b] = J.frame.bars[j],
      p = node(a),
      q = node(b);
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  }
  function scrub(x) {
    if (mode !== "edit") return;
    r = J.sample(cap((x - 47) / (W - 94), 0, 1) * J.last);
    msg = "";
  }
  function action(type, key) {
    if (type === "key") {
      if (key === "KeyT") return reshape();
      if (key === "KeyL") {
        zh = !zh;
        return;
      }
      if (key === "Space" || key === "Enter") {
        proceed();
        return;
      }
      if (key === "Backspace" || key === "Delete") {
        reset();
        return;
      }
      if (mode !== "edit" && mode !== "fail") return;
      if (key === "ArrowLeft" || key === "ArrowRight") {
        mode = "edit";
        r = J.sample(
          cap(r.x + (key === "ArrowLeft" ? -0.25 : 0.25), 0, J.last),
        );
        msg = "";
      } else toggle(keyIds.indexOf(key.replace(/^Key|^Digit/, "")));
    }
    if (type === "up" || type === "cancel") drag = false;
    if (type === "drag" && drag) scrub(input.x);
    if (type !== "down") return;
    const { x, y } = input;
    if (y < 65 && x > W - 75) {
      zh = !zh;
      return;
    }
    if (y > H - 89 && y < H - 12) {
      if (x < 116) reset();
      else if (x < 265) reshape();
      else if (x > W - (portrait ? 202 : 229)) proceed();
      return;
    }
    if (mode === "run" || mode === "done") return;
    if (Math.abs(y - controls() - 32) < 25) {
      mode = "edit";
      drag = true;
      scrub(x);
      return;
    }
    let hit = -1,
      min = portrait ? 22 : 26;
    for (let j = 0; j < J.frame.bars.length; j++) {
      let p = anchor(j),
        d = Math.hypot(p[0] - x, p[1] - y);
      if (d < min) {
        hit = j;
        min = d;
      }
    }
    if (hit >= 0) toggle(hit);
  }
  function poly(col, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.fillStyle = col;
    c.fill();
  }
  function line(col, w, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  function label(s, x, y, size, col = ink, align = "left", weight = 750) {
    text(s, x, y, weight + " " + size + "px system-ui, sans-serif", col, align);
  }
  function mountains() {
    const bottom = portrait ? 405 : controls();
    plate.paint(c, 0, 65, W, bottom - 65, 0.5, 0.24);
    if (look === "indigo" || i === 2) rect(0, 65, W, bottom - 65, "#19275162");
    // Rough-cut stone abutments with a recessed approach.
    for (const side of [0, 1]) {
      c.save();
      if (side) {
        c.translate(W, 0);
        c.scale(-1, 1);
      }
      const d = deck(),
        edge = left();
      poly(
        "#282239",
        0,
        d,
        edge + 13,
        d,
        edge + 2,
        d + 65,
        edge - 24,
        d + 70,
        edge - 43,
        d + 100,
        0,
        d + 112,
      );
      for (let row = 0; row < 7; row++)
        for (let j = 0; j <= edge / 29; j++) {
          const a = edge + 9 - 30 * j - (row % 2) * 12;
          rect(
            a - 28,
            d + 7 + row * 13,
            28,
            11,
            ["#814f3f", "#ae7153", "#92583d"][(j + row) % 3],
            1,
          );
          line(
            "#ffc078",
            1.3,
            a - 26,
            d + 8 + row * 13,
            a - 8,
            d + 8 + row * 13,
          );
        }
      rect(edge - 7, d + 1, 19, 90, "#30213477");
      rect(0, d - 5, edge + 10, 11, ink);
      rect(0, d - 6, edge + 10, 3, "#edcc90");
      for (let j = 0; j < edge; j += 11) rect(j, d - 9, 6, 4, "#8c5a38");
      c.restore();
    }
  }
  function train(x, k) {
    const X = left() + dx() * x,
      a = cap(Math.floor(x), 0, S.n - 1);
    const y =
      x <= 0 || x >= S.n
        ? deck()
        : node(a)[1] + (node(a + 1)[1] - node(a)[1]) * (x - a);
    c.save();
    c.translate(X + (portrait && !k ? dx() * 0.18 : 0), y - 5);
    const slope = x > 0 && x < S.n ? (node(a + 1)[1] - node(a)[1]) / dx() : 0;
    c.rotate(Math.atan(slope));
    const id = k
      ? 5
      : mode === "fail"
        ? 3
        : mode === "done"
          ? 4
          : mode === "edit"
            ? 0
            : motion
              ? 1
              : travel.distance(x + 0.5, 1.16).frame.id;
    const width = Math.min(
      157,
      dx() * (S.axles.length > 1 ? S.axles[1][1] * 0.97 : 1.02),
    );
    if (!k) {
      const fog = c.createLinearGradient(0, 0, width * 1.06, 0);
      fog.addColorStop(0, "#ffe67bd7");
      fog.addColorStop(1, "#fff3b000");
      poly(
        fog,
        width * 0.4,
        -width * 0.36,
        width * 1.12,
        -width * 0.57,
        width * 1.12,
        -width * 0.15,
      );
      for (let j = 0; j < 9; j++) {
        const p = (t * (mode === "run" ? 0.47 : 0.21) + j / 9) % 1;
        dot(
          width * (0.25 - p * (mode === "run" ? 0.89 : 0.39)),
          -width * (0.56 + p * 0.42),
          width * (0.024 + 0.078 * p),
          "#fff1db95",
        );
      }
    }
    const cell = cells[id];
    cast.part(c, cell, [0, 0], (width * cell[2]) / 592, {
      pivot: [0.5, 1 - 7 / cell[3]],
    });
    c.restore();
  }
  function draw() {
    mountains();
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let j = 0; j < 11; j++) {
      let x = (W * 0.65 + j * 21 + t * 11) % (W + 40),
        y = 155 + 29 * sin(j * 5) + 7 * sin(t + j),
        f = 5 * sin(t * 4 + j);
      line(ink, 1.7, x - 6, y + f, x, y, x + 6, y + f);
    }
    const info = controls(),
      size = barSize();
    for (const direction of [-1, 1]) {
      const sx = W / 2 + direction * (W / 2 - left() + 19),
        sy = deck();
      rect(sx - 3, sy - 80, 6, 80, ink);
      rect(sx - 11, sy - 83, 22, 41, ink, 9);
      const ok = mode === "done" || (mode === "run" && !r.reason);
      for (const m of [0, 1]) {
        const lit = ok === !!m,
          Y = sy - 72 + 18 * m;
        if (lit) dot(sx, Y, 16, m ? "#42ffbe42" : "#ff674742");
        dot(sx, Y, 7, lit ? (m ? "#54ffd3" : red) : "#43535a");
        if (lit) dot(sx - 2, Y - 2, 2, cream);
      }
    }
    if (mode === "edit") S.axles.forEach(([, d], k) => train(r.x - d, k));
    for (const [j, [a, b]] of J.frame.bars.entries()) {
      const p = node(a),
        q = node(b),
        color = r.ratios[j] > 1 ? red : r.forces[j] < 0 ? "#df8752" : "#63e6dc";
      const w = steel.has(j) ? 14 : 9;
      line(ink, w + 4, ...p, ...q);
      line(steel.has(j) ? "#47919c" : "#bb8d5b", w, ...p, ...q);
      line(color, w * 0.34, ...p, ...q);
      const [vx, vy] = [q[0] - p[0], q[1] - p[1]],
        len = Math.hypot(vx, vy);
      for (let u = 17; u < len - 11; u += 17) {
        const px = p[0] + (vx * u) / len,
          py = p[1] + (vy * u) / len;
        dot(px - (vy * 3) / len, py + (vx * 3) / len, 1.5, ink);
        if (steel.has(j))
          dot(px + (vy * 4) / len, py - (vx * 4) / len, 1.6, cream);
      }
      if (r.ratios[j] > 1)
        for (let k = 0; k < 7; k++) {
          let f = (t * 1.6 + k * 0.37) % 1;
          dot(
            (p[0] + q[0]) / 2 + sin(k * 35) * f * 24,
            (p[1] + q[1]) / 2 + f * f * 46,
            2 * (1 - f) + 0.5,
            yellow,
          );
        }
    }
    J.frame.nodes.forEach((_, j) => {
      let p = node(j);
      dot(...p, 9, ink);
      dot(...p, 5, yellow);
      dot(...p, 2, ink);
    });
    if (mode !== "edit") S.axles.forEach(([, d], k) => train(r.x - d, k));
    J.frame.bars.forEach((_, j) => {
      if (mode === "run" && r.ratios[j] < 0.95) return;
      const [x, y] = anchor(j),
        warn = r.ratios[j] > 1,
        b = steel.has(j);
      dot(x, y, size / 2 + 3, j === highlight ? "#fff72f" : ink);
      dot(x, y, size / 2, warn ? red : b ? blue : cream);
      label(keyIds[j], x, y, 17, warn || b ? "white" : ink, "center", 900);
      if (b) rect(x - 6, y + 10, 12, 2.5, "#fff");
    });
    for (let j = 0; j < 20; j++)
      rect(
        ((j * 171 + t * 8) % (W + 110)) - 110,
        deck() + 48 + (j % 5) * 8,
        94,
        3,
        "#ffecd834",
        2,
      );
    rect(0, 0, W, 66, ink);
    label(
      T("雾岭试车局", "Cloudline Works"),
      20,
      33,
      portrait ? 22 : 27,
      cream,
      undefined,
      850,
    );
    label(
      "0" + (i + 1) + " / 03",
      portrait ? 245 : W * 0.49,
      35,
      16,
      yellow,
      "center",
    );
    label(
      T("钢梁 ", "Steel ") + steel.size + " / " + S.budget,
      W - 84,
      34,
      16,
      cream,
      "right",
    );
    rect(W - 66, 11, 50, 43, "#354d54", 8);
    label(T("EN", "中"), W - 41, 33, 15, cream, "center");
    const count = J.maxima.filter((q) => q > 1 + 1e-8).length;
    const def = mode === "done" ? J.sag : r.sag;
    const stress = mode === "done" ? Math.max(...J.maxima) : r.peak;
    const pct = (x) => Math.ceil(x * 100 - 1e-7) + "%";
    function gauge(x, y, w, title, value) {
      rect(x, y, w, 38, cream, 6);
      label(title, x + 10, y + 17, 14);
      label(pct(value), x + w - 9, y + 17, 16, value > 1 ? red : blue, "right");
      rect(
        x + 5,
        y + 31,
        (w - 10) * Math.min(1, value),
        4,
        value > 1 ? red : blue,
        2,
      );
    }
    const width = portrait ? (W - 42) / 2 : 178;
    gauge(16, 77, width, T("强度占用", "Strength"), stress);
    gauge(W - 16 - width, 77, width, T("下挠占用", "Sag"), def);
    if (mode === "fail" || mode === "done") {
      const win = mode === "done",
        w = portrait ? 400 : 440;
      rect((W - w) / 2, 130, w, 60, win ? blue : red, 12);
      // The bridge labels can cover the cab. Repeat the driver's reaction on the board.
      cast.part(c, cells[win ? 4 : 3], [W / 2 - w / 2 + 52, 161], 86);
      let fail = T("下挠过大", "Excess sag");
      if (r.reason !== "sag")
        fail =
          keyIds[r.worst] +
          T(" 号杆", "") +
          (r.reason === "tear"
            ? T("受拉断裂", " failed in tension")
            : T("受压失稳", " buckled"));
      label(
        win
          ? i === 2
            ? T("全线通车！", "Line complete!")
            : T("试车通过", "Crossing cleared")
          : fail,
        W / 2 + 34,
        160,
        22,
        cream,
        "center",
      );
    }
    if (portrait) {
      rect(0, 405, W, 71, ink);
      label(
        T(
          "青条受拉 · 橙条受压 · 红点超限",
          "Teal tension · Orange compression · Red overload",
        ),
        W / 2,
        428,
        15,
        cream,
        "center",
      );
      label(
        T(
          "深色编号为钢梁 · 形变已放大",
          "Dark labels = steel · Deflection amplified",
        ),
        W / 2,
        452,
        15,
        yellow,
        "center",
      );
    }
    rect(0, info, W, H - info, ink);
    line("#506d76", 6, 47, info + 32, W - 47, info + 32);
    const px = 47 + (W - 94) * cap(r.x / J.last, 0, 1);
    line(yellow, 6, 47, info + 32, px, info + 32);
    dot(px, info + 32, 13, cream);
    dot(px, info + 32, 6, red);
    label("A", 23, info + 32, 17, cream, "center");
    label("B", W - 23, info + 32, 17, cream, "center");
    let hint = T(
      "点编号换钢梁，再点退还。拖动滑轨模拟车位。",
      "Tap labels to swap steel. Drag to preview.",
    );
    if (msg === "chosen")
      hint =
        keyIds[highlight] +
        T(" 号杆全程峰值 ", " peak ") +
        pct(J.maxima[highlight]) +
        T("  ·  全程下挠 ", "  ·  peak sag ") +
        pct(J.sag);
    if (msg === "frame")
      hint = T(
        "升高可减下挠，但长斜杆更易失稳。",
        "Taller spans sag less but long braces can buckle.",
      );
    if (msg === "limit")
      hint = T(
        "钢梁已用完，先点深色编号退还一根。",
        "No steel left. Tap a dark label to reclaim one.",
      );
    if (mode === "run")
      hint = T(
        "试车中 · 两项均不得超过 100%",
        "Testing · Keep both gauges under 100%",
      );
    if (mode === "fail")
      hint =
        r.reason === "sag"
          ? T(
              "尝试加固跨中的斜杆，减少下挠。",
              "Stiffen a diagonal near the middle.",
            )
          : T(
              "换掉红点处的杆件，再次试车。",
              "Swap the overloaded member and retest.",
            );
    if (mode === "done")
      hint =
        T("全程峰值已显示 · 剩余钢梁 ", "Peak loads shown · Spare steel ") +
        (S.budget - steel.size);
    label(hint, W / 2, info + 72, portrait ? 16 : 18, cream, "center");
    if (portrait) {
      label(
        T("全程预计超限 ", "Overloads along route ") +
          count +
          T(" 根  ·  最大下挠 ", "  ·  Peak sag ") +
          pct(J.sag),
        W / 2,
        info + 110,
        17,
        yellow,
        "center",
      );
      label(
        T(
          "每节车厢各有一个虚拟载荷点",
          "Each vehicle adds a load to the deck.",
        ),
        W / 2,
        info + 144,
        14,
        cream,
        "center",
      );
      label(
        T("无量纲教学模型 · 非工程设计", "Game model · Not for design"),
        W / 2,
        info + 177,
        14,
        cream,
        "center",
      );
    } else {
      label(
        T(
          "青条受拉 · 橙条受压 · 红点超限 · 深色编号为钢梁",
          "Teal pull · Orange push · Red overload",
        ),
        270,
        H - 57,
        14,
        cream,
      );
      label(
        T("全程超限 ", "Overloads ") +
          count +
          T(" 根 · 下挠 ", " · Sag ") +
          pct(J.sag) +
          T(" · 教学示意，形变放大", " · Game model, amplified sag"),
        270,
        H - 32,
        14,
        yellow,
      );
    }
    rect(16, H - 77, 91, 55, "#36555e", 10);
    label(T("还原", "Reset"), 61, H - 50, 18, cream, "center");
    rect(118, H - 77, 139, 55, blue, 10);
    label(
      tall ? T("切回标准", "Lower truss") : T("升高桁架", "Raise truss"),
      187,
      H - 49,
      17,
      cream,
      "center",
    );
    const bx = portrait ? W - 193 : W - 223,
      bw = W - bx - 16;
    rect(bx, H - 77, bw, 55, mode === "run" ? "#8b7960" : yellow, 10);
    label(
      mode === "done"
        ? i === 2
          ? T("再来一局", "Replay")
          : T("下一站", "Next stop")
        : mode === "fail"
          ? T("继续改造", "Edit")
          : mode === "run"
            ? T("试车中", "Testing")
            : T("发车试验", "Test run"),
      bx + bw / 2,
      H - 49,
      20,
      ink,
      "center",
    );
  }
  return {
    ready: Promise.all([plate.ready, cast.ready]),
    title: T("雾岭试车局", "Cloudline Works"),
    lang: zh ? "zh-CN" : "en",
    hint: T("点编号换钢梁，空格发车", "Tap labels to reinforce, Space to test"),
    width: W,
    height: H,
    reset,
    tick,
    draw,
    action,
    layout(w, h) {
      portrait = w / h < 1.25;
      W = portrait ? 480 : 960;
      H = portrait ? 760 : 600;

      return { width: W, height: H };
    },
    status: () =>
      [
        mode,
        i + 1,
        steel.size,
        mode === "fail" ? r.reason : "",
        zh ? "zh" : "en",
        tall ? "tall" : "normal",
      ].join(" "),
  };
}
