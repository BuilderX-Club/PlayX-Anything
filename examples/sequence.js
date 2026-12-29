// Sail Order. Tariffs count observable hull relocations, not machine instructions.
const directions = [
  {
    id: "sun",
    title: "Amber tide",
    note: "Painted skies, striped sails and brass numerals.",
  },
  {
    id: "night",
    title: "Midnight port",
    note: "Moonlit sea and terracotta pennants.",
  },
];
function sailTrace(input, method) {
  const values = input.slice(),
    events = [];
  let comparisons = 0,
    moves = 0;
  function less(i, j) {
    const ok = values[i] < values[j];
    events.push({ i, j, kind: "test", ok });
    comparisons++;
    return ok;
  }
  function swap(i, j) {
    if (i === j) return;
    events.push({ i, j, kind: "swap" });
    [values[i], values[j]] = [values[j], values[i]];
    moves += 2;
  }
  if (method === 3) {
    for (let i = 1; i < values.length; i++) {
      let lo = 0,
        hi = i;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (less(i, mid)) hi = mid;
        else lo = mid + 1;
      }
      for (let j = i; j > lo; j--) swap(j, j - 1);
    }
  } else if (method === 1) {
    for (let i = 0; i < values.length - 1; i++) {
      let low = i;
      for (let j = i + 1; j < values.length; j++) if (less(j, low)) low = j;
      swap(i, low);
    }
  } else if (method === 0 || method === 2) {
    let gap = method === 0 ? 1 : Math.floor(input.length / 2);
    for (; gap; gap = Math.floor(gap / 2)) {
      for (let k = gap; k < values.length; k++) {
        for (let j = k; j >= gap && less(j, j - gap); j -= gap)
          swap(j, j - gap);
      }
    }
  } else throw Error("Unknown sorting method");
  return { values, events, comparisons, moves };
}
const sailRoutes = [
  [[1, 2, 3, 5, 4, 6], 2, 1, "初潮", "First tide"],
  [[7, 6, 5, 4, 3, 2, 1], 1, 4, "逆向船队", "Backwards"],
  [[5, 6, 7, 8, 1, 2, 3, 4], 4, 1, "两队汇合", "Two fleets"],
  [[8, 2, 3, 4, 5, 6, 7, 1], 1, 5, "交换船首尾", "End to end"],
  [[3, 4, 5, 6, 7, 8, 9, 1, 2], 3, 1, "夜渡", "Night ferry"],
];
function tidePlan(route) {
  const [list, scan, move] = route;
  const results = [0, 1, 2].map((m) => sailTrace(list, m));
  const prices = results.map((v) => scan * v.comparisons + move * v.moves);
  const limit = Math.min(...prices);
  return { list, scan, move, results, prices, limit };
}
function sequencePoses() {
  const breeze = poseKit([
    { id: 0, ticks: 67 },
    { id: 1, ticks: 39 },
  ]);
  const crossing = poseKit(
    [
      { id: 1, ticks: 3 },
      { id: 2, ticks: 10 },
      { id: 1, ticks: 3 },
    ],
    { loop: false },
  );
  return (id, activity, seconds) => {
    const row = (id - 1) % 3;
    const pose =
      activity === "swap"
        ? crossing.sample(seconds).frame.id
        : activity === "compare"
          ? 1
          : breeze.sample(seconds).frame.id;
    return {
      box: [418 * pose, 418 * row, 418, 418],
      pivot: [0.5, [384, 386, 387][row] / 418],
      pose,
    };
  };
}
function createGame({ ctx: c, input, look, motion, cue = () => {} }) {
  const plate = backdropKit("sequence"),
    sailArt = backdropKit("sequence-cast"),
    sailPose = sequencePoses();
  let cn =
    typeof location === "undefined" ||
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (cn ? a : b);
  const W = 1080,
    H = 676;
  let binary = false;
  function sonar() {
    if (mode === "run" || mode === "help") return;
    binary = !binary;
    plan = tidePlan(route);
    if (binary) {
      const a = sailTrace(plan.list, 3);
      plan.results[0] = a;
      plan.prices[0] = a.moves * plan.move + a.comparisons * plan.scan;
    }
    mode = "pick";
    method = -1;
    restore();
  }
  let w = W,
    h = H,
    small = false,
    level,
    plan,
    sails,
    method,
    mode,
    moveCount,
    tests,
    clock,
    elapsed,
    speed,
    pause,
    idx,
    extra = 0,
    route;
  const dark = "#102932",
    sea = "#19414b",
    cream = "#fff5d2",
    sun = "#ffcc64",
    mint = "#78e7bd",
    red = "#ff8461";
  function resetStage() {
    route = level === sailRoutes.length ? route : sailRoutes[level];
    binary = false;
    plan = tidePlan(route);
    mode = "pick";
    method = -1;
    clock = 0;
    restore();
  }
  function restore() {
    sails = plan.list.slice();
    tests = moveCount = idx = elapsed = 0;
    pause = false;
  }
  function reset() {
    level = 0;
    speed = 1;
    extra = 0;
    resetStage();
  }
  reset();
  function layout(x, y) {
    small = x / y < 1.18;
    w = small ? 420 : W;
    h = small ? 796 : H;
    return { width: w, height: h };
  }
  const actionY = () => h - (small ? 78 : 80);
  const cardY = () => (small ? 454 : 424);
  const score = () => tests * plan.scan + moveCount * plan.move;
  const current = () =>
    mode === "run" ? plan.results[method].events[idx] : null;
  function challenge() {
    extra++;
    let seed = (0x36e05 + extra * 191163) >>> 0;
    function rand(n) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor((seed * n) / 4294967296);
    }
    const list = Array.from({ length: 6 + rand(4) }, (_, i) => i + 1);
    for (let i = list.length - 1; i > 0; i--) {
      let j = rand(i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
    route = [
      list,
      1 + rand(5),
      1 + rand(4),
      "自由航线 " + extra,
      "Open sea " + extra,
    ];
    level = sailRoutes.length;
    resetStage();
  }
  function choose(n) {
    if (mode === "run") return;
    method = n;
    restore();
    mode = "run";
    cue(280, 380, 42);
  }
  function advance() {
    const ev = current();
    if (!ev) return;
    const { kind, i, j } = ev;
    if (kind === "swap") {
      [sails[i], sails[j]] = [sails[j], sails[i]];
      moveCount += 2;
      cue(200, 124, 51);
    } else tests++;
    idx++;
    if (idx === plan.results[method].events.length) {
      mode =
        score() > plan.limit
          ? "over"
          : level >= sailRoutes.length - 1
            ? "done"
            : "pass";
      pause = false;
      cue(mode === "over" ? 176 : 538, mode === "over" ? 77 : 864, 152);
    }
  }
  const duration = () => (current()?.kind === "swap" ? 0.255 : 0.119);
  function tick(dt) {
    if (!pause) clock += dt;
    if (mode !== "run" || pause) return;
    elapsed += dt * speed;
    while (current() && elapsed >= duration()) {
      elapsed -= duration();
      advance();
    }
  }
  function main() {
    if (mode === "run") {
      pause = !pause;
      return;
    }
    if (mode === "pass") {
      level++;
      resetStage();
      return;
    }
    if (mode === "done") {
      challenge();
      return;
    }
    if (mode === "over") {
      resetStage();
      return;
    }
    mode = "help";
  }
  function action(type, k) {
    if (
      (type === "key" && k === "KeyB") ||
      (type === "down" &&
        input.x > w - 180 &&
        input.y >= (small ? 401 : 56) &&
        input.y < (small ? 448 : 104))
    ) {
      sonar();
      return;
    }
    if (type === "key" && k === "KeyL") {
      cn = !cn;
      return;
    }
    if (type === "down" && input.y < 65 && input.x > w - 84) {
      cn = !cn;
      return;
    }
    if (mode === "help") {
      if (type === "down" || type === "key") mode = "pick";
      return;
    }
    if (type === "key") {
      if (/^Digit[123]$/.test(k)) choose(+k.slice(-1) - 1);
      if (k === "Space" || k === "Enter") main();
      if (k === "KeyF") speed = speed === 1 ? 3 : 1;
      if (k === "ArrowRight" && mode === "run") {
        elapsed = 0;
        pause = true;
        advance();
      }
      if (k === "Escape") resetStage();
      return;
    }
    if (type !== "down") return;
    const { x, y } = input;
    if (y >= actionY()) {
      if (x < w * 0.248) {
        resetStage();
        return;
      }
      if (x > w * 0.758) {
        if (mode === "run" && pause) {
          elapsed = 0;
          advance();
        } else speed = speed === 1 ? 3 : 1;
        return;
      }
      main();
      return;
    }
    if (y >= cardY() && y < actionY() - 8) {
      const n = small
        ? Math.floor((y - cardY()) / 82)
        : Math.floor(x / (w / 3));
      if (n >= 0 && n < 3) choose(n);
    }
  }
  const text = (
    s,
    x,
    y,
    size,
    col = cream,
    weight = 700,
    align = "left",
    max = w,
  ) => {
    c.fillStyle = col;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = weight + " " + size + "px system-ui,sans-serif";
    c.fillText(s, x, y, max);
  };
  function box(x, y, b, d, col, r = 0) {
    c.beginPath();
    c.roundRect(x, y, b, d, r);
    c.fillStyle = col;
    c.fill();
  }
  function oval(x, y, a, b, col) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
    c.fill();
  }
  function poly(col, ...p) {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.fillStyle = col;
    c.fill();
  }
  function line(col, size, ...p) {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.lineWidth = size;
    c.strokeStyle = col;
    c.stroke();
  }
  function grad(y, v, ...stops) {
    const g = c.createLinearGradient(0, y, 0, v);
    stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
    return g;
  }
  const tau = Math.PI * 2;
  const rand = (n) => {
    const u = Math.sin(n * 12.9898 + 8) * 41358.545;
    return u - Math.floor(u);
  };
  function coast(t) {
    plate.paint(c, 0, 0, w, 344, 0.55, 0.63);
    const dusk = look === "night" || level === 4;
    if (dusk)
      box(0, 0, w, 344, grad(0, 344, "#1022588c", "#48154270", "#07395770"));
    for (let j = 0; j < 6; j++) {
      const x = (w * 0.3 + 21 * j + t * 9) % w,
        y = 113 + 14 * Math.cos(j * 5),
        dy = Math.cos(t * 4 + j) * 4;
      line("#423449", 1.4, x - 6, y + dy, x, y, x + 6, y + dy);
    }
    for (let j = 0; j < 76; j++) {
      const x = rand(j) * w + 3 * Math.sin(t * 2 + j),
        y = 222 + rand(j + 47) * 118;
      box(x, y, 5 + 19 * rand(j + 6), 0.8 + rand(j + 2), "#fff1d061", 1);
    }
  }
  function boat(x, y, id, sc, active, t, turn) {
    c.save();
    c.translate(x, y);
    c.scale(sc, sc);
    oval(0, 6, 45, 7, "#12183196");
    for (let k = 0; k < 6; k++) {
      let v = 3 + 3 * k;
      box(
        -32 + rand(k + id) * 19 + Math.sin(t * 4 + k) * 5,
        v,
        42 * rand(k + 7) + 10,
        1.7,
        k % 2 ? "#ffd89d88" : "#fc8a6070",
      );
    }
    c.rotate(0.045 * Math.sin(t * 2 + id) + turn * 0.14);
    const activity = active
      ? current()?.kind === "swap"
        ? "swap"
        : "compare"
      : "idle";
    const { box: source, pivot } = sailPose(
      id,
      activity,
      active ? elapsed : motion ? 0 : t + id * 0.35,
    );
    sailArt.part(c, source, [0, 0], 116 + id * 2, { pivot });
    for (let j = 0; j < 11; j++) {
      const a = j * 7 - 36;
      oval(
        a,
        2 + Math.sin(t * 6 + j) * 1.5,
        4 + Math.abs(turn) * 3,
        1.4,
        "#faede4ba",
      );
    }
    c.restore();
    const size = small ? 28 : 37;
    oval(x, y - 31, size * 0.56, size * 0.56, dark);
    oval(x, y - 31, size * 0.5, size * 0.5, active ? sun : cream);
    text(id, x, y - 32, size * 0.71, dark, 850, "center");
  }
  function draw() {
    const t = motion ? 0 : clock;
    const finished = ["pass", "over", "done"].includes(mode);
    const ev = current(),
      f = ev ? elapsed / duration() : 0,
      g = f * f * (3 - 2 * f);
    c.lineJoin = "round";
    c.lineCap = "round";
    box(0, 0, w, h, dark);
    coast(t);
    box(0, 0, w, 120, grad(0, 120, "#081f32d1", "#081f3295", "#081f3200"));
    const pad = small ? 14 : 28;
    text(T("潮汐编队", "Sail Order"), pad, 34, small ? 24 : 31);
    text(
      (level < 5 ? "0" + (level + 1) + " / 05" : "∞") +
        "   " +
        route[cn ? 3 : 4],
      small ? 153 : 246,
      35,
      small ? 15 : 19,
      sun,
      800,
      "left",
      small ? 167 : w,
    );
    box(w - 72, 14, 57, 38, dark, 12);
    text(T("EN", "中文"), w - 44, 33, 15, cream, 800, "center");
    const legend = T(
      "按编号从小到大排列，选最省燃料的航法",
      "Arrange low to high. Use the least fuel.",
    );
    text(legend, pad, 79, small ? 15 : 20, cream, 700, "left", w - 2 * pad);
    if (mode !== "run") {
      const rowY = small ? 401 : 56;
      box(w - 177, rowY, 162, 45, binary ? sun : dark, 12);
      text(
        binary
          ? T("B · 切回逐对", "B · Use linear")
          : T("B · 换二分插入", "B · Use binary"),
        w - 96,
        rowY + 22,
        16,
        binary ? dark : cream,
        750,
        "center",
        148,
      );
    }
    const dx = (w - 2 * pad) / sails.length;
    const hulls = sails.map((id, k) => {
      const selected = ev && (k === ev.i || k === ev.j);
      const end = selected && ev.kind === "swap" ? ev.i + ev.j - k : k;
      return {
        x: pad + (k + 0.5 + (end - k) * g) * dx,
        y:
          306 +
          Math.sin(t * 2 + id) * 1.6 +
          (selected
            ? end === k
              ? -10
              : Math.sin(f * Math.PI) * (k === ev.i ? -83 : 23)
            : 0),
        id,
        selected,
      };
    });
    if (ev) {
      const [a, b] = [hulls[ev.i], hulls[ev.j]];
      line(sun, 3, a.x, 318, a.x, 325, b.x, 325, b.x, 318);
    }
    for (const p of hulls.sort((a, b) => a.y - b.y))
      boat(
        p.x,
        p.y,
        p.id,
        Math.min(dx / 101, 1.19),
        p.selected,
        t,
        p.selected && ev.kind === "swap" && !motion
          ? Math.sin(f * Math.PI) * (p.id === sails[ev.i] ? 1 : -1)
          : 0,
      );
    const rate =
      T("比较 ×", "Compare ×") +
      plan.scan +
      "   " +
      T("搬移 ×", "Move ×") +
      plan.move;
    const detail =
      T("比较 ", "Checks ") +
      tests +
      T(" 次  ·  搬移 ", "  ·  Moves ") +
      moveCount;
    box(0, 342, w, h - 342, dark);
    box(0, 342, w, 3, "#35565a");
    text(rate, pad, 370, small ? 16 : 18, mint, 750, "left", small ? 194 : 350);
    text(
      T("燃料 ", "Fuel ") + score() + " / " + plan.limit,
      w - pad,
      370,
      small ? 18 : 22,
      score() > plan.limit ? red : sun,
      850,
      "right",
      small ? 184 : 295,
    );
    if (!small) text(detail, w * 0.51, 370, 18, cream, 700, "center");
    box(pad, 391, w - pad * 2, 6, "#3d6063", 3);
    box(
      pad,
      391,
      (w - pad * 2) * Math.min(1, score() / plan.limit),
      6,
      score() > plan.limit ? red : mint,
      3,
    );
    if (small) text(detail, pad, 421, 15, cream);
    if (ev) {
      const a = sails[ev.i],
        b = sails[ev.j];
      const watch =
        ev.kind === "test" ? a + (ev.ok ? " < " : " ≥ ") + b : a + " ⇄ " + b;
      box(w / 2 - 71, 116, 142, 45, dark, 18);
      text(watch, w / 2, 139, 23, sun, 850, "center");
    }
    if (finished) {
      box(w * 0.5 - 151, 110, 302, 57, dark, 15);
      text(
        mode === "over"
          ? T("超出预算 +", "Over budget +") + (score() - plan.limit)
          : mode === "done"
            ? T("全线通航", "All routes open")
            : T("准时出航", "Cleared to sail"),
        w / 2,
        138,
        23,
        mode === "over" ? red : mint,
        800,
        "center",
      );
    }
    const names = cn
      ? ["插入排序", "选择排序", "希尔排序"]
      : ["Insertion", "Selection", "Shell sort"];
    const captions = cn
      ? ["向左逐对交换", "从余下船中挑最小", "先跨格，再逐对插入"]
      : [
          "Swap left until ordered",
          "Pick the smallest left",
          "Insert across shrinking gaps",
        ];
    const brief = cn
      ? ["错位少时更省", "少搬船，但要逐对找", "先缩短长距离错位"]
      : [
          "Few adjacent mistakes",
          "Fewer moves, more checks",
          "Correct long-range disorder",
        ];
    if (binary) {
      names[0] = T("二分插入", "Binary insertion");
      captions[0] = T("折半查位，再逐对换", "Halve the search, swap left");
      brief[0] = T("只改变比较，搬移不变", "Checks change, moves stay");
    }
    for (let j = 0; j < 3; j++) {
      const selected = method === j,
        price = plan.prices[j],
        result = plan.results[j];
      let x = small ? pad : (w * j) / 3 + 14,
        y = cardY() + (small ? j * 82 : 0),
        cw = small ? w - 2 * pad : w / 3 - 28,
        ch = small ? 74 : 127;
      const bg = selected ? "#215766" : sea;
      box(x, y, cw, ch, selected ? sun : "#376069", 15);
      box(x + 2, y + 2, cw - 4, ch - 4, bg, 13);
      text(
        j + 1 + "   " + names[j],
        x + 17,
        y + (small ? 23 : 26),
        small ? 17 : 21,
        selected ? sun : cream,
      );
      if (finished) {
        text(
          result.comparisons +
            " × " +
            plan.scan +
            "  +  " +
            result.moves +
            " × " +
            plan.move,
          x + 17,
          y + (small ? 51 : 63),
          16,
          mint,
          650,
        );
        text(
          "= " + price,
          x + cw - 18,
          y + (small ? 38 : 42),
          small ? 21 : 24,
          price <= plan.limit ? mint : red,
          850,
          "right",
        );
        if (!small)
          text(
            price <= plan.limit
              ? T("预算内", "Within budget")
              : T("多耗 ", "Excess ") + (price - plan.limit),
            x + 17,
            y + 99,
            16,
            price <= plan.limit ? mint : red,
          );
      } else {
        text(
          captions[j],
          x + (small ? cw - 16 : 17),
          y + (small ? 23 : 65),
          small ? 14 : 17,
          cream,
          550,
          small ? "right" : "left",
          small ? 208 : cw - 34,
        );
        text(
          brief[j],
          x + 17,
          y + (small ? 51 : 99),
          small ? 14 : 16,
          mint,
          600,
          "left",
          cw - 34,
        );
      }
    }
    const barY = actionY(),
      label =
        mode === "run"
          ? pause
            ? T("继续", "Resume")
            : T("暂停", "Pause")
          : mode === "done"
            ? T("自由航线", "Open sea")
            : mode === "pass"
              ? T("下一关", "Next route")
              : mode === "over"
                ? T("重试", "Retry")
                : T("查看规则", "How to play");
    if (!small)
      text(
        finished
          ? T(
              "点任意航法，对照同一队船的完整账单",
              "Choose any method to replay the same fleet",
            )
          : T(
              "按 1 / 2 / 3 或点选航法 · 每次交换计两次搬移",
              "Select 1 / 2 / 3 or tap a method · A swap moves two hulls",
            ),
        w / 2,
        575,
        16,
        cream,
        600,
        "center",
      );
    const foot = (x, b, label, col, fg) => {
      box(x, barY, b, 56, col, 13);
      text(
        label,
        x + b / 2,
        barY + 28,
        small ? 16 : 18,
        fg,
        800,
        "center",
        b - 12,
      );
    };
    foot(pad, w * 0.23 - pad, T("复位", "Reset"), sea, cream);
    foot(w * 0.25, w * 0.5, label, sun, dark);
    foot(
      w * 0.77,
      w * 0.23 - pad,
      pause ? T("单步", "Step") : speed + "×",
      sea,
      cream,
    );
    if (mode === "help") {
      box(0, 0, w, h, "#041d2ddd");
      const x = w / 2 - Math.min(w / 2 - 12, 272);
      box(x, 124, w - 2 * x, 392, "#fff4cf", 22);
      text(
        T("灯塔值班手册", "Watchkeeper’s guide"),
        w / 2,
        177,
        23,
        dark,
        850,
        "center",
      );
      const copy = cn
        ? [
            "从左到右，船号必须递增。",
            "比较一次和搬一艘船，分别扣燃料。",
            "交换两艘船，计两次搬移。",
            "船队会模拟跑完全程，超支则不能出航。",
            "结算后点其他航法可比较同一船队。",
            "B 可改装首张牌，预算沿用原三种航法。",
            "点任意位置返回",
          ]
        : [
            "Sort left to right, lowest first.",
            "Checks and hull moves each cost fuel.",
            "A swap moves two hulls.",
            "Simulations run to the end, even over budget.",
            "Tap another method to compare the same fleet.",
            "B swaps method 1. The original budget stays.",
            "Tap anywhere to return.",
          ];
      copy.forEach((s, i) =>
        text(
          s,
          w / 2,
          222 + i * 40,
          16,
          i === 6 ? "#985117" : dark,
          700,
          "center",
          w - 2 * x - 36,
        ),
      );
    }
  }
  return {
    ready: Promise.all([plate.ready, sailArt.ready]),
    lang: T("zh-CN", "en"),
    title: T("潮汐编队", "Sail Order"),
    hint: T("点选航法", "Choose a method"),
    width: W,
    height: H,
    layout,
    draw,
    action,
    tick,
    reset,
    status: () =>
      [
        mode,
        level + 1,
        method + 1,
        tests,
        moveCount,
        score(),
        plan.limit,
        sails.join(""),
        pause ? "pause" : "live",
        cn ? "zh" : "en",
        ...(binary ? ["binary"] : []),
      ].join(" "),
  };
}
