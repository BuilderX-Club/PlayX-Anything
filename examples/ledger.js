// A toy macroeconomy in a fictional town. No real data or recommendations.
const directions = [
  { id: "wire", title: "电报蓝", note: "电文、报纸和海港远景。" },
  { id: "brick", title: "砖红票据", note: "棕红套印，浅米纸面。" },
];
function ledgerRules(season = 0) {
  const shocks = [
    [1, 0.5],
    [0.6, 0.3],
    [-0.2, 0.3],
    [-1.1, 0.35],
    [-1, 0.1],
    [-0.4, -0.2],
    [0.4, -0.1],
    [0.9, 0.15],
    [0.5, 0],
  ];
  const events =
    season === 0 ? shocks : shocks.slice(4).concat(shocks.slice(0, 4));
  const s = {
    phase: "vote",
    i: 0,
    rate: 3,
    gap: 0.6,
    prices: 4.6,
    unemployment: 4.8,
    loss: 0,
    limit: season ? 9.5 : 13.9,
    history: [],
    tone: 0,
    trust: 2,
  };
  function preview(rate, base = s, index = s.i) {
    const [demand, cost] = events[index];
    const signal = base === s ? s.tone * s.trust * 0.23 : 0;
    const gap = 0.62 * base.gap - 0.71 * (rate - 3) + demand - signal;
    const prices = 2 + 0.73 * (base.prices - 2) + 0.34 * gap + cost;
    const unemployment = 5.2 - 0.66 * gap;
    const loss = Math.abs(prices - 2) + 1.5 * Math.max(0, unemployment - 5.6);
    return { gap, prices, unemployment, loss };
  }
  function settle(rate) {
    const r = preview(s.rate);
    s.history.push({
      ...r,
      applied: s.rate,
      next: rate,
      tone: s.tone,
      trust: s.trust,
    });
    if (s.tone)
      s.trust = Math.max(
        0,
        Math.min(2, s.trust + (Math.sign(rate - s.rate) === s.tone ? 1 : -1)),
      );
    s.tone = 0;
    s.gap = r.gap;
    s.prices = r.prices;
    s.unemployment = r.unemployment;
    s.loss += r.loss;
    s.rate = rate;
    s.i++;
  }
  function vote(change) {
    if (s.phase !== "vote" || ![-1, 0, 1].includes(change)) return;
    const next = s.rate + change;
    if (next < 0 || next > 7) return;
    settle(next);
    if (s.i === 8) {
      settle(next);
      s.phase = s.loss <= s.limit ? "won" : "lost";
    }
  }
  function guide() {
    if (s.phase === "vote") s.tone = s.tone === 1 ? -1 : s.tone + 1;
  }
  return { s, vote, preview, events, guide };
}
// Full poses share one scale. Crops and the torso's lectern anchor are in
// source pixels. The outer speaking hand needs four extra pixels at the gutter.
const pressFrames = [
  { name: "read", box: [43, 24, 358, 386], root: [231, 406] },
  { name: "raise", box: [445, 24, 366, 386], root: [642, 406] },
  { name: "look", box: [864, 23, 356, 387], root: [1046, 406] },
  { name: "speak", box: [39, 428, 385, 399], root: [232, 823] },
  { name: "insist", box: [444, 428, 383, 399], root: [639, 823] },
  { name: "pause", box: [852, 428, 382, 399], root: [1049, 823] },
  { name: "concern", box: [41, 846, 362, 394], root: [237, 1237] },
  { name: "celebrate", box: [439, 843, 379, 397], root: [638, 1237] },
  { name: "bow", box: [880, 845, 345, 395], root: [1060, 1237] },
];
function councilPerformance(reduced) {
  const clips = {};
  function track(name, still, pairs, loop = false) {
    clips[name] = {
      still,
      strip: poseKit(
        pairs.map(([id, ticks]) => ({ id, ticks })),
        { loop },
      ),
    };
  }
  track(
    "desk",
    2,
    [
      [2, 97],
      [1, 15],
      [0, 62],
      [1, 12],
      [2, 50],
    ],
    true,
  );
  track("neutral", 2, [
    [1, 10],
    [2, 9],
    [3, 13],
    [5, 21],
    [2, 28],
  ]);
  track("ease", 3, [
    [1, 8],
    [2, 6],
    [3, 18],
    [5, 12],
    [3, 13],
    [2, 25],
  ]);
  track("tight", 4, [
    [2, 6],
    [3, 8],
    [4, 16],
    [3, 9],
    [2, 27],
  ]);
  track("hold", 5, [
    [1, 8],
    [2, 10],
    [5, 18],
    [2, 22],
  ]);
  track("cut", 0, [
    [3, 9],
    [5, 9],
    [0, 18],
    [1, 10],
    [2, 23],
  ]);
  track("raise", 4, [
    [1, 6],
    [2, 6],
    [3, 8],
    [4, 18],
    [3, 9],
    [2, 24],
  ]);
  track("concern", 6, [
    [2, 5],
    [6, 41],
    [0, 13],
    [6, 34],
  ]);
  track("won", 7, [
    [2, 6],
    [3, 8],
    [7, 46],
  ]);
  track("lost", 8, [
    [6, 12],
    [8, 50],
  ]);
  let name = "desk",
    elapsed = 0;
  function play(next) {
    name = next;
    elapsed = 0;
  }
  function tick(dt) {
    if (reduced) return;
    elapsed += dt;
    if (
      name !== "won" &&
      name !== "lost" &&
      name !== "concern" &&
      elapsed >= clips[name].strip.duration
    ) {
      elapsed -= clips[name].strip.duration;
      name = "desk";
    }
  }
  function current() {
    const clip = clips[name];
    const id = reduced ? clip.still : clip.strip.sample(elapsed).frame.id;
    return pressFrames[id];
  }
  return { play, tick, current };
}
function councilVotePose(s, delta, priorTrust) {
  if (s.phase !== "vote") return s.phase;
  if (s.trust < priorTrust || s.loss > s.limit * 0.88) return "concern";
  return ["cut", "hold", "raise"][delta + 1];
}
function createGame({
  ctx: c,
  path,
  text,
  dot,
  rect,
  input,
  cue,
  look,
  motion,
}) {
  const plate = backdropKit("ledger");
  const cast = backdropKit("ledger-cast");
  const spokesperson = councilPerformance(motion);
  let zh =
    globalThis.location?.hash === "#zh" ||
    (globalThis.location?.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const ink = look === "brick" ? "#582f36" : "#183944",
    paper = "#fff0cc",
    gold = "#ffc74d",
    rust = "#b7422e",
    green = "#126451",
    cream = "#fffaf0",
    dim = "#aac9be";
  let viewRates = false,
    W = 960,
    H = 600,
    phone = false,
    season = 0,
    g,
    s,
    t = 0,
    pop = 0;
  const positive = (n) => (n > 0 ? "+" : "") + n.toFixed(1);
  function start() {
    g = ledgerRules(season);
    s = g.s;
    pop = 0;
    t = 0;
    spokesperson.play("desk");
    viewRates = false;
  }
  start();
  function action(kind, key) {
    if (kind === "down") {
      if (input.y < 65 && input.x > W - 74) key = "KeyL";
      else if (
        input.x < (phone ? W : 341) &&
        input.y >= 76 &&
        input.y <= (phone ? 229 : 270)
      )
        key = "KeyG";
      else if (input.y > H - 121)
        key = "Digit" + Math.min(3, Math.floor((input.x / W) * 3) + 1);
      else return;
    } else if (kind !== "key") return;
    if (key === "KeyL") {
      zh = !zh;
      return;
    }
    if (key === "KeyG") {
      g.guide();
      if (s.phase === "vote")
        spokesperson.play(["ease", "neutral", "tight"][s.tone + 1]);
      cue(320, 510, 100);
      return;
    }
    const a = ["Digit1", "Digit2", "Digit3"].indexOf(key);
    if (a < 0) return;
    if (s.phase !== "vote") {
      if (a === 1) {
        viewRates = !viewRates;
        return;
      }
      if (a === 2) season = 1 - season;
      start();
      return;
    }
    const previous = s.i,
      priorTrust = s.trust;
    g.vote(a - 1);
    if (s.i !== previous) {
      cue(225 + a * 65, 465, 65);
      pop = motion ? 0 : 1;
      spokesperson.play(councilVotePose(s, a - 1, priorTrust));
    }
  }
  function tick(dt) {
    if (!motion) t += dt;
    pop = Math.max(0, pop - dt * 3.5);
    spokesperson.tick(dt);
  }
  function label(
    q,
    x,
    y,
    size = 17,
    col = ink,
    align = "left",
    font = "system-ui",
  ) {
    text(q, x, y, "bold " + size + "px " + font, col, align);
  }
  function stroke(col, w, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  function district(x, y, w, h) {
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, 10);
    c.clip();
    plate.paint(c, x, y, w, h, 0.5, 0.51);
    const ship = ((t * 14) % (w + 80)) - 40;
    c.save();
    c.translate(x + ship, y + h * 0.78);
    path("M-20 0L25 -2L17 5L-13 5Z", ink);
    rect(-9, -8, 12, 8, rust);
    rect(-6, -12, 3, 4, ink);
    for (let i = 0; i < 3; i++) rect(-8 + i * 4, -6, 2, 2, cream);
    stroke(cream, 1, -50, 6, 8, 5);
    c.restore();
    const { box, root } = spokesperson.current();
    const scale = (h - 8) / 388;
    const center = x + w - (phone ? 136 : 102);
    const ground = y + h + 3;
    // Keep the port cranes readable behind the figure without creating tangents at the hand.
    const mist = c.createRadialGradient(
      center,
      y + h * 0.49,
      0,
      center,
      y + h * 0.49,
      h * 0.78,
    );
    mist.addColorStop(0, "#fff0cda3");
    mist.addColorStop(1, "#fff0cd00");
    rect(x, y, w, h, mist);
    // The sternum stays behind the lectern across cuts. Never scale a face or
    // hand independently, and never dissolve between different mouth shapes.
    cast.part(c, box, [center, ground], box[2] * scale, {
      pivot: [(root[0] - box[0]) / box[2], (root[1] - box[1]) / box[3]],
    });
    c.save();
    c.translate(center, ground);
    c.scale(scale, scale);
    // Period broadcast microphone, in front of the page but clear of the face.
    c.save();
    c.translate(-10, 0);
    stroke(ink, 8, -127, -13, -145, -39, -195, -68, -204, -91);
    stroke("#e9c792", 2, -125, -13, -143, -41, -193, -70, -202, -93);
    c.save();
    c.translate(-207, -104);
    c.rotate(-0.38);
    rect(-18, -28, 36, 57, ink, 17);
    rect(-13, -23, 26, 45, "#eccfa4", 13);
    for (let j = 0; j < 6; j++) rect(-11, -16 + 6 * j, 22, 3, ink, 2);
    rect(-2, -22, 4, 42, "#e6cea2", 2);
    c.restore();
    c.restore();
    rect(-223, -25, 444, 34, ink, 6);
    rect(-218, -22, 434, 4, dim, 1);
    rect(-221, -15, 440, 21, "#883f2f", 4);
    rect(-220, -13, 439, 3, gold);
    for (let j = -1; j < 2; j++) dot(j * 14, -6, 2.1, "#ebce89");
    c.restore();
    c.restore();
  }
  function draw() {
    rect(0, 0, W, H, paper);
    const vote = s.phase === "vote",
      left = phone ? 16 : 29;
    rect(0, 0, W, 63, ink);
    label(T("海港议息会", "Harbor Council"), left, 31, phone ? 20 : 25, cream);
    label(
      (season ? "B" : "A") + " / " + Math.min(8, s.i + 1) + " · 8",
      W * 0.46,
      31,
      16,
      gold,
      "center",
    );
    label(T("虚构沙盘", "Fiction"), W - 84, 31, 15, dim, "right");
    rect(W - 66, 10, 50, 43, "#417076", 8);
    label(T("EN", "中"), W - 41, 31, 17, cream, "center");
    const y = phone ? 239 : 80,
      chartHeight = phone ? 151 : 187;
    district(left, 78, phone ? W - left * 2 : 310, phone ? 151 : 189);
    if (vote) {
      const gx = left + 7,
        gy = phone ? 85 : 90;
      const signalW = phone ? 174 : 145;
      rect(gx, gy, signalW, 52, ink, 7);
      label(
        T("口风 ", "Signal ") +
          [T("宽松", "Ease"), T("中性", "Neutral"), T("收紧", "Tight")][
            s.tone + 1
          ] +
          "   ↻",
        gx + signalW / 2,
        gy + 15,
        16,
        gold,
        "center",
      );
      label(
        T("公信力 ", "Trust ") + s.trust + "/2",
        gx + signalW / 2,
        gy + 37,
        14,
        cream,
        "center",
      );
    }
    const bx = phone ? left : 362,
      bw = phone ? W - left * 2 : W - 391;
    rect(bx, y, bw, chartHeight, cream, 9);
    label(
      T("物价涨幅", "Inflation") + " " + s.prices.toFixed(1) + "%",
      bx + 13,
      y + 22,
      17,
      rust,
    );
    label(
      T("失业率", "Jobless") + " " + s.unemployment.toFixed(1) + "%",
      bx + bw - 13,
      y + 22,
      17,
      green,
      "right",
    );
    const col = (bw - 47) / 9;
    const range = [
        0,
        8,
        ...s.history.flatMap((r) => [r.prices, r.unemployment]),
      ],
      min = Math.floor(Math.min(...range)),
      max = Math.ceil(Math.max(...range));
    const Y = (v) =>
      y + chartHeight - 28 - ((v - min) * (chartHeight - 77)) / (max - min);
    for (const v of [min, 2, 5, max]) {
      let y = Y(v);
      stroke(
        v === 2 ? "#d6a44f" : "#ddcfb3",
        v === 2 ? 2 : 1,
        bx + 27,
        y,
        bx + bw - 14,
        y,
      );
      label(v, bx + 8, y, 12);
    }
    const rows = [{ prices: 4.6, unemployment: 4.8 }, ...s.history];
    for (const [j, r] of rows.entries()) {
      let x = bx + 29 + j * col;
      for (const k of ["prices", "unemployment"]) {
        const color = k === "prices" ? rust : green,
          yv = Y(r[k]);
        if (j) {
          stroke(color, 2.8, x - col, Y(rows[j - 1][k]), x, yv);
        }
        if (k === "prices") dot(x, yv, 4 + pop * (j === s.i ? 2 : 0), color);
        else rect(x - 4, yv - 4, 8, 8, color);
      }
    }
    for (let j = 0; j <= 9; j++)
      label(j, bx + 29 + j * col, y + chartHeight - 12, 12, ink, "center");
    let start = phone ? 403 : 282;
    const spent = s.loss.toFixed(2) + " / " + s.limit.toFixed(1);
    label(
      T("累计偏离 ", "Loss ") + spent,
      left,
      start + 8,
      17,
      s.loss > s.limit ? rust : ink,
    );
    label(
      T("本期利率 ", "Rate ") + s.rate + "%",
      W - left,
      start + 8,
      17,
      ink,
      "right",
    );
    rect(left, start + 30, W - left * 2, 10, "#e6d1ac", 5);
    rect(
      left,
      start + 30,
      Math.min(1, s.loss / s.limit) * (W - left * 2),
      10,
      s.loss > s.limit ? rust : green,
      5,
    );
    let next;
    if (vote) {
      next = g.preview(s.rate);
      const row = g.events[s.i + 1];
      label(
        T("口风后本期 · 物价 ", "After signal · inflation ") +
          next.prices.toFixed(1) +
          "%  " +
          T("失业 ", "jobless ") +
          next.unemployment.toFixed(1) +
          "%",
        W / 2,
        start + 65,
        phone ? 16 : 18,
        ink,
        "center",
      );
      label(
        T("下期冲击   需求 ", "Next · demand ") +
          positive(row[0]) +
          "   " +
          T("成本 ", "cost ") +
          positive(row[1]),
        W / 2,
        start + 94,
        16,
        rust,
        "center",
      );
    } else {
      label(
        s.phase === "won"
          ? T("海港恢复平稳！", "Harbor stabilized")
          : T("偏离超出上限", "Over the loss limit"),
        W / 2,
        start + 65,
        22,
        s.phase === "won" ? green : rust,
        "center",
      );
      label(
        viewRates
          ? T("生效利率 ", "Rates ") +
              s.history.map((r) => r.applied).join(" → ")
          : T("第九期已结算最后一次投票", "Period 9 settled the final vote."),
        W / 2,
        start + 94,
        16,
        ink,
        "center",
      );
    }
    const tip = T(
      "物价偏离 2% 每点扣 1，失业超 5.6% 每点另扣 1.5。",
      "Loss = |inflation − 2| + 1.5 × jobless above 5.6",
    );
    label(tip, W / 2, start + 126, phone ? 15 : 16, ink, "center");
    label(
      T(
        "点口风影响本期。与投票不符会失信，利率下期生效。",
        "Tap signal for now. Mismatch costs trust. Rates lag.",
      ),
      W / 2,
      start + 152,
      phone ? 15 : 16,
      ink,
      "center",
    );
    if (phone) {
      label(
        T(
          "调高利率压低需求，也会抬高失业。",
          "Higher rates curb demand and raise joblessness.",
        ),
        W / 2,
        start + 184,
        15,
        ink,
        "center",
      );
      label(
        T(
          "第八次投票后自动结算第九期。",
          "Vote 8 triggers an automatic ninth period.",
        ),
        W / 2,
        start + 207,
        14,
        ink,
        "center",
      );
    }
    for (let j = 0; j < 3; j++) {
      let x = (W * j) / 3 + 9,
        w = W / 3 - 18,
        y = H - 116;
      let r = s.rate + j - 1,
        valid = r >= 0 && r <= 7;
      const color = !valid && vote ? "#968d79" : j === 1 ? green : ink;
      rect(x, y, w, 97, color, 10);
      if (vote) {
        label(
          [T("降息", "Cut"), T("维持", "Hold"), T("加息", "Raise")][j] +
            (valid ? " " + r + "%" : ""),
          x + w / 2,
          y + 27,
          20,
          cream,
          "center",
        );
        if (valid) {
          let p = g.preview(r, next, s.i + 1);
          label(
            p.prices.toFixed(1) + " / " + p.unemployment.toFixed(1),
            x + w / 2,
            y + 55,
            17,
            gold,
            "center",
          );
          label(
            T("下期扣 ", "Loss ") + p.loss.toFixed(2),
            x + w / 2,
            y + 79,
            13,
            cream,
            "center",
          );
        } else label("—", x + w / 2, y + 58, 18, paper, "center");
      } else
        label(
          j === 2
            ? T("换一季", "Next season")
            : j === 1
              ? T("利率回放", "Rate log")
              : T("再试一次", "Retry"),
          x + w / 2,
          y + 49,
          18,
          cream,
          "center",
        );
    }
  }
  return {
    width: W,
    height: H,
    ready: Promise.all([plate.ready, cast.ready]),
    title: T("海港议息会", "Harbor Council"),
    hint: T("选择利率", "Set a rate"),
    lang: zh ? "zh-CN" : "en",
    reset: () => {
      season = 0;
      start();
    },
    action,
    draw,
    tick,
    layout(w, h) {
      phone = w / h < 1.2;
      W = phone ? 480 : 960;
      H = phone ? 760 : 600;
      return { width: W, height: H };
    },
    status: () =>
      [
        s.phase,
        s.i,
        s.rate,
        s.loss.toFixed(2),
        season,
        zh ? "zh" : "en",
        "trust",
        s.trust,
        s.tone,
      ].join(" "),
  };
}
