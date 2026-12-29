// Moonwing Atelier. Two fictional traits; enumerate outcomes, never reroll for a win.
// A pair of digits counts R and S respectively, each in {0,1,2}.
const directions = [
  { id: "velvet", title: "绒夜", note: "蓝绿丝绒、黄铜与珐琅翼。" },
];
function wingLab() {
  function combine(a, b) {
    const count = new Map();
    for (let mask = 0; mask < 16; mask++) {
      const item = [0, 1]
        .map(
          (i) =>
            Number(((mask >> i) & 1) < +a[i]) +
            Number(((mask >> (i + 2)) & 1) < +b[i]),
        )
        .join("");
      count.set(item, (count.get(item) || 0) + 1);
    }
    return [...count].sort(([a], [b]) => a.localeCompare(b));
  }
  function code(g) {
    return ["BB", "RB", "RR"][+g[0]] + " " + ["ss", "Ss", "SS"][+g[1]];
  }
  const orders = [
    {
      stock: ["22", "00", "20", "02"],
      color: 1,
      spot: true,
      min: 16,
      limit: 1,
    },
    {
      stock: ["22", "00", "02", "21"],
      color: 0,
      spot: false,
      min: 8,
      limit: 2,
    },
    {
      stock: ["02", "20", "22", "00"],
      color: 2,
      spot: false,
      min: 16,
      limit: 3,
    },
    {
      stock: ["11", "11", "01", "21"],
      color: 1,
      spot: false,
      min: 16,
      limit: 3,
    },
  ];
  // Two distinct patterns have to meet both quotas in the same forecast.
  const collections = [
    {
      stock: ["22", "00", "11", "02"],
      color: 1,
      spot: true,
      min: 8,
      second: [0, true, 8],
      limit: 2,
    },
    {
      stock: ["00", "20", "22", "11"],
      color: 2,
      spot: true,
      min: 4,
      second: [2, false, 4],
      limit: 2,
    },
    {
      stock: ["20", "02", "22", "00"],
      color: 1,
      spot: false,
      min: 8,
      second: [0, false, 8],
      limit: 2,
    },
    {
      stock: ["00", "20", "02", "22"],
      color: 0,
      spot: false,
      min: 4,
      second: [2, false, 4],
      limit: 3,
    },
  ];
  const fits = (g, o) => +g[0] === o.color && +g[1] > 0 === o.spot;
  function pair(o, a, b) {
    const outcomes = combine(a, b);
    return {
      outcomes,
      other: o.second
        ? outcomes.reduce(
            (n, [id, v]) =>
              n + (fits(id, { color: o.second[0], spot: o.second[1] }) ? v : 0),
            0,
          )
        : 0,
      chance: outcomes.reduce(
        (total, [id, n]) => total + (fits(id, o) ? n : 0),
        0,
      ),
    };
  }
  return { combine, code, orders, collections, fits, pair };
}
// Only these registered spots carry the S trait. The three pigments use the same two elevations.
function specimenPose(id, raised) {
  const color = +id[0],
    sx = color * 512,
    sy = raised ? 484 : 0,
    sh = raised ? 540 : 484;
  const root = raised ? [267, 254, 244][color] : [269, 254, 245][color];
  const body = raised ? 226 : 181;
  const marks = [];
  if (+id[1] > 0) {
    for (const sign of [-1, 1]) {
      for (const [dx, dy, r] of raised
        ? [
            [107, -84, 28],
            [82, 91, 24],
            [66, -27, 11],
          ]
        : [
            [144, -29, 28],
            [95, 109, 24],
            [72, -6, 11],
          ])
        marks.push([(root + sign * dx) / 512, (body + dy) / sh, r]);
    }
  }
  return { box: [sx, sy, 512, sh], pivot: [root / 512, body / sh], marks };
}
function createGame({ ctx: c, input, rect, text, dot, motion, cue }) {
  const env = wingLab(),
    plate = backdropKit("moonhouse");
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const ink = "#102d39",
    night = "#071f29",
    ivory = "#f8e6bf",
    gold = "#ebbb62",
    green = "#8be2b6",
    rose = "#ff8b72";
  let i,
    stock,
    picks,
    round,
    mode,
    inspect,
    t = 0,
    small = false,
    trial,
    score;
  let paired = false,
    turned = -10;
  const order = () => (paired ? env.collections : env.orders)[i];
  function switchBook() {
    paired = !paired;
    score = 0;
    begin(0);
  }
  function begin(n) {
    i = n;
    stock = order().stock.slice();
    picks = [];
    round = 1;
    mode = "choose";
    inspect = 0;
    trial = null;
  }
  function reset() {
    paired = false;
    score = 0;
    begin(0);
    turned = -10;
    t = 0;
  }
  reset();
  const preview = () =>
    picks.length === 2
      ? env.pair(order(), ...picks.map((j) => stock[j]))
      : null;
  function choose(k) {
    turned = t;
    if (mode === "result") {
      if (k < trial.outcomes.length) inspect = k;
      return;
    }
    if (mode !== "choose" || k >= stock.length) return;
    if (picks.includes(k)) picks = picks.filter((j) => j !== k);
    else picks = [...picks.slice(-1), k];
    cue(353 + 45 * k, 483 + 38 * k, 55);
  }
  function commit() {
    if (mode === "win") {
      if (i === 3) reset();
      else begin(i + 1);
      return;
    }
    if (mode === "fail") {
      begin(i);
      return;
    }
    if (mode === "result") {
      stock.push(trial.outcomes[inspect][0]);
      round++;
      mode = "choose";
      picks = [];
      inspect = 0;
      trial = null;
      return;
    }
    if (picks.length !== 2) return;
    trial = preview();
    const o = order();
    if (trial.chance >= o.min && (!paired || trial.other >= o.second[2])) {
      mode = "win";
      score += o.limit - round + 1;
      cue(533, 898);
      inspect = trial.outcomes.findIndex(([id]) => env.fits(id, o));
    } else {
      mode = round >= o.limit ? "fail" : "result";
      cue(346, mode === "fail" ? 116 : 509);
    }
  }
  const X = () => (small ? 0 : 585),
    Y = () => (small ? 332 : 0);
  function action(type, key) {
    if (type === "key") {
      if (/^Digit[1-9]$/.test(key)) choose(+key.slice(-1) - 1);
      if (key === "Space" || key === "Enter") commit();
      if (key === "KeyB") switchBook();
      if (key === "KeyL") zh = !zh;
      if (key === "KeyZ" && mode === "choose") picks = [];
      return;
    }
    if (type !== "down") return;
    const badge = small ? 420 : 585;
    if (input.y <= 66 && input.x >= badge - 196 && input.x < badge - 74) {
      switchBook();
      return;
    }
    if (
      input.x < (small ? 420 : 585) &&
      input.x > (small ? 346 : 511) &&
      input.y <= 65
    ) {
      zh = !zh;
      return;
    }
    let x = input.x - X(),
      y = input.y - Y();
    if (small) y *= 618 / 494;
    if (x < 0 || x > 420 || y < 0) return;
    if (y >= 534) {
      commit();
      return;
    }
    if (y >= 199 && y < 432 && x >= 13 && x < 406)
      choose(Math.floor((x - 13) / 131) + 3 * Math.floor((y - 199) / 78));
  }
  function label(s, x, y, n = 17, col = ivory, align = "left", bold = 680) {
    text(s, x, y, bold + " " + n + "px system-ui", col, align);
  }
  function line(arr, color, w = 1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    for (let j = 0; j < arr.length; j += 2) c.lineTo(arr[j], arr[j + 1]);
    c.stroke();
  }
  const specimens = backdropKit("moonhouse-cast");
  const beat = poseKit([
    { id: 0, ticks: 91 },
    { id: 1, ticks: 13 },
    { id: 0, ticks: 44 },
    { id: 1, ticks: 17 },
  ]);
  const reveal = poseKit(
    [
      { id: 1, ticks: 11 },
      { id: 0, ticks: 19 },
    ],
    { loop: false },
  );
  const settle = tweenKit([
    [0, 5, -0.045],
    [0.19, -10, 0.03],
    [0.55, 0, 0],
  ]);
  function wing(id, x, y, r, big) {
    const age = t - turned,
      live = big && !motion;
    const lifted =
      live &&
      (age < reveal.duration
        ? reveal.sample(age)
        : beat.sample(age - reveal.duration)
      ).frame.id === 1;
    const [dy, turn] = live ? settle.sample(age) : [0, 0];
    const { box, pivot, marks } = specimenPose(id, lifted);
    const scale = r * (big ? 0.5 : 0.448);
    c.save();
    c.imageSmoothingQuality = "high";
    const pin = specimens.part(c, box, [x, y + dy], 512 * scale, {
      pivot,
      angle: turn,
    });
    for (const [u, v, size] of marks) {
      const [a, b] = pin(u, v),
        s = size * scale;
      if (!big) {
        const rr = size > 20 ? 3.9 : 1.55;
        dot(a, b, rr, "#0e1835");
        dot(a, b, 0.74 * rr, "#fff7cb");
        if (size > 20) dot(a, b, 0.32 * rr, "#3b1a28");
        continue;
      }
      c.save();
      c.translate(a, b);
      c.scale((a < x ? -1 : 1) * s, s);
      c.rotate(v < 0.43 ? -0.4 : 0.3);
      function patch(r, paint) {
        c.beginPath();
        for (let k = 0; k <= 48; k++) {
          const theta = (k * Math.PI) / 24,
            m =
              r *
              (1 + 0.052 * Math.sin(5 * theta) + 0.029 * Math.cos(17 * theta));
          c.lineTo(m * Math.cos(theta) * 1.06, m * Math.sin(theta) * 0.83);
        }
        c.closePath();
        c.fillStyle = paint;
        c.fill();
      }
      patch(1, "#171630e6");
      patch(0.78, "#f5b645");
      patch(0.67, "#ffeeb5");
      patch(0.49, "#151430");
      const iris = ["#59d2fa", "#bc8bdb", "#ff8a46"][+id[0]];
      for (let n = 0; n < 17; n++) {
        const q = (n + 1) * 0.34,
          cs = Math.cos(q),
          sn = Math.sin(q);
        line([0.25 * cs, 0.24 * sn, 0.43 * cs, 0.34 * sn], iris, 0.047);
        line(
          [0.93 * cs, 0.74 * sn, (1.17 + 0.1 * sn) * cs, 0.97 * sn],
          "#311832a8",
          0.06,
        );
      }
      dot(-0.12, -0.09, 0.116, ivory);
      c.restore();
    }
    c.restore();
  }
  function draw() {
    const w = small ? 420 : 585,
      h = small ? 332 : 618,
      o = order(),
      candidate = preview();
    const id = trial ? trial.outcomes[inspect][0] : stock[picks.at(-1) ?? 0];
    rect(0, 0, w, h, ink);
    plate.paint(c, 0, 0, w, h);
    const center = small ? 162 : 297;
    for (let j = 0; j < 3; j++) {
      const radius = (small ? 144 : 230) + j * 6;
      c.beginPath();
      c.arc(w / 2, center, radius, 0, Math.PI * 2);
      c.lineWidth = j === 0 ? 2 : 1;
      c.strokeStyle = j === 0 ? "#ecc47880" : "#f9cf863d";
      c.stroke();
    }
    for (let j = 0; j < 60; j++) {
      const theta = (j * Math.PI) / 30;
      const r = small ? 144 : 230;
      const m = j % 5 ? 3 : 11;
      line(
        [
          w / 2 + r * Math.cos(theta),
          center + r * Math.sin(theta),
          w / 2 + (r - m) * Math.cos(theta),
          center + (r - m) * Math.sin(theta),
        ],
        "#ffd890ab",
        1,
      );
    }
    for (let j = 0; j < 50; j++) {
      let x = (19 + j * 167) % w,
        y = h * (0.19 + 0.68 * ((t * 0.04 + j * 0.731) % 1));
      if (!motion) dot(x, y, 1.7, "#fee3a880");
    }
    const glow = c.createRadialGradient(w / 2, center, 0, w / 2, center, 170);
    glow.addColorStop(0, "#ffc3565c");
    glow.addColorStop(1, "#ffc35600");
    dot(w / 2, center, 170, glow);
    wing(
      id,
      w / 2,
      center + (motion ? 0 : 4 * Math.sin(t * 2)),
      small ? 1.06 : 1.62,
      true,
    );
    rect(17, 17, small ? 186 : 236, 44, night, 10);
    label(T("月翅标本室", "Moonwing Atelier"), 31, 39, small ? 18 : 21, gold);
    rect(w - 197, 17, 121, 44, paired ? "#8b452d" : night, 10);
    label(
      paired ? T("双委托 ✓", "Dual ✓") : T("双委托", "Dual orders"),
      w - 136,
      39,
      15,
      ivory,
      "center",
    );
    rect(w - 65, 17, 49, 44, night, 10);
    label(zh ? "EN" : "中", w - 41, 39, 15, ivory, "center");
    rect(w / 2 - 141, h - 57, 282, 38, night, 9);
    label(
      (trial ? T("样本  ", "Sample  ") : T("观察  ", "View  ")) + env.code(id),
      w / 2,
      h - 38,
      18,
      ivory,
      "center",
    );
    c.save();
    c.translate(X(), Y());
    if (small) c.scale(1, 494 / 618);
    rect(0, 0, 420, 618, night);
    label(T("委托 ", "Order ") + (i + 1) + "/4", 20, 30, 16, gold);
    label(
      T(
        "第 " + round + " / " + o.limit + " 轮",
        "Round " + round + " / " + o.limit,
      ),
      400,
      30,
      17,
      gold,
      "right",
    );
    const desc =
      [T("蓝", "Blue"), T("紫", "Violet"), T("红", "Red")][o.color] +
      T("翅 · ", " · ") +
      (o.spot ? T("有斑", "Spots") : T("无斑", "Plain"));
    label(desc, 20, 76, 26);
    label("≥ " + o.min * 6.25 + "%", 396, 76, 25, green, "right");
    if (paired) {
      const [a, b, n] = o.second,
        other = (trial ?? candidate)?.other;
      const target =
        [T("蓝", "Blue"), T("紫", "Violet"), T("红", "Red")][a] +
        (b ? T(" · 有斑", " · Spots") : T(" · 无斑", " · Plain"));
      label("+ " + target + " ≥ " + n * 6.25 + "%", 20, 117, 18);
      label(
        other === undefined ? "—" : other * 6.25 + "%",
        396,
        117,
        19,
        other >= n ? green : rose,
        "right",
      );
    } else
      label(
        T(
          "RR 红   RB 紫   BB 蓝   /   ss 无斑，S 有斑",
          "RR red · RB violet · BB blue · ss plain · S spots",
        ),
        20,
        116,
        15,
        ivory,
      );
    label(
      mode === "choose"
        ? T("选择两枚亲本，查看达标概率", "Choose two parents to see the odds")
        : mode === "result"
          ? T(
              "选一种可能的后代，加入下一轮",
              "Keep a possible offspring for the next round",
            )
          : mode === "win"
            ? T("委托达成   ✦  ", "Order filled   ✦  ") + score
            : T(
                "轮次用尽，试试保留另一种后代",
                "No turns left. Keep a different offspring.",
              ),
      20,
      165,
      17,
      gold,
    );
    const slots = trial ? trial.outcomes : stock.map((g) => [g, 0]);
    slots.forEach(([g, count], j) => {
      let x = 16 + (j % 3) * 131,
        y = 199 + Math.floor(j / 3) * 78;
      let on = trial ? j === inspect : picks.includes(j);
      rect(x, y, 123, 71, on ? ivory : "#1a4650", 8);
      wing(g, x + 36, y + 34, 0.232, false);
      label(env.code(g), x + 68, y + 22, 14, on ? ink : ivory);
      label(
        count
          ? count + "/16"
          : on
            ? "✓ " + (picks.indexOf(j) + 1)
            : "#" + (j + 1),
        x + 68,
        y + 46,
        15,
        on ? ink : gold,
      );
    });
    const pct = trial?.chance ?? candidate?.chance;
    label(
      paired ? T("第一项目标", "First target") : T("目标出现率", "Match odds"),
      20,
      459,
      19,
    );
    label(
      pct == null ? "—" : pct * 6.25 + "%",
      400,
      459,
      23,
      pct >= o.min ? green : rose,
      "right",
    );
    rect(20, 484, 380, 6, ink, 3);
    if (pct) rect(20, 484, (380 * pct) / 16, 6, pct >= o.min ? green : rose, 3);
    label(
      paired
        ? T(
            "同一对必须同时满足两项概率。",
            "Both quotas must hold for one pair.",
          )
        : T(
            "每个位点从两枚亲本各取一份。",
            "Each parent contributes one symbol per pair.",
          ),
      20,
      513,
      15,
      "#bad7cb",
    );
    rect(
      18,
      540,
      384,
      61,
      mode === "choose" && !candidate ? "#40616a" : gold,
      12,
    );
    label(
      mode === "choose"
        ? T("推演后代", "Predict offspring")
        : mode === "result"
          ? T("保留所选样本", "Keep this sample")
          : mode === "win"
            ? i === 3
              ? T("全部完成 · 再来", "All done · Replay")
              : T("下一份委托", "Next order")
            : T("重试委托", "Retry order"),
      210,
      570,
      20,
      mode === "choose" && !candidate ? ivory : ink,
      "center",
    );
    c.restore();
  }
  return {
    width: 1005,
    height: 618,
    lang: zh ? "zh-CN" : "en",
    title: T("月翅标本室", "Moonwing Atelier"),
    background: night,
    hint: T("点选两枚亲本推演后代", "Choose two parents to forecast offspring"),
    ready: Promise.all([plate.ready, specimens.ready]),
    draw,
    tick(dt) {
      t += dt;
    },
    action,
    reset,
    status: () =>
      [
        mode,
        i + 1,
        round,
        picks.join("") || "-",
        trial?.chance ?? preview()?.chance ?? "-",
        paired ? "dual" : "single",
        trial?.other ?? preview()?.other ?? "-",
      ].join(" "),
    layout(w, h) {
      small = w / h < 1.16;
      return small ? { width: 420, height: 826 } : { width: 1005, height: 618 };
    },
  };
}
