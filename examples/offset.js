// Brass Avenue · three coordinated crossings on a fictional promenade.
// One slot clears one vehicle. Arrivals precede service. Transit is not delay.
const directions = [
  {
    id: "citrus",
    title: "海橙大道",
    note: "青瓦与砖红屋顶之间，主街和小巷各有自己的信号。",
  },
];
const avenueMaps = [
  {
    name: ["晨市", "Morning market"],
    distance: [2, 3],
    main: [[0, 1, 2]],
    side: [
      [5, 6],
      [6, 7],
      [2, 3],
    ],
    limit: 6,
  },
  {
    name: ["码头开闸", "Ferry arrivals"],
    distance: [3, 2],
    main: [[0, 1, 2, 3, 4]],
    side: [
      [5, 6, 7],
      [0, 1, 2],
      [2, 3, 4],
    ],
    limit: 8,
  },
  {
    name: ["双向高峰", "Cross traffic"],
    distance: [2, 2],
    main: [
      [0, 1, 2, 3],
      [1, 2, 3, 4],
      [0, 2, 3, 4],
    ],
    side: [
      [4, 5, 6, 7],
      [0, 1, 5, 6, 7],
      [0, 1, 2, 3],
    ],
    limit: 48,
  },
  {
    name: ["夜间巡演", "Night parade"],
    distance: [3, 3],
    main: [
      [1, 3, 4, 5, 6],
      [0, 1, 2, 3, 5],
      [0, 1, 2, 5, 6],
    ],
    side: [
      [4, 6, 7],
      [0, 2, 3, 6],
      [1, 2, 3, 4],
    ],
    limit: 106,
  },
];
const avenueDefault = () => [
  { start: 0, span: 4 },
  { start: 0, span: 4 },
  { start: 0, span: 4 },
];
const avenueGreen = (s, t) => (t - s.start + 8) % 8 < s.span;
function avenueRun(map, plan, record = true, bus = -1) {
  if (
    plan.length !== 3 ||
    plan.some(
      (p) =>
        !Number.isInteger(p.start) ||
        p.start < 0 ||
        p.start > 7 ||
        ![3, 4, 5].includes(p.span),
    )
  )
    throw RangeError("Signal outside 8 slots");
  let queues = [0, 0, 0],
    cross = [0, 0, 0],
    mainWait = [0, 0, 0],
    sideWait = [0, 0, 0],
    arrivals = 0,
    exits = 0,
    max = 0,
    frames = [];
  let busWait = 0,
    busArrival = bus,
    busLane = 0;
  const fifo = [[], [], []];
  const due = Array.from({ length: 170 }, () => [0, 0, 0]);
  for (let t = 0; t < 144; t++) {
    const wave = t % 8,
      travel = [],
      passed = [],
      sidePassed = [],
      green = plan.map((p) => avenueGreen(p, wave));
    if (
      t < 24 &&
      map.main[Math.floor(t / 8) % map.main.length].includes(wave)
    ) {
      due[t][0]++;
      arrivals++;
    }
    if (t === bus) {
      due[t][0]++;
      arrivals++;
    }
    let busPosition = null;
    for (let j = 0; j < 3; j++) {
      if (t < 24 && map.side[j].includes(wave)) {
        cross[j]++;
        arrivals++;
      }
      queues[j] += due[t][j];
      for (let a = 0; a < due[t][j]; a++)
        fifo[j].push(t === busArrival && j === busLane && a === due[t][j] - 1);
      const go = green[j] && queues[j] > 0,
        side = !green[j] && cross[j] > 0;
      if (go) {
        queues[j]--;
        if (fifo[j].shift()) {
          busArrival = t + (map.distance[j] ?? 0);
          busLane++;
          busPosition = { lane: j, rank: -1 };
        }
        if (j === 2) exits++;
        else due[t + map.distance[j]][j + 1]++;
      }
      if (side) {
        cross[j]--;
        exits++;
      }
      const rank = fifo[j].indexOf(true);
      if (rank >= 0) {
        busWait++;
        busPosition = { lane: j, rank };
      }
      mainWait[j] += queues[j];
      sideWait[j] += cross[j];
      max = Math.max(max, cross[j], queues[j]);
      if (record) {
        passed.push(go);
        sidePassed.push(side);
      }
    }
    if (record) {
      for (let j = 0; j < 2; j++)
        for (let d = 0; d < map.distance[j]; d++)
          if (due[t + map.distance[j] - d][j + 1])
            travel.push([
              j,
              d,
              map.distance[j],
              bus >= 0 &&
                busLane === j + 1 &&
                t + map.distance[j] - d === busArrival,
            ]);
      frames.push({
        t,
        queues: [...queues],
        cross: [...cross],
        passed,
        busPosition,
        busWait,
        sidePassed,
        travel,
        green,
        exits,
        arrivals,
        mainWait: [...mainWait],
        sideWait: [...sideWait],
      });
    }
    if (t >= 23 && exits === arrivals) break;
  }
  if (exits !== arrivals) throw Error("Uncleared traffic");
  const total = (a) => a.reduce((s, n) => s + n, 0);
  return {
    busWait,
    score: total(mainWait) + total(sideWait),
    mainWait,
    sideWait,
    max,
    exits,
    arrivals,
    frames,
  };
}
function createGame({ ctx: c, rect, dot, input, cue, motion }) {
  const cast = backdropKit("offset-cast");
  const cells = [
    [186, 0, 250, 410],
    [783, 0, 338, 410],
    [208, 418, 230, 411],
    [791, 417, 303, 410],
    [209, 836, 241, 411],
    [780, 836, 272, 411],
  ];
  const greenLight = poseKit(
    [
      { id: 3, ticks: 9 },
      { id: 1, ticks: 19 },
    ],
    { loop: false },
  );
  let cn =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (cn ? a : b);
  const navy = "#172747",
    paper = "#fff3d7",
    cream = "#fcf0dc",
    teal = "#006864",
    lime = "#87ecc0",
    peach = "#ff895a",
    red = "#ae3529";
  let mobile = false,
    w = 1120,
    h = 738,
    buttons = [],
    stage,
    phase,
    map,
    plan,
    bus = -1,
    time = 0,
    elapsed = 0,
    sim,
    previous,
    best,
    baseline,
    preview;
  const refresh = () => {
    preview = avenueRun(map, plan, true, bus);
    phase = "edit";
    elapsed = 0;
  };
  function start(i) {
    stage = i;
    bus = -1;
    map = avenueMaps[i];
    plan = avenueDefault();
    refresh();
    baseline = preview.score;
    previous = null;
    best = null;
    sim = null;
  }
  const reset = () => start(0);
  reset();
  const layout = (W, H) => {
    mobile = W / H < 1.2;
    w = mobile ? 480 : 1120;
    h = mobile ? 880 : 738;
    return { width: w, height: h };
  };
  function finish() {
    phase =
      sim.score <= map.limit + (bus < 0 ? 0 : 9) && sim.busWait <= 1
        ? stage === 3
          ? "end"
          : "won"
        : "slow";
    best = best === null ? sim.score : Math.min(best, sim.score);
    if (phase === "slow") cue(170, 100, 114, "miss");
    else cue(392, 910, 170, "success");
  }
  function tick(dt) {
    time += dt;
    if (phase === "run") {
      elapsed += dt * 7;
      if (elapsed >= sim.frames.length) finish();
    }
  }
  function action(kind, k) {
    if (kind === "down")
      k = buttons.find(
        (b) =>
          input.x >= b.x &&
          input.x < b.x + b.w &&
          input.y >= b.y &&
          input.y < b.y + b.h,
      )?.key;
    else if (kind !== "key") return;
    if (!k) return;
    if (k === "KeyL") {
      cn = !cn;
      return;
    }
    const confirm = k === "Space" || k === "Enter";
    if (phase === "run") {
      if (confirm) {
        elapsed = sim.frames.length;
        finish();
      }
      return;
    }
    if (confirm) {
      if (phase === "won" || phase === "end") {
        if (stage === 3) reset();
        else start(stage + 1);
        return;
      }
      previous = sim?.score ?? baseline;
      sim = preview;
      phase = "run";
      elapsed = 0;
      cue(260, 375, 50);
      return;
    }
    if (k === "KeyB") {
      bus = bus === 7 ? -1 : bus + 1;
      best = previous = sim = null;
      baseline = avenueRun(map, avenueDefault(), false, bus).score;
    } else if (k === "KeyA") {
      plan[1].start = (plan[0].start + map.distance[0]) % 8;
      plan[2].start = (plan[1].start + map.distance[1]) % 8;
    } else if (k === "KeyC") {
      plan = avenueDefault();
    } else {
      const n = ["Digit1", "Digit2", "Digit3", "KeyQ", "KeyW", "KeyE"].indexOf(
        k,
      );
      if (n < 0) return;
      if (n < 3) plan[n].start = (plan[n].start + 1) % 8;
      else {
        const p = plan[n - 3];
        p.span = p.span === 5 ? 3 : p.span + 1;
      }
    }
    refresh();
    cue(300, 470, 45);
  }
  function label(
    s,
    x,
    y,
    size,
    color = navy,
    weight = 700,
    max = 1000,
    align = "center",
  ) {
    c.fillStyle = color;
    c.font = weight + " " + size + "px system-ui,sans-serif";
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(s, x, y, max);
  }
  function button(key, x, y, W, H, title, fill = navy, col = paper) {
    buttons.push({ x, y, w: W, h: H, key });
    rect(x, y + 3, W, H, "#111e32ab", 10);
    rect(x, y, W, H, fill, 10);
    label(title, x + W / 2, y + H / 2, mobile ? 16 : 18, col, 790, W - 12);
  }
  function line(x, y, X, Y, col, n = 2) {
    c.strokeStyle = col;
    c.lineWidth = n;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function poly(p, col) {
    c.fillStyle = col;
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.fill();
  }
  function tree(x, y, r) {
    c.save();
    c.translate(x, y);
    c.scale(r / 10, r / 10);
    dot(4, 7, 11, "#2947305e");
    rect(-1, 0, 3, 11, "#693b2b");
    for (let j = 0; j < 10; j++) {
      const a = j * 2.4,
        X = Math.sin(a) * 6,
        Y = Math.cos(a) * 5 - j * 0.5;
      dot(X, Y, 6, j > 5 ? "#54853f" : "#296158");
      dot(X - 1, Y - 2, 4, j > 5 ? "#a6b943" : "#439253");
      if (j % 3 === 0) {
        dot(X + 2, Y, 2.5, "#f57d32");
        dot(X + 1, Y - 1, 1, "#ffda7c");
      }
    }
    c.restore();
  }
  function roof(x, y, W, H, idx) {
    const type = (idx + stage) % 5;
    const tiles = ["#c54f31", "#2f676a", "#bb6b30", "#834544", "#417562"];
    const X = x + W,
      Y = y + H + 9,
      front = Y - 33,
      hut = type === 1 || type === 3;
    const ridge = front - (hut ? 16 : 25);
    poly(
      [x, Y - 8, X, ridge, X + 14, ridge + 12, X + 14, Y + 6, x + 10, Y + 6],
      "#264e4585",
    );
    rect(x, front, W, 33, type % 2 ? "#ffce91" : "#ffe3b3");
    poly([X, front, X + 9, front - 9, X + 9, Y - 10, X, Y], "#8e5a52");
    const nx = Math.floor(W / 14);
    for (let j = 0; j < nx; j++) {
      const px = x + ((j + 0.5) * W) / nx;
      rect(px - 5, front + 4, 10, 10, "#844c3d");
      rect(px - 4, front + 5, 8, 8, stage === 3 ? "#ffbb54" : "#366174");
      line(px, front + 4, px, front + 13, "#ffe1bd", 1);
      line(px - 4, front + 9, px + 4, front + 9, paper, 1);
      rect(px - 5, front + 14, 10, 2, "#a3583c");
    }
    rect(x + 3, Y - 11, W - 6, 11, "#305158");
    for (let j = 0; j < nx; j++)
      rect(x + 4 + (j * (W - 6)) / nx, Y - 9, 2, 9, "#ffda90");
    if (hut) {
      for (let j = 0; j < 12; j++) {
        const X = x + (j * W) / 12;
        rect(X, Y - 15, W / 12 + 1, 7, j % 2 ? paper : "#ec6241", 3);
      }
    } else {
      rect(x + W * 0.4 - 1, Y - 14, 14, 14, "#944f3b");
      rect(x + W * 0.4, Y - 13, 12, 13, "#392c3c");
      rect(x + 5, Y - 15, W * 0.3, 5, teal);
    }
    rect(x - 2, front, W + 4, 4, "#6c352754");
    poly([x - 3, front, x + 8, ridge, X + 2, ridge, X + 7, front], tiles[type]);
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      line(
        x - 1 + 9 * t,
        front - 1 + t * (ridge - front),
        X + 5 - 4 * t,
        front - 1 + t * (ridge - front),
        "#58253366",
        1,
      );
    }
    for (let i = 0; i < nx * 2; i++) {
      const f = i / (nx * 2);
      line(
        x + 9 + f * (W - 6),
        ridge,
        x - 1 + f * (W + 6),
        front,
        "#ffcf8770",
        2,
      );
    }
    rect(x + 6, ridge - 2, W - 2, 3, tiles[type], 2);
    if (type === 2 || type === 4) {
      rect(x + W * 0.23, ridge + 5, W * 0.4, 11, navy);
      for (let i = 0; i < 5; i++)
        rect(
          x + W * 0.23 + 1 + i * W * 0.08,
          ridge + 6,
          W * 0.08 - 2,
          9,
          "#5986a1",
        );
    } else {
      rect(X - 15, ridge - 6, 8, 15, "#88432f");
      rect(X - 16, ridge - 8, 10, 4, paper);
      for (let j = 0; j < 3; j++) {
        const f = motion ? 0.4 : (time * 0.4 + j / 3) % 1;
        dot(X - 10 + 9 * f, ridge - 8 - f * 15, 1 + f * 4, "#fff7dda2");
      }
    }
  }
  // The signal paddle, wrist and sleeve are constructed in one arm frame.
  function marshal(frame, phaseTime) {
    const phaseLength = 8;
    const sinceChange = (frame.t - plan[2].start + phaseLength) % phaseLength;
    const signal = greenLight.sample((sinceChange + phaseTime) / 7);
    const id =
      phase === "edit"
        ? 0
        : phase === "won" || phase === "end"
          ? 4
          : phase === "slow" || frame.queues[2] > 2
            ? 5
            : !frame.green[2]
              ? 2
              : motion
                ? 1
                : signal.frame.id;
    const s = mobile ? 0.172 : 0.213;
    const feetX = w - (mobile ? 36 : 60),
      feetY = mobile ? 225 : 257;
    const anchor = [0.56, 0.368, 0.51, 0.394, 0.49, 0.512][id];
    c.save();
    c.beginPath();
    c.ellipse(feetX, feetY - 1, mobile ? 19 : 28, 4, 0, 0, 2 * Math.PI);
    c.fillStyle = "#1824347d";
    c.fill();
    // Mirror the whole character to point into the avenue, not beyond the screen.
    const cell = cells[id];
    cast.part(c, cell, [feetX, feetY], cell[2] * s, {
      pivot: [anchor, 0.983],
      flip: true,
      angle: motion
        ? 0
        : Math.sin(time * (id === 4 ? 7 : 2)) * (id === 4 ? 0.052 : 0.013),
    });
    c.restore();
  }
  function car(x, y, n, angle, col, busBody = false) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(n, n);
    if (busBody) {
      rect(-19, -7, 42, 19, "#1d244399", 5);
      rect(-20, -9, 40, 18, "#e84735", 4);
      rect(-17, -7, 27, 14, paper, 3);
      for (let j = 0; j < 3; j++) rect(-14 + j * 7, -5, 4, 10, teal, 1);
      rect(12, -7, 5, 14, navy, 1);
      for (const k of [-1, 1]) {
        dot(17, 5 * k, 2.2, lime);
        rect(-16, k * 8, 8, 2, navy);
      }
      c.restore();
      return;
    }
    for (const k of [-1, 1])
      for (const j of [-1, 1]) rect(k * 8 - 3, j * 7 - 1, 6, 2, navy);
    rect(-13, -5, 30, 14, "#121a2e80", 4);
    rect(-14, -7, 28, 14, col, 3);
    rect(-8, -6, 17, 12, navy, 2);
    rect(-5, -5, 9, 10, col, 2);
    rect(10, -5, 3, 3, "#fff6be");
    rect(10, 3, 3, 3, "#fff6be");
    rect(-13, -5, 2, 3, "#ff6956");
    rect(-13, 3, 2, 3, "#ff6956");
    c.restore();
  }
  const sum = (a) => a.reduce((v, n) => v + n, 0);
  function mapView(top, H, frame, u) {
    c.save();
    c.translate(0, top);
    c.beginPath();
    c.rect(0, 0, w, H);
    c.clip();
    const S = w / 3,
      M = H * 0.5,
      B = mobile ? 24 : 33,
      y = M + 4;
    rect(0, 0, w, H, "#96b362");
    for (let i = 0; i < 280; i++)
      rect((i * 137) % w, (i * 53) % H, 6, 2, "#e5c87a77");
    for (let j = 0; j < 3; j++) {
      const x = S * (j + 0.5);
      rect(x - B - 8, 0, 2 * B + 16, H, "#e4d19c");
      rect(x - B, 0, 2 * B, H, "#485065");
      for (let d = 0; d < H; d += 20) rect(x - 1, d, 2, 12, "#ede0ae");
    }
    rect(0, M - B - 9, w, 2 * B + 18, "#dfc79e");
    rect(0, M - B, w, 2 * B, "#384551");
    for (let s of [-1, 1]) {
      rect(0, M + (B - 3) * s, w, 3, "#eeefd47a");
      for (let i = 0; i < w; i += 18)
        rect(i, M + s * (B + 5), 16, 4, i % 36 ? paper : "#b96f50");
      rect(0, M + B * 0.35 * s, w, 4, "#2024394c");
    }
    for (let j = 0; j < w; j += 23) rect(j, M - 5, 13, 2, "#efdca7");
    for (let side of [0, 1])
      for (let j = -1; j < 3; j++) {
        const left = S * (j + 0.5) + B + 15,
          W = S - 2 * B - 30;
        const count = mobile ? 1 : 3;
        for (let k = 0; k < count; k++) {
          let x = left + (W * k) / count,
            Y = side === 0 ? 7 : M + B + 25;
          let size = W / count - 17,
            h = mobile ? 40 : 48;
          roof(x, Y + 4, size, h, k + j + 2 + side);
          tree(x + size + 6, Y + 31, 10);
          tree(x + size - 3, Y + 49, 9);
          if (side) tree(x + size * 0.4, Y + h + 17, 15);
        }
      }
    for (let j = 0; j < 3; j++) {
      const x = S * (j + 0.5),
        green = frame.green[j];
      rect(x - B, M - B, B * 2, B * 2, "#42485a");
      for (let k = -B + 4; k < B - 2; k += 7) {
        rect(x - B - 9, M + k, 7, 4, "#ffe9bb98");
        rect(x + k, M + B + 3, 4, 7, "#ffe9bb98");
      }
      // Silhouettes on the pavement walk past stalls, outside the signal model.
      for (let z of [-1, 1]) {
        const t = motion ? 1 : time + j * 0.7 + z * 2;
        const px = x + z * (B + 5),
          py = M - B - 10 - 26 * (1 + Math.sin(t * 0.75));
        for (const k of [-1, 1])
          line(
            px + k * 2,
            py,
            px + k * 3,
            py + k * Math.sin(t * 12) * 6,
            navy,
            2,
          );
        dot(px, py, 4, z === 1 ? peach : lime);
        dot(px + 1, py - 1, 2.8, "#593c3c");
      }
      const cx = x - B - 20;
      for (let k = 0; k < Math.min(frame.queues[j], mobile ? 3 : 6); k++)
        car(
          cx - k * (mobile ? 15 : 26),
          y + 7,
          mobile ? 0.53 : 0.86,
          0,
          "#ffb735",
          frame.busPosition?.lane === j && frame.busPosition.rank === k,
        );
      for (let k = 0; k < Math.min(frame.cross[j], mobile ? 4 : 5); k++)
        car(
          x + 10,
          M + B + 19 + k * (mobile ? 16 : 23),
          mobile ? 0.6 : 0.8,
          -Math.PI / 2,
          "#8cfded",
        );
      if (frame.sidePassed[j])
        car(
          x + 10,
          M + B + 15 - u * (B * 2 + 46),
          mobile ? 0.62 : 0.82,
          -Math.PI / 2,
          "#8cfded",
        );
      if (j === 2 && frame.passed[j])
        car(
          cx + u * (w - cx + 20),
          y + 7,
          mobile ? 0.64 : 0.86,
          0,
          "#ffb735",
          frame.busPosition?.lane === j && frame.busPosition.rank === -1,
        );
      const lx = x - 17;
      rect(lx - 19, M - B - 43, 72, 35, "#16243e", 8);
      dot(lx, M - B - 26, 10, green ? lime : peach);
      label(green ? "→" : "↑", lx, M - B - 26, 16, navy, 920);
      label("ABC"[j], lx + 32, M - B - 25, 18, paper, 800);
      if (frame.cross[j] + frame.queues[j]) {
        rect(x - B - 14, M + B + 13, 32, 24, peach, 5);
        label(frame.cross[j] + frame.queues[j], x - B + 2, M + B + 25, 15);
      }
      if (j < 2) {
        rect(S * (j + 1) - 22, M - 20, 44, 19, navy, 3);
        label("+" + map.distance[j], S * (j + 1), M - 10, 14, paper);
      }
    }
    for (const [j, step, duration, express] of frame.travel) {
      const pos = S * (j + 0.5) - B - 20 + (S * (step + u)) / duration;
      car(pos, y + 7, mobile ? 0.61 : 0.86, 0, "#ffb735", express);
    }
    if (stage === 3) {
      rect(0, 0, w, H, "#2e175037");
      for (let i = 0; i < 3; i++) {
        const x = S * (0.5 + i),
          g = c.createRadialGradient(x, M, 0, x, M, 68);
        g.addColorStop(0, "#ffb65544");
        g.addColorStop(1, "#fff39a00");
        rect(x - 68, M - 68, 136, 136, g);
      }
    }
    marshal(frame, u);
    c.restore();
  }
  function draw() {
    buttons = [];
    const H = mobile ? 228 : 260,
      top = mobile ? 100 : 84,
      base = top + H;
    const active = phase === "run",
      ready = phase === "edit";
    const frame =
      preview.frames[Math.min(Math.floor(elapsed), preview.frames.length - 1)];
    rect(0, 0, w, h, cream);
    rect(0, 0, w, top, navy);
    label(
      T("海橙大道", "CITRUS AVE."),
      20,
      mobile ? 31 : 40,
      mobile ? 25 : 31,
      paper,
      910,
      mobile ? 171 : 231,
      "left",
    );
    label(
      "0" + (stage + 1) + " / 04  ·  " + map.name[cn ? 0 : 1],
      mobile ? 20 : 275,
      mobile ? 70 : 41,
      mobile ? 17 : 23,
      lime,
      700,
      mobile ? 179 : 288,
      "left",
    );
    button("KeyL", w - 74, 18, 58, 44, T("EN", "中文"), paper, navy);
    button(
      "KeyB",
      mobile ? 207 : 580,
      mobile ? 51 : 18,
      mobile ? 132 : 170,
      42,
      bus < 0 ? T("加开公交 +", "Add bus +") : T("公交 ", "Bus ") + bus + " ↻",
      bus < 0 ? teal : peach,
      bus < 0 ? paper : navy,
    );
    label(
      T("等待目标 ≤ ", "Wait goal ≤ ") + (map.limit + (bus < 0 ? 0 : 9)),
      w - 92,
      mobile ? 23 : 41,
      mobile ? 17 : 21,
      "#ffbd64",
      790,
      mobile ? 170 : 280,
      "right",
    );
    mapView(
      top,
      H,
      frame,
      motion ? 0.5 : active ? elapsed % 1 : ready ? 0.26 : 1,
    );
    const block = (w - 20) / 3;
    rect(0, base, w, 65, "#193245");
    const now = sum(frame.mainWait) + sum(frame.sideWait);
    const stats = [
      T("累计等待 ", "Wait ") + (ready ? "—" : now),
      T("上次 ", "Prev ") + ((ready ? sim?.score : previous) ?? baseline),
      T("最佳 ", "Best ") + (best ?? "—"),
    ];
    stats.forEach((s, j) =>
      label(
        s,
        10 + block * (j + 0.5),
        base + 31,
        mobile ? 17 : 22,
        j === 0 ? "#ffbd64" : paper,
      ),
    );
    for (let j = 0; j < 3; j++) {
      const x = 10 + block * j,
        X = x + block / 2,
        Y = base + 80,
        bw = block - 10;
      rect(x + 5, Y, bw, mobile ? 210 : 180, "#fffaf0", 14);
      label("ABC"[j] + T(" 路口", " · Ave"), X, Y + 19, mobile ? 17 : 20);
      for (let n = 0; n < 8; n++) {
        const px = x + 12 + (n * (block - 24)) / 8,
          pw = (block - 24) / 8 - 2;
        rect(
          px,
          Y + 39,
          pw,
          23,
          avenueGreen(plan[j], n) ? "#14846e" : "#db704c",
          3,
        );
        label(n, px + pw / 2, Y + 51, mobile ? 12 : 14, "#fff");
        if (n === frame.t % 8) rect(px, Y + 64, pw, 3, navy);
      }
      const part = ready ? null : frame.mainWait[j] + frame.sideWait[j];
      label(
        T("等 ", "Wait ") + (part ?? "—"),
        X,
        Y + 83,
        mobile ? 16 : 18,
        teal,
      );
      const ph = T("时差 ", "Offset ") + plan[j].start,
        split = T("主绿 ", "Main ") + plan[j].span + "/8";
      const keys = ["Digit" + (j + 1), "Key" + "QWE"[j]];
      for (let k = 0; k < 2; k++) {
        const left = mobile ? x + 13 : x + 14 + (k * (bw - 15)) / 2;
        const s =
          (mobile ? "" : (k ? "QWE"[j] : j + 1) + " · ") + (k ? split : ph);
        button(
          keys[k],
          left,
          Y + 101 + (mobile ? k * 50 : 0),
          mobile ? bw - 16 : (bw - 25) / 2,
          mobile ? 43 : 58,
          s,
          k ? "#166957" : navy,
        );
      }
    }
    const yy = base + (mobile ? 311 : 279);
    let msg = T(
      "绿格放主街，橙格放小巷。每拍各口放一辆。",
      "Green serves main, orange serves cross traffic. One car per beat.",
    );
    let info = T(
      "+ 数字是行程拍数。时差决定主绿开始格。",
      "Road +N = travel beats. Offset starts the green.",
    );
    if (!ready) {
      msg =
        (active
          ? T("运行中", "Simulating")
          : phase === "slow"
            ? T("排队太久", "Too slow")
            : phase === "end"
              ? T("全线通畅！", "All clear!")
              : T("目标达成！", "Goal met!")) +
        "  " +
        T("主街 ", "Main ") +
        sum(frame.mainWait) +
        "  ·  " +
        T("小巷 ", "Cross ") +
        sum(frame.sideWait);
      info =
        T("通行 ", "Cleared ") +
        frame.exits +
        "/" +
        (active ? frame.arrivals : sim.arrivals) +
        "   " +
        T("拍数 ", "Beat ") +
        (frame.t + 1) +
        "   " +
        T("等待变化 ", "Wait Δ ") +
        (now > previous ? "+" : "") +
        (now - previous);
    } else if (stage === 1)
      info = T(
        "码头每波 5 辆车。主街 4 格够吗？",
        "Five trucks per wave. Can four green slots cope?",
      );
    else if (stage === 2)
      info = T(
        "小巷车多，试着缩短主街绿灯。",
        "Busy cross streets. Try a shorter main green.",
      );
    else if (stage === 3)
      info = T(
        "先对齐，再给下游多留一拍缓冲。",
        "Align, then shift downstream starts by one beat.",
      );
    if (bus >= 0) {
      info =
        T("红巴第 ", "Red bus at ") +
        bus +
        T(" 拍发车 · 等待 ", " · wait ") +
        (ready ? preview.busWait : frame.busWait) +
        " / 1";
      if (ready)
        msg = T(
          "点公交改发车拍，兼顾总等待和红巴等待。",
          "Tap bus to reschedule. Meet both wait limits.",
        );
    }
    label(
      msg,
      w / 2,
      yy,
      mobile ? 17 : 20,
      phase === "slow" ? red : navy,
      760,
      w - 24,
    );
    label(info, w / 2, yy + 29, mobile ? 16 : 18, teal, 650, w - 26);
    const H2 = mobile ? 55 : 54,
      B = mobile ? 711 : 671;
    button(
      "KeyA",
      16,
      B,
      mobile ? 219 : 264,
      H2,
      T("按车速对齐", "Align starts"),
      teal,
    );
    button(
      "KeyC",
      mobile ? 245 : 297,
      B,
      mobile ? 219 : 221,
      H2,
      T("默认配时", "Defaults"),
      navy,
    );
    button(
      "Space",
      mobile ? 16 : 542,
      mobile ? 785 : B,
      mobile ? 448 : w - 558,
      H2,
      active
        ? T("快进", "Fast forward")
        : phase === "won"
          ? T("下一街区 →", "Next district →")
          : phase === "end"
            ? T("再来一次", "Play again")
            : T("试跑 3 个周期", "Run three cycles"),
      peach,
      navy,
    );
    if (mobile)
      label(
        T(
          "等待 = 每拍未获放行的排队车数之和",
          "Wait = sum of queued cars after each beat",
        ),
        w / 2,
        861,
        14,
        navy,
        550,
      );
  }
  return {
    width: w,
    height: h,
    ready: cast.ready,
    title: T("海橙大道", "Citrus Avenue"),
    hint: T(
      "点时差和主绿按钮配时，再试跑。",
      "Tap offset and main green to set timing, then run.",
    ),
    lang: cn ? "zh-CN" : "en",
    background: navy,
    status: () =>
      [
        stage + 1,
        phase,
        plan.map((p) => p.start).join(""),
        plan.map((p) => p.span).join(""),
        sim?.score ?? "-",
        previous ?? "-",
        (cn ? "zh" : "en") +
          (bus < 0 ? "" : " bus" + bus + " wait" + preview.busWait),
      ].join(" "),
    action,
    tick,
    draw,
    layout,
    reset,
  };
}
