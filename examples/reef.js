// Reef keeper. Two articulated arms tend a reef. No dispatch code or bitmap assets.
const directions = [
  { id: "ink", title: "潮池修复师", note: "深海剪影和发光珊瑚" },
];
function createGame({ ctx: c, rect, dot, text, input, motion }) {
  const m = motionKit({ reduced: motion, seed: 81 });
  const clips = m.timeline({
    plant: { contact: 0.38, hold: 0.14, end: 1.06 },
    retreat: { contact: 0.16, hold: 0.02, end: 0.5 },
  });
  const zh = /^zh/i.test(navigator.language),
    T = (a, b) => (zh ? a : b);
  const sites = [
    [174, 323],
    [385, 381],
    [569, 286],
    [781, 341],
  ];
  let t = 0,
    selected = 0,
    planted = new Set(),
    fault = false;
  const line = (a, b, w, col) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  };
  const base = (j) => [j < 2 ? 285 : 672, 131 + Math.sin(t * 2 + j) * 6];
  function reset() {
    clips.clear();
    t = selected = 0;
    planted.clear();
    fault = false;
  }
  function restore(j) {
    if (clips.sample("arm", t)) return;
    if (planted.size === 4) {
      reset();
      return;
    }
    fault = planted.has(j);
    selected = j;
    clips.start("arm", fault ? "retreat" : "plant", t, { j });
  }
  function coral(x, y, h, a, depth) {
    let end = [x + h * Math.cos(a), y + h * Math.sin(a)];
    line([x, y], end, depth * 2.3, "#ef7978");
    if (depth > 1)
      for (let dir of [-1, 1])
        coral(
          ...end,
          h * 0.66,
          a + dir * 0.46 + 0.1 * Math.sin(t * 2 + x * 0.01),
          depth - 1,
        );
    else dot(...end, 4, "#ffdf96");
  }
  return {
    reset,
    width: 960,
    height: 540,
    lang: zh ? "zh-CN" : "en",
    title: T("潮池修复师", "Reef keeper"),
    hint: T("点选礁石，种下珊瑚", "Tap the rocks to grow coral"),
    tick(dt) {
      t += dt;
      const ev = clips.sample("arm", t);
      if (ev?.name === "plant" && ev.arrived) planted.add(ev.data.j);
    },
    action(type, k) {
      if (type === "down") {
        const j = sites.findIndex(
          ([x, y]) => Math.hypot(input.x - x, input.y - y) < 72,
        );
        if (j >= 0 || planted.size === 4) restore(j);
      }
      if (type === "key" && /^Digit[1-4]$/.test(k)) restore(+k.at(-1) - 1);
    },
    status: () =>
      [
        fault ? "occupied" : planted.size === 4 ? "bloom" : "reef",
        planted.size,
        selected + 1,
      ].join(" "),
    draw() {
      const water = c.createLinearGradient(0, 0, 0, 540);
      water.addColorStop(0, "#36c3ad");
      water.addColorStop(0.46, "#105375");
      water.addColorStop(1, "#101635");
      rect(0, 0, 960, 540, water);
      for (let k = 0; k < 12; k++)
        line(
          [k * 100, 0],
          [k * 100 - 160 + Math.sin(t + k) * 25, 470],
          48,
          "#abf7dd0e",
        );
      for (let k = 0; k < 110; k++) {
        let [x, y] = m.drift(k, t, {
          bounds: [0, 0, 960, 540],
          velocity: [-9, -36],
          sway: 9,
        });
        dot(x, y, 1 + (k % 3), "#8ee7d679");
      }
      for (let k = 0; k < 19; k++) {
        let [x, y] = m.drift(k, t, {
          bounds: [0, 164, 960, 102],
          velocity: [42, 0],
          sway: 13,
        });
        line([x - 18, y + Math.sin(t * 6 + k) * 5], [x, y], 3, "#58aeae");
        line([x - 8, y], [x + 10, y], 8, "#59aaa9");
      }
      sites.forEach(([x, y], j) => {
        rect(x - 79, y - 4, 158, 270, "#0d3045", 36);
        rect(x - 68, y, 136, 20, "#30777c", 12);
        if (planted.has(j)) coral(x, y, 42, -Math.PI / 2, 4);
        else {
          dot(x, y, 21, "#ffd278");
          text(j + 1, x, y, "bold 22px system-ui", "#193442", "center");
        }
      });
      const ev = clips.sample("arm", t);
      for (const j of [0, 2]) {
        const start = base(j),
          active = ev && Math.floor(ev.data.j / 2) === j / 2;
        const end = active ? sites[ev.data.j] : null;
        const idle = [start[0] + Math.sin(t * 2 + j) * 19, start[1] + 97];
        const chain = m.chain(
          start,
          active ? m.point(idle, end, ev.reach) : idle,
          j ? [119, 127] : [147, 141],
          j ? -1 : 1,
        );
        for (const [a, b] of [
          [start, chain.joint],
          [chain.joint, chain.tip],
        ]) {
          line(a, b, 22, "#111f35");
          line(a, b, 15, "#f79754");
          line(m.point(a, b, 0.15), m.point(a, b, 0.68), 6, "#ffe3a1");
        }
        for (const p of [start, chain.joint, chain.tip]) {
          dot(...p, 15, "#132540");
          dot(...p, 9, "#7de6ca");
        }
        const [x, y] = chain.tip;
        for (const sign of [-1, 1])
          line(
            [x + sign * 6, y],
            [x + sign * (active && ev.arrived ? 24 : 12), y + 14],
            5,
            "#ffe6a7",
          );
        if (active && !ev.arrived && !fault) dot(x, y + 10, 8, "#fa6b6a");
        rect(start[0] - 51, start[1] - 33, 102, 44, "#172641", 20);
        dot(start[0] + (j ? -14 : 14), start[1] - 11, 10, "#cdfad2");
      }
      for (let j = 0; j < 60; j++) {
        let x = j * 17;
        line(
          [x, 540],
          [x + 14 * Math.sin(t * 1.6 + j), 510 - 31 * (1 + Math.cos(j * 77))],
          8,
          "#154451",
        );
      }
      rect(26, 26, 908, 55, "#101735cc", 20);
      text(this.title, 51, 53, "bold 26px system-ui", "#fceaba");
      text(
        planted.size + " / 4",
        902,
        53,
        "bold 24px monospace",
        "#ffda6e",
        "right",
      );
      text(
        planted.size === 4
          ? T("潮池开花了 · 点按重来", "Reef in bloom · tap to restart")
          : fault
            ? T("这块礁石已经长出珊瑚了", "Already planted")
            : this.hint,
        480,
        482,
        "bold 24px system-ui",
        "#fcf2cd",
        "center",
      );
    },
  };
}
