// Single-bay robot workshop with one optional checkpoint. Each row is [repair ticks, reserve, drain, arrival].
const robotLines = [
  [
    [2, 2, 1, 0],
    [1, 4, 1, 0],
    [2, 5, 1, 0],
  ],
  [
    [3, 8, 1, 0],
    [1, 4, 2, 0],
    [2, 4, 1, 0],
    [2, 10, 2, 0],
  ],
  [
    [2, 9, 1, 0],
    [3, 5, 1, 0],
    [1, 2, 2, 2],
    [1, 5, 1, 0],
  ],
  [
    [2, 3, 2, 0],
    [2, 2, 1, 0],
    [1, 3, 1, 0],
    [2, 9, 1, 0],
  ],
  [
    [2, 4, 2, 1],
    [3, 3, 1, 0],
    [1, 10, 1, 0],
    [2, 4, 2, 0],
    [2, 8, 2, 4],
  ],
];
function robotYard(level) {
  const units = robotLines[level].map(
    ([length, reserve, rate, arrival], id) => ({
      length,
      reserve,
      rate,
      arrival,
      id,
      done: false,
    }),
  );
  const s = {
    time: 0,
    phase: "choose",
    bill: 0,
    active: -1,
    unitTime: 0,
    moves: [],
    cell: level > 2 ? 1 : 0,
    broken: -1,
    cut: false,
    token: true,
  };
  const eligible = (r) => !!r && !r.done && r.arrival <= s.time;
  function pick(id, boost = false) {
    const job = units[id];
    if (s.phase !== "choose" || !eligible(job)) return false;
    if (boost) {
      if (!s.cell) return false;
      job.reserve += job.rate * 3;
      s.cell--;
      s.moves.push("+" + id);
      return true;
    }
    if (s.cut && job.length < 2) return false;
    s.moves.push((s.cut ? "~" : "") + String(id));
    s.phase = "work";
    s.active = id;
    s.unitTime = job.length;
    return true;
  }
  function split() {
    if (s.phase !== "choose" || !s.token) return false;
    s.cut = !s.cut;
    return true;
  }
  function pulse() {
    if (s.phase !== "work") return;
    for (const r of units)
      if (r.id !== s.active && eligible(r)) {
        r.reserve -= r.rate;
        s.bill += r.rate;
        if (r.reserve <= 0 && s.broken < 0) s.broken = r.id;
      }
    s.time++;
    s.unitTime--;
    if (s.cut) {
      const item = units[s.active];
      item.length = s.unitTime;
      s.active = -1;
      s.phase = "choose";
      s.cut = false;
      s.token = false;
      s.unitTime = 0;
    } else if (s.unitTime === 0) {
      units[s.active].done = true;
      s.active = -1;
      s.phase = "choose";
    }
    if (s.broken >= 0) {
      s.phase = "stop";
      return;
    }
    if (units.every((r) => r.done)) {
      s.phase = level === robotLines.length - 1 ? "done" : "pass";
      return;
    }
    if (s.phase === "choose" && !units.some(eligible))
      s.time = Math.min(...units.filter((r) => !r.done).map((r) => r.arrival));
  }
  return { s, units, pick, pulse, split, eligible };
}
const directions = [
  { id: "amber", title: "琥珀检修舱", note: "蓝黑钢板，琥珀灯。" },
  { id: "violet", title: "紫铜船坞", note: "玫紫阴影与铜绿电缆。" },
];
// Equal links solve the end-effector contact in local workshop coordinates.
function repairHinge(ax, ay, x, y, sign) {
  const dx = x - ax,
    dy = y - ay,
    d = Math.hypot(dx, dy),
    h = Math.sqrt(Math.max(0, 60 * 60 - 0.25 * d * d));
  return [
    (ax + x) / 2 + (sign * dy * h) / d,
    (ay + y) / 2 - (sign * dx * h) / d,
  ];
}
function queuecarePoses() {
  const work = poseKit(
    [
      { id: 0, ticks: 6 },
      { id: 1, ticks: 22 },
      { id: 0, ticks: 5 },
    ],
    { loop: false },
  );
  const rows = [
    [0, 340, 318],
    [340, 300, 622],
    [640, 300, 926],
    [940, 355, 1263],
    [1295, 324, 1585],
  ];
  const cols = [
    [0, 310, 157],
    [310, 349, 485],
    [659, 312, 801],
  ];
  return (id, state, age, reduced) => {
    const pose =
      state === "stop"
        ? 2
        : state === "done"
          ? 1
          : state === "work"
            ? reduced
              ? 1
              : work.sample(age).frame.id
            : 0;
    const [x, w, ax] = cols[pose],
      [y, h, ay] = rows[id];
    return { box: [x, y, w, h], pivot: [(ax - x) / w, (ay - y) / h], pose };
  };
}
function createGame({ ctx: c, input, look, motion, cue = () => {} }) {
  const machines = backdropKit("queuecare-cast"),
    machinePose = queuecarePoses();
  let lang =
    typeof location === "undefined" ||
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (zh, en) => (lang ? zh : en);
  const bg = look === "violet" ? "#271c39" : "#071f2c",
    steel = look === "violet" ? "#584263" : "#184350",
    edge = "#41727c",
    white = "#fff2cf",
    amber = "#ffd36f",
    mint = "#79e3c5",
    coral = "#ff7861";
  const colors = [coral, amber, "#62d4da", "#d8a6fa", "#b3dd79"];
  const id = (i) => "ABCDE"[i];
  let w = 1080,
    h = 680,
    mobile = false,
    bay,
    round,
    boost,
    help,
    t,
    stepTime;
  const rowStart = () => (mobile ? 314 : 277);
  const rowH = () => (mobile ? 72 : 62);
  function layout(W, H) {
    mobile = W / H < 1.25;
    w = mobile ? 440 : 1080;
    h = mobile ? 798 : 680;
    return { width: w, height: h };
  }
  function load(n) {
    round = n;
    bay = robotYard(n);
    help = boost = false;
    t = stepTime = 0;
  }
  function reset() {
    load(0);
  }
  reset();
  const end = () => ["pass", "done", "stop"].includes(bay.s.phase);
  function tick(dt) {
    if (help) return;
    t += dt;
    if (bay.s.phase === "work") {
      stepTime += dt;
      if (stepTime >= 0.55) {
        stepTime -= 0.55;
        bay.pulse();
        if (bay.s.phase === "stop") cue(168, 72, 168, "miss");
        else if (bay.s.phase !== "work") cue(395, 628, 93, "success");
      }
    }
  }
  function action(type, key) {
    if (type !== "down" && type !== "key") return;
    const tap = type === "down";
    const { x, y } = input;
    if ((tap && y < 60 && x > w - 65) || key === "KeyL") {
      lang = !lang;
      return;
    }
    if (help) {
      help = false;
      return;
    }
    if ((tap && y < 60 && x > w - 123) || key === "KeyH") {
      help = true;
      return;
    }
    if (key === "Escape" || (tap && y > h - 81 && x < w * 0.31)) {
      load(round);
      return;
    }
    if (end()) {
      if ((tap && y > h - 81) || ["Enter", "Space"].includes(key))
        load(
          bay.s.phase === "pass"
            ? round + 1
            : bay.s.phase === "done"
              ? 0
              : round,
        );
      return;
    }
    if (bay.s.phase === "work") return;
    if (
      key === "KeyX" ||
      (tap && y > 77 && y < (mobile ? 212 : 178) && Math.abs(x - w / 2) < 66)
    ) {
      if (bay.split()) {
        boost = false;
        cue(240, 420, 70);
      }
      return;
    }
    if (key === "KeyB" || (tap && y > h - 81)) {
      if (bay.s.cell) {
        boost = !boost;
        if (bay.s.cut) bay.split();
      } else help = true;
      return;
    }
    const index = tap
      ? Math.floor((y - rowStart()) / rowH())
      : /^Digit[1-5]$/.test(key)
        ? +key.at(-1) - 1
        : -1;
    if (bay.pick(index, boost)) {
      cue(240, 410, 51);
      boost = false;
      stepTime = 0;
    }
  }
  function box(x, y, a, b, col, r = 0) {
    c.beginPath();
    c.roundRect(x, y, a, b, r);
    c.fillStyle = col;
    c.fill();
  }
  function circle(x, y, r, f) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = f;
    c.fill();
  }
  function tx(
    s,
    x,
    y,
    size,
    col = white,
    max = w,
    align = "center",
    font = "system-ui",
  ) {
    c.font = "bold " + size + "px " + font;
    c.fillStyle = col;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(s, x, y, max);
  }
  function line(col, d, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.strokeStyle = col;
    c.lineWidth = d;
    c.stroke();
  }
  // Hand-enamelled tin toys. The rigid shell pivots independently of the tracks.
  function robot(x, y, i, scale, time, state) {
    const unit = bay.units[i];
    const { box: source, pivot } = machinePose(i, state, stepTime, motion);
    const urgent = state === "idle" && unit.reserve <= unit.rate * 2;
    const width = source[2] * scale * 0.323;
    c.save();
    c.beginPath();
    c.ellipse(x, y, 34 * scale, 5 * scale, 0, 0, Math.PI * 2);
    c.fillStyle = "#0b172bd4";
    c.fill();
    if (state === "stop") c.globalAlpha = 0.62;
    machines.part(c, source, [x, y], width, { pivot });
    c.restore();
    if (urgent) {
      const amp = motion ? 0.8 : 0.68 + 0.32 * Math.sin(7 * time + i);
      c.save();
      c.globalAlpha = amp;
      box(x - scale * 29, y - scale * 6, 58 * scale, 4 * scale, coral, 2);
      c.restore();
    }
  }
  function workshop(time) {
    const y = mobile ? 208 : 178,
      cx = w * 0.5;
    const g = c.createLinearGradient(0, 57, 0, y + 11);
    g.addColorStop(0, "#25465b");
    g.addColorStop(0.8, "#0b2636");
    g.addColorStop(1, "#39778a");
    box(0, 56, w, y - 40, g);
    for (let j = 0; j < w; j += 52) {
      box(j, 57, 4, y - 57, "#092535");
      box(j + 4, 57, 2, y - 57, "#386171");
      for (let k = 0; k < 5; k++) box(j + 11 + k * 6, 76, 4, 2, "#79b9b9");
    }
    // Raised catwalk and recessed machine compartments.
    for (let xx = 0; xx < w; xx += 91) {
      box(xx + 6, 83, 76, y - 97, "#111e2f", 6);
      box(xx + 9, 86, 70, y - 102, "#284454", 5);
      for (let k = 0; k < 5; k++) {
        const a = xx + 16 + k * 11;
        line("#071522", 6, a, 87, a, y - 18);
        line("#bc754d", 3, a, 87, a, y - 18);
        box(a - 4, y - 34, 8, 8, edge, 1);
      }
      box(xx + 8, 90, 71, 6, edge);
      box(xx + 8, 98, 71, 13, "#0a283c");
      box(xx + 11, 100, 65, 2, "#9ec8c1");
    }
    box(0, y - 12, w, 12, "#274454");
    for (let j = 0; j < w; j += 32)
      line("#58727d", 2, j, y - 11, j + (j - cx) * 0.04, y);
    // Cable looms, copper supply line, turbine louvers and duty lights.
    for (let side of [-1, 1]) {
      const x = cx + side * (mobile ? 161 : 397);
      circle(x, y - 68, 38, bg);
      circle(x, y - 68, 33, edge);
      circle(x, y - 68, 30, bg);
      c.save();
      c.translate(x, y - 68);
      c.rotate(time * 1.4);
      for (let k = 0; k < 7; k++) {
        c.rotate((Math.PI * 2) / 7);
        box(1, -25, 8, 21, "#2f6273", 3);
      }
      circle(0, 0, 7, amber);
      c.restore();
      for (let n = 0; n < 4; n++) {
        const xx = cx + side * (mobile ? 73 : 116) + side * 9 * n;
        line(
          n % 2 ? edge : "#965037",
          4,
          xx,
          56,
          xx,
          85 + n * 5,
          xx + side * 13,
          108 + n * 4,
          xx + side * 13,
          y,
        );
      }
      if (side === 1)
        for (let xx = 0; xx < w; xx += 96) {
          box(xx, 58, 91, 10, bg, 4);
          box(xx + 6, 60, 72, 3, "#bc7456", 2);
          circle(xx + 85, 63, 3, (time + xx / 56) % 2 < 1 ? mint : edge);
        }
    }
    for (let side of [-1, 1]) {
      const x = cx + side * (mobile ? 116 : 180);
      box(x - 14, 58, 28, y - 54, steel);
      for (let j = 0; j < 6; j++) {
        box(x - 10, 68 + 16 * j, 20, 7, bg);
        box(x - 9, 68 + 16 * j, 10, 2, edge);
      }
    }
    for (let i = 0; i < bay.units.length; i++) {
      let item = bay.units[i];
      if (item.done || !bay.eligible(item) || bay.s.active === i) continue;
      const xx =
        cx +
        (i % 2 ? -1 : 1) *
          (mobile
            ? bay.units.length === 5
              ? 96 + Math.floor(i / 2) * 49
              : 116 + Math.floor(i / 2) * 68
            : 214 + Math.floor(i / 2) * 112);
      robot(
        xx,
        y - 3,
        i,
        mobile ? (bay.units.length === 5 ? 0.445 : 0.63) : 1.03,
        time,
        bay.s.broken === i ? "stop" : "idle",
      );
    }
    box(cx - 65, y - 97, 130, 103, "#22586a", 15);
    box(cx - 59, y - 91, 118, 90, "#14343e", 12);
    for (let i = 0; i < 7; i++)
      line("#25545f", 1, cx - 52, y - 80 + i * 11, cx + 52, y - 80 + i * 11);
    if (bay.s.phase === "work") {
      robot(cx, y - 6, bay.s.active, 0.95, time, "work");
      for (let side of [-1, 1]) {
        const a = cx + side * (28 + 4 * Math.sin(time * 7)),
          b = y - 58 + Math.cos(time * 7) * 17;
        const ax = cx + side * (mobile ? 78 : 91),
          ay = y - (mobile ? 136 : 102),
          [ex, ey] = repairHinge(ax, ay, a, b, side);
        c.lineJoin = "round";
        c.lineCap = "round";
        line(bg, 18, ax, ay, ex, ey, a, b);
        line("#9e5834", 13, ax, ay, ex, ey, a, b);
        line(amber, 8, ax, ay, ex, ey, a, b);
        for (const [x0, y0] of [
          [ax, ay],
          [ex, ey],
        ]) {
          circle(x0, y0, 10, bg);
          circle(x0, y0, 7, "#93aab2");
          circle(x0, y0, 4, steel);
        }
        line(bg, 9, ex * 0.35 + a * 0.65, ey * 0.35 + b * 0.65, a, b);
        line("#bbe5df", 3, ex * 0.35 + a * 0.65, ey * 0.35 + b * 0.65, a, b);
        circle(a, b, 5, white);
        for (let j = 0; j < 8; j++) {
          const r = (j * 3.3 + time * 48) % 22;
          line(
            amber,
            2,
            a + Math.cos(j * 5) * r,
            b + Math.sin(j * 5) * r,
            a + Math.cos(j * 5) * (r + 4),
            b + Math.sin(j * 5) * (r + 4),
          );
        }
      }
    } else if (end()) {
      const failed = bay.s.phase === "stop";
      const actor = failed ? bay.s.broken : Number(bay.s.moves.at(-1).at(-1));
      robot(cx, y - 6, actor, 0.84, time, failed ? "stop" : "done");
      tx(failed ? "×" : "✓", cx + 47, y - 77, 22, failed ? coral : mint);
    } else if (bay.s.token) {
      box(cx - 52, y - 78, 104, 64, bay.s.cut ? amber : steel, 10);
      tx(
        bay.s.cut ? T("取消", "Cancel") : T("拆修 ×1", "Split ×1"),
        cx,
        y - 55,
        17,
        bay.s.cut ? bg : amber,
      );
      tx(
        T("X · 只修一拍", "X · 1 tick"),
        cx,
        y - 31,
        13,
        bay.s.cut ? bg : white,
      );
    } else tx(T("空闲", "IDLE"), cx, y - 45, 22, mint);
    box(0, y, w, 13, edge);
    box(0, y + 2, w, 9, bg);
    for (let x = 0; x < w; x += 24)
      box(x + ((time * 21) % 24), y + 2, 11, 8, amber);
  }
  function draw() {
    const state = bay.s,
      { time, phase, cell } = state;
    box(0, 0, w, h, bg);
    workshop(motion ? 0 : t);
    const pad = mobile ? 14 : 27;
    tx(
      T("星港修理铺", "Starport repairs"),
      pad,
      30,
      mobile ? 21 : 25,
      white,
      w * 0.37,
      "left",
    );
    tx("0" + (round + 1) + " / 05", w * 0.465, 31, mobile ? 15 : 19, amber);
    tx(
      "T+" + time,
      w - (mobile ? 165 : 189),
      31,
      mobile ? 16 : 19,
      mint,
      68,
      "center",
      "monospace",
    );
    for (let j = 0; j < 2; j++) {
      box(w - 118 + 55 * j, 10, 49, 40, steel, 9);
      tx(j ? T("EN", "中文") : "?", w - 94 + j * 55, 30, 16);
    }
    let instruction = boost
      ? T(
          "选一台等待中的机器人，延长三拍。",
          "Select one waiting bot for three extra ticks.",
        )
      : T(
          "只修一台。等待会耗电，归零前送进工位。",
          "One bay. Begin repairs before waiting drains the last cell.",
        );
    if (state.cut)
      instruction = T(
        "选修复 ≥2 拍的机器人。修一拍就送回队列。",
        "Pick a job ≥2 ticks. Requeue it after one tick.",
      );
    if (phase === "work")
      instruction =
        T("正在修理 ", "Repairing ") +
        id(state.active) +
        T(" · 剩余 ", " · remaining ") +
        state.unitTime;
    if (phase === "work" && state.cut)
      instruction = T(
        "拆修中，即将回到队列",
        "Checkpoint · returning to queue",
      );
    if (phase === "stop")
      instruction =
        id(state.broken) +
        T(
          " 已断电。改变入场顺序试试。",
          " lost power. Change the repair order.",
        );
    if (phase === "pass" || phase === "done")
      instruction =
        T("全部修复 · 等待总耗电 ", "All repaired · energy lost waiting ") +
        state.bill;
    tx(
      instruction,
      w / 2,
      rowStart() - 64,
      mobile ? 16 : 19,
      phase === "stop" ? coral : boost ? amber : mint,
      w - 2 * pad,
    );
    const labels = lang
      ? ["选择", "电量", "每拍耗电", "修复拍数", "还能等"]
      : ["Bot", "Power", "Drain", "Work", "Can wait"];
    const columns = [0.128, 0.331, 0.505, 0.688, 0.871];
    labels.forEach((s, j) =>
      tx(
        s,
        w * columns[j],
        rowStart() - 21,
        mobile ? 13 : 16,
        "#a7c7c7",
        w * 0.167,
      ),
    );
    for (const r of bay.units) {
      const y = rowStart() + r.id * rowH(),
        rh = rowH() - 8,
        cy = y + rh / 2,
        present = bay.eligible(r),
        active = r.id === state.active;
      const wait = Math.max(0, Math.ceil(r.reserve / r.rate) - 1);
      let col = active
        ? amber
        : !present
          ? "#72919a"
          : wait === 0
            ? coral
            : wait <= 2
              ? amber
              : mint;
      box(
        pad,
        y,
        w - pad * 2,
        rh,
        active ? "#4a3b32" : !present ? "#132e38" : steel,
        10,
      );
      box(pad, y, 5, rh, col, 3);
      const a = columns.map((z) => w * z);
      if (present && !active)
        for (let n = 0; n < 10; n++)
          box(a[1] - 28 + n * 6, cy + 15, 4, 6, n < r.reserve ? col : bg, 1);
      if (!mobile && !r.done)
        for (let n = 0; n < r.length; n++)
          box(
            a[3] + 20 + n * 9,
            cy - 5,
            6,
            10,
            n < (active ? state.unitTime : r.length) ? amber : bg,
            2,
          );
      const portraitState = r.done
        ? "done"
        : r.reserve <= 0
          ? "stop"
          : active
            ? "work"
            : "idle";
      const chipY = mobile ? cy + 18 : cy;
      c.save();
      if (!present && !r.done) c.globalAlpha = 0.48;
      robot(
        a[0] - (mobile ? 0 : 66),
        cy + (mobile ? 6 : 24),
        r.id,
        mobile ? 0.35 : 0.47,
        motion ? 0 : t,
        portraitState,
      );
      c.restore();
      const half = mobile ? 21 : 25,
        tall = mobile ? 10 : 14;
      box(a[0] - half, chipY - tall, half * 2, tall * 2, colors[r.id], 5);
      tx(r.id + 1 + " " + id(r.id), a[0], chipY, mobile ? 13 : 15, bg);
      if (!present || active || r.reserve <= 0) {
        const badge = r.done
          ? T("已修复", "Fixed")
          : r.reserve <= 0
            ? T("断电", "No power")
            : active
              ? T("修理中", "In repair")
              : "T+" + r.arrival + T(" 到达", " arrival");
        tx(badge, a[1], cy, 14, col, w * 0.2);
      } else tx(r.reserve, a[1], cy, 18, white);
      tx("−" + r.rate, a[2], cy, 16, "#c9d9d6");
      tx(active ? state.unitTime : r.length, a[3], cy, 18, white);
      tx(
        r.done || active
          ? "—"
          : r.reserve <= 0
            ? "×"
            : wait === 0
              ? T("立刻", "NOW")
              : String(wait),
        a[4],
        cy,
        17,
        col,
        w * 0.16,
      );
    }
    if (bay.units.length < 5)
      tx(
        T("修理顺序 ", "Order ") +
          state.moves
            .map((a) => (a.length === 2 ? a[0] + id(+a[1]) : id(+a)))
            .join("   →   "),
        w / 2,
        rowStart() + rowH() * 4.42,
        16,
        mint,
        w - 2 * pad,
      );
    const endLabel =
      phase === "pass"
        ? T("下一班", "Next shift")
        : phase === "done"
          ? T("全部完成 · 再玩", "Complete · Replay")
          : T("重试本班", "Retry shift");
    box(pad, h - 76, w * 0.28 - pad, 54, steel, 10);
    tx(T("复位", "Reset"), w * 0.151, h - 49, 16);
    box(
      w * 0.31,
      h - 76,
      w * 0.69 - pad,
      54,
      boost ? coral : end() || cell ? amber : mint,
      10,
    );
    const label = end()
      ? endLabel
      : phase === "work"
        ? T("工位已占用", "Bay occupied")
        : boost
          ? T("取消充电", "Cancel boost")
          : cell
            ? T("备用电池 ×1 · 可多等三拍", "Spare ×1 · gain three ticks")
            : T("看规则", "Show rules");
    tx(label, w * 0.64, h - 49, mobile ? 16 : 19, bg, w * 0.64);
    if (help) {
      box(0, 0, w, h, "#071a26ed");
      const docs = lang
        ? [
            "一台工位，怎么排队？",
            "点行送修。点工位或 X 拆修一次，一拍后回队。",
            "等待者每拍耗电，正在修理的机器人不耗电。",
            "电量归零就停机，右列显示还能安全等待几拍。",
            "新机器人到达前不耗电。计划时要留出空档。",
            "第 4 班起，B 键或底栏启用一次备用电池。",
            "充电不耗时间，只给一台等待者多三拍。",
            "点按返回 · L 切换语言 · R 重新开始",
          ]
        : [
            "How should you use one bay?",
            "X or bay splits one job. It rejoins after a tick.",
            "Only waiting bots drain power each tick.",
            "Start before zero. The last column shows spare ticks.",
            "Arriving robots use no power before arrival.",
            "From shift 4 tap Spare or B and choose a waiting bot.",
            "The cell gives one bot three ticks at no time cost.",
            "Tap to return · L language · R restart",
          ];
      docs.forEach((s, i) =>
        tx(
          s,
          w / 2,
          141 + i * 54,
          i === 0 ? 23 : 16,
          i === 0 ? amber : white,
          w - 25,
        ),
      );
    }
  }
  return {
    lang: T("zh-CN", "en"),
    title: T("星港修理铺", "Starport repairs"),
    hint: T("点一行送修", "Tap a row to assign repairs"),
    ready: machines.ready,
    width: w,
    height: h,
    layout,
    action,
    draw,
    reset,
    tick,
    status: () =>
      [
        bay.s.phase,
        round + 1,
        bay.s.time,
        bay.s.bill,
        boost ? "boost" : "base",
        lang ? "zh" : "en",
        ...(!bay.s.token ? ["split"] : []),
      ].join(" "),
  };
}
