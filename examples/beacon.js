// Fogline. Each navigation leg is an isolated practice letter, never a real call sign.
const directions = [
  { id: "jade", title: "极光海岸", note: "松林剪影、铜灯与翡翠色极光。" },
  { id: "rose", title: "晚霞海岸", note: "淡紫色天空和粉色水面。" },
];
const lampAlphabet = {
  A: ".-",
  N: "-.",
  I: "..",
  M: "--",
  D: "-..",
  U: "..-",
  K: "-.-",
  R: ".-.",
  F: "..-.",
  L: ".-..",
  P: ".--.",
  V: "...-",
};
const lampBooks = ["ANIM", "DUKR", "FLPV"];
function pulseTape(letter) {
  let at = 0;
  return [...lampAlphabet[letter]].map((kind) => {
    const length = kind === "." ? 1 : 3,
      step = { kind, at, length };
    at += length + 1;
    return step;
  });
}
function signalRun() {
  let s,
    serial = 0;
  function reset() {
    s = {
      leg: 0,
      relay: false,
      route: [0, 1, 3, 1, 3, 2, 2, 0, 1],
      state: "ready",
      echo: "",
      time: 0,
      error: "",
      attempts: 0,
    };
  }
  reset();
  function options() {
    return lampBooks[Math.floor(s.leg / 3)];
  }
  function target() {
    return options()[s.route[s.leg]];
  }
  function toggle() {
    if (s.state !== "ready") return;
    if (s.relay) {
      reset();
      return;
    }
    s.relay = true;
    serial++;
    s.route = s.route.map((j, i) => (j + serial * (i + 1)) % 4);
  }
  function reply() {
    const n = s.relay && s.leg % 3 ? s.leg - 1 : s.leg;
    return options()[s.route[n]];
  }
  function hold(duration) {
    if (s.state === "key") send(duration >= 0.42 ? 1 : 0);
  }
  function tape() {
    return pulseTape(target());
  }
  function units() {
    return (s.time - 0.36) / 0.21;
  }
  function bright() {
    return (
      s.state === "listen" &&
      tape().some((p) => units() >= p.at && units() < p.at + p.length)
    );
  }
  function receive() {
    s.state = "listen";
    s.time = 0;
    s.echo = "";
    s.error = "";
  }
  function tick(dt) {
    s.time += dt;
    if (s.state === "listen") {
      const last = tape().at(-1);
      if (units() >= last.at + last.length + 1) {
        s.time = 0;
        s.state = "pick";
      }
    } else if (s.state === "cross" && s.time >= 1.5) {
      if (s.leg === 8) {
        s.state = "done";
        s.time = 0;
      } else {
        s.leg++;
        receive();
      }
    }
  }
  function send(j) {
    if (![0, 1, 2, 3].includes(j)) return;
    if (s.state === "ready" || s.state === "fault") {
      receive();
      return;
    }
    if (s.state === "done") {
      reset();
      return;
    }
    if (s.state === "pick") {
      if (j === s.route[s.leg]) {
        s.state = "key";
        s.time = 0;
        return;
      }
      s.state = "fault";
      s.error = "wrong";
      s.attempts++;
      return;
    }
    if (s.state !== "key") return;
    if (j === 2) {
      s.echo = s.echo.slice(0, -1);
      return;
    }
    if (j < 2) {
      if (s.echo.length < 4) s.echo += j === 0 ? "." : "-";
      return;
    }
    if (s.echo === lampAlphabet[reply()]) {
      s.state = "cross";
      s.time = 0;
    } else {
      s.state = "fault";
      s.error = "echo";
      s.attempts++;
    }
  }
  return {
    reset,
    toggle,
    reply,
    hold,
    send,
    tick,
    bright,
    tape,
    target,
    options,
    units,
    get s() {
      return s;
    },
    replay() {
      if (["pick", "listen", "key"].includes(s.state)) receive();
    },
  };
}
function beaconPoses() {
  const signal = poseKit(
    [
      { id: 0, ticks: 4 },
      { id: 1, ticks: 9 },
      { id: 2, ticks: 21 },
      { id: 1, ticks: 12 },
    ],
    { loop: false },
  );
  const travel = poseKit(
    [
      { id: 2, ticks: 6 },
      { id: 3, ticks: 48 },
      { id: 4, ticks: 36 },
    ],
    { loop: false },
  );
  const arrival = poseKit([
    { id: 4, ticks: 21 },
    { id: 5, ticks: 31 },
  ]);
  const rise = tweenKit([
    [0, 0, 0],
    [0.32, -6, -0.04],
    [0.9, -2, 0.02],
    [1.5, 0, 0],
  ]);
  return (state, time, pressed, lit, reduced) => {
    const cross = state === "cross",
      key = state === "key";
    let pose = 0;
    if (key) pose = pressed ? 2 : reduced ? 1 : signal.sample(time).frame.id;
    else if (cross) pose = reduced ? 3 : travel.sample(time).frame.id;
    else if (state === "done")
      pose = reduced ? 5 : arrival.sample(time).frame.id;
    else if (lit) pose = 1;
    const [lift, pitch] = cross && !reduced ? rise.sample(time) : [0, 0];
    return {
      box: [(pose % 3) * 512, Math.floor(pose / 3) * 512, 512, 512],
      lift,
      pitch,
      pose,
    };
  };
}
function createGame({ ctx: c, input, motion, look }) {
  const plate = backdropKit("beacon"),
    fleet = backdropKit("beacon-cast"),
    pilot = beaconPoses();
  let zh =
    typeof location === "undefined" ||
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b),
    g = signalRun();
  let press = null;
  let w = 1080,
    h = 680,
    small = false,
    t = 0,
    paused = false;
  const ink = "#091a31",
    dark = "#10263b",
    mint = "#89ffdf",
    ivory = "#fff7d5",
    gold = "#ffd578",
    red = "#ff8365";
  function layout(x, y) {
    small = x / y < 1.17;
    w = small ? 430 : 1080;
    h = small ? 788 : 680;
    return { width: w, height: h };
  }
  function reset() {
    press = null;
    g.reset();
    t = 0;
    paused = false;
  }
  function tick(dt) {
    if (!paused) {
      t += dt;
      g.tick(dt);
    }
  }
  const wide = () =>
    ["ready", "fault", "done", "listen", "cross"].includes(g.s.state);
  function action(type, key) {
    if (type === "up" || type === "cancel") {
      if (type === "up" && press !== null && !paused) g.hold(t - press);
      press = null;
      return;
    }
    if (type !== "key" && type !== "down") return;
    press = null;
    const tap = type === "down";
    if (key === "KeyL" || (tap && input.y < 67 && input.x > w - 72)) {
      zh = !zh;
      return;
    }
    if (key === "KeyP" || (tap && input.y < 67 && input.x > w - 137)) {
      paused = !paused;
      return;
    }
    if (paused) return;
    if (
      g.s.state === "ready" &&
      (key === "KeyD" ||
        (tap &&
          input.y >= 66 &&
          input.y <= 119 &&
          Math.abs(input.x - w * 0.55) < 93))
    ) {
      g.toggle();
      return;
    }
    if (
      g.s.state === "key" &&
      tap &&
      Math.abs(input.y - (small ? 462 : 420)) < 34
    ) {
      press = t;
      return;
    }
    if (key === "Space" || (tap && input.y < 67 && input.x > w - 221)) {
      if (wide() && g.s.state !== "listen") g.send(0);
      else g.replay();
      return;
    }
    if (tap) {
      if (input.y < h - 258) return;
      if (wide()) {
        g.send(0);
        return;
      }
      let k = small
        ? Math.floor(input.x / (w / 2)) + (input.y >= h - 133 ? 2 : 0)
        : Math.floor(input.x / (w / 4));
      g.send(k);
    } else if (key === "Enter") g.send(3);
    else if (/^Digit[1-4]$/.test(key)) g.send(+key.at(-1) - 1);
  }
  function box(x, y, b, d, col, r = 0) {
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(x, y, b, d, r);
    c.fill();
  }
  function dot(x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function poly(col, ...points) {
    c.beginPath();
    for (let j = 0; j < points.length; j += 2)
      c.lineTo(points[j], points[j + 1]);
    c.fillStyle = col;
    c.fill();
  }
  function line(col, width, ...points) {
    c.beginPath();
    for (let j = 0; j < points.length; j += 2)
      c.lineTo(points[j], points[j + 1]);
    c.strokeStyle = col;
    c.lineWidth = width;
    c.stroke();
  }
  function tx(
    s,
    x,
    y,
    size,
    color = ivory,
    max = w,
    align = "center",
    face = "system-ui",
  ) {
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.font = "bold " + size + "px " + face;
    c.fillText(s, x, y, max);
  }
  function rnd(n) {
    let v = Math.sin(n * 62.31) * 71527;
    return v - Math.floor(v);
  }
  function glow(x, y, r, tone) {
    let grad = c.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, tone);
    grad.addColorStop(1, tone.slice(0, 7) + "00");
    dot(x, y, r, grad);
  }
  function marks(code, x, y, width, height, color) {
    let unit = Math.min(
      height,
      width /
        Math.max(
          1,
          [...code].reduce((n, ch) => n + (ch === "." ? 2 : 4), -1),
        ),
    );
    let len = [...code].reduce((n, ch) => n + (ch === "." ? 2 : 4), -1);
    x -= len * unit * 0.5;
    for (const ch of code) {
      const k = ch === "." ? 1 : 3;
      box(x, y - unit * 0.5, k * unit, unit, color, unit * 0.49);
      x += (k + 1) * unit;
    }
  }
  function night(k) {
    const deck = small ? 369 : 327;
    plate.paint(c, 0, 0, w, deck, 0.1, 0.41);
    if (look === "rose" || g.s.leg >= 6) box(0, 0, w, deck, "#ba3b5529");
    // Derive the lamp anchor from the same cover crop as the scenery.
    const scale = Math.max(w / 756, deck / 500),
      tx = 90 * scale - (756 * scale - w) * 0.1,
      ty = 180 * scale - (500 * scale - deck) * 0.41;
    const lit = g.bright(),
      edge = 287 * scale - (500 * scale - deck) * 0.41;
    const boatY = deck - 42;
    if (lit) {
      const beam = c.createLinearGradient(tx, ty, w, ty);
      beam.addColorStop(0, "#fff8a8d9");
      beam.addColorStop(1, "#fffd9a00");
      poly(beam, tx, ty - 4, w, ty - 62, w, ty + 97, tx, ty + 4);
      glow(tx, ty, 98, "#ffd569ed");
      dot(tx, ty, 10, ivory);
      for (let i = 0; i < 10; i++)
        box(
          tx + Math.cos(i + k * 6) * 8 - i * 0.7,
          edge + 17 + i * 5,
          7 + i,
          1.7,
          gold,
        );
    } else {
      glow(tx, ty, 26 * scale, "#1e3457a9");
      box(tx - 7 * scale, ty - 4 * scale, 14 * scale, 8 * scale, "#182941", 1);
      line("#774d36", 1.5, tx - 7 * scale, ty, tx + 7 * scale, ty);
    }
    const wave = (x) =>
      Math.sin(k * 2.6 + x * 0.047) * 2.2 + Math.sin(k * 1.5 - x * 0.025) * 1.1;
    for (let j = 0; j < 72; j++) {
      const x = rnd(j) * w,
        y = edge + 7 + rnd(j + 213) * (deck - edge - 10) + wave(x);
      box(x, y, rnd(j * 5) * 17 + 4, 1.5, j % 4 ? "#9ec8e038" : "#f8f1c051", 1);
    }
    const position =
      g.s.leg +
      (g.s.state === "done"
        ? 1
        : g.s.state === "cross"
          ? Math.min(1, g.s.time / 1.5)
          : 0);
    for (let j = 0; j < 10; j++) {
      let x = w * (0.08 + j * 0.093),
        y = boatY + 21 + wave(x);
      box(x - 2, y - 5, 4, 7, ivory);
      dot(x, y - 7, 4, j <= position ? mint : "#868399");
      if (j <= position) glow(x, y - 7, 13, "#80ffc088");
    }
    c.save();
    const width = small ? 109 : 157;
    const bx = Math.max(
      width * 0.54,
      Math.min(w - width * 0.54, w * (0.08 + position * 0.093)),
    );
    const {
      box: source,
      lift,
      pitch,
      pose,
    } = pilot(g.s.state, g.s.time, press !== null, lit, motion);
    c.translate(bx, boatY + wave(bx) + lift);
    c.rotate(Math.atan2(wave(bx + 23) - wave(bx - 23), 46) + pitch);
    const sc = width / 100;
    c.scale(sc, sc);
    const project = fleet.part(c, source, [0, 0], 100, { pivot: [0.5, 0.889] });
    if (pose === 2) {
      const [x, y] = project(0.83, 0.435);
      glow(x, y, 13, "#ffea6d98");
      dot(x, y, 1.7, ivory);
    }
    const cq = g.s.state === "cross" ? 1 : 0;
    if (!motion)
      for (let j = 0; j < 4; j++) {
        const u = (k * 0.82 + j / 4) % 1;
        dot(-21 - u * 20, -61 - 17 * u, 1 + u * 4, "#e3edf349");
      }
    for (let i = 0; i < 10; i++) {
      let a = (i / 10 + k * 0.76) % 1;
      line(
        "#d4f8fbae",
        1.6,
        -23 - a * (12 + cq * 18),
        a * 5,
        -26 - a * (17 + cq * 25),
        a * 6,
      );
      box(-25 + i * 5, 1 + Math.sin(i + k * 5), 5, 1.5, "#e3ffffbe", 1);
    }
    c.restore();
  }
  function draw() {
    box(0, 0, w, h, ink);
    night(motion ? 0 : t);
    const s = g.s,
      mode = s.state,
      deck = small ? 369 : 327;
    box(0, 0, w, 57, "#071327d4");
    tx(
      T("雾岬灯语", "Fogline"),
      17,
      30,
      small ? 21 : 25,
      ivory,
      small ? 104 : 200,
      "left",
      "Georgia",
    );
    tx(
      mode === "done" ? "9 / 9" : s.leg + 1 + " / 9",
      small ? 157 : 258,
      30,
      17,
      mint,
    );
    for (let [x, str, width] of [
      [w - 178, T("重播", "Replay"), 79],
      [w - 99, paused ? "▶" : "Ⅱ", 49],
      [w - 39, T("EN", "中"), 51],
    ]) {
      box(x - width / 2, 11, width, 37, "#305369", 8);
      tx(str, x, 29, 14, ivory, width - 6);
    }
    if (mode === "ready") {
      box(w * 0.55 - 84, 70, 168, 46, s.relay ? gold : ink, 12);
      tx(
        s.relay
          ? T("D · 切回原信", "D · Use echo")
          : T("D · 挑战延迟回信", "D · Delayed relay"),
        w * 0.55,
        93,
        15,
        s.relay ? ink : mint,
      );
    }
    if (mode === "key") {
      box(w * 0.5 - 151, 66, 302, 46, ink, 12);
      tx(
        T("按住码带，短按点，长按划", "Hold the strip · tap dot, hold dash"),
        w / 2,
        89,
        15,
        ivory,
        283,
      );
    }
    box(0, deck, w, h - deck, dark);
    const pad = small ? 14 : 32;
    const title = {
      ready: s.relay
        ? T("延迟回信 · 每组三段", "Delayed echo · groups of three")
        : T("灯塔发信，你来选航标。", "Match the lighthouse to a buoy."),
      listen: T(
        "观察灯光 · 短闪一点，长闪一划",
        "Watch · Short dot, long dash",
      ),
      pick: T("选出刚才闪过的字母", "Which letter flashed?"),
      key:
        s.relay && s.leg % 3
          ? T("请回上一段字母 · 本段 ", "Reply with prior letter · now ") +
            g.target()
          : T("回信  ", "Reply  ") +
            g.target() +
            T("  ·  每点一拍，每划三拍", "  ·  Dot 1, dash 3"),
      cross: T("回信送达 · 前进一段", "Reply received · Sailing"),
      fault:
        s.error === "wrong"
          ? T("选错了字母，重听本段。", "Wrong letter. Replay this leg.")
          : T("回信不匹配，再试一次。", "Reply differs. Try again."),
      done: T("灯火到岸 · 九段完成", "Home · All nine legs complete"),
    }[mode];
    tx(title, w / 2, deck + 33, small ? 19 : 23, gold, w - 2 * pad);
    let shown =
      mode === "listen"
        ? g
            .tape()
            .filter((p) => g.units() >= p.at + p.length)
            .map((p) => p.kind)
            .join("")
        : mode === "ready"
          ? ".-"
          : mode === "key"
            ? s.echo
            : lampAlphabet[g.target()];
    const by = deck + 93;
    box(pad, by - 33, w - 2 * pad, 67, "#071628", 12);
    if (press !== null) {
      const dash = t - press >= 0.42;
      box(
        pad,
        by + 20,
        Math.min(1, (t - press) / 0.63) * (w - 2 * pad),
        6,
        dash ? gold : mint,
      );
      box(pad + ((w - 2 * pad) * 2) / 3, by + 16, 2, 14, ivory);
      shown = s.echo + (dash ? "-" : ".");
    }
    if (shown)
      marks(
        shown,
        w / 2,
        by,
        w - 2 * pad - 40,
        18,
        mode === "fault" ? red : mint,
      );
    else
      tx(
        mode === "key" ? T("按下点或划", "Key a dot or dash") : "···",
        w / 2,
        by,
        17,
        "#caeedc",
      );
    if (mode === "listen" || mode === "cross") {
      tx(
        mode === "listen"
          ? T(
              "每段一个字母 · 空格可重播",
              "One letter per leg · Space to replay",
            )
          : T("正在驶向下一座浮标", "Heading to the next buoy"),
        w / 2,
        deck + 192,
        18,
        ivory,
        w - 2 * pad,
      );
      if (mode === "listen") {
        const steps = g.tape(),
          last = steps.at(-1);
        box(pad, deck + 225, w - 2 * pad, 9, "#254355", 6);
        box(
          pad,
          deck + 225,
          ((w - 2 * pad) * Math.max(0, g.units())) /
            (last.at + last.length + 1),
          9,
          mint,
          6,
        );
      }
    } else if (wide()) {
      const first =
        mode === "ready"
          ? s.relay
            ? T(
                "每组第一段回原信，第二、三段回上一段的字母。",
                "Echo first, then reply with the previous letter each turn.",
              )
            : T(
                "看长短闪光，选字母，再按顺序回信。",
                "Read flashes, select the letter, then key it back.",
              )
          : mode === "done"
            ? T("重试次数 ", "Retries ") + s.attempts
            : s.error === "echo"
              ? T("应回 ", "Send ") +
                g.reply() +
                "   " +
                lampAlphabet[g.reply()]
              : g.target() + "  " + lampAlphabet[g.target()];
      tx(first, w / 2, deck + 172, small ? 16 : 19, ivory, w - 36);
      if (mode === "ready")
        tx(
          T(
            "例：A = 一短一长。点 1 拍，划 3 拍。",
            "A = short, long. Dot 1 unit. Dash 3 units.",
          ),
          w / 2,
          deck + 211,
          small ? 15 : 17,
          mint,
          w - 32,
        );
      box(pad, h - 114, w - pad * 2, 73, gold, 14);
      tx(
        mode === "ready"
          ? T("开始引航", "Set sail")
          : mode === "done"
            ? T("回到起点", "Restart")
            : T("重试本段", "Retry leg"),
        w / 2,
        h - 78,
        21,
        ink,
      );
    } else {
      const opts =
        mode === "pick"
          ? [...g.options()]
          : zh
            ? ["短 ·", "长 —", "删除", "发信"]
            : ["Dot ·", "Dash —", "Erase", "Send"];
      const cols = small ? 2 : 4;
      const cw = (w - 2 * pad - 10 * (cols - 1)) / cols,
        ch = small ? 94 : 118;
      for (let j = 0; j < 4; j++) {
        let x = pad + (j % cols) * (cw + 10),
          y = h - (small ? 246 : 181) + Math.floor(j / cols) * 111;
        box(x, y, cw, ch, j === 3 && mode === "key" ? gold : "#28546a", 13);
        tx(j + 1, x + 18, y + 20, 13, j === 3 && mode === "key" ? ink : mint);
        tx(
          opts[j],
          x + cw / 2,
          y + (mode === "pick" ? ch * 0.36 : ch * 0.5),
          mode === "pick" ? 26 : 20,
          j === 3 && mode === "key" ? ink : ivory,
          cw - 20,
        );
        if (mode === "pick")
          marks(
            lampAlphabet[opts[j]],
            x + cw * 0.5,
            y + ch * 0.73,
            cw - 28,
            10,
            gold,
          );
      }
    }
    if (paused) {
      box(0, 0, w, h, "#071628de");
      tx(
        T("按 P 或右上角继续", "P or top right to resume"),
        w / 2,
        h / 2,
        20,
        ivory,
      );
      tx("▶", w - 99, 30, 19, gold);
    }
  }

  return {
    ready: Promise.all([plate.ready, fleet.ready]),
    lang: T("zh-CN", "en"),
    title: T("雾岬灯语", "Fogline"),
    hint: T("看灯塔闪光并回信", "Read and reply"),
    width: w,
    height: h,
    layout,
    action,
    draw,
    tick,
    reset,
    status: () =>
      [
        g.s.state,
        g.s.leg + 1,
        g.s.echo || "_",
        g.s.attempts,
        paused ? "pause" : "live",
        zh ? "zh" : "en",
        ...(g.s.relay ? ["relay"] : []),
      ].join(" "),
  };
}
