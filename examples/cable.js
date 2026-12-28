// Cable Shift. Horizontal inertia is preserved when the load leaves the hook.
const directions = [
  {
    id: "paper",
    title: "票据印刷",
    note: "纸白与煤黑，朱砂用来标出唯一交付点。",
  },
  { id: "cyan", title: "蓝晒", note: "工程图底色与荧光黄标线。" },
];
const jobs = [
  {
    cn: "朝天门 · 码头",
    en: "Chaotianmen Pier",
    wind: 0,
    r: 96,
    x: 574,
    y: 402,
    speed: 163,
  },
  {
    cn: "南滨路 · 江风",
    en: "Crosswind",
    wind: -121,
    r: 71,
    x: 333,
    y: 363,
    speed: 203,
  },
  {
    cn: "两江口 · 驳船",
    en: "Moving barge",
    wind: 85,
    r: 66,
    x: 590,
    y: 445,
    speed: 238,
  },
];
function hoist(j, t) {
  const phase = (t * j.speed) / 700,
    a = 2 * Math.PI * (phase / Math.PI);
  const x = 480 - 337 * Math.cos(a),
    v = ((337 * 2 * j.speed) / 700) * Math.sin(a);
  const swing = 0.31 * Math.sin(t * 2.85 + 0.5);
  const left =
    92 + 0.12 * (960 - x) + Math.sin(((x - 100) / 760) * Math.PI) * 20;
  const y = left + 68 * Math.cos(swing);
  return {
    x,
    y,
    top: left,
    bob: x + 68 * Math.sin(swing),
    vx: v * 0.32 + Math.cos(t * 2.85 + 0.5) * 52,
    dt: Math.sqrt((2 * (j.y - y - 20)) / 710),
  };
}
const dock = (j, t) => j.x + (j === jobs[2] ? 115 * Math.sin(t * 1.6) : 0);
function dropPoint(j, t) {
  const h = hoist(j, t);
  return h.bob + h.vx * h.dt + j.wind * h.dt * h.dt * 0.5;
}
function createGame({
  ctx: c,
  input,
  look,
  rect,
  dot,
  path,
  text,
  cue,
  motion,
}) {
  const alt = look === "cyan",
    p = alt ? "#e2edec" : "#f6ead1",
    i = alt ? "#11346a" : "#24201c",
    red = alt ? "#00877a" : "#e34817";
  const { dither, grain, plate } = inkStudio(c, { paper: p, ink: i });
  const pattern = (k) => dither(k, 2);
  let en = location.hash === "#en",
    compact = false,
    index,
    t,
    state,
    score,
    tries,
    flight,
    report;
  const tr = (cn, eng) => (en ? eng : cn);
  function reset() {
    index = t = score = 0;
    tries = 3;
    state = "ready";
    flight = null;
    report = "";
  }
  reset();
  const label = (s, x, y, size = 16, color = i, align = "left") =>
    text(s, x, y, "bold " + size + "px ui-monospace,monospace", color, align);
  function line(x, y, u, v, col = i, l = 2) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = col;
    c.lineWidth = l;
    c.stroke();
  }
  function mark(x, y, w, h, col = p, l = 3) {
    rect(x, y, w, h, i);
    rect(x + l, y + l, w - 2 * l, h - 2 * l, col);
  }
  function backdrop(g) {
    const block = (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(x, y, w, h);
    };
    block(0, 0, 960, 492, p);
    for (let a = 0; a < 3; a++) {
      g.fillStyle = pattern([0.12, 0.25, 0.38][a]);
      g.beginPath();
      g.moveTo(0, 500);
      for (let x = 0; x <= 966; x += 6) {
        const y =
          167 +
          50 * a +
          33 * Math.sin(x * 0.015 + a * 3) +
          13 * Math.cos(x * 0.027) +
          7 * Math.cos(x * 0.104);
        g.lineTo(x, Math.floor(y / 4) * 4);
      }
      g.lineTo(960, 490);
      g.fill();
    }
    g.fillStyle = p;
    g.beginPath();
    g.arc(700, 170, 61, 0, Math.PI * 2);
    g.fill();
    for (let n = 0; n < 48; n++) {
      const x = n * 21 - 8,
        y = 281 + Math.floor(38 * Math.cos(n * 0.64) + ((n * 41.7) % 54));
      block(x, y, 27, 155, i);
      block(x + 2, y + 2, 19, 141, pattern(n % 2 ? 0.26 : 0.55));
      for (let q = 0; q < 8; q++)
        block(x + 5, y + 6 + q * 13, 13, 4, q % 3 ? i : p);
    }
    // Riverfront skywalk and its towers
    for (let a = 0; a < 5; a++) {
      const x = 86 + a * 39,
        y = 145 + Math.abs(2 - a) * 20;
      block(x, y, 36, 230, i);
      block(x + 3, y + 4, 24, 221, p);
      for (let j = 0; j < 14; j++)
        block(x + 4, y + 7 + j * 12, 21, 7, pattern(0.48));
      block(x + 14, y - 12, 2, 13, i);
    }
    block(79, 205, 210, 21, i);
    block(83, 208, 200, 12, p);
    block(83, 210, 200, 8, pattern(0.37));
    for (const base of [387, 768]) {
      block(base, 227, 9, 225, i);
      for (let a = -9; a <= 9; a++) {
        g.strokeStyle = i;
        g.lineWidth = 1.7;
        g.beginPath();
        g.moveTo(base + 4, 234);
        g.lineTo(base + 19 * a, 346);
        g.stroke();
      }
    }
    block(0, 344, 960, 11, i);
    block(0, 347, 960, 2, p);
    block(0, 399, 960, 103, pattern(0.2));
    for (let a = 0; a < 111; a++)
      block(
        (a * 79.5) % 960,
        404 + ((a * 21) % 90),
        6 + ((a * 67) % 35),
        2,
        a % 2 ? i : p,
      );
    for (let row = 0; row < 2; row++)
      for (let n = 0; n < 5; n++) {
        const x = n * 57 - 24 - row * 31,
          y = 328 + row * 88 - (n % 3) * 17;
        block(x, y, 57, 98, i);
        block(x + 5, y + 11, 47, 56, pattern(0.45));
        for (let m = 0; m < 4; m++) block(x + 7 + m * 12, y + 20, 7, 17, p);
        block(x - 9, y, 73, 6, i);
        block(x - 4, y - 5, 64, 5, i);
        block(x + 4, y - 10, 49, 6, i);
        block(x + 10, y - 17, 36, 8, i);
        block(x + 3, y + 49, 48, 4, p);
      }
    for (const x of [38, 902]) {
      block(x, 87, 9, 421, i);
      block(x + 31, 87, 8, 421, i);
      for (let y = 90; y < 488; y += 27) {
        block(x, y, 34, 3, i);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 32, y + 27);
        g.lineWidth = 4;
        g.stroke();
      }
    }
  }
  function crate(x, y) {
    c.save();
    c.translate(x, y);
    mark(-25, -20, 50, 40, red);
    line(-19, -14, 19, 14, p, 4);
    line(-19, 14, 19, -14, p, 4);
    rect(-8, -9, 16, 18, p);
    label("↑", 0, 0, 18, i, "center");
    c.restore();
  }
  function outcome() {
    const j = jobs[index],
      v = flight;
    const diff = dropPoint(j, v.time) - dock(j, v.time + v.dt);
    const hit = Math.abs(diff) <= j.r - 23;
    report = hit
      ? tr("送达", "Landed")
      : diff < 0
        ? tr("偏左", "Too far left")
        : tr("偏右", "Too far right");
    report += "  " + Math.round(Math.abs(diff)) + " px";
    if (hit) {
      const bonus = Math.round(100 * (1 - Math.abs(diff) / j.r));
      score += bonus;
      state = index === 2 ? "won" : "cleared";
      cue(360, 1080, 190);
    } else {
      state = --tries ? "miss" : "lost";
      cue(230, 70, 160);
    }
  }
  function tick(dt) {
    if (!["moving", "fall"].includes(state)) return;
    t += dt;
    if (state === "fall" && t >= flight.time + flight.dt) {
      t = flight.time + flight.dt;
      outcome();
    }
  }
  function action(e, key) {
    if (e !== "down" && e !== "key") return;
    if (
      (e === "key" && key === "KeyL") ||
      (e === "down" && input.y < 70 && input.x > (compact ? 390 : 887))
    ) {
      en = !en;
      return;
    }
    if (e === "key" && !["Space", "Enter"].includes(key)) return;
    if (state === "moving") {
      flight = { ...hoist(jobs[index], t), time: t };
      state = "fall";
      cue(410, 90);
      return;
    }
    if (state === "fall") return;
    if (state === "won" || state === "lost") reset();
    if (state === "cleared") {
      index++;
      tries = 3;
      t = 0;
    }
    flight = null;
    state = "moving";
    cue(220, 391);
  }
  function draw() {
    const j = jobs[index],
      a = hoist(j, t),
      x = dock(j, t);
    const W = compact ? 480 : 960,
      H = compact ? 760 : 600;
    rect(0, 0, W, H, p);
    c.save();
    if (compact) {
      c.beginPath();
      c.rect(0, 128, W, 361);
      c.clip();
      c.translate(0, 66);
      c.scale(0.5, 0.83);
    }
    c.drawImage(plate("river", 960, 492, backdrop), 0, 0);
    // load and trolley follow the same catenary
    for (const sy of [0, 9])
      path(
        "M20 " + (202 + sy) + "Q490 " + (188 + sy) + " 939 " + (84 + sy),
        null,
        i,
        4,
      );
    c.save();
    c.translate(a.x, a.top);
    c.rotate(-0.12);
    mark(-32, -13, 64, 32, p);
    for (let k = -1; k <= 1; k++) {
      dot(k * 20, -6, 6, i);
      dot(k * 20, -6, 2, p);
    }
    rect(-24, 7, 48, 6, red);
    c.restore();
    const bx = flight
      ? flight.bob +
        flight.vx * (t - flight.time) +
        0.5 * j.wind * (t - flight.time) ** 2
      : a.bob;
    const by = flight ? flight.y + 355 * (t - flight.time) ** 2 : a.y;
    if (!flight) {
      line(a.x - 17, a.top + 10, a.bob - 20, a.y - 18, i, 3);
      line(a.x + 17, a.top + 10, a.bob + 20, a.y - 18, i, 3);
    }
    if (index < 2) {
      mark(x - j.r, j.y, j.r * 2, 520 - j.y, pattern(0.6));
      for (let x1 = x - j.r + 11; x1 < x + j.r - 15; x1 += 24)
        rect(x1, j.y + 27, 10, 45, i);
    } else {
      path(
        "M" +
          (x - j.r - 19) +
          " " +
          (j.y + 8) +
          "h" +
          (j.r * 2 + 38) +
          "l-21 34h-" +
          (j.r * 2 - 4) +
          "Z",
        i,
      );
      rect(x - 46, j.y + 24, 91, 4, p);
    }
    mark(x - j.r, j.y, j.r * 2, 19, red, 2);
    for (let k = x - j.r + 4; k < x + j.r - 9; k += 15)
      line(k, j.y + 16, k + 7, j.y + 3, p, 4);
    for (const sign of [-1, 1]) {
      const a = x + j.r * sign;
      line(a, j.y - 44, a, j.y, i, 4);
      rect(sign < 0 ? a - 19 : a, j.y - 45, 19, 13, red);
    }
    crate(bx, by);
    if (!flight && (index === 0 || tries < 3)) {
      const aim = dropPoint(j, t);
      c.save();
      c.setLineDash([3, 5]);
      line(aim, j.y - 40, aim, j.y + 3, red, 3);
      c.restore();
      path("M" + (aim - 8) + " " + (j.y - 37) + "h16l-8 11Z", red, i, 1.5);
    }
    if (index === 0 || tries < 3 || state === "miss") {
      const projection = dropPoint(j, flight?.time ?? t);
      dot(projection, j.y - 6, 6, i);
      dot(projection, j.y - 6, 3, p);
    }
    c.restore();

    const panelY = compact ? 476 : 490;
    rect(0, panelY, W, H - panelY, p);
    mark(0, 0, W, compact ? 108 : 74, p);
    label(
      tr("山城搬运工", "CABLE SHIFT"),
      18,
      compact ? 28 : 36,
      compact ? 27 : 32,
    );
    label("CQ / 0" + (index + 1), compact ? 20 : 270, compact ? 78 : 37, 18);
    label(
      tr(j.cn, j.en),
      compact ? 142 : 417,
      compact ? 77 : 37,
      compact ? 17 : 21,
    );
    label(String(score).padStart(3, "0") + " PT", W - 175, 33, 18);
    mark(W - 66, 13, 51, 42, i);
    label(en ? "中" : "EN", W - 41, 34, 16, p, "center");
    mark(0, panelY, W, H - panelY, p);
    const status =
      state === "ready"
        ? tr("把货物放到条纹平台。", "Land the crate inside the stripes.")
        : state === "moving"
          ? tr(
              "松钩后，货箱仍会向前滑。",
              "Release early. The load keeps moving.",
            )
          : state === "fall"
            ? tr("脱钩中…", "In flight…")
            : report;
    label(status, 17, panelY + 29, compact ? 18 : 20);
    label(
      tr("江风 ", "WIND ") +
        (j.wind === 0 ? "—" : j.wind < 0 ? "◀◀" : "▶▶") +
        "   " +
        tr("机会 ", "LIVES ") +
        "■".repeat(tries),
      17,
      panelY + 67,
      17,
    );
    const name = {
      ready: tr("开动", "START"),
      moving: tr("松钩", "DROP"),
      fall: "…",
      miss: tr("继续", "RETRY"),
      lost: tr("重新出发", "RESTART"),
      cleared: tr("下一单", "NEXT"),
      won: tr("再跑一趟", "REPLAY"),
    }[state];
    const lx = compact ? 18 : 637,
      ly = compact ? 605 : 505;
    mark(lx, ly, W - lx - 18, compact ? 90 : 78, red);
    label(name, (W + lx - 18) / 2, ly + (compact ? 45 : 39), 28, i, "center");
    if (compact)
      label(
        tr(
          "点画面操作 · 看准货箱摆动和风向",
          "Tap anywhere. Watch the swing and wind.",
        ),
        240,
        725,
        15,
        i,
        "center",
      );
    else label("SPACE", W - 76, 566, 12);
    if (["miss", "lost", "cleared", "won"].includes(state)) {
      const cx = W / 2;
      mark(cx - 188, compact ? 169 : 118, 376, 89, p);
      label(
        state === "won"
          ? tr("三单全达！", "ALL DELIVERED")
          : state === "cleared"
            ? tr("安全送达", "SIGNED")
            : state === "lost"
              ? tr("今日停运", "SHIFT OVER")
              : tr("再调一下时机", "ADJUST TIMING"),
        cx,
        compact ? 195 : 144,
        23,
        red,
        "center",
      );
      label(
        state === "won" ? score + " / 300   ★" : report,
        cx,
        compact ? 230 : 179,
        16,
        i,
        "center",
      );
    }
  }
  return {
    width: 960,
    height: 600,
    title: "山城搬运工 · Cable Shift",
    hint: "点击开始，观察吊钩摆动，点击释放。空格操作，L 切换语言。",
    layout(w, h) {
      compact = w / h < 1.13;
      return compact
        ? { width: 480, height: 760 }
        : { width: 960, height: 600 };
    },
    draw,
    tick,
    reset,
    action,
    status: () => [index + 1, state, tries, score].join(" "),
  };
}
