// Copper Pass. Fictional closed courses in game units; no map or racer assets.
const directions = [
  {
    id: "rose",
    title: "铜色山口",
    note: "日落层山与琥珀色弯道灯，转向时远景随视线漂移。",
  },
];
const passes = [
  {
    title: ["杉林", "Pine trail"],
    length: 320,
    limit: 15.5,
    grip: 1,
    curves: [
      [54, 52, 1],
      [154, 55, -1],
      [247, 45, 1],
    ],
  },
  {
    title: ["霞湾", "Rose bay"],
    length: 380,
    limit: 17.1,
    grip: 0.93,
    curves: [
      [44, 54, -1.1],
      [119, 63, 1.12],
      [212, 56, -1],
      [304, 57, -1.1],
    ],
  },
  {
    title: ["雪线", "Snow line"],
    length: 418,
    limit: 18.7,
    grip: 0.86,
    curves: [
      [55, 52, 1.2],
      [128, 52, -1.2],
      [204, 59, 1.11],
      [293, 48, -1.25],
      [360, 39, 1.22],
    ],
  },
];
function curvature(course, s) {
  for (const [start, len, k] of course.curves)
    if (s >= start && s < start + len)
      return k * Math.min(1, (s - start) / 8, (start + len - s) / 8);
  return 0;
}
function gateAt(curve) {
  const [s, len, k] = curve;
  return { meter: s + len * 0.65, side: Math.sign(k) };
}
function carState(gates = false) {
  return {
    s: 0,
    gates,
    passed: 0,
    missed: 0,
    flash: 0,
    x: 0,
    v: 24,
    dx: 0,
    yaw: 0,
    time: 0,
    penalty: 0,
    hits: 0,
    cool: 0,
    skid: 0,
    mode: "ready",
  };
}
const railSeconds = 2.5;
function drive(course, a, steer, pace, dt) {
  if (a.mode !== "race") return;
  const k = curvature(course, a.s);
  a.time += dt;
  a.cool = Math.max(0, a.cool - dt);
  const target = pace < 0 ? 15 : pace > 0 ? 39 : 24;
  a.v += (target - a.v) * (1 - Math.exp(-dt * (target < a.v ? 4 : 1.6)));
  const lateral = (k * a.v * a.v) / 53;
  const grip = course.grip * (pace < 0 ? 1.12 : 1) * 12.5;
  const turn = steer * grip;
  const force = turn - lateral;
  a.skid +=
    (Math.max(0, Math.abs(lateral) / grip - 0.72) - a.skid) *
    (1 - Math.exp(-dt * 5));
  a.dx += (force - a.dx * 2.5 - a.x * 0.55) * dt;
  a.x += a.dx * dt;
  a.yaw += (steer * 0.17 - a.dx * 0.037 - a.yaw) * (1 - Math.exp(-dt * 7));
  if (Math.abs(a.x) > 3.8) {
    a.x = Math.sign(a.x) * 3.7;
    a.dx *= -0.33;
    if (a.cool === 0) {
      a.hits++;
      a.penalty += railSeconds;
      a.cool = 0.95;
      a.v *= 0.52;
    }
  }
  const prev = a.s;
  a.s = Math.min(course.length, a.s + a.v * dt);
  if (a.gates) {
    a.flash = Math.max(0, a.flash - dt);
    for (const curve of course.curves) {
      const { meter, side } = gateAt(curve);
      if (prev < meter && a.s >= meter) {
        a.flash = 0.7;
        a.made = side * a.x >= 0.35;
        if (a.made) a.passed++;
        else a.missed++;
      }
    }
  }
  if (a.s === course.length)
    a.mode = a.time + a.penalty <= course.limit && !a.missed ? "clear" : "late";
}
function createGame({ ctx: c, rect, dot, input, cue, motion }) {
  const plate = backdropKit("slalom"),
    cast = backdropKit("slalom-cast");
  const cells = [
    [52, 75, 522, 318],
    [679, 75, 522, 318],
    [59, 493, 537, 311],
    [659, 493, 535, 312],
    [31, 902, 573, 300],
    [647, 902, 571, 301],
  ];
  const recover = poseKit(
    [
      { id: 1, ticks: 11 },
      { id: 0, ticks: 6 },
      { id: 1, ticks: 5 },
      { id: 0, ticks: 9 },
    ],
    { loop: false },
  );
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  let w = 1120,
    h = 700,
    phone = false,
    index,
    a,
    course,
    left = false,
    right = false,
    touch = 0,
    pace = 0,
    best,
    total;
  const ink = "#14182f",
    paper = "#fff2d6",
    sun = "#ffc656",
    pink = "#ef6247",
    mint = "#74f0d3";
  function init(i) {
    if (i !== index) best = null;
    index = i;
    course = passes[i];
    a = carState(a?.gates);
    left = right = false;
    touch = pace = 0;
  }
  function reset() {
    total = 0;
    a = null;
    index = -1;
    init(0);
  }
  reset();
  function layout(W, H) {
    phone = W / H < 1.26;
    w = phone ? 480 : 1120;
    h = phone ? 850 : 700;
    return { width: w, height: h };
  }
  function press(which) {
    if (which === 0 || which === 3) touch = which === 0 ? -1 : 1;
    if (which === 1) pace = pace === -1 ? 0 : -1;
    if (which === 2) pace = pace === 1 ? 0 : 1;
  }
  function action(type, k) {
    if (type === "cancel") {
      left = right = false;
      touch = 0;
      if (a.mode === "race") a.mode = "pause";
      return;
    }
    if (type === "up") {
      touch = 0;
      return;
    }
    if (type === "release") {
      if (k === "ArrowLeft") left = false;
      if (k === "ArrowRight") right = false;
      return;
    }
    if (type !== "down" && type !== "key") return;
    if ((type === "down" && input.y < 77 && input.x > w - 78) || k === "KeyL") {
      zh = !zh;
      return;
    }
    if (
      (type === "down" && input.y < 77 && input.x > w - 158) ||
      k === "KeyP"
    ) {
      if (a.mode === "race") a.mode = "pause";
      else if (a.mode === "pause") a.mode = "race";
      touch = 0;
      left = right = false;
      return;
    }
    if (
      (a.mode === "ready" || a.mode === "late") &&
      (k === "KeyG" ||
        (type === "down" &&
          input.y >= 94 &&
          input.y <= 157 &&
          Math.abs(input.x - w / 2) < 128))
    ) {
      a.gates = !a.gates;
      best = null;
      init(index);
      return;
    }
    if (["ready", "clear", "late", "pause"].includes(a.mode)) {
      if (type !== "down" && !["Space", "Enter"].includes(k)) return;
      if (a.mode === "late") init(index);
      else if (a.mode === "clear") {
        total += a.time + a.penalty;
        if (index === passes.length - 1) {
          reset();
          return;
        }
        init(index + 1);
      }
      a.mode = "race";
      cue(280, 560, 80);
      return;
    }
    if (type === "down") {
      if (input.y >= h - 119) press(Math.min(3, Math.floor((input.x / w) * 4)));
      else touch = input.x < w / 2 ? -1 : 1;
      return;
    }
    if (k === "ArrowLeft") left = true;
    if (k === "ArrowRight") right = true;
    if (k === "ArrowDown") press(1);
    if (k === "ArrowUp") press(2);
    if (k === "Space") pace = 0;
  }
  function tick(dt) {
    if (a.mode !== "race") return;
    const hits = a.hits,
      passed = a.passed,
      missed = a.missed;
    drive(course, a, touch || Number(right) - Number(left), pace, dt);
    if (a.passed > passed) cue(570, 860, 80);
    if (a.missed > missed) cue(255, 98, 90, "miss");
    if (a.hits > hits) cue(132, 45, 85, "miss");
    if (a.mode !== "race") {
      best = Math.min(best ?? Infinity, a.time + a.penalty);
      cue(
        a.mode === "clear" ? 373 : 149,
        a.mode === "clear" ? 830 : 60,
        170,
        a.mode === "clear" ? "success" : "miss",
      );
    }
  }
  function label(s, x, y, size, color = paper, max = w, weight = 760) {
    c.fillStyle = color;
    c.font = weight + " " + size + "px system-ui";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(s, x, y, max);
  }
  function line(points, col, size = 2, fill = false) {
    c.beginPath();
    c.lineJoin = "round";
    c.lineCap = "round";
    for (let j = 0; j < points.length; j += 2)
      c.lineTo(points[j], points[j + 1]);
    if (fill) {
      c.fillStyle = col;
      c.fill();
    } else {
      c.strokeStyle = col;
      c.lineWidth = size;
      c.stroke();
    }
  }
  function poly(points, col) {
    line(points, col, 0, true);
  }
  function grad(y, Y, ...cols) {
    const g = c.createLinearGradient(0, y, 0, Y);
    cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v));
    return g;
  }
  function oval(x, y, W, H, col) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, W, H, 0, 0, Math.PI * 2);
    c.fill();
  }
  const rnd = (k) => {
    const x = Math.sin(k * 1173) * 491.7;
    return x - Math.floor(x);
  };
  function pines(x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    rect(-3, -37, 6, 37, "#301e35");
    for (let j = 0; j < 9; j++) {
      const Y = -7 - j * 8,
        R = 26 - j * 2.2;
      for (const k of [-1, 1]) {
        const side = R * k * (0.7 + 0.36 * rnd(j * 9 + k));
        poly(
          [
            0,
            Y - 25,
            side * 0.6,
            Y - 8,
            side,
            Y - 3,
            side * 0.72,
            Y - 4,
            side * 0.94,
            Y,
            side * 0.45,
            Y - 2,
            0,
            Y + 1,
          ],
          k < 0 ? "#21223f" : index === 2 ? "#7190ab" : "#463356",
        );
        poly(
          [
            0,
            Y - 22,
            side * 0.65,
            Y - 8,
            side * 0.8,
            Y - 5,
            side * 0.4,
            Y - 8,
            0,
            Y - 13,
          ],
          index === 2 ? "#ffd7ca" : k < 0 ? "#463351" : "#9c5062",
        );
      }
    }
    c.restore();
  }
  function road(hz, foot) {
    const wide = phone ? 220 : 477,
      strip = [],
      base = foot - hz;
    let shift = 0,
      angle = 0;
    for (let d = 0; d <= 132; d += 2) {
      const z = 14 / (14 + d);
      const x =
        w * 0.5 + shift * z * wide * 0.044 - a.x * wide * 0.096 * (1 - z);
      const y = hz + base * z;
      strip.push({ x, y, r: wide * z, d });
      const k = curvature(course, a.s + d);
      angle += k * 0.044;
      shift += angle * 2;
    }
    function band(p, q, x1, x2, col) {
      poly(
        [
          q.x + q.r * x1,
          q.y - 1,
          q.x + q.r * x2,
          q.y - 1,
          p.x + p.r * x2,
          p.y,
          p.x + p.r * x1,
          p.y,
        ],
        col,
      );
    }
    const verge = grad(
      hz,
      foot,
      index === 2 ? "#f2abb1" : "#ca6d65",
      index === 2 ? "#968daa" : "#773855",
      index === 2 ? "#bcb8d3" : "#32203c",
    );
    const asphalt = grad(hz, foot, "#ba7787", "#624b66", "#332e4b", "#241f3c");
    const ridge = strip.at(-1).y;
    const shape = [0, foot];
    for (let x = 0; x < w + 6; x += 5) {
      const m = Math.abs(x / w - 0.5);
      shape.push(
        x,
        ridge + 6 - m * m * 132 - 13 * Math.sin(x * 0.031) - 6 * rnd(x),
      );
    }
    poly([...shape, w, foot], index === 2 ? "#9498b0" : "#643652");
    for (let j = 0; j < 42; j++) {
      const x = (w * (j + 0.5)) / 42;
      pines(x, ridge + 5, 0.12 + 0.16 * rnd(j));
    }
    const crest = [0, foot];
    for (let x = 0; x < w + 6; x += 6)
      crest.push(x, ridge + 8 - 10 * rnd(x * 3) - 14 * Math.abs(x / w - 0.5));
    poly([...crest, w, foot], verge);
    for (let i = strip.length - 2; i >= 0; i--) {
      const p = strip[i],
        q = strip[i + 1],
        odd = Math.floor((a.s + p.d) / 9) % 2;
      band(p, q, -1.08, 1.08, odd ? paper : pink);
      band(p, q, -1, 1, asphalt);
      band(p, q, -0.97, -0.94, paper);
      band(p, q, 0.94, 0.97, paper);
      for (const side of [-1, 1]) {
        band(p, q, 0.72 * side, 0.86 * side, "#22253644");
        band(p, q, 1.09 * side, 1.18 * side, "#302a3755");
        for (let j = 0; j < 4; j++) {
          const k = Math.floor((a.s + p.d) * 0.5);
          const v = 1.18 + rnd(k * 7 + j) * 1.8;
          const X = p.x + p.r * v * side;
          const R = (p.r / wide) * (12 + 21 * rnd(k + j + 1));
          poly(
            [X, p.y, X + R * 0.65, p.y - R * 0.2, X + R, p.y],
            j % 2 ? "#ffc79466" : "#36274366",
          );
        }
        const X = p.x + p.r * 1.14 * side,
          Y = p.y - (p.r / wide) * 37,
          Q = q.x + q.r * 1.14 * side,
          Z = q.y - (q.r / wide) * 37;
        line([X, Y, Q, Z], "#411d39", Math.max(1, (p.r / wide) * 12));
        line(
          [X, Y - (p.r / wide) * 5, Q, Z - (q.r / wide) * 5],
          "#cb8491",
          Math.max(1, (p.r / wide) * 4),
        );
      }
      if (odd) band(p, q, -0.012, 0.012, "#edcb82");
    }
    for (let d = Math.ceil(a.s / 10) * 10 + 120; d > a.s; d -= 10) {
      if (d > course.length + 6) continue;
      const distance = d - a.s,
        z = 14 / (14 + distance),
        t = distance * 0.5;
      const p = strip[Math.floor(t)],
        q = strip[Math.ceil(t)];
      const x = p.x + (q.x - p.x) * (t % 1),
        y = hz + base * z,
        r = wide * z,
        k = curvature(course, d);
      for (const side of [-1, 1]) {
        const X = x + side * r * 1.14;
        pines(x + side * r * (1.62 + rnd(d + side) * 0.84), y, z * 3.1);
        rect(X - 5 * z, y - 67 * z, 10 * z, 67 * z, ink);
        if (Math.abs(k) > 0.4 && k * side < 0) {
          rect(X - 30 * z, y - 116 * z, 60 * z, 56 * z, sun);
          label(k > 0 ? "›" : "‹", X, y - 92 * z, 68 * z, ink);
        } else
          rect(
            X - 5 * z,
            y - 67 * z,
            10 * z,
            21 * z,
            oddBeacon(d) ? pink : paper,
          );
      }
      if (d <= course.length && d + 10 > course.length) {
        rect(x - r, y - 110 * z, 2 * r, 22 * z, ink);
        for (let j = 0; j < 20; j++)
          rect(
            x - r + (j * r) / 10,
            y - 110 * z + (j % 2) * 11 * z,
            r / 10,
            11 * z,
            paper,
          );
      }
    }
    if (a.gates)
      for (const curve of course.curves) {
        const { meter, side } = gateAt(curve),
          d = meter - a.s;
        if (d < 0 || d > 125) continue;
        const q = strip[Math.floor(d / 2)],
          p = strip[Math.ceil(d / 2)],
          f = (d / 2) % 1;
        const x = q.x + (p.x - q.x) * f,
          r = q.r + (p.r - q.r) * f,
          y = q.y + (p.y - q.y) * f,
          z = r / wide;
        const X = x + r * 0.09 * side,
          L = r * 0.82 * side;
        rect(X, y - 124 * z, L, 124 * z, "#3cffbd2a");
        for (let j of [X, X + L]) {
          rect(j - 4 * z, y - 124 * z, 8 * z, 124 * z, mint);
          rect(j - 7 * z, y - 31 * z, 14 * z, 31 * z, ink);
        }
        rect(X, y - 124 * z, L, 22 * z, mint);
        label(side === 1 ? "→" : "←", X + L * 0.5, y - 115 * z, 28 * z, ink);
      }
    function oddBeacon(d) {
      return d % 20 === 0;
    }
  }
  function vehicle(x, y, s) {
    c.save();
    c.translate(x, y);
    c.rotate(a.yaw * 0.24);
    c.scale(s, s);
    if (a.skid > 0.1 && !motion) {
      for (let k = 0; k < 19; k++) {
        const f = (a.s * 0.09 + k * 0.087) % 1;
        dot(
          (k % 2 ? -49 : 49) + f * 38 * Math.sin(k),
          14 + f * 64,
          3 + f * 12,
          "#efdcce88",
        );
      }
    }
    const steer = touch || +right - +left;
    const sign = steer || Math.sign(a.yaw);
    const turning = steer !== 0 || Math.abs(a.yaw) > 0.057;
    const drift = a.skid > 0.19 || Math.abs(a.dx) > 3.2;
    const recovery = recover.sample(0.95 - a.cool);
    const id =
      a.cool > 0 && !recovery.done
        ? recovery.frame.id
        : pace < 0 || a.mode === "late"
          ? 1
          : turning
            ? (drift ? 4 : 2) + (sign > 0 ? 1 : 0)
            : 0;
    const body = cells[id],
      scale = 0.278;
    const kick = motion ? 0 : Math.sin(a.s * 1.3) * (0.45 + a.cool * 1.5);
    oval(0, 26, 80, 12, "#21142a8a");
    if (id === 1) {
      for (const d of [-1, 1]) oval(d * 44, 26, 28, 6, "#ff37433b");
    }
    // Lock the tyre bottoms. The exhaust moves laterally with the rear bumper.
    const at = cast.part(c, body, [0, 26 + kick], body[2] * scale, {
      pivot: [0.5, 1 - 6 / body[3]],
    });
    const pipe = [0.5, 0.5, 0.585, 0.416, 0.677, 0.32][id];
    if (pace > 0 && a.mode === "race" && a.cool <= 0) {
      const [px, py] = at(pipe, 0.87);
      for (const d of [-1, 1]) {
        const X = px + d * 5,
          Y = py,
          L = motion ? 11 : 14 + Math.sin(a.time * 43 + d) * 4;
        poly([X - 4, Y, X + 4, Y, X - sign * 5, Y + L], pink);
        poly([X - 2, Y, X + 2, Y, X - sign * 3, Y + L * 0.67], sun);
      }
    }
    c.restore();
  }
  function draw() {
    const horizon = phone ? 329 : 221,
      foot = h - 86;
    const pan = motion ? 0 : Math.sin(a.s * 0.015) * 18 + a.x * 3;
    const wide = w * 1.5;
    plate.paint(
      c,
      -w * 0.09 + pan,
      0,
      wide,
      horizon + 68,
      0.5,
      phone ? 0.5 : 0.5,
    );
    if (index === 2) rect(0, 0, w, horizon + 68, "#a3ceff2e");
    road(horizon, foot);
    vehicle(
      w / 2 + a.x * (phone ? 39 : 75),
      h - (phone ? 189 : 165),
      phone ? 1.02 : 1.37,
    );
    rect(0, 0, w, 78, "#10192ef5");
    label(
      T("铜色山口", "Copper Pass"),
      phone ? 79 : 130,
      25,
      phone ? 20 : 25,
      paper,
    );
    label(
      index + 1 + " / " + passes.length + "   ·   " + course.title[zh ? 0 : 1],
      phone ? 79 : 130,
      54,
      phone ? 15 : 18,
      mint,
    );
    label(
      (a.time + a.penalty).toFixed(2) + " / " + course.limit + " s",
      w * 0.5,
      26,
      phone ? 17 : 22,
      sun,
    );
    label(
      Math.floor(a.s) + " / " + course.length + " m",
      w * 0.5,
      55,
      phone ? 15 : 19,
      paper,
    );
    if (["race", "pause"].includes(a.mode))
      label(a.mode === "pause" ? "▶" : "Ⅱ", w - 115, 38, 24);
    label(T("EN", "中文"), w - 42, 39, 18);
    rect(0, 77, w, 6, "#4e4161");
    if (a.s > 0) rect(0, 77, (w * a.s) / course.length, 6, sun);
    const next = course.curves.find(([start, len]) => a.s < start + len);
    const turn = next ? next[2] : 0,
      arrow = turn > 0 ? "→" : "←";
    const tip =
      a.cool > 0
        ? T("擦碰 +", "Rail +") + railSeconds + " s"
        : !next
          ? T("终点直道", "Final sprint")
          : a.s < next[0]
            ? arrow + "  " + Math.ceil(next[0] - a.s) + " m"
            : arrow + "  " + T("转向", "Steer");
    const switchable = a.mode === "ready" || a.mode === "late";
    rect(w / 2 - 124, 101, 248, 50, switchable ? mint : "#11192ddd", 14);
    const gate = course.curves.map(gateAt).find((g) => g.meter > a.s);
    const status =
      a.flash > 0
        ? a.made
          ? T("穿门 ✓", "Gate ✓")
          : T("漏门 ×", "Missed ×")
        : gate
          ? (gate.side > 0 ? "→ " : "← ") + Math.ceil(gate.meter - a.s) + " m"
          : tip;
    label(
      switchable
        ? a.gates
          ? T("穿门赛 ✓ · G", "Gates ✓ · G")
          : T("穿门赛 + · G", "Gates + · G")
        : a.gates
          ? status + " · " + a.passed + "/" + course.curves.length
          : tip,
      w / 2,
      126,
      22,
      switchable ? ink : a.cool > 0 ? pink : sun,
    );
    const speed = a.v * 3.6;
    const X = phone ? 75 : 107,
      Y = h - 161;
    rect(16, Y - 37, 2 * X - 32, 67, "#14172be8", 8);
    label(Math.round(speed) + " km/h", X, Y - 18, phone ? 17 : 23);
    label(
      a.skid > 0.25 ? T("侧滑", "SKID") : T("抓地", "GRIP"),
      X,
      Y + 11,
      phone ? 16 : 19,
      a.skid > 0.25 ? pink : mint,
    );
    rect(0, h - 111, w, 111, ink);
    const labels = [
      "←",
      pace === -1 ? T("松刹", "Release") : T("制动", "Brake"),
      pace === 1 ? T("松油", "Release") : T("提速", "Boost"),
      "→",
    ];
    for (let j = 0; j < 4; j++) {
      const x = j * w * 0.25;
      rect(
        x + 7,
        h - 94,
        w * 0.25 - 14,
        74,
        (j === 1 && pace === -1) || (j === 2 && pace === 1) ? sun : "#354369",
        13,
      );
      label(
        labels[j],
        x + w * 0.125,
        h - 57,
        j === 0 || j === 3 ? 34 : phone ? 17 : 21,
        (j === 1 && pace === -1) || (j === 2 && pace === 1) ? ink : paper,
      );
    }
    const instructions = a.gates
      ? T(
          "提前转向，在限时内穿过全部绿门。",
          "Steer early. Clear every green gate in time.",
        )
      : T(
          "按住 ← → 过弯，↑ 提速，↓ 制动。再点恢复巡航。",
          "Hold ← → to steer. ↑ boost, ↓ brake. Tap again to cruise.",
        );
    if (a.mode === "ready") {
      const W = phone ? 452 : 581,
        Y = phone ? 504 : 384;
      rect((w - W) / 2, Y - 45, W, 90, "#121329da", 14);
      label(instructions, w / 2, Y - 17, phone ? 16 : 18, paper, W - 24);
      label(
        T("轻触发车 · 空格开始", "Tap or Space to drive"),
        w / 2,
        Y + 17,
        phone ? 20 : 23,
        mint,
      );
    } else if (a.mode !== "race") {
      const cy = phone ? 371 : 287,
        width = phone ? 450 : 660;
      rect(w / 2 - width / 2, cy - 99, width, 198, "#10182aee", 18);
      const title = {
        pause: T("暂停", "Paused"),
        late: a.missed
          ? T("漏门 ×" + a.missed, "Missed ×" + a.missed)
          : T("超时", "Over time"),
        clear:
          index === 2
            ? T("三段完赛", "Tour complete")
            : T("通过山口", "Pass cleared"),
      }[a.mode];
      label(title, w / 2, cy - 61, 31, sun, width - 30);
      const note =
        a.mode === "pause"
          ? instructions
          : T("碰撞 ", "Hits ") +
            a.hits +
            "  ·  " +
            T("用时 ", "Time ") +
            (a.time + a.penalty).toFixed(2) +
            " s  ·  " +
            T("最佳 ", "Best ") +
            best.toFixed(2);
      label(note, w / 2, cy - 9, phone ? 16 : 19, paper, width - 26);
      const nextLabel =
        a.mode === "clear" && index === passes.length - 1
          ? T("总计 ", "Total ") +
            (total + a.time + a.penalty).toFixed(2) +
            T(" s · 再玩", " s · Replay")
          : a.mode === "clear"
            ? T("点按或空格进入下一段", "Tap or Space · Next pass")
            : a.mode === "late"
              ? a.missed
                ? T("提前靠向绿门 · 点按重试", "Line up earlier · Tap to retry")
                : T("点按重试 · 入弯前先减速", "Retry · Brake before entry")
              : T("轻触发车 · 空格开始", "Tap or Space to drive");
      label(nextLabel, w / 2, cy + 49, phone ? 20 : 23, mint, width - 30);
    }
  }
  return {
    title: T("铜色山口", "Copper Pass"),
    hint: T(
      "左右转向、上下调速、P 暂停",
      "Left/right steer, up/down change pace, P pauses",
    ),
    lang: zh ? "zh-CN" : "en",
    background: ink,
    ready: Promise.all([plate.ready, cast.ready]),
    width: w,
    height: h,
    layout,
    action,
    draw,
    reset,
    tick,
    status: () =>
      [
        index + 1,
        a.mode,
        a.hits,
        pace,
        (zh ? "zh" : "en") +
          (a.gates ? " gates" + a.passed + "-" + a.missed : ""),
      ].join(" "),
  };
}
