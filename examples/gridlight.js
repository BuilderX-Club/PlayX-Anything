// Tideglass · ideal DC, two parallel strings and a shared game fuse.
// A disconnected load leaves its slot; an empty string has no conductor.
const directions = [
  {
    id: "lagoon",
    title: "潮汐灯塔",
    note: "暮色与灯塔的窗光随每条支路的电压变化。",
  },
];
const tideLevels = [
  {
    name: ["入夜", "Dusk"],
    loads: [
      [6, 5, 7],
      [6, 5, 7],
    ],
    supply: [6, 12],
    start: 1,
    surge: 0,
    fuse: 1,
    route: [1, 0],
  },
  {
    name: ["双航道", "Two channels"],
    loads: [
      [6, 8, 8],
      [3, 4, 4],
      [6, 12, 12],
    ],
    supply: [6, 9, 12, 18],
    start: 1,
    surge: 0,
    fuse: 3,
    route: [1, 2, 2],
  },
  {
    name: ["涌浪", "Spring tide"],
    loads: [
      [4, 6, 8],
      [8, 12, 16],
      [4, 6, 8],
    ],
    supply: [6, 9, 12, 18],
    start: 2,
    surge: 3,
    fuse: 3,
    route: [1, 0, 0],
  },
  {
    name: ["远洋信标", "Ocean beacon"],
    loads: [
      [3, 6, 7],
      [6, 12, 14],
      [9, 18, 21],
    ],
    supply: [6, 9, 12, 18],
    start: 2,
    surge: 3,
    fuse: 4,
    route: [1, 0, 2],
  },
];
function tideSolve({ loads, route, volts, fuse }) {
  if (
    loads.length !== route.length ||
    !loads.length ||
    ![volts, fuse].every((v) => Number.isFinite(v) && v > 0)
  )
    throw RangeError("Invalid circuit");
  const resistance = [0, 0];
  loads.forEach(([r, lo, hi], i) => {
    if (
      ![0, 1, 2].includes(route[i]) ||
      ![r, lo, hi].every((v) => v > 0 && Number.isFinite(v)) ||
      lo > hi
    )
      throw RangeError("Invalid load");
    if (route[i]) resistance[route[i] - 1] += r;
  });
  const demand = resistance.map((r) => (r ? volts / r : 0)),
    peak = demand[0] + demand[1],
    blown = peak > fuse + 1e-8;
  const amps = demand.map((v) => (blown ? 0 : v));
  const lamps = loads.map(([r, lo, hi], i) => {
    const current = route[i] ? amps[route[i] - 1] : 0,
      drop = current * r;
    const state = !route[i]
      ? "off"
      : blown
        ? "trip"
        : drop < lo - 1e-8
          ? "low"
          : drop > hi + 1e-8
            ? "high"
            : "ok";
    return { current, drop, power: current * drop, state };
  });
  return {
    resistance,
    amps,
    demand,
    peak,
    blown,
    lamps,
    pass: lamps.every((l) => l.state === "ok"),
  };
}
// The optional parallel dock feed shares the selected feeder's current budget.
const moorings = [
  [6, 2.5, 2],
  [12, 1.8, 3.1],
  [30, 2, 2.6],
  [70, 2.4, 2.7],
];
function tideRound(i, route, dial, fuse, dock = 0) {
  const level = tideLevels[i];
  const rows = [0, level.surge].map((extra) => {
    const volts = level.supply[dial] + extra;
    const [ohms, ...limits] = moorings[i];
    const load = dock ? volts / ohms : 0;
    const r = tideSolve({ loads: level.loads, route, volts, fuse });
    if (!dock) return r;
    const feeder = r.demand.map((n, k) => n + (dock === k + 1 ? load : 0));
    const over = feeder.some((n, k) => n > limits[k] + 1e-8);
    r.peak += load;
    r.blown = r.peak > fuse + 1e-8;
    if (r.blown) {
      r.amps = [0, 0];
      r.lamps = r.lamps.map(() => ({
        current: 0,
        drop: 0,
        power: 0,
        state: "trip",
      }));
    }
    return { ...r, feeder, over, load, pass: r.pass && !over && !r.blown };
  });
  return { ebb: rows[0], flood: rows[1], pass: rows.every((r) => r.pass) };
}
function createGame({ ctx: c, rect, text, dot, path, input, cue, motion }) {
  const ink = "#061933",
    night = "#0d2442",
    paper = "#fff5d1",
    mint = "#75f9d8",
    amber = "#ffc672",
    red = "#ff887b",
    dim = "#a5c3d8";
  const plate = backdropKit("gridlight"),
    cast = backdropKit("gridlight-cast");
  const cells = [
    [128, 8, 382, 383],
    [731, 8, 395, 383],
    [130, 425, 398, 385],
    [720, 428, 410, 382],
    [132, 843, 382, 385],
    [732, 843, 397, 385],
  ];
  const fullSail = poseKit([
    { id: 1, ticks: 25 },
    { id: 3, ticks: 12 },
    { id: 1, ticks: 18 },
    { id: 2, ticks: 15 },
  ]);
  const docking = poseKit([
    { id: 2, ticks: 26 },
    { id: 5, ticks: 46 },
  ]);
  const strike = poseKit(
    [
      { id: 0, ticks: 8 },
      { id: 4, ticks: 16 },
    ],
    { loop: false },
  );
  let cn =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (cn ? a : b);
  let w = 1080,
    h = 720,
    phone = false,
    time = 0,
    phase,
    index,
    level,
    links,
    dial,
    fuse,
    attempts,
    elapsed,
    failedAt = 0,
    buttons = [],
    preview,
    dock = 0,
    stars = 0;
  function start(i) {
    index = i;
    level = tideLevels[i];
    dock = 0;
    links = level.route.slice();
    dial = level.start;
    fuse = level.fuse;
    phase = "edit";
    preview = 0;
    elapsed = 0;
    attempts = 0;
  }
  function reset() {
    stars = 0;
    start(0);
  }
  reset();
  function measure() {
    return tideRound(index, links, dial, fuse, dock);
  }
  function action(type, k) {
    if (type === "down")
      k = buttons.find(
        (b) =>
          input.x >= b.x &&
          input.y >= b.y &&
          input.x <= b.x + b.w &&
          input.y <= b.y + b.h,
      )?.key;
    else if (type !== "key") return;
    if (!k) return;
    if (k === "KeyL") {
      cn = !cn;
      return;
    }
    if (k === "KeyC") {
      if (phase === "end") {
        reset();
        return;
      }
      if (phase === "won" || phase === "run") return;
      const saved = attempts;
      start(index);
      attempts = saved;
      return;
    }
    const enter = ["Space", "Enter"].includes(k);
    if (phase === "run") return;
    if (phase === "won" || phase === "end") {
      if (enter) {
        if (phase === "end") reset();
        else start(index + 1);
      }
      return;
    }
    if (phase === "fail" && enter) {
      phase = "edit";
      preview = 0;
      return;
    }
    if (enter) {
      phase = "run";
      elapsed = 0;
      preview = 0;
      attempts++;
      cue(410, 570, 88);
      return;
    }
    const j = ["Digit1", "Digit2", "Digit3"].indexOf(k);
    if (k === "KeyB") dock = (dock + 1) % 3;
    else if (j >= 0 && j < links.length) links[j] = (links[j] + 1) % 3;
    else if (k === "KeyV") dial = (dial + 1) % level.supply.length;
    else if (k === "KeyF") fuse = (fuse % 5) + 1;
    else if (k === "KeyP" && level.surge) {
      preview = 1 - preview;
      phase = "edit";
      return;
    } else return;
    phase = "edit";
    cue(230, 380, 48);
  }
  function tick(dt) {
    time += dt;
    if (phase !== "run") return;
    elapsed += dt;
    if (elapsed < 0.66) return;
    const r = measure();
    if (r.ebb.pass && level.surge) {
      preview = 1;
      if (elapsed < 1.38) return;
    }
    if (!r.pass) {
      phase = "fail";
      failedAt = time;
      cue(236, 58, 220, "miss");
    } else {
      stars +=
        1 +
        (attempts === 1 ? 1 : 0) +
        (Math.ceil(r.flood.peak - 1e-8) === fuse ? 1 : 0);
      phase = index === 3 ? "end" : "won";
      cue(470, 930, 310, "success");
    }
  }
  function layout(W, H) {
    phone = W / H < 1.15;
    w = phone ? 480 : 1080;
    h = phone ? 880 : 720;
    return { width: w, height: h };
  }
  function label(
    s,
    x,
    y,
    size,
    col = paper,
    weight = 650,
    align = "center",
    max = 1100,
  ) {
    c.font = weight + " " + size + "px system-ui,sans-serif";
    c.fillStyle = col;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(s, x, y, max);
  }
  function line(points, col, n = 2) {
    c.beginPath();
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let j = 0; j < points.length; j += 2)
      c.lineTo(points[j], points[j + 1]);
    c.strokeStyle = col;
    c.lineWidth = n;
    c.stroke();
  }
  function poly(points, col) {
    c.beginPath();
    for (let j = 0; j < points.length; j += 2)
      c.lineTo(points[j], points[j + 1]);
    c.fillStyle = col;
    c.fill();
  }
  function halo(x, y, r, color) {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    rect(x - r, y - r, r * 2, r * 2, g);
  }
  function gradient(y, Y, ...colors) {
    const g = c.createLinearGradient(0, y, 0, Y);
    colors.forEach((v, j) => g.addColorStop(j / (colors.length - 1), v));
    return g;
  }
  function handle(key, x, y, W, H) {
    buttons.push({ key, x, y, w: W, h: H });
  }
  function button(key, x, y, W, H, title, active = false) {
    handle(key, x, y, W, H);
    rect(x, y, W, H, active ? amber : "#25415b", 10);
    label(
      title,
      x + W / 2,
      y + H / 2,
      phone ? 16 : 18,
      active ? ink : paper,
      720,
      "center",
      W - 16,
    );
  }
  const fmt = (n) => Number(n.toFixed(2)).toString();
  const rand = (k) => {
    let x = Math.sin(k * 277.341) * 9801.3;
    return x - Math.floor(x);
  };
  function lantern(kind, x, y, scale, light, t) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    const warm =
      light === "ok"
        ? amber
        : light === "high"
          ? red
          : light === "low"
            ? "#ab6b65"
            : "#1a385a";
    const lit = light === "ok" || light === "high";
    // Moonlit rocks, a mooring line and sleep windows.
    poly(
      [-92, -1, -76, -18, -36, -16, -23, -30, 48, -25, 59, -16, 89, -7, 98, 2],
      ink,
    );
    poly([-89, -1, -76, -18, -38, -16, -44, -8, -66, 0], "#25365c");
    line([-76, -18, -44, -18, -30, -26, 34, -26, 45, -23], "#877b98", 2);
    for (let j = -1; j <= 1; j += 2) {
      line([j * 58, -15, j * 58, -39], ink, 4);
      line([j * 58, -35, j * 43, -31, j * 25, -37], ink, 2);
    }
    const Y = kind === 1 ? -80 : -64;
    if (kind === 1) {
      for (let i = 0; i < 12; i++) {
        const px = rand(i) * 95 - 42;
        rect(px, -16 - rand(i * 7) * 10, 7 + rand(i + 1) * 10, 4, "#405678");
      }
      rect(-43, -77, 86, 55, "#334565", 4);
      c.beginPath();
      c.arc(0, -77, 43, Math.PI, 2 * Math.PI);
      c.fillStyle = "#f0c5a7";
      c.fill();
      for (let j = 1; j <= 8; j++) {
        c.beginPath();
        c.ellipse(0, -77, j * 5, 42, 0, Math.PI, Math.PI * 2);
        c.strokeStyle = "#844d506e";
        c.lineWidth = 2;
        c.stroke();
      }
      line([-42, -77, 43, -77], "#531e4d", 6);
      for (let j = -2; j <= 2; j++) rect(j * 16 - 2, -74, 4, 46, "#547292");
      for (let j = 0; j < 17; j++)
        rect(rand(j * 5) * 73 - 36, -65 + rand(j * 9) * 34, 7, 2, "#294061");
      const angle = -0.63 + 0.17 * Math.sin(t * 1.6);
      c.save();
      c.translate(0, -94);
      c.rotate(angle);
      rect(-14, -6, 84, 12, ink, 2);
      rect(54, -10, 14, 20, "#b85d65", 3);
      for (let j = 0; j < 4; j++) rect(15 + j * 8, -6, 2, 12, "#6c84a0");
      rect(67, -7, 4, 14, lit ? mint : dim);
      dot(0, 0, 8, "#926040");
      dot(0, 0, 4, amber);
      c.restore();
      for (let j = -1; j <= 1; j++) rect(j * 24 - 6, -60, 12, 19, warm, 3);
    } else {
      rect(-47, -70, 94, 50, "#874455", 4);
      poly([-55, -69, -20, -97, 54, -69], ink);
      rect(14, -120, 15, 85, ink, 3);
      c.save();
      c.translate(21, -117);
      c.rotate(t * (lit ? 1.35 : 0.12));
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI / 2);
        poly([0, 0, 9, -11, 61, -4, 61, 0], "#ffddb0");
        line([0, 0, 63, 0], ink, 2);
        for (let k = 0; k < 8; k++)
          rect(10 + k * 6, -9 + k * 0.7, 2, 9 - k * 0.7, "#854e42");
      }
      c.restore();
      dot(21, -117, 6, ink);
    }
    for (let j = -1; j <= 1; j++) rect(j * 10 - 4, Y - 6, 8, 14, warm, 2);
    if (lit) halo(0, Y, 57, warm + "bb");
    rect(-6, -38, 12, 17, ink, 4);
    dot(2, -28, 1.3, amber);
    for (let i = 0; i < 8; i++)
      rect(
        -37 + rand(i + 3) * 70,
        -8 + rand(i + 1) * 5,
        2 + rand(i + 8) * 7,
        1.7,
        "#405e83",
      );
    if (kind === 1) line([-35, -82, -22, -87, 31, -87], "#f4edd3", 2);
    for (let j = 0; j < 4; j++) rect(-47 + 32 * j, -14, 7, 4, warm, 1);
    for (let j = 0; j < 19; j++) {
      const reach = Math.sin(j * 41 + t * 2.3) * 16;
      rect(
        reach - 12,
        j * 2 + 4,
        14 + 11 * rand(j),
        1.6,
        lit ? warm + "a8" : "#67809560",
      );
    }
    c.restore();
  }
  function bay(y, t, lamps) {
    // The actual painted lantern establishes the first branch's light position.
    const H = y + 48,
      scaled = (w * 500) / 756,
      fy = phone ? 0.22 : 0.319;
    plate.paint(c, 0, 0, w, H, 0.5, fy);
    if (!phone) {
      // A foreground breakwater covers the base of the distant island on a wide lens.
      c.save();
      c.beginPath();
      c.moveTo(0, H);
      for (let i = 0; i <= 120; i++) {
        const f = i / 120;
        c.lineTo(
          w * f,
          y - 45 - rand(i) * 6 - 26 * Math.exp(-((f - 0.25) ** 2) / 0.012),
        );
      }
      c.lineTo(w, H);
      c.closePath();
      c.clip();
      plate.paint(c, 0, y - 95, w, 143, 0.5, 0.746);
      c.restore();
    }
    const X = w * 0.251,
      Y = scaled * 0.331 - (scaled - H) * fy;
    const lit = lamps[0].state === "ok",
      signal = lamps[0].state === "high" ? red : lit ? amber : "#102642";
    const r = w * 0.014;
    rect(X - r, Y - r * 0.73, r * 2, r * 1.46, signal);
    for (let i = -1; i <= 1; i++)
      rect(X + i * r * 0.64, Y - r * 0.72, 1.6, r * 1.44, ink);
    if (lit || lamps[0].state === "high") {
      const sweep = Math.sin(1.5 * t + 0.62),
        L = w * 0.66 * sweep;
      const cone = c.createLinearGradient(X, Y, X + L, Y + 25);
      cone.addColorStop(0, "#ffefbc99");
      cone.addColorStop(1, "#ffe2ac00");
      poly([X, Y - 4, X + L, Y - 24, X + L, Y + 77, X, Y + 5], cone);
      halo(X, Y, 52, "#ffcb7a93");
    }
    const by = y + 5 + 2 * Math.cos(t * 2);
    const powered = lamps.every((l) => l.state === "ok");
    const bx =
      w * (lamps.length === 2 ? 0.5 : 0.365) +
      Math.sin(t * 0.53) * 7 +
      (powered ? 15 : 0);
    for (let i = 0; i < 66; i++) {
      const xx = w * rand(i * 3) + Math.sin(i + t) * 6;
      rect(
        xx,
        y - 13 + rand(i + 54) * 55,
        rand(i * 7) * 24,
        1.7,
        i % 3 ? "#94ccff6a" : "#e3f7ff7c",
      );
    }
    for (let i = 0; i < 16; i++)
      rect(
        bx - 26 - i * 3 + Math.sin(i + t * 6) * 5,
        by + 6 + i * 1.5,
        12 * rand(i + 3),
        1.7,
        "#c1e8f5af",
      );
    c.save();
    c.translate(bx, by);
    c.rotate(0.072 * Math.sin(2 * t) + (dock ? -0.05 : 0));
    // Keep the waterline anchored. The reduced-motion pose still tells the player the outcome.
    const id =
      phase === "won" || phase === "end"
        ? motion
          ? 5
          : docking.sample(t).frame.id
        : phase === "fail"
          ? motion
            ? 4
            : strike.sample(time - failedAt).frame.id
          : powered
            ? motion
              ? 1
              : fullSail.sample(t).frame.id
            : 0;
    const cell = cells[id],
      width = phone ? 0.206 : 0.284;
    c.imageSmoothingEnabled = false;
    const at = cast.part(c, cell, [0, 8], cell[2] * width, {
      pivot: [0.49, 0.976],
    });
    if (id !== 0 && id !== 4) {
      const [lx, ly] = at(0.932, id === 3 ? 0.55 : 0.64);
      halo(lx, ly, 16, "#ffb345a6");
    }
    c.restore();
    for (let i = 0; i < lamps.length; i++)
      if (lamps[i].state === "ok") {
        const X = (w * (i + 0.5)) / lamps.length;
        for (let j = 0; j < 16; j++)
          rect(
            X - 13 + Math.sin(j + t * 3) * 13,
            by + 2 + j * 1.25,
            rand(j + 8) * 30,
            1.3,
            "#ffce7fac",
          );
      }
    for (let k = 1; k < lamps.length; k++)
      lantern(
        k,
        (w * (k + 0.5)) / lamps.length,
        y + 10,
        phone ? 0.78 : 0.94,
        lamps[k].state,
        t,
      );
  }
  function circuit(row, top, t) {
    const left = phone ? 80 : 153,
      right = w - (phone ? 81 : 158),
      gap = phone ? 61 : 55;
    rect(12, top - 27, w - 24, 2 * gap + 4, night, 13);
    for (let branch = 1; branch <= 2; branch++) {
      const nodes = links
        .map((r, i) => (r === branch ? i : -1))
        .filter((i) => i >= 0);
      const col = branch === 1 ? mint : amber,
        Y = top + (branch - 1) * gap;
      label(branch === 1 ? "A" : "B", phone ? 39 : 66, Y, 22, col, 900);
      const flow = row.amps[branch - 1];
      if (nodes.length) {
        line([left, Y, right, Y], row.blown ? "#697385" : col, 2);
        if (flow > 0)
          for (let a = 0; a < 10; a++) {
            const x = left + ((a / 10 + t * flow * 0.11) % 1) * (right - left);
            dot(x, Y, 3.4, paper);
          }
        nodes.forEach((j, k) => {
          const x = left + ((k + 0.5) * (right - left)) / nodes.length;
          const W = phone ? 65 : 103;
          rect(x - W / 2, Y - 16, W, 32, col, 5);
          label(
            j + 1 + " · " + level.loads[j][0] + " Ω",
            x,
            Y,
            phone ? 15 : 18,
            ink,
            780,
          );
        });
      } else {
        line([left, Y, (left + right) / 2 - 32, Y], dim);
        line([(left + right) / 2 + 32, Y, right, Y], dim);
        line(
          [(left + right) / 2 - 32, Y, (left + right) / 2 + 20, Y - 12],
          dim,
        );
      }
      if (dock === branch) {
        const y = Y + (branch === 1 ? 1 : -1) * gap * 0.5;
        line(
          [left + 22, Y, left + 22, y, right - 22, y, right - 22, Y],
          row.blown ? dim : col,
          2,
        );
        const cx = (left + right) / 2;
        rect(cx - 50, y - 9, 100, 18, ink, 6);
        label(
          T("船 ", "Boat ") + moorings[index][0] + " Ω",
          cx,
          y,
          14,
          col,
          790,
        );
      }
      const feed = flow + (dock === branch && !row.blown ? row.load : 0);
      label(
        fmt(feed) + " A",
        w - (phone ? 17 : 42),
        Y,
        phone ? 15 : 20,
        feed ? col : dim,
        740,
        "right",
      );
    }
    line([left, top, left, top + gap], dim, 2);
    line([right, top, right, top + gap], dim, 2);
    for (const x of [left, right]) {
      dot(x, top + gap / 2, 13, paper);
      label(x === left ? "+" : "−", x, top + gap / 2, 19, ink, 900);
      for (const d of [0, gap]) dot(x, top + d, 5, dim);
    }
  }
  function draw() {
    buttons = [];
    const t = motion ? 0 : time,
      m = measure(),
      row = preview ? m.flood : m.ebb,
      V = level.supply[dial];
    const sea = phone ? 265 : 224,
      cards = sea + (phone ? 47 : 48);
    rect(0, 0, w, h, ink);
    bay(sea, t, row.lamps);
    rect(10, 10, w - 20, phone ? 62 : 56, "#071932df", 16);
    label(
      T("潮汐灯塔", "TIDEGLASS"),
      27,
      phone ? 32 : 39,
      phone ? 22 : 25,
      paper,
      890,
      "left",
    );
    label(
      "0" + (index + 1) + " / 04 · " + level.name[cn ? 0 : 1],
      phone ? 28 : 215,
      phone ? 56 : 39,
      phone ? 14 : 20,
      mint,
      670,
      "left",
      phone ? 145 : 282,
    );
    label(
      "★ " + stars,
      phone ? w - 170 : w - 226,
      phone ? 40 : 39,
      phone ? 18 : 22,
      amber,
    );
    if (phase !== "won" && phase !== "run")
      button(
        "KeyC",
        w - (phone ? 138 : 186),
        16,
        phone ? 61 : 86,
        44,
        T("重置", "Reset"),
      );
    button(
      "KeyL",
      w - (phone ? 71 : 92),
      16,
      phone ? 54 : 75,
      44,
      T("EN", "中文"),
    );
    button(
      "KeyB",
      phone ? 178 : 510,
      16,
      phone ? 98 : 196,
      44,
      dock
        ? T("船接 ", "Dock ") + "AB"[dock - 1]
        : T("救援船 +", "Add rescue boat"),
      !!dock,
    );
    const toName = cn ? ["灯塔", "星台", "风车"] : ["Tower", "Dome", "Mill"];
    const slot = (w - 24) / links.length;
    row.lamps.forEach((lamp, j) => {
      const [r, lo, hi] = level.loads[j];
      let X = 12 + j * slot,
        mid = X + slot / 2;
      let state = lamp.state,
        col = state === "ok" ? mint : state === "off" ? dim : red;
      const lane = ["–", "A", "B"][links[j]];
      rect(X + 4, cards, slot - 8, phone ? 100 : 94, col, 12);
      rect(X + 6, cards + 2, slot - 12, phone ? 96 : 90, night, 10);
      label(
        j + 1 + " " + toName[j] + "  " + r + "Ω",
        mid,
        cards + 17,
        phone ? 16 : 18,
        paper,
        750,
      );
      label(
        (state === "ok"
          ? "✓ "
          : state === "high"
            ? "↑ "
            : state === "low"
              ? "↓ "
              : state === "trip"
                ? "× "
                : "") +
          fmt(lamp.drop) +
          " V",
        mid,
        cards + 47,
        phone ? 22 : 26,
        col,
        870,
      );
      label(
        (lo === hi ? lo : lo + "–" + hi) + " V",
        mid,
        cards + 77,
        phone ? 16 : 17,
        dim,
        680,
      );
      rect(
        mid - 26,
        cards - 23,
        52,
        25,
        links[j] === 1 ? mint : links[j] === 2 ? amber : "#c0cbdf",
        7,
      );
      label(lane + " ↻", mid, cards - 11, 16, ink, 850);
      handle(
        "Digit" + (j + 1),
        X + 2,
        sea - 115,
        slot - 4,
        cards + (phone ? 100 : 94) - sea + 115,
      );
    });
    circuit(row, phone ? 462 : 411, t);
    const gauge = phone ? 581 : 516;
    const drawV = V + (preview ? level.surge : 0);
    const current = fmt(row.peak);
    label(
      (row.blown ? T("预期过流", "Trip demand") : T("总电流", "Total")) +
        "   " +
        current +
        " / " +
        fuse +
        " A",
      23,
      gauge,
      phone ? 16 : 19,
      row.blown ? red : paper,
      780,
      "left",
    );
    label(
      (preview ? T("涨潮", "High tide") : T("低潮", "Low tide")) +
        "   " +
        drawV +
        " V",
      w - 23,
      gauge,
      phone ? 16 : 19,
      preview ? amber : dim,
      730,
      "right",
    );
    rect(24, gauge + 18, w - 48, 8, "#294969", 5);
    if (row.peak)
      rect(
        24,
        gauge + 18,
        (w - 48) * Math.min(1, row.peak / fuse),
        8,
        row.blown ? red : mint,
        5,
      );
    let message = T(
      "点岛屿切换支路。让每盏灯达到下方电压。",
      "Tap each island to match the voltage below each lamp.",
    );
    let sub = T(
      "同路串联分压，双路并联分流。",
      "Series shares voltage. Parallel adds current.",
    );
    if (level.surge) {
      message = T(
        "涨潮时电源升高 3 V。两种潮位都要通过。",
        "High tide adds 3 V. Both tides must pass.",
      );
    }
    if (phase === "fail" || row.blown) {
      if (row.blown) {
        message =
          (phase === "fail"
            ? T("熔断，已断电", "Fuse blown")
            : T("预警 · 过流", "Overload")) +
          "  " +
          current +
          " A > " +
          fuse +
          " A";
        sub = T(
          "提高保险丝额定值，或调整线路降低电流。",
          "Raise the game fuse rating or lower the current.",
        );
      } else if (links.includes(0)) {
        message = T(
          "还有岛屿断开。点岛屿接入 A 或 B。",
          "Tap each idle island to connect A or B.",
        );
      } else {
        const j = row.lamps.findIndex((l) => l.state !== "ok");
        if (j >= 0) {
          message =
            toName[j] +
            T("电压", " ") +
            fmt(row.lamps[j].drop) +
            " V " +
            (row.lamps[j].state === "low"
              ? T("偏低，减少串联负载。", "too low. Split the load.")
              : T("偏高，增加串联负载。", "too high. Add in series."));
          sub = T(
            "试试切换支路，或调整电源电压。",
            "Switch branches or change the source voltage.",
          );
        }
      }
    }
    if (dock) {
      const [r, ...limits] = moorings[index];
      sub =
        T("船并联 ", "Boat shunt ") +
        r +
        " Ω · " +
        "AB"
          .split("")
          .map((s, i) => s + " " + fmt(row.feeder[i]) + "/" + limits[i] + " A")
          .join(" · ");
      if (!row.blown)
        message = row.over
          ? T(
              "支路超载！换船的接入点或重排灯组。",
              "Feeder overloaded. Move boat or regroup lamps.",
            )
          : T(
              "灯要达标，船和灯共用支路限额。",
              "Light each lamp within both feeder limits.",
            );
    }
    if (phase === "run") {
      message = T("送电测试中…", "Testing power…");
    }
    if (phase === "won" || phase === "end") {
      message =
        phase === "end"
          ? T("海湾通明！", "All beacons lit!") + "  ★ " + stars + " / 12"
          : T("信标就绪，船可以靠岸了。", "Beacons ready. The ship can dock.");
      sub = T(
        "本关送电 " +
          attempts +
          " 次 · 最小可用保险丝 " +
          Math.ceil(m.flood.peak - 1e-8) +
          " A",
        attempts +
          " tests · Smallest passing fuse " +
          Math.ceil(m.flood.peak - 1e-8) +
          " A",
      );
    }
    const mY = phone ? 640 : 570;
    label(
      message,
      w / 2,
      mY,
      phone ? 17 : 21,
      phase === "fail" || row.blown ? red : paper,
      760,
      "center",
      w - 34,
    );
    label(sub, w / 2, mY + 27, phone ? 15 : 17, dim, 540, "center", w - 30);
    const cy = phone ? 706 : 622,
      cc = (phone ? w - 24 : 705) / 3;
    button("KeyV", 16, cy, cc - 8, 56, T("电源 ", "Source ") + V + " V");
    button("KeyF", 16 + cc, cy, cc - 8, 56, T("保险 ", "Fuse ") + fuse + " A");
    if (level.surge)
      button(
        "KeyP",
        16 + 2 * cc,
        cy,
        cc - 8,
        56,
        (preview ? T("看低潮", "View low") : T("看涨潮", "View high")) + " ⇄",
      );
    else label(T("无潮差", "Steady tide"), 16 + cc * 2.5, cy + 28, 17, dim);
    const call =
      phase === "end"
        ? T("再玩一轮", "Play again")
        : phase === "won"
          ? T("下一站 →", "Next stop →")
          : phase === "run"
            ? T("送电中…", "Testing…")
            : phase === "fail"
              ? T("调整接线", "Adjust circuit")
              : T("送电验收", "Test power");
    button(
      "Space",
      phone ? 16 : 745,
      phone ? 780 : 622,
      phone ? w - 32 : w - 761,
      56,
      call,
      true,
    );
    label(
      (phone ? "" : "1 / 2 / 3  ·  V / F / P  ·  SPACE    /    ") +
        T(
          "理想直流游戏模型 · 首次通过、保险丝最省各加 1 星",
          "Ideal DC game · Bonus stars for first try & smallest fuse",
        ),
      w / 2,
      h - 21,
      phone ? 13 : 15,
      dim,
      580,
      "center",
      w - 26,
    );
  }
  return {
    ready: Promise.all([plate.ready, cast.ready]),
    width: w,
    height: h,
    background: ink,
    title: T("潮汐灯塔", "Tideglass"),
    hint: T(
      "数字键切换线路，V 电压，F 保险丝，P 潮位，空格验收",
      "Numbers route lamps, V source, F fuse, P tide, Space test",
    ),
    lang: cn ? "zh-CN" : "en",
    reset,
    action,
    draw,
    tick,
    layout,
    status: () =>
      [
        index + 1,
        phase,
        links.join(""),
        level.supply[dial],
        fuse,
        preview,
        stars,
        (cn ? "zh" : "en") + (dock ? " boat" + dock : ""),
      ].join(" "),
  };
}
