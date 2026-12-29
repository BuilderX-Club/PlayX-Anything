// Starport CPU. Jobs are [release, work, deadline, optional I/O delay after first tick] in discrete ticks.
const directions = [
  { id: "plasma", title: "蓝电星港", note: "深蓝轨道与彩色喷口。" },
  { id: "lunar", title: "月面调度", note: "远方的玫紫色行星。" },
];
function cpuShift(j = 0) {
  const { jobs, limit } = [
    {
      jobs: [
        [0, 4, 10],
        [0, 1, 2],
        [0, 2, 5],
        [0, 3, 9],
      ],
      limit: 9,
    },
    {
      jobs: [
        [0, 4, 10],
        [0, 3, 9],
        [1, 1, 4],
        [2, 2, 7],
      ],
      limit: 2,
    },
    {
      jobs: [
        [0, 5, 13],
        [1, 3, 10],
        [2, 2, 5],
        [4, 3, 9],
      ],
      limit: 1,
    },
    {
      jobs: [
        [0, 4, 11, 4],
        [0, 3, 10, 2],
        [0, 2, 4],
        [2, 3, 12],
      ],
      limit: 2,
    },
  ][j];
  // One reserved slot stays pinned for this simulation. The other slot may evict a live task.
  function replay(trace, pin = -1) {
    let slot = -1,
      swaps = 0;
    const queue = [],
      tasks = jobs.map(([arrival, work, due, io = 0], id) => ({
        id,
        arrival,
        work,
        due,
        left: work,
        io,
        wake: null,
        start: null,
        end: null,
      }));
    let time = 0;
    const admit = () => {
      for (const job of tasks)
        if (job.arrival === time || job.wake === time) queue.push(job.id);
    };
    admit();
    for (const id of trace) {
      const k = queue.indexOf(id);
      if (k < 0) throw Error("Job not ready");
      const job = tasks[id];
      if (pin >= 0 && id !== pin && slot !== id) {
        if (slot >= 0 && tasks[slot].left > 0) swaps++;
        slot = id;
      }
      queue.splice(k, 1);
      job.start ??= time;
      ++time;
      admit();
      if (--job.left === 0) job.end = time;
      else if (job.io && job.left === job.work - 1) job.wake = time + job.io;
      else queue.push(id);
    }
    const late = tasks.find(
      (x) =>
        (x.end ??
          Math.max(time, x.arrival, x.wake ?? 0) +
            x.left +
            (x.start === null ? x.io : 0)) > x.due,
    );
    const slow = tasks.find((x) => (x.start ?? time) - x.arrival > limit);
    const memory = swaps > 2;
    const failed = late || slow || (memory && tasks[slot]);
    const done = tasks.filter((x) => x.end !== null);
    const response = Math.max(
      ...tasks.map((x) => (x.start ?? time) - x.arrival),
    );
    const mean =
      done.reduce((sum, x) => sum + x.end - x.arrival, 0) / (done.length || 1);
    return {
      time,
      pin,
      slot,
      swaps,
      memory,
      tasks,
      queue,
      failed,
      late,
      response,
      mean,
      mode: failed ? "late" : done.length === jobs.length ? "won" : "ready",
    };
  }
  function choose(state, policy) {
    if (policy === "rr") return state.queue[0];
    return [...state.queue].sort(
      (a, b) => state.tasks[a].left - state.tasks[b].left || a - b,
    )[0];
  }
  return { replay, choose, limit, length: jobs.reduce((s, a) => s + a[1], 0) };
}
function schedulerPoses() {
  const burn = poseKit(
    [
      { ticks: 3, id: 1 },
      { ticks: 13, id: 2 },
      { ticks: 6, id: 1 },
    ],
    { loop: false },
  );
  const thrust = tweenKit([
    [0, 0, 1],
    [0.04, 2, 0.99],
    [0.2, -10, 1.02],
    [0.37, 0, 1],
  ]);
  return (id, ready, age) => {
    const powered = age < burn.duration;
    const frame = powered ? burn.sample(age).frame.id : ready ? 1 : 0;
    const [lift, zoom] = powered ? thrust.sample(age) : [0, 1];
    // Rows have different undercarriages. The cockpit stays registered when exhaust appears.
    const y = [38, 406, 756, 1133][id],
      foot =
        [271, 611, 987, 1336][id] + (frame === 0 ? [31, 40, 37, 50][id] : 0);
    return {
      box: [frame * 362, y, 362, 315],
      pivot: [0.5, (foot - y) / 315],
      lift,
      zoom,
      frame,
    };
  };
}
function createGame({ ctx: c, text, rect, dot, input, cue, motion, look }) {
  let zh =
    globalThis.location?.hash === "#zh" ||
    (globalThis.location?.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const ink = "#091329",
    white = "#f4faff",
    blue = "#abc5ed",
    lime = "#c3f293",
    alarm = "#ff988a";
  const fleet = backdropKit("scheduler-cast"),
    launchPose = schedulerPoses();
  const colors = ["#ffb875", "#4ee7cf", "#e29dff", "#86bdff"];
  let W = 960,
    H = 600,
    phone = false,
    i = 0,
    pin = -1,
    g,
    s,
    trace,
    t = 0,
    pulse = 0;
  const id = (k) => "ABCD"[k];
  function start(level) {
    i = level;
    pin = -1;
    g = cpuShift(i);
    trace = [];
    s = g.replay(trace, pin);
    pulse = 0;
  }
  start(0);
  function run(k) {
    if (s.mode !== "ready" || !s.queue.includes(k)) return;
    trace.push(k);
    s = g.replay(trace, pin);
    pulse = motion ? 0 : 1;
    if (s.mode === "late") cue(330, 55, 260, "miss");
    else if (s.mode === "won") cue(360, 910, 200, "success");
    else cue(330 + 80 * k, 620 + 50 * k, 90);
  }
  const deck = () => (phone ? 292 : 246);
  function action(type, key) {
    if (type === "down") {
      const { x, y } = input;
      if (x > W - 66 && y < 60) key = "KeyL";
      else if (
        !trace.length &&
        y >= (phone ? 132 : 126) &&
        y < (phone ? 174 : 161) &&
        x > W * 0.5 - (phone ? 152 : 166) &&
        x < W * 0.5 + (phone ? 152 : 166)
      )
        key = "KeyM";
      else if (y >= H - 94)
        key = ["KeyR", "KeyU", "KeyQ", "KeyS"][
          Math.min(3, Math.floor((x * 4) / W))
        ];
      else if (y > 122 && y < deck() + (phone ? 147 : 119)) {
        run(Math.floor((x * 4) / W));
        return;
      } else return;
    } else if (type !== "key") return;
    if (key === "KeyM" && !trace.length) {
      pin = pin === 3 ? -1 : pin + 1;
      s = g.replay(trace, pin);
    }
    if (key === "KeyL") zh = !zh;
    if (key === "KeyR") start(i);
    if (key === "KeyU" && trace.length) {
      trace.pop();
      s = g.replay(trace, pin);
      pulse = 0;
    }
    if (/^Digit[1-4]$/.test(key)) run(+key.at(-1) - 1);
    if (["KeyQ", "KeyS", "Space", "Enter"].includes(key)) {
      if (s.mode !== "ready") start(s.mode === "won" ? (i + 1) % 4 : i);
      else run(g.choose(s, key === "KeyQ" ? "rr" : "short"));
    }
  }
  function tick(dt) {
    if (!motion) t += dt;
    pulse = Math.max(0, pulse - 2.7 * dt);
  }
  const label = (q, x, y, size = 17, col = white, align = "center") =>
    text(q, x, y, "bold " + size + "px system-ui", col, align);
  function poly(col, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.closePath();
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
  function sky() {
    const grad = c.createLinearGradient(0, 0, 0, deck());
    grad.addColorStop(0, "#030d23");
    grad.addColorStop(1, look === "lunar" ? "#924e80" : "#21598b");
    rect(0, 0, W, H, ink);
    rect(0, 0, W, deck() + 20, grad);
    const x = W * 0.77,
      y = deck() - 54,
      r = phone ? 56 : 80;
    const halo = c.createRadialGradient(x, y, r * 0.28, x, y, r * 1.18);
    halo.addColorStop(0, "#ebe4ff");
    halo.addColorStop(1, "#f3d2ff00");
    rect(x - r * 1.2, y - r * 1.2, r * 2.4, r * 2.4, halo);
    dot(x, y, r, "#8477c5");
    dot(x + 12, y + 6, r - 6, "#595a9a");
    c.save();
    c.translate(x, y);
    c.rotate(-0.24);
    c.beginPath();
    c.ellipse(0, 0, r * 1.65, r * 0.15, 0, 0, Math.PI);
    c.strokeStyle = "#f4adcd96";
    c.lineWidth = 10;
    c.stroke();
    c.restore();
    // Iridescent bands sweep across the gas giant beneath the rings.
    c.save();
    c.beginPath();
    c.arc(x, y, r - 2, 0, 2 * Math.PI);
    c.clip();
    c.translate(x, y);
    c.rotate(-0.24);
    for (let j = 0; j < 10; j++) {
      let yy = (j * 0.2 - 0.9) * r;
      line(
        j % 2 ? "#32265d35" : "#efb2da36",
        4 + (j % 3),
        -r,
        yy,
        5,
        yy + 3 * Math.sin(t + j),
        r,
        yy,
      );
    }
    c.restore();
    for (let n = 0; n < 3; n++) {
      const xx = (n * 119 + 14 * t) % W,
        yy = deck() - 105 + 12 * Math.sin(n + t * 0.5);
      line("#6488adaa", 1, xx - 60, yy + 9, xx, yy);
      rect(xx - 13, yy - 4, 9, 7, "#426aaf");
      rect(xx + 4, yy - 4, 9, 7, "#426aaf");
      dot(xx, yy, 3, white);
    }
    for (let n = 0; n < 83; n++) {
      const xx = (n * 241 + t * 5) % W,
        yy = 62 + ((n * 71) % (deck() - 62));
      dot(xx, yy, n % 5 === 0 ? 1.6 : 1, "#d4eaff88");
    }
    // Orbital shipyard. Far habitation modules behind a line of near trusses.
    const d = deck();
    for (let x = 0; x < W; x += 34) {
      const h = 14 + ((x * 29) % 39);
      poly(
        "#192848",
        x,
        d,
        x,
        d - h + 5,
        x + 6,
        d - h,
        x + 20,
        d - h,
        x + 28,
        d - h + 11,
        x + 28,
        d,
      );
      rect(x + 5, d - h - 5, 8, 5, "#23345a");
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++)
          rect(
            x + 4 + i * 6,
            d - h + 7 + j * 8,
            4,
            2,
            (x + i + j) % 3 === 0 ? "#ffb17c" : "#6783ad",
          );
    }
    for (let x = 0; x < W; x += W / 4) {
      const width = W / 4,
        a = x + width * 0.5;
      poly(
        "#233e64",
        x + 4,
        d,
        x + 18,
        d - 15,
        x + width - 15,
        d - 15,
        x + width - 3,
        d,
      );
      rect(x + 6, d - 14, width - 12, 3, "#aac0ce");
      for (let side of [-1, 1]) {
        const base = a + side * width * 0.4;
        line(ink, 5, base, d - 8, base, d - 49, base - side * 12, d - 52);
        for (let j = 0; j < 3; j++)
          line(
            "#7587a1",
            2,
            base - side * 4,
            d - 16 - 10 * j,
            base + side * 3,
            d - 21 - 10 * j,
            base - side * 4,
            d - 26 - 10 * j,
          );
        dot(base - side * 12, d - 52, 2.5, "#ffac85");
      }
    }
  }
  function ship(k, x) {
    const q = s.tasks[k],
      ready = s.queue.includes(k);
    const age = trace.at(-1) === k && pulse > 0 ? (1 - pulse) / 2.7 : 1;
    const { box, pivot, lift, zoom } = launchPose(k, ready, age);
    const y = deck() - 12 + lift - (ready ? 4 + Math.sin(t * 2.4 + k) * 2 : 0);
    const size = phone ? 110 : 132;
    c.save();
    if (!ready && age === 1) c.globalAlpha = q.end !== null ? 0.55 : 0.79;
    fleet.part(c, box, [x, y], zoom * size, { pivot });
    if (q.wake > s.time) {
      line(
        alarm,
        3,
        x - 14,
        y - 2,
        x - 17,
        y + 4,
        x - 36,
        y + 4,
        x - 40,
        y - 7,
      );
      dot(x - 40, y - 7, 4, alarm);
    }
    if (pin === k || s.slot === k) {
      c.beginPath();
      c.ellipse(x, y - 7, size * 0.42, 10, -0.08, 0, Math.PI);
      c.strokeStyle = pin === k ? lime : alarm;
      c.lineWidth = 3;
      c.stroke();
    }
    c.restore();
  }
  function draw() {
    sky();
    rect(0, 0, W, 61, ink);
    label(
      T("单核星港", "Starport CPU"),
      18,
      31,
      phone ? 21 : 24,
      white,
      "left",
    );
    label("0" + (i + 1) + " / 04", W * 0.44, 31, 16, blue);
    label(
      T("时刻 ", "Tick ") + s.time + " / " + g.length,
      W - 83,
      31,
      17,
      lime,
      "right",
    );
    rect(W - 61, 10, 46, 41, "#24365c", 8);
    label(T("EN", "中"), W - 38, 31, 16);
    const fault = s.failed ? id(s.failed.id) : "";
    const msg =
      s.mode === "ready"
        ? i === 3
          ? T(
              "首拍触发 I/O 阻塞，A 等 4 拍，B 等 2 拍",
              "After first tick, I/O blocks A for 4, B for 2.",
            )
          : T(
              "点飞船运行一拍，务必按时完工",
              "Tap a ship for one tick. Finish by its due tick.",
            )
        : s.mode === "won"
          ? i === 3
            ? T("全港通航！", "All sectors online!")
            : T("调度成功！", "Clear for launch!")
          : s.memory
            ? T(
                "换出超额，撤回或重选常驻进程",
                "Swap limit exceeded. Undo or change pin.",
              )
            : s.late
              ? T(
                  fault + " 无法按时完工",
                  fault + " cannot finish by its deadline",
                )
              : T(
                  fault + " 首次等待超时",
                  fault + " waited too long for its first tick",
                );
    label(msg, W / 2, 87, phone ? 17 : 20, s.failed ? alarm : white);
    const note =
      T("首次等待上限 ", "First wait limit ") +
      g.limit +
      T(" 拍   ·   当前最长 ", "   /   Max so far ") +
      s.response;
    label(note, W / 2, 116, 16, s.response > g.limit ? alarm : lime);
    const w = W / 4,
      y = deck(),
      h = phone ? 147 : 119;
    for (const a of s.tasks) {
      const k = a.id,
        x = (k + 0.5) * w,
        col = colors[k],
        ready = s.queue.includes(k);
      ship(k, x);
      rect(x - w * 0.42, y - 8, w * 0.84, 9, ready ? col : "#607490", 4);
      const edge =
        s.failed === a ? alarm : trace.at(-1) === k ? col : "#22365a";
      rect(k * w + 5, y, w - 10, h, edge, 11);
      rect(k * w + 8, y + 3, w - 16, h - 6, "#152849", 9);
      label(k + 1 + "  " + id(k), x, y + 21, 20, col);
      const bw = phone ? 15 : 19;
      for (let b = 0; b < a.work; b++)
        rect(
          x + (b - a.work * 0.5) * bw + 1,
          y + 40,
          bw - 3,
          13,
          b < a.left ? col : "#405579",
          3,
        );
      const status =
        a.end !== null
          ? T("完成 ", "Done ") + a.end
          : a.wake > s.time
            ? "I/O · " + (a.wake - s.time)
            : a.wake === s.time
              ? T("已唤醒", "Awake")
              : ready
                ? T("剩余 ", "Left ") + a.left
                : T("到达 ", "In @ ") + a.arrival;
      const wait =
        T("首等 ", "Wait ") + Math.max(0, (a.start ?? s.time) - a.arrival);
      label(
        phone ? status : status + "  ·  " + wait,
        x,
        y + 74,
        17,
        a.end !== null || a.wake === s.time
          ? lime
          : a.wake > s.time
            ? alarm
            : ready
              ? white
              : blue,
      );
      label(
        T("截止 ", "Due ") + a.due,
        x,
        y + 98,
        16,
        a.left && a.due - s.time === a.left ? alarm : blue,
      );
      if (phone) label(wait, x, y + 124, 15, blue);
    }
    const bh = phone ? 42 : 35,
      by = phone ? 132 : 126,
      bw = phone ? 304 : 332;
    if (!trace.length || pin >= 0) {
      rect(W / 2 - bw / 2, by, bw, bh, pin < 0 ? "#2b4b79" : ink, 9);
      label(
        pin < 0
          ? T("M · 开启双槽挑战", "M · Two-slot challenge")
          : T("常驻 ", "Pin ") +
              id(pin) +
              (trace.length
                ? T("  换出 ", "  Evictions ") + s.swaps + "/2"
                : T(" · M 切换 · 可换出两次", " · M cycles · 2 evictions")),
        W / 2,
        by + bh / 2,
        15,
        pin < 0 ? white : lime,
      );
    }
    const row = phone ? 490 : 397;
    label(T("单核时间轴", "CPU trace"), 17, row, 16, blue, "left");
    label(
      T("平均周转（已完成）", "Mean turnaround (done) ") +
        (s.mean ? s.mean.toFixed(2) : "—"),
      W - 18,
      row,
      16,
      white,
      "right",
    );
    const step = (W - 28) / g.length;
    for (let m = 0; m < g.length; m++) {
      const k = trace[m],
        left = 14 + step * m;
      rect(
        left + 2,
        row + 22,
        step - 4,
        37,
        k === undefined ? "#253856" : colors[k],
        5,
      );
      label(
        k === undefined ? "·" : id(k),
        left + step / 2,
        row + 40,
        17,
        k === undefined ? blue : ink,
      );
      label(m + 1, left + step / 2, row + 73, 13, blue);
    }
    const rr = id(g.choose(s, "rr")),
      short = id(g.choose(s, "short"));
    if (s.mode === "ready") {
      label(
        pin >= 0
          ? T(
              "其余进程共用一槽，顶替未完成者消耗一次换出",
              "Others share one slot. Replacing live work costs a swap.",
            )
          : T(
              "轮转取队首，短优先挑剩余最少的进程",
              "RR takes the queue head. Short picks least work.",
            ),
        phone ? W / 2 : W * 0.64,
        H - 110,
        phone ? 15 : 16,
        blue,
      );
      label(
        T("队列  ", "Queue  ") + s.queue.map(id).join("   ›   "),
        phone ? W / 2 : W * 0.17,
        H - (phone ? 152 : 110),
        17,
      );
    }
    const next =
      s.mode === "late"
        ? T("重试", "Retry")
        : i === 3
          ? T("再玩", "Replay")
          : T("下一关", "Next");
    const keys = [
      T("重置", "Reset"),
      T("撤销", "Undo"),
      T("轮转 ", "RR ") + rr,
      T("短优先 ", "Short ") + short,
    ];
    if (s.mode !== "ready") keys.splice(2, 2, next);
    keys.forEach((v, k) => {
      const ww = k === 2 && keys.length === 3 ? w * 2 : w;
      rect(k * w + 6, H - 83, ww - 12, 64, k > 1 ? lime : "#273d60", 10);
      label(v, k * w + ww / 2, H - 50, phone ? 16 : 18, k > 1 ? ink : white);
    });
  }
  return {
    ready: fleet.ready,
    width: W,
    height: H,
    title: T("单核星港", "Starport CPU"),
    lang: zh ? "zh-CN" : "en",
    hint: T("点选进程", "Pick a job"),
    layout(w, h) {
      phone = w / h < 1.25;
      W = phone ? 480 : 960;
      H = phone ? 780 : 600;
      return { width: W, height: H };
    },
    action,
    tick,
    draw,
    reset: () => start(i),
    status: () =>
      [
        s.mode,
        i + 1,
        s.time,
        s.response,
        zh ? "zh" : "en",
        ...(pin >= 0 ? ["pin", id(pin), s.swaps] : []),
      ].join(" "),
  };
}
