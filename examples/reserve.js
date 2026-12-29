// Glowkeeper. Each pulse adds energy to a fictional drifting sea lantern.
const directions = [
  {
    id: "pelagic",
    title: "浮光守夜",
    note: "冷蓝深海里，水母的伞缘映出每次照明。",
  },
];
const tides = [
  [8, 3, 10, 2, 3, [4, 4, 4, 4, 4, 4, 4, 4]],
  [6, 3, 9, 2, 3, [4, 3, 4, 5, 2, 3, 5, 4]],
  [8, 4, 10, 3, 2, [2, 6, 3, 4, 5, 2, 6, 3]],
  [10, 5, 13, 2, 4, [7, 3, 4, 5, 7, 4, 6, 3]],
];
function fade(e, dt, half) {
  return e * 2 ** (-dt / half);
}
function lightPath(config, bits) {
  const [initial, low, high, half, , sizes] = config;
  if (
    !Number.isInteger(bits) ||
    bits < 0 ||
    bits >= 1 << sizes.length ||
    !(low > 0 && initial >= low && initial <= high && half > 0)
  )
    throw RangeError("Invalid schedule");
  let e = initial,
    fault = null,
    spent = 0;
  const records = sizes.map((size, j) => {
    const entry = e,
      add = (bits >> j) & 1 ? size : 0;
    if (add) spent++;
    const peak = entry + add;
    e = fade(peak, 1, half);
    if (peak > high + 1e-8 && !fault)
      fault = { at: j, value: peak, kind: "flare" };
    if (e < low - 1e-8 && !fault)
      fault = {
        at: j + half * Math.log2(peak / low),
        value: low,
        kind: "dark",
      };
    return { entry, add, peak, exit: e };
  });
  const value = (t) => {
    if (t >= sizes.length) return e;
    const j = Math.floor(t);
    return fade(records[j].peak, t - j, half);
  };
  return { records, fault, spent, value, pass: !fault };
}
function twinPath(config, bits, second) {
  if (bits & second) throw RangeError("Pulse already assigned");
  const a = lightPath(config, bits),
    cfg = config.slice();
  cfg[0] = cfg[2] - 1;
  cfg[3] = 2.5;
  const b = lightPath(cfg, second);
  const owner =
    (b.fault?.at ?? Infinity) < (a.fault?.at ?? Infinity) ? "B" : "A";
  return {
    ...a,
    second: b,
    owner,
    fault: owner === "A" ? a.fault : b.fault,
    pass: a.pass && b.pass,
    spent: a.spent + b.spent,
  };
}
// A contraction is triggered only by this lantern's own pulse.
function bellPulse(records, beat) {
  const i = Math.floor(beat),
    power = records[i]?.add ?? 0;
  if (!power) return 0;
  const f = beat - i;
  return Math.sin(Math.PI * f) * Math.min(1, power / 4) * (1.5 - f);
}
function reservePoses() {
  const resting = poseKit([
    { id: 0, ticks: 59 },
    { id: 1, ticks: 26 },
  ]);
  // 1.8 beats per second. The moving bell stays registered even as the skirt narrows.
  const stroke = poseKit(
    [
      { id: 1, ticks: 6 },
      { id: 2, ticks: 12 },
      { id: 1, ticks: 8 },
      { id: 0, ticks: 8 },
    ],
    { loop: false },
  );
  const boxes = [
    [0, 0, 580, 548, 298, 164],
    [580, 0, 440, 548, 803, 172],
    [1040, 0, 496, 548, 1196, 166],
    [0, 551, 580, 473, 291, 681],
    [580, 551, 440, 473, 797, 686],
    [1040, 551, 496, 473, 1198, 688],
  ];
  return (companion, clock, beat, pulsing, dim) => {
    const pose = dim
      ? 2
      : pulsing
        ? stroke.sample(beat / 1.8).frame.id
        : resting.sample(clock).frame.id;
    const [x, y, w, h, ax, ay] = boxes[(companion ? 3 : 0) + pose];
    return { box: [x, y, w, h], pivot: [(ax - x) / w, (ay - y) / h], pose };
  };
}
function createGame({ ctx: c, input, rect, dot, cue, motion }) {
  const medusa = backdropKit("reserve-cast"),
    drift = reservePoses();
  let zh =
      location.hash === "#zh" ||
      (location.hash !== "#en" && /^zh/i.test(navigator.language)),
    T = (a, b) => (zh ? a : b);
  let w = 1080,
    h = 700,
    p = false,
    index,
    bits,
    duo = false,
    second = 0,
    time = 0,
    at = 0,
    mode,
    forecast,
    attempts,
    stars,
    buttons = [];
  const white = "#defdff",
    aqua = "#7dffe6",
    ice = "#70d3ed",
    blue = "#0d334e",
    navy = "#061629",
    pink = "#ffa6bc",
    gold = "#ffd78a";
  const change = () => {
    forecast = duo
      ? twinPath(tides[index], bits, second)
      : lightPath(tides[index], bits);
    mode = "edit";
    at = 0;
  };
  function start(i) {
    index = i;
    duo = false;
    second = 0;
    bits = 0;
    attempts = 0;
    change();
  }
  function reset() {
    stars = 0;
    start(0);
  }
  reset();
  const layout = (W, H) => {
    p = W / H < 1.15;
    w = p ? 480 : 1080;
    h = p ? 860 : 700;
    return { width: w, height: h };
  };
  function tick(dt) {
    time += dt;
    if (mode !== "run") return;
    const end = forecast.fault?.at ?? 8;
    at = Math.min(end, at + dt * 1.8);
    if (at < end - 1e-8) return;
    if (forecast.pass) {
      mode = index === 3 ? "end" : "safe";
      stars +=
        1 +
        (forecast.spent <= (duo ? [5, 6, 5, 7][index] : tides[index][4])
          ? 1
          : 0) +
        (attempts === 1 ? 1 : 0);
      cue(500, 1010, 105, "success");
    } else {
      mode = forecast.fault.kind;
      cue(200, 51, 225, "miss");
    }
  }
  function action(kind, key) {
    if (kind === "down")
      key = buttons.find(
        (b) =>
          input.x >= b.x &&
          input.y >= b.y &&
          input.x <= b.x + b.w &&
          input.y <= b.y + b.h,
      )?.key;
    else if (kind !== "key") return;
    if (!key) return;
    if (key === "KeyL") {
      zh = !zh;
      return;
    }
    if (mode === "run") return;
    if (key === "Space" || key === "Enter") {
      if (mode === "safe") start(index + 1);
      else if (mode === "end") reset();
      else {
        at = 0;
        attempts++;
        mode = "run";
      }
      return;
    }
    if (mode === "safe" || mode === "end") return;
    if (key === "KeyD") {
      duo = !duo;
      second = 0;
    } else if (key === "KeyC") {
      bits = 0;
      second = 0;
    } else if (/^Digit[1-8]$/.test(key)) {
      const mask = 1 << (Number(key[5]) - 1);
      if (duo && bits & mask) {
        second |= mask;
        bits ^= mask;
      } else if (second & mask) second ^= mask;
      else bits ^= mask;
    } else return;
    change();
    cue(222, 422, 63);
  }
  function label(
    s,
    x,
    y,
    z,
    color = white,
    max = w,
    align = "center",
    weight = 690,
  ) {
    c.fillStyle = color;
    c.font = weight + " " + z + "px system-ui";
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(s, x, y, max);
  }
  const line = (x, y, X, Y, col, size = 2) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = col;
    c.lineWidth = size;
    c.stroke();
  };
  function grad(y, Y, ...cols) {
    const g = c.createLinearGradient(0, y, 0, Y);
    cols.forEach((v, k) => g.addColorStop(k / (cols.length - 1), v));
    return g;
  }
  function glow(x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + "00");
    rect(x - r, y - r, 2 * r, 2 * r, g);
  }
  function ellipse(x, y, r, v, col) {
    c.beginPath();
    c.ellipse(x, y, r, v, 0, 0, 2 * Math.PI);
    c.fillStyle = col;
    c.fill();
  }
  const pct = (u) => u - Math.floor(u);
  function jelly(
    x,
    y,
    R,
    t,
    col,
    strength = 0,
    dim = false,
    companion = false,
  ) {
    const pulse = !motion ? strength : 0;
    const { box, pivot } = drift(companion, t, at % 1, pulse > 0, dim);
    const scale = R * (p ? 0.00388 : 0.00358);
    const centerY = y + (dim ? 14 : 0) - pulse * 18;
    c.save();
    if (dim) c.globalAlpha *= 0.52;
    glow(x, centerY, R * 1.3, col + (pulse > 0.3 ? "ac" : "60"));
    medusa.part(c, box, [x, centerY], box[2] * scale, {
      pivot,
      angle: motion ? 0 : 0.095 * Math.sin(t * 1.5) + 0.11 * pulse,
    });
    c.restore();
  }
  function reef(t, sea) {
    // A sloping reef lit from above. Fins, stems and coral branches live on separate planes.
    for (let lane = 0; lane < 3; lane++) {
      const edge = lane === 0 ? "#103359" : lane === 1 ? "#102643" : "#081c30";
      c.beginPath();
      c.moveTo(0, sea);
      for (let x = 0; x <= w + 8; x += 7)
        c.lineTo(
          x,
          sea -
            29 +
            lane * 15 +
            13 * Math.sin(x * 0.016 + lane) +
            5 * Math.cos(x * 0.04 + lane) -
            Math.pow(x / w, 7) * 119,
        );
      c.lineTo(w, sea);
      c.fillStyle = edge;
      c.fill();
    }
    for (let k = 0; k < 24; k++) {
      const x = k < 18 ? w - k * 8 : w * 0.33 + k * 4;
      const U = k < 18 ? 1 - k / 18 : 0.08;
      let X = x,
        Y = sea + 3;
      for (let i = 0; i < 13; i++) {
        const px = X + 2 * Math.sin(t * 0.7 + k + i * 0.32) - 1,
          py = Y - (3 + 7 * U);
        const v = k % 3 === 0 ? "#296c78" : k % 3 === 1 ? "#13506c" : "#092d48";
        line(X, Y, px, py, v, 5 - i * 0.25);
        if (i % 2 === 0) {
          line(px, py, px + 8, py - 8, v, 3);
          line(px + 8, py - 8, px + 8, py - 13, v, 2);
        } else if (k % 3 === 0) dot(px - 1, py, 2, "#ffaa9d96");
        X = px;
        Y = py;
      }
    }
    for (let j = 0; j < 8; j++) {
      const f = (j * 0.171 + t * 0.045) % 1;
      c.save();
      c.translate(
        w * (0.3 + f * 0.68),
        sea * 0.5 + Math.sin(t + j) * 16 + 22 * Math.cos(4 * j),
      );
      c.scale(0.7 + 0.2 * Math.sin(j), 0.7);
      const fin = 6 * Math.cos(t * 6 + j);
      for (const d of [-1, 1]) line(-9, 0, -17, d * fin, "#2f8c9e", 3);
      ellipse(0, 0, 12, 5, "#5ebdc4aa");
      ellipse(0, -2, 10, 1.5, "#dcf7f5aa");
      dot(7, 0, 1.6, navy);
      c.restore();
    }
  }
  function button(key, x, y, W, H, title, col) {
    buttons.push({ key, x, y, w: W, h: H });
    rect(x, y, W, H, col, 13);
    label(
      title,
      x + W / 2,
      y + H / 2,
      p ? 18 : 20,
      col === blue ? white : navy,
      W - 12,
    );
  }
  function draw() {
    const [initial, low, high, half, target, sizes] = tides[index],
      edit = mode === "edit",
      good = mode === "safe" || mode === "end",
      fault = mode === "dark" || mode === "flare",
      t = motion ? 0 : time;
    const e = edit ? initial : forecast.value(at);
    const sea = p ? 322 : 246;
    buttons = [];
    rect(0, 0, w, h, navy);
    rect(0, 0, w, sea, grad(0, sea, "#10687a", "#0a3756", "#09203f", navy));
    for (let j = 0; j < 15; j++)
      line(
        (w * j) / 13,
        0,
        (w * j) / 13 - 139 + 22 * Math.sin(t * 0.4 + j),
        sea,
        "#6affdf0b",
        19 + 5 * (j % 3),
      );
    reef(t, sea);
    for (let j = 1; j < 138; j++) {
      const x = pct(j * 0.1439) * w + Math.sin(t * 0.43 + j) * 7,
        y = sea * pct(j * 0.384 - t * 0.054);
      dot(x, y, 0.6 + (j % 5) * 0.34, j % 2 ? "#a6ffec84" : "#7bb3f3b4");
    }
    for (let j = 0; j < 3; j++) {
      c.save();
      c.globalAlpha = 0.38;
      jelly(
        w * (0.17 + j * 0.29) + 14 * Math.sin(t * 0.5 + j),
        sea * 0.61 + 40 * Math.sin(t + j),
        19 + j * 7,
        t + j,
        ice,
      );
      c.restore();
    }
    if (duo)
      jelly(
        w * (p ? 0.478 : 0.51) + 7 * Math.sin(t * 0.7),
        sea * (p ? 0.61 : 0.55),
        56 + forecast.second.value(at) * 0.7,
        t * 0.79,
        fault && forecast.owner === "B" ? pink : gold,
        mode === "run" ? bellPulse(forecast.second.records, at) : 0,
        mode === "dark" && forecast.owner === "B",
        true,
      );
    jelly(
      w * 0.73 + 14 * Math.sin(t),
      sea * (p ? 0.54 : 0.515) + 4 * Math.sin(t * 2),
      (p ? 80 : 82) + e * 0.6,
      t,
      fault && (!duo || forecast.owner === "A") ? pink : good ? gold : aqua,
      mode === "run" ? bellPulse(forecast.records, at) : 0,
      mode === "dark" && (!duo || forecast.owner === "A"),
    );
    rect(12, 12, w - 24, 54, "#092139a6", 15);
    label(
      T("浮光守夜", "GLOWKEEPER"),
      27,
      39,
      p ? 21 : 26,
      white,
      p ? 150 : 250,
      "left",
      850,
    );
    label("0" + (index + 1) + " / 04", p ? 217 : 362, 39, p ? 17 : 20, aqua);
    button(
      "KeyD",
      p ? 182 : 474,
      p ? 76 : 18,
      p ? 124 : 165,
      42,
      duo ? T("双灯 ✓", "Twin ✓") : T("双灯 +", "Twin +"),
      duo ? gold : blue,
    );
    label("★ " + stars + " / 12", w - 150, 39, p ? 17 : 20, gold);
    button("KeyL", w - 73, 18, 52, 42, T("EN", "中文"), aqua);
    label(T("光能", "LIGHT"), 28, p ? 126 : 94, p ? 16 : 18, ice, 160, "left");
    label(
      e.toFixed(2),
      25,
      p ? 173 : 134,
      p ? 46 : 45,
      fault ? pink : aqua,
      209,
      "left",
      850,
    );
    label(
      T("每 " + half + " 拍减半", "Halves every " + half + " beats"),
      27,
      p ? 223 : 179,
      p ? 17 : 19,
      white,
      p ? 226 : 344,
      "left",
    );
    label(
      T("目标区间 ", "Keep within ") + low + " – " + high,
      27,
      p ? 253 : 208,
      p ? 17 : 19,
      gold,
      249,
      "left",
    );
    if (duo)
      label(
        "B  " + forecast.second.value(at).toFixed(2) + " · ½ 2.5",
        w * 0.49,
        sea - 16,
        16,
        gold,
        183,
      );
    const x0 = p ? 48 : 79,
      bw = (w - x0 - (p ? 17 : 35)) / 8,
      chart = p ? 321 : 241,
      H = p ? 209 : 182,
      range = Math.max(
        17,
        ...forecast.records.map((a) => a.peak + 1),
        ...(duo ? forecast.second.records.map((r) => r.peak + 1) : []),
      ),
      Y = (v) => chart + H - (v * H) / range;
    rect(x0, chart, bw * 8, H, "#0b243d", 6);
    rect(x0, Y(high), bw * 8, Y(low) - Y(high), "#196556");
    for (let j = 0; j <= 8; j++)
      line(x0 + bw * j, chart, x0 + bw * j, chart + H, "#e4fcfe24", 1);
    for (let j of [high, low]) {
      line(x0, Y(j), x0 + 8 * bw, Y(j), aqua, 1);
      label(j, x0 - 20, Y(j), 16, aqua);
    }
    for (let j = 0; j < 8; j++) {
      const { entry, add, peak } = forecast.records[j],
        x = x0 + j * bw;
      if (add) line(x, Y(entry), x, Y(peak), duo ? aqua : gold, 3);
      if (duo) {
        const b = forecast.second.records[j];
        if (b.add) line(x + 2, Y(b.entry), x + 2, Y(b.peak), gold, 2);
        for (let i = 0; i < 12; i++) {
          const exit = fade(b.peak, (i + 1) / 12, 2.5);
          line(
            x + (i * bw) / 12,
            Y(fade(b.peak, i / 12, 2.5)),
            x + ((i + 1) * bw) / 12,
            Y(exit),
            exit < low || exit > high ? pink : gold,
            2.6,
          );
        }
      }
      for (let k = 0; k < 14; k++) {
        const a = k / 14,
          b = (k + 1) / 14,
          v = fade(peak, b, half);
        line(
          x + a * bw,
          Y(fade(peak, a, half)),
          x + b * bw,
          Y(v),
          v < low - 1e-8 || v > high + 1e-8 ? pink : white,
          edit ? 2.4 : j + a <= at ? 4.5 : 1.4,
        );
      }
      dot(x, Y(peak), 3.5, add ? gold : white);
      label(j + 1, x + bw * 0.5, chart + H + 18, 16, ice);
    }
    if (!edit) {
      const X = x0 + bw * at;
      line(X, chart, X, chart + H, white, 1.3);
      glow(X, Y(e), 22, white + "ce");
      dot(X, Y(e), 6, fault ? pink : aqua);
    }
    const by = chart + H + 37;
    sizes.forEach((val, j) => {
      button(
        "Digit" + (j + 1),
        x0 + j * bw + 2,
        by,
        bw - 4,
        p ? 54 : 58,
        ((bits >> j) & 1 ? (duo ? "A" : "✓") : (second >> j) & 1 ? "B" : "+") +
          val,
        (bits >> j) & 1 ? (duo ? aqua : gold) : (second >> j) & 1 ? gold : blue,
      );
    });
    const title = {
      edit: T(
        "点选补光时刻，让整条曲线留在绿带内。",
        "Pick pulse times. Keep the whole curve inside the green band.",
      ),
      run: T("守夜中…", "On watch…"),
      dark: T(
        "光能跌破下限，试着提前补光。",
        "Too dim. Shift a pulse earlier.",
      ),
      flare: T(
        "峰值超过上限，延后或取消补光。",
        "Too bright. Delay or remove a pulse.",
      ),
      safe: T("水母顺利穿过暗流。", "The lantern crossed the current."),
      end: T("第四夜结束，浮光抵岸！", "Four nights complete!"),
    }[mode];
    label(
      duo && edit
        ? T(
            "逐拍点选蓝灯 A、金灯 B 或关闭，两线均须达标。",
            "Tap to cycle A, B, off. Keep both lines inside.",
          )
        : duo && fault
          ? forecast.owner + " · " + title
          : title,
      w / 2,
      by + (p ? 91 : 95),
      p ? 17 : 21,
      fault ? pink : white,
      w - 28,
    );
    label(
      T(
        "已选 " +
          forecast.spent +
          " 次 · 节能目标 ≤ " +
          (duo ? [5, 6, 5, 7][index] : target) +
          " 次 · 首次与节能各加一星",
        forecast.spent +
          " pulses · Eco goal ≤ " +
          (duo ? [5, 6, 5, 7][index] : target) +
          " · First try and economy each earn a bonus star",
      ),
      w / 2,
      by + (p ? 127 : 125),
      p ? 15 : 16,
      ice,
      w - 26,
    );
    if (good)
      button(
        "Space",
        18,
        h - 96,
        w - 36,
        61,
        mode === "end"
          ? T("重新开始", "Play again")
          : T("前往下一夜", "Next night"),
        gold,
      );
    else {
      button("KeyC", 18, h - 96, p ? 132 : 253, 61, T("清空", "Clear"), blue);
      button(
        "Space",
        p ? 165 : 288,
        h - 96,
        w - (p ? 183 : 306),
        61,
        T("开始守夜", "Start watch"),
        aqua,
      );
    }
    label(
      T(
        "虚构光能模拟 · 数字为每拍可加的光能",
        "Fictional lantern model · Buttons show available light per beat",
      ),
      w / 2,
      h - 16,
      14,
      ice,
      w - 30,
    );
  }
  return {
    ready: medusa.ready,
    width: w,
    height: h,
    title: T("浮光守夜", "Glowkeeper"),
    lang: zh ? "zh-CN" : "en",
    hint: T("1 至 8 选补光时刻，空格开始", "1–8 pulse timing, Space to begin"),
    background: navy,
    action,
    layout,
    reset,
    tick,
    draw,
    status: () =>
      [
        index + 1,
        mode,
        bits,
        forecast.spent,
        stars,
        (zh ? "zh" : "en") + (duo ? " twin" + second : ""),
      ].join(" "),
  };
}
