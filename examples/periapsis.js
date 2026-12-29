// Original planar rendezvous puzzle. Dimensionless units with mu = 1.
// Departure is tangential. The arrival impulse cancels radial velocity too.
const directions = [
  { id: "aurora", title: "翡翠极光", note: "橘色信标与青绿气态行星。" },
  { id: "cobalt", title: "靛蓝风暴", note: "冰蓝大气配暖金轨迹。" },
];
function orbitLab() {
  const { sqrt, sin, cos, PI, atan2 } = Math;
  const rate = (r) => 1 / (r * sqrt(r));
  const wrap = (a) => atan2(sin(a), cos(a));
  function arc(r, R, drive) {
    if (!(r > 0 && R > 0 && r !== R && [0, 1, 2].includes(drive)))
      throw Error("Expected two different circular orbits and a drive setting");
    const far = R + (R - r) * [0, 0.22, 0.58][drive];
    if (far <= 0) throw Error("Transfer intersects center");
    const a = (far + r) * 0.5,
      e = 1 - r / a,
      b = a * sqrt(1 - e * e);
    const E = drive
      ? Math.acos(Math.min(1, Math.max(-1, (1 - R / a) / e)))
      : PI;
    const duration = (E - e * sin(E)) / rate(a);
    const turn = atan2(b * sin(E), a * (cos(E) - e));
    const depart = sqrt(2 / r - 1 / a) - 1 / sqrt(r);
    const h = sqrt(a * (1 - e * e));
    const radial = (e * sqrt(a) * sin(E)) / R;
    const arrival = Math.hypot(radial, h / R - 1 / sqrt(R));
    function position(dt) {
      const M = Math.max(0, Math.min(duration, dt)) * rate(a);
      let z = M;
      for (let k = 0; k < 9; k++) z -= (z - e * sin(z) - M) / (1 - e * cos(z));
      return [a * (cos(z) - e), b * sin(z)];
    }
    return {
      a,
      e,
      duration,
      turn,
      depart,
      arrival,
      radial,
      cost: Math.abs(depart) + arrival,
      position,
    };
  }
  function plan(job, delay, drive) {
    const { r, R, phase, limit, budget } = job;
    const leg = arc(r, R, drive);
    const wait = delay / 10,
      total = wait + leg.duration;
    const theta = job.bearing + rate(r) * wait,
      station = job.bearing + phase + rate(R) * total;
    const error = wrap(station - theta - leg.turn);
    const gap = 2 * R * Math.abs(sin(error / 2));
    const result =
      leg.cost > budget
        ? "fuel"
        : total > limit
          ? "late"
          : gap > 0.122
            ? "miss"
            : "lit";
    return { ...leg, theta, station, wait, total, gap, error, result };
  }
  const jobs = [
    { r: 1, R: 1.88, phase: 1.83, bearing: 2.7, limit: 7.5, budget: 0.31 },
    {
      r: 1.96,
      R: 1.12,
      phase: -2.32,
      bearing: -0.26,
      limit: 6.7,
      budget: 0.48,
    },
    { r: 1.1, R: 2.05, phase: 2.37, bearing: 1.98, limit: 6.44, budget: 0.5 },
    {
      r: 2.04,
      R: 1.24,
      phase: -2.394,
      bearing: -0.86,
      limit: 7.28,
      budget: 0.49,
    },
  ];
  // Construct a solvable manifest backwards, then keep the witness private.
  function dispatch(serial) {
    const job = jobs[serial % jobs.length];
    const burn = serial % 2 ? 1 : Math.floor(serial / 2) % 3;
    const wait = (7 + ((serial * 13) % 28)) / 10;
    const leg = arc(job.r, job.R, burn);
    const total = wait + leg.duration;
    const phase = wrap(rate(job.r) * wait + leg.turn - rate(job.R) * total);
    const propellant = 1 - Math.exp(-leg.cost * 1.16);
    const budget = (load) =>
      Math.log(1 + propellant / (1 - propellant + load * 0.065));
    return {
      ...job,
      phase,
      limit: total + 0.45,
      budget: budget(0),
      capacity: budget,
    };
  }
  return { arc, plan, rate, jobs, dispatch };
}

// The portrait observes the physical orbit. Outcome drawings are inaccessible until settlement.
function flightPortrait() {
  const ignition = poseKit(
    [
      { id: 1, ticks: 5 },
      { id: 3, ticks: 19 },
      { id: 1, ticks: 8 },
    ],
    { loop: false },
  );
  const result = poseKit(
    [
      { id: 1, ticks: 9 },
      { id: 4, ticks: 40 },
    ],
    { loop: false },
  );
  return (state, x, age, reduced) => {
    if (state === "lit") return reduced ? 4 : result.sample(age).frame.id;
    if (["late", "fuel", "miss"].includes(state)) return 5;
    if (state === "coast" && age >= 0 && age < ignition.duration && !reduced)
      return ignition.sample(age).frame.id;
    return x < 220 ? 0 : x > 360 ? 2 : 1;
  };
}
function createGame({ ctx: c, input, rect, text, dot, cue, look, motion }) {
  const lab = orbitLab(),
    { PI, cos, sin, abs } = Math;
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const ink = "#112634",
    night = "#092031",
    ivory = "#fff1ce",
    gold = "#ffc75a",
    red = "#ff785a",
    mint = "#82ebcb",
    grey = "#9ab7b9";
  const size = 580,
    unit = 116,
    mid = 290;
  let i,
    delay,
    drive,
    state,
    elapsed,
    prev,
    score,
    portrait = false,
    drag = false,
    stars,
    planet;
  const clock = (n) => n.toFixed(2),
    fuel = (n) => Math.round(n * 1000);
  const order = [
    ["晨雾港", "Dawn quay"],
    ["背风坡", "Lee shore"],
    ["远洋礁", "Outer reef"],
    ["归航湾", "Home bay"],
  ];
  let serial = -1,
    load = 0,
    idle = 0;
  const ribbons = ribbonKit(c);
  function contract() {
    if (serial < 0) return lab.jobs[i];
    const offer = lab.dispatch(serial);
    return { ...offer, budget: offer.capacity(load) };
  }
  function take() {
    if (state !== "plot") return;
    serial = serial < 0 ? 0 : -1;
    i = 0;
    score = 0;
    fresh();
  }
  function cargo() {
    if (state === "plot" && serial >= 0) load = (load + 1) % 5;
  }
  function fresh() {
    load = 0;
    state = "plot";
    drive = 0;
    delay = 0;
    elapsed = 0;
    drag = false;
    prev = null;
  }
  function reset() {
    serial = -1;
    idle = 0;
    i = 0;
    score = 0;
    fresh();
  }
  reset();
  function solution() {
    return lab.plan(contract(), delay, drive);
  }
  function label(
    msg,
    x,
    y,
    px,
    color = ivory,
    align = "left",
    weight = 700,
    font = "system-ui",
  ) {
    text(msg, x, y, weight + " " + px + "px " + font, color, align);
  }
  function segment(points, color, width = 1, dash = []) {
    c.setLineDash(dash);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (const p of points) c.lineTo(...p);
    c.stroke();
    c.setLineDash([]);
  }
  function ring(x, y, r, col, w = 1, dash = []) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.setLineDash(dash);
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.stroke();
    c.setLineDash([]);
  }
  function glow(x, y, r, col) {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col + "b8");
    g.addColorStop(1, col + "00");
    dot(x, y, r, g);
  }
  const nebula = backdropKit("periapsis");
  function buildArt() {
    let seed = 136;
    const rnd = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    stars = document.createElement("canvas");
    stars.width = stars.height = size;
    const b = stars.getContext("2d");
    const g = b.createLinearGradient(0, 0, 320, 580);
    g.addColorStop(0, "#081425");
    g.addColorStop(0.6, "#13384a");
    g.addColorStop(1, "#111d34");
    b.fillStyle = g;
    b.fillRect(0, 0, size, size);
    for (let k = 0; k < 6200; k++) {
      const x = rnd() * size,
        y = 425 - x * 0.54 + (rnd() + rnd() - 1) * 191;
      b.fillStyle = k % 3 ? "#75e4d818" : "#ffdfad29";
      b.fillRect(x, y, 1.6, 1.6);
    }
    for (let j = 0; j < 550; j++) {
      let x = rnd() * size,
        y = rnd() * size,
        r = 0.25 + rnd() ** 5 * 1.5;
      b.fillStyle = j % 2 ? "#ffedcbd0" : "#d5fffcdc";
      b.beginPath();
      b.arc(x, y, r, 0, 2 * PI);
      b.fill();
      if (j % 45 === 0) {
        b.fillRect(x - 4, y, 9, 0.7);
        b.fillRect(x, y - 4, 0.7, 9);
      }
    }
    planet = document.createElement("canvas");
    planet.width = planet.height = 216;
    const p = planet.getContext("2d");
    p.translate(108, 108);
    p.rotate(-0.36);
    p.beginPath();
    p.arc(0, 0, 83, 0, 2 * PI);
    p.clip();
    const cols =
      look === "cobalt"
        ? ["#18265c", "#23568e", "#769cd4", "#d6e7f3", "#eb9783"]
        : ["#155866", "#229188", "#79c4a2", "#f1d094", "#ef8254"];
    for (let k = -96; k < 96; k++) {
      const v = sin(k * 0.185 + sin(k * 0.092)) + cos(k * 0.34) * 0.34;
      p.strokeStyle = cols[Math.max(0, Math.min(4, Math.floor(2.4 + v * 1.8)))];
      p.lineWidth = 2.5;
      p.beginPath();
      for (let x = -96; x <= 96; x += 2) {
        const vortex = 15 * Math.exp(-((x - 27) ** 2 + (k - 8) ** 2) / 180);
        p.lineTo(
          x,
          k + sin(x * 0.063 + k * 0.02) * 3 + x * x * 0.0017 + vortex,
        );
      }
      p.stroke();
    }
    for (let k = 0; k < 9; k++) {
      p.strokeStyle = k % 2 ? "#a4523b" : "#f6cb89";
      p.lineWidth = 1.55;
      p.beginPath();
      p.ellipse(26, 22, 16 - k * 1.5, 8 - k * 0.75, 0.04, 0, 2 * PI);
      p.stroke();
    }
    for (let k = 0; k < 6500; k++) {
      p.fillStyle = k % 2 ? "#1c284540" : "#ffebbc3c";
      p.fillRect(rnd() * 176 - 88, rnd() * 176 - 88, 1, 1);
    }
    const shade = p.createRadialGradient(-35, -45, 18, -30, -38, 125);
    shade.addColorStop(0, "#fff2ad33");
    shade.addColorStop(0.43, "#17334b11");
    shade.addColorStop(0.62, "#071e4380");
    shade.addColorStop(0.85, "#031936df");
    shade.addColorStop(1, "#55afa3");
    p.fillStyle = shade;
    p.fillRect(-91, -91, 182, 182);
  }
  function polar(radius, angle) {
    return [mid + unit * radius * cos(angle), mid - unit * radius * sin(angle)];
  }
  function rot([x, y], a) {
    return [
      mid + unit * (x * cos(a) - y * sin(a)),
      mid - unit * (y * cos(a) + x * sin(a)),
    ];
  }
  function beacon(x, y, angle, lit) {
    c.save();
    c.translate(x, y);
    c.rotate(-angle);
    glow(0, 0, 29, lit ? mint : red);
    const spread = lit ? 1 : 0.68 + 0.15 * sin(idle * 2);
    ring(0, 0, 21, lit ? mint : "#ffc4488c", 1.4, [2, 4]);
    for (let k of [-1, 1]) {
      c.save();
      c.scale(1, spread);
      c.rotate(k * 0.14 * sin(idle));
      rect(-5, k === 1 ? 7 : -25, 10, 18, "#182943", 2);
      for (let j = 0; j < 3; j++)
        rect(-4, k * (9 + 5 * j) - 1, 8, 4, "#538fa9");
      c.restore();
      segment(
        [
          [k * 6, 0],
          [k * 15, 0],
          [k * 19, -7],
        ],
        ivory,
        1.6,
      );
      dot(k * 19, -7, 2.2, lit ? mint : gold);
    }
    rect(-8, -10, 16, 20, ivory, 4);
    rect(-8, -5, 16, 10, lit ? mint : red);
    dot(0, 0, 3, ink);
    dot(0, 0, 1.7, ivory);
    c.restore();
  }
  function rocket(x, y, angle, thrust) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(1.5, 1.5);
    c.lineJoin = "round";
    const flare = thrust ? 1 : 0;
    for (const k of [-1, 1]) {
      c.save();
      c.scale(1, k);
      c.rotate(0.05 * flare);
      c.beginPath();
      c.moveTo(-13, 13);
      c.lineTo(-9, 4);
      c.lineTo(10, 2);
      c.quadraticCurveTo(-6, 13, -13, 13);
      c.closePath();
      c.fillStyle = "#c94d33";
      c.fill();
      c.strokeStyle = "#142140";
      c.lineWidth = 1.5;
      c.stroke();
      segment(
        [
          [-11, 11],
          [-7, 7],
          [2, 5],
        ],
        ivory,
        1.2,
      );
      c.restore();
    }
    for (const side of [-1, 1]) {
      rect(-11, side * 9 - 2.5, 12, 5, "#638b9c", 2);
      dot(-9, side * 9, 1.7, mint);
      if (thrust)
        segment(
          [
            [-12, side * 9],
            [-16 - 3 * sin(41 * elapsed), side * 9],
          ],
          mint,
          2,
        );
    }
    if (thrust) {
      glow(-13, 0, 24, gold);
      segment(
        [
          [-9, 0],
          [-22 - 4 * sin(elapsed * 29), 0],
        ],
        gold,
        5,
      );
      segment(
        [
          [-9, 0],
          [-17, 0],
        ],
        ivory,
        2,
      );
    }
    c.fillStyle = red;
    c.beginPath();
    c.moveTo(-11, -12);
    c.lineTo(5, 0);
    c.lineTo(-11, 12);
    c.closePath();
    c.fill();
    rect(-10, -6, 19, 12, ivory, 3);
    c.fillStyle = gold;
    c.beginPath();
    c.moveTo(6, -6);
    c.lineTo(16, 0);
    c.lineTo(6, 6);
    c.fill();
    for (let k = 0; k < load; k++)
      rect(-9 + k * 2, -4, 1.5, 8, k % 2 ? gold : "#af5943");
    segment(
      [
        [-8, -4],
        [5, -4],
        [10, -2],
      ],
      "#fffef0",
      1.6,
    );
    segment(
      [
        [-9, 4],
        [6, 4],
        [11, 2],
      ],
      "#a46341",
      1.9,
    );
    dot(2, 0, 4, ink);
    dot(2, 0, 2.6, mint);
    rect(-12, -5, 4, 10, grey);
    c.restore();
  }
  // A separate enamel mission patch shows the flight engineer tracking the ship.
  const pilotArt = backdropKit("periapsis-cast"),
    portraitPose = flightPortrait();
  let landedAt = 0;
  function pilot(pos, flightAge) {
    const win = state === "lit",
      err = ["fuel", "late", "miss"].includes(state);
    const id = portraitPose(
      state,
      pos[0],
      win ? idle - landedAt : flightAge,
      motion,
    );
    const crop = [(id % 3) * 512, Math.floor(id / 3) * 512, 512, 512];
    c.save();
    c.translate(68, 465);
    dot(0, 0, 60, "#071526");
    ring(0, 0, 57, err ? red : win ? mint : gold, 2.5, [12, 3]);
    c.beginPath();
    c.arc(0, 0, 53, 0, 2 * PI);
    c.clip();
    rect(-55, -55, 110, 110, "#183b5a");
    for (let j = 0; j < 20; j++)
      segment(
        [
          [-55, -49 + j * 5],
          [55, -49 + j * 5],
        ],
        "#badfd532",
        1,
      );
    c.imageSmoothingQuality = "high";
    pilotArt.part(c, crop, [0, 2], 119, { pivot: [0.5, 0.49] });
    c.restore();
  }
  function space(p) {
    const job = contract();
    if (!stars) buildArt();
    c.drawImage(stars, 0, 0);
    c.save();
    c.globalAlpha = 0.8;
    nebula.paint(c, 0, 0, 580, 580, 0.32, 0.5);
    c.globalAlpha = 1;
    rect(0, 0, 580, 580, "#030d235c");
    for (let n = 0; n < 9; n++) {
      const x = 30 + ((n * 173.7) % 520),
        y = 44 + ((n * 349.5) % 469),
        r = 2.9 + 1.65 * sin(idle * 1.67 + n);
      segment(
        [
          [x - r, y],
          [x + r, y],
        ],
        "#ffe0b2b7",
        1,
      );
      segment(
        [
          [x, y - r],
          [x, y + r],
        ],
        "#d3ffffcb",
        1,
      );
    }
    c.restore();
    for (let j = 0; j < 72; j++) {
      const a = (j * PI) / 36;
      segment(
        [polar(2.25, a), polar(j % 6 ? 2.28 : 2.33, a)],
        j % 6 ? "#5a848b" : "#f7dca1",
        j % 6 ? 1 : 2,
      );
    }
    for (const r of [job.r, job.R])
      ring(
        mid,
        mid,
        r * unit,
        r === job.R ? "#e5a677af" : "#6b9ca4",
        1.5,
        r === job.R ? [5, 5] : [],
      );
    glow(mid, mid, 122, "#49cfbf");
    c.drawImage(planet, 182, 182);
    ring(mid, mid, 84, "#ffedaf", 1.6);
    c.save();
    c.translate(mid, mid);
    c.rotate(-0.42);
    for (let j = 0; j < 11; j++) {
      c.beginPath();
      c.ellipse(0, 0, 107 + j * 2.2, 22 + j * 0.83, 0, -0.71, PI + 0.71);
      c.strokeStyle = j % 3 === 0 ? "#ffbd7dc9" : "#f4d6a534";
      c.lineWidth = j % 4 === 0 ? 2.1 : 1;
      c.stroke();
    }
    for (let j = 0; j < 36; j++) {
      const ang = (j * 3.894 + idle * 0.13) % (PI * 2);
      if (ang < PI || Math.abs(cos(ang)) > 0.75)
        dot(
          (121 + sin(j) * 6) * cos(ang),
          28 * sin(ang),
          j % 4 === 0 ? 1.9 : 1,
          ivory,
        );
    }
    c.restore();
    const sim =
      state === "plot" || state === "fuel"
        ? 0
        : state === "coast"
          ? (p.total * elapsed) / 3.5
          : p.total;
    const dt = sim - p.wait;
    const path = [];
    for (let j = 0; j <= 96; j++)
      path.push(rot(p.position((p.duration * j) / 96), p.theta));
    segment(path, "#092335", 5);
    segment(path, gold, 2.3, [9, 5]);
    if (dt > 0)
      segment(path.slice(0, Math.ceil((dt / p.duration) * 96) + 1), ivory, 3);
    const end = path[96],
      station = polar(job.R, p.station);
    if (state === "plot" || state === "coast") {
      const departure = path[0];
      ring(...departure, 11, ivory, 2);
      dot(...departure, 4, gold);
      ring(...station, 15, red, 2.5, [5, 3]);
      dot(...station, 3, red);
    }
    ring(...end, 9, mint, 2.7);
    segment(
      [
        [end[0] - 12, end[1]],
        [end[0] + 12, end[1]],
      ],
      mint,
      1,
    );
    const a = job.bearing + job.phase + lab.rate(job.R) * sim;
    beacon(...polar(job.R, a), a, state === "lit");
    const phi = job.bearing + lab.rate(job.r) * sim;
    const pos = dt < 0 ? polar(job.r, phi) : rot(p.position(dt), p.theta);
    const next =
      dt < 0 ? polar(job.r, phi + 0.01) : rot(p.position(dt + 0.01), p.theta);
    const prevPt = dt < p.duration ? pos : path[95];
    if (dt > 0 && !motion) {
      const trail = ribbons.sample(
        Array.from({ length: 21 }, (_, j) =>
          rot(p.position(dt * (0.7 + 0.015 * j)), p.theta),
        ),
        3,
      );
      ribbons.paint(trail, "#69fcff66", (u) => u * 10);
      ribbons.paint(trail, ivory, (u) => u * 3);
    }
    rocket(
      ...pos,
      Math.atan2(next[1] - prevPt[1], next[0] - prevPt[0]),
      state === "coast" &&
        !motion &&
        (Math.abs(dt) < 0.36 || dt > p.duration - 0.3),
    );
    if (state === "lit") ring(...end, 31, mint, 2);
    if (state === "miss") segment([end, station], red, 2, [4, 3]);
    pilot(pos, elapsed - (3.5 * p.wait) / p.total);
    label("PX   /   0" + (i + 1), 23, 27, 17, ivory, "left", 700, "monospace");
    label(T(...order[i]), 557, 27, 18, ivory, "right");
    const caption =
      state === "coast"
        ? dt < 0
          ? T("等待发射", "Holding orbit")
          : T("转移飞行", "Transfer")
        : T("预测落点", "Forecast");
    rect(16, 535, 548, 34, "#08182ad9", 10);
    label(caption, 31, 552, 17, grey);
    ring(212, 552, 7, mint, 2);
    label(T("飞船", "Ship"), 228, 552, 18);
    ring(363, 552, 9, red, 2, [4, 2]);
    label(T("到达时的灯塔", "Beacon on arrival"), 383, 552, 17);
  }

  function consoleView(p) {
    const job = contract(),
      run = state === "coast",
      plot = state === "plot";
    const safe = p.cost <= job.budget,
      early = p.total <= job.limit;
    rect(0, 0, 390, 580, "#f4e8cb");
    const rule = (y) =>
      segment(
        [
          [23, y],
          [367, y],
        ],
        "#c9b994",
        1.3,
      );
    const type = (
      s,
      x,
      y,
      size = 17,
      col = ink,
      align = "left",
      weight = 650,
    ) => label(s, x, y, size, col, align, weight);
    type(T("巡星灯塔", "Lightkeeper"), 21, 36, 25);
    rect(199, 16, 98, 40, serial < 0 ? "#dac8a6" : "#14685d", 9);
    type(
      serial < 0 ? T("货运挑战", "Freight") : T("退出货运", "Exit cargo"),
      248,
      36,
      15,
      serial < 0 ? ink : ivory,
      "center",
    );
    if (serial >= 0) {
      rect(18, 59, 354, 33, "#28405a", 8);
      type(
        T(
          "载货 " + load + "/4  ·  点击加货  ·  越重 Δv 越低",
          "Load " + load + "/4 · Tap to cycle · Mass cuts Δv",
        ),
        195,
        75,
        15,
        ivory,
        "center",
      );
    }
    rect(304, 16, 64, 40, ink, 12);
    type(zh ? "EN" : "中文", 336, 36, 17, ivory, "center");
    if (serial < 0)
      type(
        T(
          "深空补给   /   为四座灯塔送去光芯",
          "ORBITAL SUPPLY   /   " + score + " PTS",
        ),
        23,
        72,
        14,
        "#7b5037",
      );
    rule(96);
    type(T("01   选择推力", "01   Burn profile"), 22, 118);
    const labels = zh ? ["经济", "加速", "冲刺"] : ["Coast", "Boost", "Sprint"];
    for (let k = 0; k < 3; k++) {
      const x = 23 + k * 117;
      rect(x, 139, 109, 50, k === drive ? ink : "#dfd1b2", 9);
      type(labels[k], x + 54, 164, 18, k === drive ? ivory : ink, "center");
    }
    type(T("02   等待时间", "02   Wait before burn"), 22, 221);
    type((delay / 10).toFixed(1) + " h", 364, 221, 21, ink, "right");
    rect(24, 246, 52, 50, ink, 12);
    rect(314, 246, 52, 50, ink, 12);
    type("−", 50, 270, 29, ivory, "center");
    type("+", 340, 270, 26, ivory, "center");
    segment(
      [
        [92, 271],
        [298, 271],
      ],
      "#bbab87",
      6,
    );
    segment(
      [
        [92, 271],
        [92 + (206 * delay) / 40, 271],
      ],
      "#198577",
      6,
    );
    for (let n = 0; n <= 4; n++) dot(92 + (206 * n) / 4, 271, 3, ink);
    dot(92 + (206 * delay) / 40, 271, 11, ink);
    dot(92 + (206 * delay) / 40, 271, 6, mint);
    rule(313);
    type(T("点火 + 制动", "Burn + brake"), 23, 338, 16);
    type(
      fuel(p.cost) + " / " + fuel(job.budget) + " Δv",
      366,
      338,
      18,
      safe ? ink : "#b33022",
      "right",
    );
    type(T("到达 / 期限", "ETA / deadline"), 23, 369, 16);
    type(
      clock(p.total) + " / " + clock(job.limit) + " h",
      366,
      369,
      18,
      early ? ink : "#b33022",
      "right",
    );
    rule(393);
    const messages = {
      plot: T(
        "拖动时间轴，让红圈与绿圈重合。",
        "Slide time to align both rings.",
      ),
      coast: T(
        "先离开原轨道，到站再制动。",
        "Burn out, then brake at rendezvous.",
      ),
      fuel: T(
        "推力太大，余量不够制动。",
        "Too fast to brake. Use a lower burn.",
      ),
      late: T(
        "灯塔已熄灭，试试更快的转移。",
        "Too late. Try a faster transfer.",
      ),
      miss:
        T("错过灯塔，相差 ", "Missed by ") +
        Math.round((abs(p.error) * 180) / PI) +
        "°",
      lit:
        serial >= 0
          ? T(
              "本单交付 " + load + " 箱 · 累计 " + score + " 分",
              load + " crates delivered · " + score + " pts",
            )
          : i === 3
            ? T("四站全亮！总分 ", "All lit! Score ") + score
            : T("对接成功 · 累计 ", "Docked · Score ") + score,
    };
    type(
      messages[state],
      195,
      422,
      17,
      plot || run || state === "lit" ? ink : "#a23427",
      "center",
    );
    let hint = T("空格发射 · 方向键调整", "Space to launch · Arrows to adjust");
    if (prev && plot) hint = T("上次偏差 ", "Last gap ") + prev + "°";
    if (plot && (!safe || !early))
      hint = !safe
        ? T("减小推力，留出制动余量", "Reserve more for braking")
        : T("更早出发，或增大推力", "Leave earlier or boost");
    if (state === "lit")
      hint =
        T("本次剩余 ", "Reserve ") + (fuel(job.budget) - fuel(p.cost)) + " Δv";
    if (state === "miss" || state === "late" || state === "fuel")
      hint = T("保留当前参数，重新规划", "Keep settings and adjust");
    if (run) hint = Math.round((100 * elapsed) / 3.5) + "%";
    type(hint, 195, 454, 14, "#705236", "center");
    rect(
      22,
      486,
      346,
      68,
      state === "lit" ? "#1d746b" : run ? "#526067" : ink,
      14,
    );
    type(
      plot
        ? T("发射   ↗", "Launch   ↗")
        : run
          ? T("飞行中", "In flight")
          : state === "lit"
            ? serial >= 0
              ? T("下一份货单", "Next manifest")
              : i === 3
                ? T("再来一局", "Play again")
                : T("下一站  →", "Next beacon →")
            : T("重新规划", "Replot"),
      195,
      520,
      23,
      ivory,
      "center",
    );
  }
  function send() {
    if (state === "coast") return;
    if (state === "lit") {
      if (serial >= 0) {
        serial++;
        i = serial % lab.jobs.length;
        fresh();
        return;
      }
      if (i === 3) reset();
      else {
        i++;
        fresh();
      }
      return;
    }
    if (state !== "plot") {
      state = "plot";
      elapsed = 0;
      return;
    }
    const p = solution();
    if (p.cost > contract().budget) {
      state = "fuel";
      cue(155, 78);
      return;
    }
    state = "coast";
    elapsed = 0;
    cue(140, 520, 190);
  }
  function action(type, key) {
    let x = input.x - (portrait ? 0 : 580),
      y = input.y - (portrait ? 390 : 0);
    function slide() {
      delay = Math.max(0, Math.min(40, Math.round((40 * (x - 92)) / 206)));
    }
    if (type === "up" || type === "cancel") {
      drag = false;
      return;
    }
    if (type === "drag" && drag && state === "plot") {
      slide();
      return;
    }
    if (type === "key") {
      if (key === "KeyF") take();
      if (key === "KeyC") cargo();
      if (key === "KeyL") zh = !zh;
      if (["Space", "Enter"].includes(key)) {
        send();
        return;
      }
      if (state !== "plot") return;
      if (key === "ArrowLeft") delay = Math.max(0, delay - 1);
      if (key === "ArrowRight") delay = Math.min(40, delay + 1);
      if (key === "ArrowUp" || key === "ArrowDown")
        drive = (drive + (key === "ArrowUp" ? 1 : 2)) % 3;
      if (/^Digit[123]$/.test(key)) drive = Number(key.slice(-1)) - 1;
    }
    if (type !== "down" || x < 0 || y < 0) return;
    if (y < 57 && x >= 196 && x < 300) {
      take();
      return;
    }
    if (serial >= 0 && y >= 57 && y < 97) {
      cargo();
      return;
    }
    if (x >= 295 && y <= 70) {
      zh = !zh;
      return;
    }
    if (y >= 476 && y <= 564) {
      send();
      return;
    }
    if (state !== "plot") return;
    if (y >= 133 && y < 195)
      drive = Math.max(0, Math.min(2, Math.floor((x - 20) / 117)));
    if (y >= 242 && y < 303) {
      if (x < 84) delay = Math.max(0, delay - 1);
      else if (x > 306) delay = Math.min(40, delay + 1);
      else {
        drag = true;
        slide();
      }
    }
  }
  function tick(dt) {
    if (!motion) idle += dt;
    if (state !== "coast") return;
    elapsed += dt;
    if (elapsed >= 3.5) {
      elapsed = 3.5;
      const p = solution();
      prev = Math.round((abs(p.error) * 180) / PI);
      state = p.result;
      landedAt = idle;
      if (state === "lit") {
        score +=
          serial >= 0
            ? load * 500 + 100
            : Math.round(
                1000 -
                  200 * p.gap +
                  500 * (contract().budget - p.cost) +
                  30 * (contract().limit - p.total),
              );
        cue(470, 1090, 145);
      } else cue(185, 70, 150);
    }
  }
  return {
    width: 970,
    height: 580,
    lang: zh ? "zh-CN" : "en",
    title: T("巡星灯塔", "Lightkeeper"),
    hint: T("调整推力与发射时机", "Set the burn and launch window"),
    background: night,
    ready: Promise.all([nebula.ready, pilotArt.ready]),
    reset,
    action,
    tick,
    layout(w, h) {
      portrait = w / h < 1.06;
      return portrait
        ? { width: 390, height: 970 }
        : { width: 970, height: 580 };
    },
    status: () => [state, i + 1, drive, delay, score, serial, load].join(" "),
    draw() {
      let p = solution();
      c.save();
      if (portrait) c.scale(390 / 580, 390 / 580);
      space(p);
      c.restore();
      c.save();
      c.translate(portrait ? 0 : 580, portrait ? 390 : 0);
      consoleView(p);
      c.restore();
    },
  };
}
