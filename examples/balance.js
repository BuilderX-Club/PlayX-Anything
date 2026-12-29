// Pocket Circus: a layered toy under gravity in imaginary units.
const directions = [
  { id: "cherry", title: "樱桃木剧场", note: "纸帘、软木和金色的三角旗。" },
  { id: "berry", title: "蓝莓幕布", note: "莓紫色剧场。" },
];
function stackRules(j = 0) {
  const scenes = [
    {
      offset: [0, 0.08, -0.1],
      top: [2.5, 0.25],
      weights: [1, 2, 1, 1, 1, 2, 2, 1, 1],
      goal: 5,
    },
    {
      offset: [0.08, -0.05, 0.2],
      top: [3, 0.53],
      weights: [1, 1, 1, 2, 2, 1, 3, 1, 2],
      goal: 7,
    },
    {
      offset: [-0.18, 0.08, -0.2],
      top: [3, -0.57],
      weights: [1, 2, 2, 2, 3, 1, 2, 1, 3],
      goal: 10,
    },
  ];
  const level = scenes[j];
  const position = (k) => (k % 3) - 1 + level.offset[Math.floor(k / 3)];
  function inspect(removed, shift = 0) {
    let [mass, x] = level.top,
      moment = (x + shift) * mass;
    const levels = [];
    for (let r = 2; r >= 0; r--) {
      // The shelf and all toys above push down on the current supports.
      mass += 0.65;
      const pins = [r * 3, r * 3 + 1, r * 3 + 2].filter((k) => !removed.has(k));
      const center = moment / mass;
      const low = pins.length ? position(pins[0]) - 0.31 : 0,
        high = pins.length ? position(pins.at(-1)) + 0.31 : 0;
      levels.push({
        r,
        center,
        low,
        high,
        gap: pins.length ? Math.min(center - low, high - center) : -Infinity,
      });
      for (const k of pins) {
        mass += level.weights[k];
        moment += level.weights[k] * position(k);
      }
    }
    const fail = levels.find((x) => x.gap < 0);
    const score = [...removed].reduce((s, k) => s + level.weights[k], 0);
    return { levels, fail, score };
  }
  return { level, inspect, position };
}
function createGame({
  ctx: c,
  path,
  text,
  rect,
  dot,
  input,
  cue,
  motion,
  look,
}) {
  const cast = backdropKit("balance-cast");
  const cells = [
    [111, 6, 360, 397],
    [742, 6, 367, 397],
    [79, 412, 502, 348],
    [715, 430, 436, 381],
    [114, 823, 406, 424],
    [701, 825, 420, 419],
  ];
  const leap = poseKit(
    [
      { id: 1, ticks: 5 },
      { id: 2, ticks: 15 },
      { id: 3, ticks: 6 },
      { id: 0, ticks: 2 },
    ],
    { loop: false },
  );
  const jump = tweenKit([
    [0, 0, 0],
    [5 / 60, 0, 0],
    [0.2, 0.47, -17],
    [20 / 60, 1, 0],
    [0.47, 1, 0],
  ]);
  const notice = poseKit(
    [
      { id: 1, ticks: 7 },
      { id: 0, ticks: 9 },
    ],
    { loop: false },
  );
  let zh =
    globalThis.location?.hash === "#zh" ||
    (globalThis.location?.hash !== "#en" && /^zh/i.test(navigator.language));
  const sin = Math.sin,
    T = (a, b) => (zh ? a : b);
  const cream = "#fff2cf",
    ink = "#2c1e32",
    gold = "#ffcb66",
    mint = "#85f0b7",
    red = "#c43a40",
    aqua = "#23686d",
    velvet = look === "berry" ? "#5e3268" : "#8a2c48";
  let W = 960,
    H = 600,
    phone = false,
    i = 0,
    g,
    removed,
    r,
    mode,
    t = 0,
    fall = 0,
    helper = false;
  const spacing = () => (phone ? 100 : 119);
  const X = (x) => W / 2 + x * spacing(),
    Y = (j) => H - (phone ? 204 : 126) - j * (phone ? 101 : 84),
    height = () => (phone ? 78 : 61);
  let watch = 0,
    react = 0,
    shift = 0,
    hop = 0,
    actions = [];
  const stepY = () => (phone ? 154 : 285),
    stepX = () => (phone ? W / 2 : W - 123);
  function start(level) {
    shift = hop = react = watch = 0;
    actions = [];
    i = level;
    g = stackRules(i);
    removed = new Set();
    r = g.inspect(removed);
    mode = "play";
    fall = 0;
    helper = false;
  }
  start(0);
  function take(k) {
    if (mode !== "play" || k < 0 || k > 8 || removed.has(k)) return;
    removed.add(k);
    actions.push(k);
    resolve(k);
  }
  function hopTo(dir) {
    if (mode !== "play" || shift) return;
    shift = dir * 0.55;
    hop = motion ? 0 : 1;
    actions.push(-1);
    resolve(0);
  }
  function resolve(k) {
    watch = actions.at(-1) === -1 ? Math.sign(shift) : g.position(k);
    react = motion ? 0 : 1;
    r = g.inspect(removed, shift);
    if (r.fail) {
      mode = "fall";
      cue(220, 45, 250, "miss");
    } else if (r.score >= g.level.goal) {
      mode = "won";
      cue(380, 900, 210, "success");
    } else cue(370 + k * 21, 630, 80);
  }
  function action(type, key) {
    if (type === "down") {
      const { x, y } = input;
      if (x > W - 72 && y < 68) key = "KeyL";
      else if (Math.abs(y - stepY()) < 23 && Math.abs(x - stepX()) < 101)
        key = x < stepX() ? "ArrowLeft" : "ArrowRight";
      else if (y > H - 84)
        key = x < W * 0.32 ? "KeyR" : x < W * 0.66 ? "KeyU" : "Space";
      else {
        for (let k = 0; k < 9; k++)
          if (
            Math.abs(x - X(g.position(k))) < spacing() * 0.34 &&
            Math.abs(y - (Y(Math.floor(k / 3)) - height() / 2)) <=
              height() * 0.54
          )
            take(k);
        return;
      }
    } else if (type !== "key") return;
    if (key === "KeyL") zh = !zh;
    if (key === "KeyR") start(i);
    if (key === "ArrowLeft" || key === "ArrowRight")
      hopTo(key === "ArrowLeft" ? -1 : 1);
    if (key === "KeyU" && actions.length) {
      const k = actions.pop();
      if (k < 0) {
        shift = 0;
        hop = 0;
      } else removed.delete(k);
      r = g.inspect(removed, shift);
      mode = "play";
      fall = 0;
    }
    if (key === "Space" || key === "Enter") {
      if (mode === "won") start((i + 1) % 3);
      else if (mode === "fall") start(i);
      else helper = !helper;
    }
    if (/^Digit[1-9]$/.test(key)) take(+key.at(-1) - 1);
  }
  function tick(dt) {
    hop = Math.max(0, hop - dt * 2.15);
    react = Math.max(0, react - dt * 1.7);
    if (!motion) t += dt;
    fall = Math.min(1, mode === "fall" ? fall + (motion ? 1 : dt * 2) : 0);
  }
  const label = (q, x, y, size = 17, col = cream, align = "left") =>
    text(q, x, y, "bold " + size + "px system-ui", col, align);
  function line(col, w, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.lineWidth = w;
    c.strokeStyle = col;
    c.stroke();
  }
  function triangle(a, b, d, col) {
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.lineTo(...d);
    c.fillStyle = col;
    c.fill();
  }
  function stage() {
    const g = c.createRadialGradient(
      W * 0.5,
      H * 0.4,
      2,
      W * 0.5,
      H * 0.4,
      W * 0.76,
    );
    g.addColorStop(0, "#835266");
    g.addColorStop(1, "#231c36");
    rect(0, 0, W, H, g);
    for (let j = 0; j < 58; j++) {
      let x = (j * 457) % W,
        y = 79 + ((j * 119) % (H - 161)),
        r = 3 + sin(j + t);
      line("#ffd78475", 1.6, x - r, y, x + r, y);
      line("#ffd78475", 1.6, x, y - r * 1.5, x, y + r * 1.5);
    }
    const cx = W / 2,
      cy = Y(0);
    for (let n = 0; n < 28; n++) {
      const a = (n * Math.PI) / 14;
      triangle(
        [cx, cy],
        [cx + 620 * Math.cos(a), cy + 620 * sin(a)],
        [cx + 620 * Math.cos(a + 0.11), cy + 620 * sin(a + 0.11)],
        "#ffd4850c",
      );
    }
    for (const dir of [1, -1]) {
      c.save();
      if (dir < 0) {
        c.translate(W, 0);
        c.scale(-1, 1);
      }
      const w = phone ? 85 : 246,
        waist = H * 0.63;
      for (let j = 8; j >= 1; j--) {
        const a = j / 8;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(a * w * 1.15, 0);
        c.bezierCurveTo(
          w * a * 0.97,
          H * 0.39,
          w * a * 0.34,
          waist - 15,
          a * w * 0.24,
          waist,
        );
        c.quadraticCurveTo(a * w * 0.38, waist + 6, a * w * 0.68, H);
        c.lineTo(0, H);
        c.closePath();
        const grad = c.createLinearGradient(0, 65, 0, waist);
        grad.addColorStop(0, j % 2 ? "#611936" : velvet);
        grad.addColorStop(0.57, j % 2 ? "#af3349" : "#ce4550");
        grad.addColorStop(1, "#5e142c");
        c.fillStyle = grad;
        c.fill();
        c.strokeStyle = j === 8 ? "#f0b261" : "#5a1939";
        c.lineWidth = j === 8 ? 5 : 2;
        c.stroke();
      }
      for (let j = 0; j < 3; j++) {
        const x = w * 0.24 + j * 3;
        line(
          j === 1 ? gold : "#af6639",
          3,
          0,
          waist - 13 + j * 4,
          x,
          waist + j * 4,
          x + 9,
          waist + 29,
        );
        dot(x + 9, waist + 28, 6, gold);
        triangle(
          [x + 9, waist + 33],
          [x + 1, waist + 54],
          [x + 17, waist + 54],
          gold,
        );
      }
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.moveTo(0, 44);
        c.lineTo(w * 1.37, 44);
        c.bezierCurveTo(
          w * 1.1,
          110 - j * 16,
          w * 0.3,
          160 - j * 17,
          0,
          138 - j * 19,
        );
        c.fillStyle = j % 2 ? "#912338" : "#75213a";
        c.fill();
        c.strokeStyle = j === 0 ? gold : "#c54248";
        c.lineWidth = 4;
        c.stroke();
      }
      c.restore();
    }
    for (let j = 0; j < 22; j++) {
      const x = (W * j) / 21,
        y = 68 + 43 * sin((Math.PI * j) / 21);
      dot(x, y, 6, "#76294c");
      dot(x, y, 4, j % 2 === 0 ? gold : cream);
    }
    rect(0, Y(0) + 8, W, H - Y(0), "#492537");
    for (let j = 0; j < 28; j++)
      line(
        "#e3a35829",
        2,
        W * 0.5 + (j - 14) * 30,
        Y(0) + 8,
        W * 0.5 + (j - 14) * 48,
        H,
      );
  }
  function cat(x, y) {
    const age = (1 - hop) / 2.15,
      [travel, dy] = jump.sample(age);
    const going = hop > 0;
    const id =
      mode === "fall"
        ? 5
        : mode === "won"
          ? 4
          : going
            ? leap.sample(age).frame.id
            : react
              ? notice.sample((1 - react) / 1.7).frame.id
              : 0;
    const box = cells[id],
      dir = going ? shift : watch;
    const px = x - shift * spacing() * (1 - travel);
    const heel = [0.6, 0.47, 0.5, 0.51, 0.565, 0.5][id];
    c.save();
    c.translate(px, y + 2);
    c.beginPath();
    c.ellipse(0, 1, 32 + dy * 0.76, 4, 0, 0, Math.PI * 2);
    c.fillStyle = "#391d2480";
    c.fill();
    cast.part(c, box, [0, dy], box[2] * (phone ? 0.216 : 0.23), {
      pivot: [heel, 1 - 7 / box[3]],
      flip: dir < 0,
      angle: mode === "fall" ? -0.11 * fall : going ? 0 : 0.018 * sin(t * 2),
    });
    c.restore();
  }
  function draw() {
    stage();
    const h = height(),
      a = spacing(),
      fail = r.fail;
    function hinging(j) {
      c.save();
      if (fail && j >= fail.r) {
        const dir = fail.center > fail.high ? 1 : -1;
        const x = X(dir > 0 ? fail.high : fail.low),
          y = Y(fail.r) - h;
        c.translate(x, y);
        if (Number.isFinite(fail.gap)) c.rotate(dir * fall * fall * 0.41);
        else c.translate(0, h * fall * fall);
        c.translate(-x, -y);
      }
    }
    rect(X(-1.72), Y(0), 3.44 * a, 12, wood(), 5);
    function wood() {
      return "#bd7045";
    }
    for (let j = 0; j < 3; j++) {
      const z = r.levels.find((k) => k.r === j);
      if (j > 0) hinging(j - 1);
      else c.save();
      for (let k = j * 3; k < j * 3 + 3; k++) {
        const x = X(g.position(k)),
          y = Y(j) - h;
        if (removed.has(k)) continue;
        const w = a * 0.62,
          f = g.level.weights[k],
          col = [null, "#329998", "#e55a47", "#dda038"][f];
        rect(x - w / 2 + 4, y - 5, w + 6, h + 6, "#562836", 7);
        rect(x - w / 2 + 4, y - 4, w + 4, h + 2, col, 7);
        rect(x - w / 2 + 4, y - 4, w + 4, h + 2, "#58243b78", 7);
        rect(x - w / 2 - 2, y - 2, w + 4, h + 4, ink, 7);
        rect(x - w / 2, y, w, h, col, 6);
        rect(x - w / 2 + 3, y + 3, w - 6, 5, "#fff4c579", 2);
        line(
          "#57213d44",
          3,
          x - w / 2 + 5,
          y + h - 4,
          x + w / 2 - 4,
          y + h - 4,
        );
        for (let p = 0; p < 5; p++) {
          c.beginPath();
          c.moveTo(x - w / 2 + 5, y + 12 + p * 7);
          c.bezierCurveTo(
            x - 19,
            y + 2 + p * 9,
            x + 12,
            y + 22 + p * 5,
            x + w / 2 - 4,
            y + 15 + p * 6,
          );
          c.strokeStyle = "#71272340";
          c.lineWidth = 1.3;
          c.stroke();
        }
        for (const dir of [-1, 1])
          dot(x + dir * (w / 2 - 8), y + h - 10, 2.4, "#32233666");
        dot(x, y + h * 0.4 + 1, 19, "#45223773");
        dot(x, y + h * 0.4, 17, gold);
        dot(x, y + h * 0.4, 15, cream);
        label(k + 1, x, y + h * 0.4, 18, ink, "center");
        for (let b = 0; b < f; b++)
          dot(x + (b - (f - 1) / 2) * 12, y + h - 11, 4, cream);
        if (helper) {
          const trial = g.inspect(new Set([...removed, k]), shift);
          const z = trial.fail ? red : mint;
          dot(x + w / 2 - 4, y + 6, 10, ink);
          label(trial.fail ? "×" : "✓", x + w / 2 - 4, y + 5, 14, z, "center");
        }
      }
      c.restore();
      hinging(j);
      let y = Y(j) - h - 18;
      rect(X(-1.73), y - 1, a * 3.46, 20, ink, 5);
      rect(X(-1.7), y, a * 3.4, 17, wood(), 4);
      if (Number.isFinite(z.gap))
        line(
          z.gap < 0 ? "#fb726a" : mint,
          5,
          X(z.low),
          y + 9,
          X(z.high),
          y + 9,
        );
      const x = X(z.center);
      triangle(
        [x - 9, y - 4],
        [x + 9, y - 4],
        [x, y + 11],
        z.gap < 0 ? red : gold,
      );
      if (j === 2) cat(X(g.level.top[1] + shift), y - 3);
      c.restore();
    }
    rect(0, 0, W, 64, ink);
    label(T("猫咪抽抽乐", "Pocket Circus"), 18, 32, phone ? 20 : 25);
    label("0" + (i + 1) + " / 03", W * 0.45, 32, 16, gold, "center");
    label(
      T("收集 ", "Earn ") + r.score + " / " + g.level.goal,
      W - 81,
      32,
      17,
      mint,
      "right",
    );
    rect(W - 62, 11, 46, 41, velvet, 8);
    label(T("EN", "中"), W - 39, 32, 16, cream, "center");
    const msg =
      mode === "won"
        ? i === 2
          ? T("谢幕！", "Curtain call!")
          : T("稳住了！", "Balanced!")
        : fail
          ? T(
              "第 " + (fail.r + 1) + " 层失衡",
              "Level " + (fail.r + 1) + " tipped",
            )
          : T(
              "点积木取分，白点表示分值和重量。",
              "Tap a block. Dots = points and weight.",
            );
    const ww = phone ? 397 : 422;
    rect(W / 2 - ww / 2, 84, ww, 37, mode === "fall" ? red : ink, 14);
    label(msg, W / 2, 102, 17, cream, "center");
    if (phone)
      label(
        T(
          "每层金色重心都要留在绿线内",
          "Keep every gold center on its green bar.",
        ),
        W / 2,
        H - 136,
        16,
        cream,
        "center",
      );
    else {
      label(T("金色 ▼", "Gold ▼"), 34, 154, 18, gold);
      label(T("上方重心", "Center above"), 34, 181, 15);
      label(T("绿色 ━", "Mint ━"), 34, 228, 18, mint);
      label(T("支撑范围", "Support range"), 34, 254, 15);
    }
    label(
      T("虚构积木模型", "Toy model"),
      W / 2,
      H - 95,
      13,
      "#efc892",
      "center",
    );
    if (shift) {
      rect(stepX() - 98, stepY() - 21, 196, 42, ink, 10);
      label(
        shift < 0 ? T("已左跳", "Hopped left") : T("已右跳", "Hopped right"),
        stepX(),
        stepY(),
        16,
        gold,
        "center",
      );
    } else
      for (let n = 0; n < 2; n++) {
        const x = stepX() + (n ? 51 : -51);
        rect(x - 47, stepY() - 21, 94, 42, aqua, 10);
        label(
          n ? T("猫右跳", "Hop →") : T("猫左跳", "← Hop"),
          x,
          stepY(),
          16,
          cream,
          "center",
        );
      }
    if (mode === "won")
      for (let j = 0; j < 35; j++) {
        const x = (j * 193 + sin(t + j) * 8) % W,
          y = 124 + ((j * 17 + t * 78) % (H - 230));
        c.save();
        c.translate(x, y);
        c.rotate(j + t);
        rect(-3, -5, 6, 10, j % 2 ? mint : gold, 2);
        c.restore();
      }
    const cmds = [
      T("重置", "Reset"),
      T("撤销", "Undo"),
      mode === "play"
        ? helper
          ? T("关提示", "Hide")
          : T("看提示", "Hint")
        : mode === "won"
          ? i === 2
            ? T("再玩", "Replay")
            : T("下一关", "Next")
          : T("重试", "Retry"),
    ];
    cmds.forEach((v, j) => {
      const w = W / 3;
      rect(j * w + 10, H - 74, w - 20, 58, j === 2 ? gold : velvet, 11);
      label(v, w * (j + 0.5), H - 46, 19, j === 2 ? ink : cream, "center");
    });
  }
  return {
    width: W,
    height: H,
    ready: cast.ready,
    title: T("猫咪抽抽乐", "Pocket Circus"),
    lang: zh ? "zh-CN" : "en",
    hint: T("点按积木", "Tap blocks"),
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
        mode,
        i + 1,
        r.score,
        removed.size,
        helper ? "hint" : "hide",
        zh ? "zh" : "en",
        shift ? "hopped" : "still",
      ].join(" "),
  };
}
