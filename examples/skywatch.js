// A scene-independent transfer test. Both observers operate the very same scope.
// No background sheets, portraits, station list or delivery logic.
const directions = [
  { id: "owl", title: "蓝夜剪影", note: "剪纸长袍与守夜鸮" },
  { id: "scope", title: "机械星盘", note: "矮身金属观测器" },
];
function createGame({ ctx: c, rect, text, dot, motion, look, input }) {
  const m = motionKit({ reduced: motion, seed: 314 }),
    figures = figureKit(c, m);
  const zh = /^zh/i.test(navigator.language),
    T = (a, b) => (zh ? a : b);
  const navy = "#0b1835",
    ivory = "#fff2ca",
    aqua = "#76e4dc",
    amber = "#fbb854";
  const profiles = [
    {
      acting: {
        turn: 0.43,
        stiffness: 10,
        damping: 0.63,
        swing: 1.14,
        expression: 1.1,
        weight: 0.47,
      },
      paint: "cut",
      body: 1.16,
      legs: [21, 21],
      arms: [21, 20],
      shoulder: 12,
      waist: 9,
      hem: 18,
      skirt: 20,
      sleeve: 5.5,
      cuff: 8,
      trouser: 5.4,
      coat: "#286093",
      pants: "#172139",
      ink: "#0a132b",
      trim: amber,
      skin: "#e2b963",
      headHeight: 31,
      collar: "wrap",
      details: ["scarf"],
      edge: 0.63,
      breath: 0.95,
      rest: [
        [2, 24],
        [13, 15],
      ],
    },
    {
      acting: {
        turn: 0.67,
        stiffness: 26,
        damping: 1.1,
        swing: 0.035,
        expression: 0.41,
        weight: 1.24,
      },
      paint: "brass",
      body: 0.83,
      legs: [15, 14],
      arms: [19, 23],
      shoulder: 18,
      waist: 15,
      hem: 14,
      skirt: 2,
      sleeve: 7,
      cuff: 5,
      trouser: 8,
      coat: "#dda059",
      pants: "#67554c",
      ink: "#302535",
      trim: aqua,
      skin: "#ffcc71",
      headHeight: 40,
      collar: "ring",
      edge: 1.1,
      details: ["buttons"],
      breath: 0.2,
      cadence: 10,
      rest: [
        [3, 28],
        [17, 6],
      ],
    },
  ];
  let t = 0,
    skin = look === "scope" ? 1 : 0,
    aim,
    found,
    result,
    angle,
    last;
  const goal = [1, 5, 3];
  const rad = (j) => (j - 3) * 0.36 - 1.57;
  const star = (j) => m.socket([544, 385], [302, 0], rad(j));
  function reset() {
    figures.reset();
    t = 0;
    found = 0;
    aim = 3;
    angle = rad(aim);
    last = -2;
    result = "scan";
  }
  reset();
  function tick(dt) {
    t += dt;
    angle = m.mix(angle, rad(aim), 1 - Math.exp(-dt * 12));
  }
  function action(type, key) {
    if (type === "down") {
      if (input.y < 68) {
        skin = 1 - skin;
        return;
      }
      if (input.y > 451)
        key =
          input.x < 363 ? "ArrowLeft" : input.x > 682 ? "ArrowRight" : "Space";
      else {
        let j = Array.from({ length: 7 }, (_, k) => k).find(
          (j) => mDistance(star(j), [input.x, input.y]) < 50,
        );
        if (j !== undefined && found < 3) {
          aim = j;
          result = "scan";
        }
        return;
      }
    } else if (type !== "key") return;
    if (key === "KeyC") {
      skin = 1 - skin;
      return;
    }
    if (found === 3) {
      reset();
      return;
    }
    if (key === "ArrowLeft" || key === "ArrowRight") {
      aim = (aim + (key === "ArrowLeft" ? 6 : 1)) % 7;
      result = "scan";
    }
    if (key === "Space" || key === "Enter") {
      last = t;
      if (aim !== goal[found]) result = "miss";
      else result = ++found === 3 ? "charted" : "record";
    }
  }
  function mDistance(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  function line(a, b, w, col) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  }
  function poly(points, col) {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.fillStyle = col;
    c.fill();
  }
  function owl(g, { acting: a }) {
    const center = 4 * a.yaw;
    poly(
      [
        [-19, -35],
        [-7, -27],
        [13, -29],
        [22, -36],
        [18, -10],
        [2, 1],
        [-16, -6],
      ],
      "#14315a",
    );
    for (let side of [-1, 1]) {
      let x = side * 8 + center;
      dot(x, -17, 9, ivory);
      dot(x, -17, 6, amber);
      dot(x + 2 * a.eyes, -17, 3.6 - 0.6 * a.excitement, navy);
      dot(x + 1, -19, 1.1, ivory);
      const squint = a.blink * 8;
      line(
        [x - 6 * side, -24 - squint * 0.1 - 4 * a.excitement],
        [x + 6 * side, -25],
        2.3,
        navy,
      );
      if (squint > 0.2)
        line(
          [x - 6, -24 + squint * 0.88],
          [x + 6, -24 + squint * 0.88],
          squint * 1.58,
          "#284972",
        );
    }
    poly(
      [
        [center - 3, -12],
        [center + 4, -12],
        [center, -6 + 5 * a.jaw],
      ],
      "#ed7840",
    );
    for (let j = 0; j < 3; j++)
      line([-14 + j * 5, -6], [-11 + j * 5, -3], 1.25, aqua);
  }
  function machine(g, { acting: a }) {
    const lens = 6 * a.yaw,
      signal = a.excitement < -0.08 ? "#ff8059" : aqua;
    line([-10, -25], [-17, -42], 2, amber);
    dot(-17, -42, 3 + Math.abs(a.excitement) * 3, signal);
    rect(-20, -34, 40, 35, "#482f37", 7);
    rect(-18, -32, 36, 28, "#da8d47", 5);
    for (let r of [17, 13, 10, 7])
      dot(
        lens,
        -19,
        r === 7 ? r * (1 - 0.6 * a.blink) : r,
        { 17: "#70452d", 13: "#ffce7a", 10: navy, 7: signal }[r],
      );
    line([lens - 3, -21], [lens + 2, -25], 2, ivory);
    for (let k = 0; k < 3; k++) rect(-15, -24 + k * 5, 5, 2, navy);
  }
  function draw() {
    const g = c.createLinearGradient(0, 0, 0, 456);
    g.addColorStop(0, "#111737");
    g.addColorStop(0.72, "#264778");
    g.addColorStop(1, "#fa997a");
    rect(0, 0, 960, 540, g);
    for (let j = 0; j < 260; j++)
      dot(
        m.random(j) * 960,
        m.random(j + 142) * 363,
        0.55 + 0.75 * Math.abs(Math.sin(j + t)),
        j % 3 ? "#f9fdffbf" : "#a5c4ff",
      );
    for (let layer = 0; layer < 3; layer++) {
      const pts = [[0, 470]];
      for (let j = 0; j <= 48; j++)
        pts.push([
          j * 20,
          306 +
            34 * layer +
            34 * Math.sin(j * 0.4 + layer) -
            45 * m.random(j + layer * 53),
        ]);
      pts.push([960, 470]);
      poly(pts, ["#344369", "#212e53", navy][layer]);
    }
    dot(120, 139, 40, ivory);
    dot(136, 121, 39, "#1e345e");
    for (let j = 0; j < 7; j++) {
      let [x, y] = star(j);
      let color =
        j === aim ? amber : goal.slice(0, found).includes(j) ? aqua : ivory;
      c.beginPath();
      c.arc(x, y, 22, 0, Math.PI * 2);
      c.lineWidth = 1.4;
      c.strokeStyle = color;
      c.stroke();
      for (let r of [0, 1.57])
        line(
          m.socket([x, y], [-10, 0], r),
          m.socket([x, y], [10, 0], r),
          2.6,
          color,
        );
      dot(x, y, 4, color);
      text(j + 1, x, y + 38, "bold 20px monospace", color, "center");
    }
    for (let j = 1; j < found; j++)
      line(star(goal[j - 1]), star(goal[j]), 2, aqua);
    rect(0, 437, 960, 103, navy);
    rect(0, 437, 960, 3, "#d39062");
    text(T("守 夜 星 图", "NIGHT WATCH"), 31, 39, "bold 23px system-ui", ivory);
    text(
      T("依次记录  2 → 6 → 4", "Log  2 → 6 → 4") + "     " + found + " / 3",
      492,
      31,
      "bold 18px monospace",
      ivory,
      "center",
    );
    rect(758, 13, 180, 44, "#273961", 20);
    text(
      T("换人 · C", "Swap · C"),
      848,
      35,
      "bold 20px system-ui",
      aqua,
      "center",
    );
    const origin = [544, 385],
      tip = m.socket(origin, [165, 0], angle);
    line(origin, [503, 437], 9, "#bc7958");
    line(origin, [591, 437], 9, "#bc7958");
    line(tip, m.socket(origin, [266, 0], angle), 2, "#ffe6b989");
    m.place(c, origin, angle, () => {
      rect(-23, -11, 122, 22, amber, 5);
      rect(62, -17, 98, 34, "#244666", 4);
      for (let u of [61, 83, 145, 158]) rect(u, -21, 6, 42, amber, 2);
      rect(164, -17, 5, 34, aqua, 3);
    });
    dot(...origin, 27, navy);
    dot(...origin, 20, amber);
    dot(...origin, 14, "#744432");
    const hand = m.socket(origin, [42, 0], angle + 0.7);
    // A world-space handwheel, unchanged when the character switches.
    const grip = [390, 347];
    line(grip, origin, 5, "#dea152");
    line(grip, hand, 3, "#a3553a");
    dot(...grip, 15, "#a95b37");
    const active = !skin;
    figures.paint({
      x: active ? 315 : 329,
      y: 436,
      height: active ? 204 : 172,
      time: t,
      actorId: skin,
      design: profiles[skin],
      wind: 0.5 * Math.sin(t * 2) + 0.9 * Math.sin(angle - rad(aim)),
      talk: Math.max(0, 1 - (t - last) * 1.7),
      headFacing: t - last < 0.49 ? 0 : aim <= 1 ? -1 : 1,
      aim: grip,
      reach: 1,
      lookAt: tip,
      mood: (result === "miss" ? -1 : 1) * Math.max(0, 1 - (t - last)),
      drawHead: active ? owl : machine,
    });
    const keyText =
      found === 3
        ? T("已成图 · 再来", "Charted · Replay")
        : result === "miss"
          ? T("偏离 · 再瞄准", "Miss · Retry")
          : T("记录 · 空格", "Log · Space");
    for (const [x, str] of [
      [231, "←"],
      [520, keyText],
      [819, "→"],
    ]) {
      rect(x - 106, 460, 212, 58, x === 520 ? amber : "#283f6c", 21);
      text(
        str,
        x,
        489,
        "bold 22px system-ui",
        x === 520 ? navy : ivory,
        "center",
      );
    }
  }
  return {
    width: 960,
    height: 540,
    title: T("守夜星图", "Night Watch"),
    hint: T("左右调整，空格记录，C 换人", "Arrows, Space to log, C to swap"),
    tick,
    action,
    draw,
    reset,
    status: () => [result, found, aim + 1, skin].join(" "),
  };
}
