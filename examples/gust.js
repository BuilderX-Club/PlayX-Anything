// Folded Tides. Target plane is horizontal. h is the independent height.
const directions = [
  { id: "indigo", title: "海图蓝", note: "针笔描线与朱红折纸。" },
  { id: "grey", title: "暮色海图", note: "铁灰色等深线。" },
];
function gustLab(index = 0) {
  const fields = [
    { wind: [9, 9], goal: [79, 0], tolerance: 5 },
    { wind: [-13, -4], goal: [63, -3], tolerance: 4 },
    { wind: [17, -14], goal: [76, -9], tolerance: 3.5 },
  ];
  const field = fields[index],
    speed = 34;
  function trace(
    angle,
    bearing,
    still = false,
    dt = 1 / 90,
    brakeAt = Infinity,
  ) {
    const rad = Math.PI / 180,
      A = angle * rad,
      B = bearing * rad;
    let vx = speed * Math.cos(A) * Math.cos(B),
      vy = speed * Math.cos(A) * Math.sin(B),
      vz = speed * Math.sin(A);
    const dots = [[0, 0, 3]];
    for (let k = 0; k < 10 / dt; k++) {
      const [x, y, h] = dots.at(-1),
        wind = still ? 0 : field.wind[x < 40 ? 0 : 1];
      const norm = Math.hypot(vx, vy - wind, vz),
        drag = 0.0052 * norm * (k >= brakeAt ? 3.3 : 1);
      vx -= drag * vx * dt;
      vy -= drag * (vy - wind) * dt;
      vz -= (9.8 + drag * vz) * dt;
      let t = vz < 0 ? Math.min(dt, h / -vz) : dt;
      dots.push([x + vx * t, y + vy * t, Math.max(0, h + vz * t)]);
      if (t < dt || dots.at(-1)[2] === 0) break;
    }
    const [x, y] = dots.at(-1),
      [a, b] = field.goal;
    const miss = Math.hypot(x - a, y - b);
    return { dots, x, y, miss, brakeAt, hit: miss <= field.tolerance };
  }
  return { trace, field };
}
function createGame({
  ctx: c,
  rect,
  dot,
  text,
  path,
  input,
  cue,
  motion,
  look,
}) {
  const cast = backdropKit("gust-cast");
  const cells = [
    [105, 21, 428, 375],
    [651, 21, 576, 375],
    [25, 436, 493, 377],
    [733, 436, 497, 377],
    [219, 889, 190, 341],
    [691, 871, 491, 353],
  ];
  const launch = poseKit(
    [
      { id: 0, ticks: 4 },
      { id: 1, ticks: 6 },
    ],
    { loop: false },
  );
  const canopy = tweenKit([
    [0, 0, 0],
    [0.045, 0.85, 0],
    [0.074, 1, 0.13],
    [0.156, 1, 0.93],
    [0.203, 1, 1],
  ]);
  let zh =
    globalThis.location?.hash === "#zh" ||
    (globalThis.location?.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const navy = "#132e4a",
    cream = "#fff1c9",
    red = "#fa684f",
    lime = "#d8ff74",
    mist = "#86dce0";
  const { cos, sin, PI } = Math;
  let W = 960,
    H = 600,
    phone = false,
    level = 0,
    g,
    mode,
    angle,
    bearing,
    run,
    old,
    calm,
    k,
    t = 0,
    attempts;
  function reset() {
    g = gustLab(level);
    mode = "aim";
    angle = 32;
    bearing = 0;
    run = null;
    old = null;
    calm = g.trace(angle, bearing, true);
    k = 0;
    attempts = 0;
  }
  reset();
  function action(type, key) {
    if (type === "down") {
      const { x, y } = input;
      if (y < 62 && x > W - 69) key = "KeyL";
      else if (y > H - (phone ? 157 : 84)) {
        key =
          phone && y >= H - 80
            ? "Space"
            : ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp", "Space"][
                Math.floor(x / (W / (phone ? 4 : 5)))
              ];
      } else return;
    } else if (type !== "key") return;
    if (key === "KeyL") {
      zh = !zh;
      return;
    }
    if (mode === "fly") {
      if (
        (key === "Space" || key === "Enter" || key === "KeyB") &&
        !Number.isFinite(run.brakeAt)
      ) {
        run = g.trace(angle, bearing, false, 1 / 90, Math.floor(k));
        cue(640, 275, 110);
      }
      return;
    }
    if (key === "Space" || key === "Enter") {
      if (mode === "hit") {
        level = (level + 1) % 3;
        reset();
        return;
      }
      attempts++;
      run = g.trace(angle, bearing);
      mode = "fly";
      k = 0;
      cue(180, 610, 100);
      return;
    }
    if (mode === "hit" || !key || !key.startsWith("Arrow")) return;
    if (key === "ArrowLeft") bearing = Math.max(-30, bearing - 3);
    if (key === "ArrowRight") bearing = Math.min(30, bearing + 3);
    if (key === "ArrowDown") angle = Math.max(14, angle - 3);
    if (key === "ArrowUp") angle = Math.min(62, angle + 3);
    calm = g.trace(angle, bearing, true);
    mode = "aim";
    cue(275, 370, 48);
  }
  function tick(dt) {
    if (!motion) t += dt;
    if (mode !== "fly") return;
    k += dt * 180;
    if (k >= run.dots.length - 1) {
      k = run.dots.length - 1;
      mode = run.hit ? "hit" : "miss";
      old = run;
      cue(310, run.hit ? 830 : 95, 140, run.hit ? "success" : "miss");
    }
  }
  function line(col, w, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  function label(q, x, y, size = 16, col = cream, align = "left") {
    text(q, x, y, "bold " + size + "px system-ui", col, align);
  }
  let chart;
  function archipelago(base) {
    // Watercolour washes, cut banks and dry-brush foliage are fixed to the chart.
    const pad = document.createElement("canvas");
    pad.width = W;
    pad.height = H;
    const p = pad.getContext("2d");
    let seed = 271 + level;
    const rand = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    function dab(x, y, a, b, col, tilt = 0) {
      p.beginPath();
      p.ellipse(x, y, a, b, tilt, 0, 2 * PI);
      p.fillStyle = col;
      p.fill();
    }
    const deep = p.createLinearGradient(0, 60, 0, base);
    deep.addColorStop(0, look === "grey" ? "#454e6a" : "#0b3e62");
    deep.addColorStop(0.53, "#117687");
    deep.addColorStop(1, "#449f9c");
    p.fillStyle = deep;
    p.fillRect(0, 0, W, H);
    for (let j = 0; j < 890; j++) {
      let x = rand() * W,
        y = rand() * base;
      dab(
        x,
        y,
        12 + rand() * 66,
        1 + rand() * 6,
        j % 3 ? "#c2fff508" : "#15465f18",
        0.16 * sin(y / 58),
      );
    }
    for (let j = 0; j < 10; j++) {
      const radius = (phone ? 38 : 70) * (j % 3 === 2 ? 0.55 : 1.3),
        x = j % 2 ? W - rand() * W * 0.115 : rand() * W * 0.095,
        y = 72 + (Math.floor(j / 2) * (base - 69)) / 4 + (rand() - 0.5) * 42;
      let pts = [];
      for (let k = 0; k < 66; k++) {
        const a = (2 * PI * k) / 66,
          d =
            radius *
            (0.95 +
              0.25 * sin(3 * a + j) +
              0.17 * cos(6 * a - j) +
              rand() * 0.09);
        pts.push([d * cos(a), d * sin(a) * 0.71]);
      }
      for (const [a, col, shift] of [
        [1.68, "#85f3d31d", 2],
        [1.42, "#54ead72e", 4],
        [1.24, "#a2f6d960", 0],
        [1.1, "#efffc4d4", 2],
        [1.04, "#f4cb8b", 0],
        [0.93, "#945942", -1],
        [0.92, "#583f40", -4],
        [0.9, "#536939", -9],
      ]) {
        p.beginPath();
        for (const [u, v] of pts) p.lineTo(x + u * a, y + v * a + shift);
        p.closePath();
        p.fillStyle = col;
        p.fill();
        if (a === 1.24) {
          p.strokeStyle = "#fef9cfab";
          p.setLineDash([5, 3, 1, 3]);
          p.stroke();
        }
      }
      for (const [u, v] of pts) {
        if (v > 0)
          dab(
            x + u * 0.92,
            y + v * 0.92 - 3,
            1.5,
            3 + rand() * 3,
            "#ffb46855",
            0.3,
          );
      }
      for (let k = 0; k < 92; k++) {
        let a = rand() * 2 * PI,
          z = rand() ** 0.55 * radius * 0.72,
          X = x + z * cos(a),
          Y = y + 0.67 * z * sin(a) - 8,
          r = 2 + rand() * 8;
        dab(X + 3, Y + r * 0.4, r, r * 0.73, "#0d3947a3");
        dab(
          X,
          Y - 2,
          r,
          r * 0.68,
          ["#115c52", "#26735a", "#428454", "#859949"][k % 4],
        );
        for (let n = 0; n < 4; n++)
          dab(
            X - r * 0.7 + rand() * r,
            Y - r * rand(),
            r * 0.4,
            1 + rand(),
            k % 3 ? "#cde97e72" : "#a8ffb970",
            -0.6,
          );
      }
      if (j % 3 === 1) {
        p.save();
        p.translate(x, y - 22);
        p.rotate(0.2);
        for (let k = 0; k < 4; k++) {
          p.translate(11, k % 2 ? -8 : 12);
          p.fillStyle = "#f1e4bc";
          p.fillRect(-6, -3, 12, 13);
          p.fillStyle = "#e37032";
          p.fillRect(-8, -5, 15, 8);
          p.fillStyle = "#7d3b36";
          p.fillRect(-8, 0, 15, 4);
          p.fillStyle = "#282639";
          p.fillRect(-2, 5, 3, 5);
        }
        p.restore();
      }
    }
    for (let j = 0; j < 23000; j++) {
      p.fillStyle = j % 2 ? "#faf0af18" : "#0a1a302b";
      p.fillRect(rand() * W, rand() * base, 0.5 + rand() * 3, 1);
    }
    return pad;
  }
  function draw() {
    const base = H - (phone ? 253 : 156),
      dy = (base - 122) / 100,
      dx = Math.min((W - 50) / 102, dy * 1.65);
    const X = (y) => W / 2 + y * dx,
      Y = (x) => base - x * dy;
    if (chart?.width !== W) chart = archipelago(base);
    c.drawImage(chart, 0, 0);
    for (let j = -50; j <= 50; j += 10)
      line("#98e5e12d", 1, X(j), 66, X(j), base + 27);
    for (let j = 0; j <= 100; j += 10) {
      line("#a4dfeb47", 1, 0, Y(j), W, Y(j));
      rect(1, Y(j) - 14, 23, 13, "#122949bf", 3);
      label(j, 3, Y(j) - 7, 11, cream);
    }
    for (let j = 0; j < 260; j++)
      rect(
        (j * 871 + sin(j + t) * 14) % W,
        69 + ((j * 231) % (base - 62)),
        7 + (j % 16),
        1.3,
        "#ffeec335",
      );
    for (let j = 0; j < 7; j++) {
      const dir = j % 2 ? -1 : 1,
        x = (dir < 0 ? 0.76 : 0.24) * W + sin(t * 0.5 + j) * 22,
        y = base - 25 - ((j * 53 + t * 16) % (base - 165));
      c.save();
      c.translate(x, y);
      c.rotate(sin(t + j) * 0.14);
      c.scale(0.64, 0.64);
      path("M0 -16Q7 -11 5 1L1 11L-3 3Q-7 -9 0 -16Z", "#093b4e84");
      c.translate(0, 9);
      c.rotate(0.6 * sin(t * 6 + j));
      path("M0 -1L6 10L0 8L-6 10Z", "#103a4e6b");
      c.restore();
    }
    // A pair of sharp-prowed fishing skiffs with canvas sails, in the margins.
    for (let n = 0; n < 2; n++) {
      const x = W * (n ? 0.72 : 0.32),
        y = Y(n ? 29 : 68) + sin(t * 1.5 + n) * 4;
      c.save();
      c.translate(x, y);
      c.rotate((n ? -0.34 : 0.5) + sin(t + n) * 0.08);
      for (const dir of [-1, 1])
        for (let m = 1; m < 12; m++)
          line(
            "#b6f4ee6a",
            1.5,
            dir * (m + 4),
            m * 4,
            dir * (m + 6),
            m * 4 + 3,
          );
      path("M0 -25Q-15 -4 -8 18L8 18Q15 -4 0 -25Z", "#9c6240", navy, 2);
      line(cream, 2, 0, -19, 0, 13);
      c.rotate(sin(t * 2.3) * 0.13);
      path("M1 -20L12 11L1 8Z", cream);
      path("M-2 -14L-2 7L-10 11Z", red);
      c.restore();
    }
    const divide = Y(40);
    c.setLineDash([6, 7]);
    line("#f4efd3b3", 1.5, 6, divide, W - 6, divide);
    c.setLineDash([]);
    const [d, off] = g.field.goal,
      wind = g.field.wind;
    for (let j = 0; j < 2; j++) {
      let speed = wind[j],
        dir = Math.sign(speed),
        y = Y(j ? 64 : 20),
        x = phone ? 54 : 100;
      rect(x - 39, y - 26, 78, 52, navy, 8);
      label(Math.abs(speed), x, y - 10, 17, cream, "center");
      for (let b = -1; b <= 1; b++) {
        const u = x + dir * (b * 19 + sin(t * 5) * 3);
        line(
          lime,
          3,
          u - 5 * dir,
          y + 3,
          u + 4 * dir,
          y + 10,
          u - 5 * dir,
          y + 17,
        );
      }
      for (let b = 0; b < 13; b++) {
        const px = (W + ((b * 109 + speed * t * 3) % W)) % W,
          py = y + sin(b * 31) * 32;
        line("#def4d57c", 2, px, py, px + dir * (10 + Math.abs(speed)), py);
      }
    }
    function ellipse(x, y, d, col) {
      c.beginPath();
      c.ellipse(X(y), Y(x), d * dx, d * dy, 0, 0, PI * 2);
      c.fillStyle = col;
      c.fill();
    }
    ellipse(d, off, g.field.tolerance + 2, navy);
    ellipse(d, off, g.field.tolerance, lime);
    ellipse(d, off, g.field.tolerance * 0.55, navy);
    ellipse(d, off, 0.8, lime);
    for (let n = 0; n < 8; n++) {
      let a = (n * PI) / 4 + t * 0.4,
        R = g.field.tolerance + 1;
      dot(X(off + cos(a) * R), Y(d + sin(a) * R), 1.8, cream);
    }
    if (mode === "hit" || mode === "miss")
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        const R = 7 + ((t * 16 + j * 10) % 30);
        c.ellipse(X(run.y), Y(run.x), R, R * 0.6, 0, 0, PI * 2);
        c.strokeStyle = "#c3f9e884";
        c.lineWidth = 1.5;
        c.stroke();
      }
    const arc = (points, max, col, width) => {
      const p = [];
      for (let i = 0; i <= max; i += 3) {
        const x = points[i];
        p.push(X(x[1]), Y(x[0]));
      }
      const last = points[Math.floor(max)];
      p.push(X(last[1]), Y(last[0]));
      line(col, width, ...p);
    };
    if (old) {
      arc(old.dots, old.dots.length - 1, "#ff9275", 2.7);
      dot(X(old.y), Y(old.x), 6, red);
    }
    c.setLineDash([5, 5]);
    arc(calm.dots, calm.dots.length - 1, cream, 2);
    c.setLineDash([]);
    if (mode === "fly") arc(run.dots, k, lime, 3);
    const [u, v, z] = mode === "aim" ? [0, 0, 3] : run.dots[Math.floor(k)];
    const fx = X(v),
      fy = Y(u),
      rise = z * (phone ? 1.42 : 1.07);
    c.save();
    const air = mode === "fly",
      brake = air && Number.isFinite(run.brakeAt);
    const pose = launch.sample(k / 180);
    const id =
      mode === "hit"
        ? 5
        : mode === "miss"
          ? 4
          : !air
            ? 0
            : !pose.done
              ? pose.frame.id
              : brake
                ? 5
                : wind[u < 40 ? 0 : 1] > 0
                  ? 2
                  : 3;
    const cell = cells[id],
      center = [0.5, 0.5, 0.595, 0.404, 0.5, 0.5][id];
    const size = (0.168 + z * 0.0011) * (phone ? 0.97 : 1);
    c.translate(fx, fy);
    c.rotate((bearing * PI) / 180);
    c.globalAlpha = 0.32;
    c.filter = "brightness(.25)";
    cast.part(c, cell, [0, 0], cell[2] * 0.147, { pivot: [center, 0.56] });
    c.restore();
    line("#fff5c282", 1, fx, fy, fx, fy - rise);
    c.save();
    c.translate(fx, fy - rise);
    const previous = run?.dots[Math.max(0, Math.floor(k) - 2)],
      bank =
        mode === "fly" && k > 2
          ? Math.atan2((v - previous[1]) * dx, (u - previous[0]) * dy)
          : (bearing * PI) / 180;
    c.rotate(bank);
    const elapsed = brake ? k - run.brakeAt : 0;
    if (brake) {
      const [reach, fill] = canopy.sample(elapsed / 180);
      c.save();
      c.rotate(
        -0.32 * Math.sign(wind[u < 40 ? 0 : 1]) * fill + 0.05 * sin(t * 5),
      );
      c.scale(0.1 + 0.9 * fill, reach);
      for (let j = -3; j <= 3; j++)
        line("#f9edc2", 1, 0, 10, j * 11, 45 - 7 * Math.abs(j / 3));
      path(
        "M-33 39Q-6 40 33 39Q34 68 2 72Q-29 69 -33 39Z",
        "#ad3c2c",
        navy,
        1.5,
      );
      for (let j = -3; j < 3; j++) {
        const x = j * 11,
          y = 43 - 6 * Math.abs(j / 3),
          h = 14 + 11 * fill - 5 * Math.abs(j + 0.5);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 5, y - 5, x + 11, y);
        c.bezierCurveTo(x + 13, y + h, x + 8, y + h + 5, x + 4, y + h);
        c.lineTo(x, y);
        c.fillStyle = j % 2 ? "#cf3928" : "#fff1d1";
        c.fill();
        c.strokeStyle = "#77352e";
        c.lineWidth = 1;
        c.stroke();
        line("#ffecb799", 2, x + 7, y + 4, x + 6, y + h * 0.68);
      }
      c.restore();
    }
    cast.part(c, cell, [0, 0], cell[2] * size, { pivot: [center, 0.56] });
    c.restore();
    rect(0, 0, W, 61, navy);
    label(T("风中纸翼", "Folded Tides"), 17, 30, phone ? 21 : 25);
    label("0" + (level + 1) + " / 03", W * 0.45, 30, 15, lime, "center");
    label(T("试投 ", "Tries ") + attempts, W - 81, 30, 15, cream, "right");
    rect(W - 64, 10, 49, 40, "#365c71", 8);
    label(T("EN", "中"), W - 39, 30, 16, cream, "center");
    let msg = T(
      "瞄准绿靶。投出后再按一次开减速伞。",
      "Aim at green. Tap launch again to brake.",
    );
    if (mode === "fly") msg = T("飞行高度  ", "Height  ") + z.toFixed(1);
    else if (mode === "hit")
      msg =
        level === 2
          ? T("全线投递成功！", "All three delivered!")
          : T("命中！准备下一岛。", "On target. Next island awaits.");
    else if (old) {
      const a = old.y - off,
        b = old.x - d;
      msg =
        T("上次偏差 ", "Last miss ") +
        (a > 0 ? T("右 ", "R ") : T("左 ", "L ")) +
        Math.abs(a).toFixed(1) +
        (b > 0 ? T("  远 ", "  long ") : T("  近 ", "  short ")) +
        Math.abs(b).toFixed(1);
    }
    rect(W / 2 - (phone ? 213 : 269), 72, phone ? 426 : 538, 35, navy, 17);
    label(msg, W / 2, 90, phone ? 15 : 17, cream, "center");
    const by = base + 29;
    rect(0, by, W, H - by, navy);
    const guide = [
      T("偏航 ", "Yaw ") + (bearing > 0 ? "+" : "") + bearing + "°",
      T("仰角 ", "Pitch ") + angle + "°",
    ];
    label(guide[0], W * 0.25, by + 23, 19, mist, "center");
    label(guide[1], W * 0.75, by + 23, 19, mist, "center");
    if (phone)
      label(
        T(
          "白虚线 无风 · 红线 上次 · 箭头 风向",
          "Dashes calm · red last · arrows wind",
        ),
        W / 2,
        by + 54,
        14,
        cream,
        "center",
      );
    else
      label(
        T("白虚线 无风 · 红线 上次", "Dashes calm · red last"),
        W / 2,
        by + 23,
        15,
        cream,
        "center",
      );
    const buttons = [
      T("← 左", "← Left"),
      T("右 →", "Right →"),
      T("降低", "Lower"),
      T("抬高", "Raise"),
      mode === "hit"
        ? level === 2
          ? T("再玩", "Replay")
          : T("下一岛", "Next")
        : mode === "fly"
          ? Number.isFinite(run.brakeAt)
            ? T("已开伞", "Deployed")
            : T("开伞", "Brake")
          : T("投出", "Launch"),
    ];
    for (let j = 0; j < 5; j++) {
      let w = phone ? W / 4 : W / 5,
        y = H - 76,
        x = j * w;
      if (phone) {
        if (j < 4) y -= 72;
        else {
          x = 0;
          w = W;
        }
      }
      rect(x + 7, y, w - 14, 58, j === 4 ? red : "#28546c", 12);
      label(buttons[j], x + w / 2, y + 29, 19, cream, "center");
    }
  }
  return {
    width: W,
    height: H,
    ready: cast.ready,
    title: T("风中纸翼", "Folded Tides"),
    lang: zh ? "zh-CN" : "en",
    hint: T("调整方向和角度，空格发射", "Arrows to aim. Space to launch."),
    action,
    tick,
    draw,
    reset,
    layout(w, h) {
      phone = w / h < 1.25;
      W = phone ? 480 : 960;
      H = phone ? 780 : 600;
      return { width: W, height: H };
    },
    status: () =>
      [
        mode,
        level + 1,
        angle,
        bearing,
        attempts,
        zh ? "zh" : "en",
        Number.isFinite(run?.brakeAt) ? "brake" : "free",
      ].join(" "),
  };
}
