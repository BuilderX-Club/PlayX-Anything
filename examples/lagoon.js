// The Glass Marsh. Discrete ecological indices for a fictional reserve.
// No field measurements. A season uses ten smaller predator-prey steps.
const directions = [
  { id: "sun", title: "落日潮滩", note: "水面余晖与群鸟的长影。" },
];
function estuary() {
  const regions = [
    {
      fish: 56,
      birds: 9,
      grass: 43,
      funds: 10,
      flow: [2, 0, -8, -8, -4, 0, 1, -5],
      goal: [38, 7, 55],
    },
    {
      fish: 34,
      birds: 13,
      grass: 32,
      funds: 11,
      flow: [-7, -3, 2, 0, -6, -4, 0, -5],
      goal: [40, 6, 55],
    },
    {
      fish: 84,
      birds: 4,
      grass: 60,
      funds: 10,
      flow: [0, -3, -14, -9, 2, 1, -6, -1],
      goal: [45, 9, 60],
    },
  ];
  function initial(i) {
    const { fish, birds, grass, funds } = regions[i];
    return { fish, birds, grass, funds, i, season: 0, phase: "active" };
  }
  function step(s, choice) {
    const costs = [0, 2, 1, 2, 2],
      cost = costs[choice];
    if (s.phase !== "active" || cost === undefined || s.funds < cost) return s;
    if (choice === 4 && (s.nursery > 0 || s.season > 5)) return s;
    const nursery = choice === 4 ? 2 : Math.max(0, (s.nursery || 0) - 1);
    let { fish, birds, grass, i, season, funds } = s;
    const { flow, goal } = regions[i];
    grass = Math.min(
      90,
      Math.max(
        5,
        grass +
          flow[season] +
          (choice === 1 ? 13 : 0) +
          (s.nursery === 1 ? 22 : 0),
      ),
    );
    if (choice === 3) birds += 2.5;
    const capacity = 19 + grass * 1.16 - (nursery ? 11 : 0);
    let caught = 0,
      born = 0;
    for (let n = 0; n < 10; n++) {
      const growth = 0.94 * fish * (1 - fish / capacity);
      const eaten = 0.05 * fish * birds * (choice === 2 ? 0.24 : 1);
      born += growth / 10;
      caught += eaten / 10;
      fish = Math.max(0, fish + (growth - eaten) / 10);
      birds = Math.max(0, birds + (0.14 * eaten - 0.205 * birds) / 10);
    }
    const time = season + 1,
      meets = fish >= goal[0] && birds >= goal[1] && grass >= goal[2];
    const phase =
      fish < 14
        ? "crash"
        : birds < 2.6
          ? "gone"
          : time < flow.length
            ? "active"
            : meets
              ? "balanced"
              : "short";
    return {
      fish,
      birds,
      grass,
      funds: funds - cost,
      i,
      season: time,
      phase,
      nursery,
      capacity,
      caught,
      born,
    };
  }
  return { regions, initial, step };
}
// The strike represents the previous model step; it cannot alter the catch count.
function egretCues() {
  const feed = poseKit(
    [
      { id: 0, ticks: 8 },
      { id: 1, ticks: 10 },
      { id: 2, ticks: 7 },
      { id: 3, ticks: 8 },
      { id: 4, ticks: 10 },
      { id: 1, ticks: 9 },
      { id: 5, ticks: 22 },
      { id: 0, ticks: 20 },
    ],
    { loop: false },
  );
  const watch = poseKit(
    [
      { id: 0, ticks: 132 },
      { id: 1, ticks: 45 },
    ],
    { loop: true },
  );
  return (feast, age, clock, reduced) => {
    if (reduced) return { id: feast ? 1 : 0, ripple: 0 };
    const live = feast && age < feed.duration;
    const id = (live ? feed.sample(age) : watch.sample(clock)).frame.id;
    const ripple = live ? Math.max(0, Math.min(1, (age - 25 / 60) / 0.64)) : 0;
    return { id, ripple };
  };
}
function createGame({ ctx: c, rect, text, dot, input, look, cue, motion }) {
  const bg = backdropKit("marsh"),
    lab = estuary();
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const ink = "#153b3c",
    sand = "#f8efd8",
    orange = "#ae4324",
    green = "#36765c",
    sea = "#236b91";
  const events = [
    ["守望", "Observe"],
    ["修复草滩", "Restore"],
    ["禁捕浅湾", "Shelter"],
    ["迎回白鹭", "Invite"],
  ];
  const what = [
    [
      "不消耗经费，潮汐依旧改变草滩。",
      "No cost. The tide still reshapes the marsh.",
    ],
    ["草滩 +13，提高鱼群承载量。", "Add 13 habitat. Fish capacity rises."],
    [
      "本季为鱼群遮蔽，白鹭会少吃。",
      "Protect fish this season. Birds get less food.",
    ],
    ["引回鸟群，增加捕食压力。", "Invite birds. More fish will be eaten."],
  ];
  const places = [
    ["暮潮湾", "Amber Bay"],
    ["枯水汀", "Low Water"],
    ["北风渚", "North Wind"],
  ];
  let hist,
    pick,
    t = 0,
    changed = -4,
    small = false,
    banner = 0;
  const cur = () => hist.at(-1);
  function reset() {
    hist = [lab.initial(0)];
    pick = 0;
    t = 0;
    changed = -4;
    banner = 0;
  }
  reset();
  function begin(i) {
    hist = [lab.initial(i)];
    pick = 0;
    changed = t;
    banner = 0;
  }
  function commit() {
    const s = cur();
    if (s.phase !== "active") {
      begin(s.phase === "balanced" ? (s.i + 1) % 3 : s.i);
      return;
    }
    const n = lab.step(s, pick);
    if (n === s) return;
    hist.push(n);
    changed = t;
    cue(246, n.phase === "balanced" ? 850 : 355, 110);
    pick = 0;
    banner = 0;
  }
  const brush = ribbonKit(c);
  function choose(k) {
    if (k === 4 && (cur().nursery > 0 || cur().season > 5)) return;
    if (cur().phase !== "active") return;
    if ([0, 2, 1, 2, 2][k] > cur().funds) {
      banner = t + 1.4;
      return;
    }
    pick = k;
    banner = 0;
  }
  function undo() {
    if (hist.length > 1) {
      hist.pop();
      changed = t - 2;
      pick = 0;
      banner = 0;
    }
  }
  const C = () => (small ? 420 : 675),
    H = () => (small ? 356 : 625);
  function action(type, key) {
    if (type === "key") {
      if (/^Digit[1-5]$/.test(key)) choose(+key.at(-1) - 1);
      if (key === "Space" || key === "Enter") commit();
      if (key === "Backspace" || key === "KeyU") undo();
      if (key === "KeyL") zh = !zh;
      return;
    }
    if (type !== "down") return;
    if (input.x >= 16 && input.x < 249 && input.y >= 87 && input.y <= 136) {
      choose(pick === 4 ? 0 : 4);
      return;
    }
    if (input.x > C() - 78 && input.x < C() && input.y < 68) {
      zh = !zh;
      return;
    }
    let x = input.x - (small ? 0 : 675),
      y = (input.y - (small ? 356 : 0)) * (small ? 625 / 451 : 1);
    if (x < 0 || x > 420 || y < 0 || y > 625) return;
    if (y > 530) {
      if (x < 98) undo();
      else commit();
    } else if (y >= 319 && y < 473)
      choose(Math.floor((y - 319) / 77) * 2 + (x >= 210 ? 1 : 0));
  }
  function label(str, x, y, size, col = ink, align = "left", bold = 640) {
    text(str, x, y, bold + " " + size + "px system-ui", col, align);
  }
  function line(p, col, width = 1) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.stroke();
  }
  function fill(p, col) {
    c.fillStyle = col;
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.closePath();
    c.fill();
  }
  function fish(x, y, z, j) {
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    const beat = motion ? 0 : t * 7;
    const flap = 4 * Math.sin(j + beat);
    const spine = brush.sample(
      Array.from({ length: 12 }, (_, i) => [
        11 - i * 2.15,
        i * 0.29 * Math.sin(j + beat - 2.4 + i * 0.22),
      ]),
      1.8,
    );
    brush.paint(spine, "#0e343c75", (u) => 10 * Math.sin(Math.PI * u), 5);
    fill([-9, 0, -21, flap - 7, -18, flap + 7], j % 2 ? "#ef8450" : ink);
    c.beginPath();
    c.moveTo(-12, 0);
    c.quadraticCurveTo(-6, -9, 12, 0);
    c.quadraticCurveTo(-6, 9, -12, 0);
    c.fillStyle = j % 2 ? "#ffc47a" : "#224d50";
    c.fill();
    brush.paint(
      spine,
      j % 2 ? "#e89047" : "#377773",
      (u) => 9 * Math.pow(Math.sin(Math.PI * u), 0.6),
    );
    brush.paint(spine, "#ffedbd", (u) => 1.7 * Math.sin(Math.PI * u), -1.7);
    fill([1, 0, -5, 5 + flap * 0.4, -4, 0], j % 2 ? "#b35531" : "#1b4a50");
    dot(7, -1, 1.3, "#172d38");
    c.restore();
  }
  function crane(x, y, z, j) {
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    const beat = j + (motion ? 0 : t * 4.3);
    c.rotate(Math.sin(beat) * 0.065);
    for (const side of [-1, 1]) {
      const bend = beat + side * 0.28;
      const wing = brush.sample(
        [
          [1, 1],
          [-3 + side * 7, -10 + Math.sin(bend) * 14],
          [-16 + side * 10, -14 + Math.sin(bend - 0.5) * 23],
          [-31 + side * 10, -13 + Math.sin(bend - 0.98) * 32],
        ],
        3,
      );
      brush.paint(
        wing,
        side === -1 ? "#99b9bd" : "#ffefd2",
        (u) => 17 * Math.sin(Math.PI * u) ** 0.65,
      );
      for (let q = 1; q <= 5; q++) {
        let p = wing[Math.floor((0.36 + 0.09 * q) * (wing.length - 1))];
        const tip = brush.sample(
          [
            [p.x, p.y],
            [p.x - 8, p.y + 3],
            [p.x - 15, p.y + 3 + Math.sin(bend - 1.6) * 7],
          ],
          2,
        );
        brush.paint(
          tip,
          q > 3 ? "#173d46" : side > 0 ? "#f5d9ab" : "#628997",
          (u) => 5 * Math.sin(Math.PI * u),
        );
      }
      if (side === -1) {
        for (let leg of [-1, 1])
          line([-1, 0, -35, 7 + leg * 2, -46, 6 + leg * 2], ink, 1.6);
        brush.paint(
          brush.sample([
            [-20, 2],
            [-6, 1],
            [10, 0],
            [16, -2],
          ]),
          sand,
          (u) => 12 * Math.sin(Math.PI * u),
        );
      }
    }
    line([10, 0, 19, -4, 14, -10, 24, -12], sand, 3);
    dot(24, -12, 3.8, "#fff7db");
    dot(24, -14, 2.3, "#c33e23");
    fill([27, -13, 40, -11, 27, -10], "#583d2a");
    c.restore();
  }
  const egret = backdropKit("lagoon-cast"),
    observeEgret = egretCues();
  function sentinel(x, y, scale, feast) {
    const { id, ripple } = observeEgret(feast, t - changed, t, motion);
    const time = motion ? 0 : t;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    for (let k = 0; k < 3; k++) {
      const r = (time * 0.35 + k * 0.32) % 1;
      c.beginPath();
      c.ellipse(-5, 0, 10 + r * 44, 2 + r * 5, 0, 0, 2 * Math.PI);
      c.lineWidth = 1.1;
      c.strokeStyle = "rgba(253,232,170," + (1 - r) * 0.76 + ")";
      c.stroke();
    }
    const crop = [(id % 3) * 512, Math.floor(id / 3) * 512, 512, 512];
    const root = [
      [282, 465],
      [275, 465],
      [303, 465],
      [289, 455],
      [288, 455],
      [290, 455],
    ][id];
    const pivot = [root[0] / 512, root[1] / 512];
    c.imageSmoothingQuality = "high";
    c.save();
    c.beginPath();
    c.rect(-79, 2, 150, 34);
    c.clip();
    c.globalAlpha = 0.17;
    c.scale(1, -0.41);
    egret.part(c, crop, [0, 0], 138, { pivot });
    c.restore();
    egret.part(c, crop, [0, 0], 138, { pivot });
    // The bill contact is at x=62 in the fourth drawing. The growing wake stays there after recovery.
    if (ripple > 0 && ripple < 1) {
      const bx = ((62 - 289) * 138) / 512;
      c.beginPath();
      c.ellipse(bx, 2, 2 + ripple * 36, 1 + ripple * 6, 0, 0, Math.PI * 2);
      c.lineWidth = 1.2;
      c.strokeStyle = "rgba(255,231,181," + (1 - ripple) + ")";
      c.stroke();
      for (let j = 0; j < 5; j++) {
        const v = Math.min(1, ripple * (2.5 + j * 0.4));
        if (v < 1)
          dot(
            bx + (j - 2) * 7 * v,
            1 - (8 + j) * 4 * v * (1 - v),
            1.3 * (1 - v),
            sand,
          );
      }
    }
    line([-26, 2, -2, 1, 16, 2], "#ffdeaa99", 1.2);
    c.restore();
  }
  function paint() {
    const w = C(),
      h = H(),
      s = cur(),
      old = hist.at(-2) || s;
    const f = Math.min(1, (t - changed) * 1.55),
      amount = (k) => old[k] + (s[k] - old[k]) * f;
    rect(0, 0, w, h, ink);
    bg.paint(c, 0, 0, w, h, 0.42, 0.48);
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    // Slide the caustic reflection, leaving the shore and sky immobile.
    if (!motion) {
      c.save();
      c.globalAlpha = 0.2;
      for (let k = 0; k < 16; k++) {
        const y = h * (0.49 + 0.016 * k),
          shift = Math.sin(t * 1.2 + k * 1.25) * 0.018;
        c.save();
        c.beginPath();
        c.rect(0, y, w, 2.7);
        c.clip();
        bg.paint(c, shift * w, 0, w, h, 0.42, 0.48);
        c.restore();
      }
      c.restore();
    }
    const tint = ["#ffd0830a", "#454b4320", "#70344830", "#22527748"][
      s.season % 4
    ];
    rect(0, 0, w, h, tint);
    const light = c.createLinearGradient(0, h * 0.48, 0, h);
    light.addColorStop(0, "#16474b00");
    light.addColorStop(1, "#032f3ad4");
    rect(0, h * 0.45, w, h * 0.55, light);
    for (let k = 0; k < 123; k++) {
      let y = h * (0.46 + (0.47 * ((k * 67) % 127)) / 127),
        x = (k * 143.89 + Math.sin(k + (motion ? 0 : t) * 0.68) * 11) % w;
      line(
        [x, y, x + 9 + Math.sin((motion ? 0 : t) + k) * 7, y],
        k % 3 ? "#f5ebc669" : "#5ce6da56",
        1.25,
      );
    }
    const time = motion ? 0 : t;
    for (let j = 0; j < Math.round(amount("fish") * 0.32); j++) {
      let u = (j * 67 + time * 29 + 20) % (w + 60),
        y =
          h * (0.62 + (0.21 * ((j * 17) % 23)) / 23) +
          9 * Math.sin(j * 2 + time);
      fish(u - 30, y, 0.72 + (j % 5) * 0.08, j);
    }
    for (let j = 0; j < Math.round(amount("birds") * 0.68); j++) {
      let x = ((j * 122 + time * 19 + 88) % (w + 120)) - 65,
        y =
          h * (0.25 + (0.24 * ((j * 39) % 17)) / 17) +
          Math.sin(time * 0.8 + j) * 8;
      crane(x, y, (0.48 + (j % 4) * 0.13) * (small ? 0.76 : 1), j);
    }
    if (amount("birds") > 2.6)
      sentinel(w * 0.78, h * 0.81, small ? 0.99 : 1.54, (s.caught || 0) > 4);
    if (s.nursery || pick === 4) {
      for (let j = 0; j < 13; j++) {
        let x = w * (0.26 + 0.038 * j),
          y = h * (0.725 + 0.038 * Math.sin(j * 0.8));
        line([x - 6, y, x + 7, y], "#ffeba694", 1.4);
        line([x, y, x + 1, y - 9], "#492c23", 2);
        dot(x, y - 8, 3.4, "#ffbd57");
        for (let side of [-1, 1])
          line(
            [x, y - 5, x + side * 4, y - 10 - (s.nursery === 1 ? 12 : 3)],
            "#add9a1",
            2,
          );
      }
    }
    for (let k = 0; k < Math.round(amount("grass") * 1.7); k++) {
      const x = k % 2 ? w - ((k * 8.2) % (0.24 * w)) : (k * 8.2) % (0.24 * w),
        y = h - 11;
      const len = h * (0.06 + (0.17 * ((k * 21) % 47)) / 47);
      let sway = Math.sin(time * 1.74 + x * 0.035) * 11;
      line(
        [x, y, x - 8, y - len * 0.64, x - 16 + sway, y - len],
        ["#214944", "#49775d", "#a1ad68"][k % 3],
        2.6,
      );
      if (k % 4 === 0)
        line(
          [x - 16 + sway, y - len, x - 19 + sway, y - len - 12],
          "#d89750",
          4,
        );
    }
    c.restore();
    rect(16, 16, small ? 227 : 265, 65, "#103d3ce8", 12);
    label(T("潮间八季", "Eight Tides"), 29, 38, 22, sand);
    label("0" + (s.i + 1) + "    " + T(...places[s.i]), 29, 63, 14, "#f4d399");
    if (s.phase === "active") {
      rect(16, 87, 231, 45, pick === 4 ? "#b35324" : "#103d3ce6", 10);
      label(
        s.nursery
          ? T(
              "苗圃 · " + s.nursery + " 季后草滩 +22",
              "Nursery +22 in " + s.nursery + " turns",
            )
          : s.season > 5
            ? T("已过育苗期", "Planting closed")
            : T("5   围滩育苗   −2", "5   Plant nursery   −2"),
        30,
        109,
        16,
        sand,
      );
    }
    rect(w - 66, 18, 51, 39, "#143735dd", 10);
    label(zh ? "EN" : "中", w - 40, 37, 15, sand, "center");
    rect(w * 0.5 - 149, h - 54, 298, 37, "#0a3534e8", 18);
    const captions = {
      active: T(
        "鱼群低于 14 或鹭群低于 2.6 即失败",
        "Keep fish ≥ 14 and birds ≥ 2.6",
      ),
      balanced: T("湿地恢复平衡", "The marsh is in balance"),
      gone: T("鹭群离开了海湾", "The herons have left"),
      crash: T("鱼群崩溃", "The shoal collapsed"),
      short: T("八季结束，仍未达到目标", "Eight seasons. Goals unmet."),
    };
    label(captions[s.phase], w / 2, h - 36, 15, sand, "center");
  }
  function panel() {
    let s = cur(),
      reg = lab.regions[s.i],
      next = lab.step(s, pick),
      active = s.phase === "active",
      ok = s.phase === "balanced";
    rect(0, 0, 420, 625, sand);
    label(
      T(
        "第 " + Math.min(8, s.season + 1) + " 季  /  共 8 季",
        "Season " + Math.min(8, s.season + 1) + " / 8",
      ),
      21,
      34,
      22,
    );
    label(T("经费 ", "Budget ") + s.funds, 394, 34, 20, orange, "right");
    const value = reg.flow[s.season] || 0;
    label(
      active
        ? T("潮汐对草滩的影响   ", "Tide on habitat   ") +
            (value >= 0 ? "+" : "") +
            value
        : T("本湾结算", "End of season"),
      21,
      72,
      17,
    );
    label(
      T("当前    →    预测", "Now    →    Next"),
      222,
      108,
      15,
      ink,
      "center",
    );
    label(T("终局目标", "Goal"), 391, 108, 15, ink, "right");
    ["fish", "birds", "grass"].forEach((k, j) => {
      let y = 141 + j * 37,
        col = [sea, orange, green][j];
      dot(27, y, 5, col);
      label(
        [T("鱼群", "Fish"), T("鹭群", "Herons"), T("草滩", "Habitat")][j],
        43,
        y,
        18,
      );
      label(s[k].toFixed(1), 193, y, 18, col, "right");
      label("→", 221, y, 16);
      label(next[k].toFixed(1), 249, y, 18, col);
      label(
        (s[k] >= reg.goal[j] ? "✓ " : "≥ ") + reg.goal[j],
        392,
        y,
        17,
        s[k] >= reg.goal[j] ? green : ink,
        "right",
      );
    });
    rect(20, 242, 380, 62, "#e8dfc6", 5);
    for (let j = 0; j < 9; j++)
      line([28 + 45 * j, 246, 28 + 45 * j, 300], "#d0c5ad");
    for (const [k, col, scale] of [
      ["grass", green, 0.53],
      ["fish", sea, 0.53],
      ["birds", orange, 1.8],
    ]) {
      let coords = hist.flatMap((row, j) => [
        28 + 45 * j,
        299 - row[k] * scale,
      ]);
      line(coords, col, 2.6);
      dot(coords.at(-2), coords.at(-1), 4, col);
      if (active) {
        line(
          [...coords.slice(-2), 28 + 45 * hist.length, 299 - next[k] * scale],
          col,
          1.1,
        );
      }
    }
    for (let j = 0; j < 4; j++) {
      const x = 20 + 194 * (j % 2),
        y = 321 + 77 * Math.floor(j / 2),
        cost = [0, 2, 1, 2][j];
      rect(x, y, 186, 65, pick === j ? ink : "#e5dac1", 10);
      label(
        j + 1 + "  " + T(...events[j]),
        x + 12,
        y + 32,
        18,
        pick === j ? sand : ink,
      );
      label(
        cost ? "−" + cost : "0",
        x + 174,
        y + 32,
        16,
        pick === j ? "#f9cc76" : cost > s.funds ? orange : ink,
        "right",
      );
    }
    label(
      banner > t
        ? T("经费不足", "Insufficient funds")
        : active
          ? pick === 4
            ? T(
                "占用两季鱼群容量，第三季草滩 +22",
                "Less fish space for 2 turns. +22 on turn 3.",
              )
            : T(...what[pick])
          : T(
              "可撤回一季，试试其他方案。",
              "Undo a turn to try another strategy.",
            ),
      210,
      500,
      16,
      ink,
      "center",
    );
    rect(20, 533, 75, 69, "#dcd0b1", 12);
    label(T("撤回", "Undo"), 58, 567, 18, ink, "center");
    rect(104, 533, 296, 69, ok ? green : "#a74427", 12);
    label(
      active
        ? T("度过这一季", "Commit season")
        : ok
          ? s.i === 2
            ? T("全境复苏 · 再玩", "Restored · Replay")
            : T("下一片湿地", "Next marsh")
          : T("重试本湾", "Retry bay"),
      252,
      567,
      22,
      sand,
      "center",
    );
  }
  return {
    title: T("潮间八季", "Eight Tides"),
    lang: zh ? "zh-CN" : "en",
    background: ink,
    width: 1095,
    height: 625,
    hint: T("选择行动后度过季节", "Choose and commit a season"),
    ready: Promise.all([bg.ready, egret.ready]),
    reset,
    action,
    tick(dt) {
      t += dt;
    },
    layout(w, h) {
      small = w / h < 1.14;
      return small ? { width: 420, height: 807 } : { width: 1095, height: 625 };
    },
    status: () =>
      [
        cur().phase,
        cur().i + 1,
        cur().season,
        pick,
        cur().funds,
        cur().nursery || 0,
      ].join(" "),
    draw() {
      paint();
      c.save();
      c.translate(small ? 0 : 675, small ? 356 : 0);
      if (small) c.scale(1, 451 / 625);
      panel();
      c.restore();
    },
  };
}
