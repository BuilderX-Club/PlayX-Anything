// Crane Press. Semantic and sound blocks remain independent until the print matches.
const directions = [
  { id: "paper", title: "竹纸", note: "水青山影与朱砂印" },
  { id: "dusk", title: "暮雪", note: "晚霞下的古塔与木版" },
];
const movableType = [
  ["清", "氵", "青", "qīng", "□水", "clear water"],
  ["晴", "日", "青", "qíng", "□天", "sunny day"],
  ["情", "忄", "青", "qíng", "心□", "mood"],
  ["睛", "目", "青", "jīng", "眼□", "eye"],
  ["请", "讠", "青", "qǐng", "□问", "may I ask"],
  ["泡", "氵", "包", "pào", "气□", "bubble"],
  ["抱", "扌", "包", "bào", "拥□", "embrace"],
  ["跑", "足", "包", "pǎo", "奔□", "run"],
  ["饱", "饣", "包", "bǎo", "吃□", "full"],
  ["湖", "氵", "胡", "hú", "□泊", "lake"],
  ["蝴", "虫", "胡", "hú", "□蝶", "butterfly"],
];
const pressOrders = [
  [[0, 2, 1], [1, 0, 2], [0, 1, 2], 1],
  [[6, 5, 7], [2, 0, 1], [0, 1, 2], 2],
  [[0, 5, 9], [0, 1, 2], [2, 0, 1], 2],
  [[1, 8, 10], [1, 2, 0], [2, 1, 0], 3],
  [[4, 3, 6], [2, 0, 1], [2, 1, 0], 3],
  [[9, 2, 7], [2, 0, 1], [1, 2, 0], 4],
];
function pressRules(round) {
  const [ids, left, right, limit] = pressOrders[round];
  const targets = ids.map((j) => movableType[j]);
  const rows = [left, right].map((p, k) => p.map((j) => targets[j][k + 1]));
  const history = [];
  function aligned(j) {
    return rows[0][j] === targets[j][1] && rows[1][j] === targets[j][2];
  }
  function progress() {
    return targets.filter((_, j) => aligned(j)).length;
  }
  function state() {
    return progress() === 3
      ? round === pressOrders.length - 1
        ? "done"
        : "pass"
      : history.length === limit
        ? "lost"
        : "set";
  }
  const linked = () => history.some((p) => p[2] === 2);
  function swap(k, a, b) {
    if (
      state() !== "set" ||
      ![0, 1, 2].includes(k) ||
      ![0, 1, 2].includes(a) ||
      ![0, 1, 2].includes(b) ||
      (k === 2
        ? linked() || rows.some((row) => row[a] === row[b])
        : rows[k][a] === rows[k][b])
    )
      return false;
    history.push([rows[0].slice(), rows[1].slice(), k]);
    for (const row of k === 2 ? rows : [rows[k]])
      [row[a], row[b]] = [row[b], row[a]];
    return true;
  }
  function undo() {
    const prev = history.pop();
    if (prev) {
      rows[0] = prev[0];
      rows[1] = prev[1];
    }
  }
  return {
    linked,
    targets,
    rows,
    limit,
    history,
    swap,
    undo,
    progress,
    state,
    aligned,
  };
}
// The ink reaches the paper before the crane can lift away.
function foldingCues() {
  const seal = tweenKit([
    [0, 31],
    [0.18, 6],
    [0.216, 0],
    [0.275, 0],
    [0.48, 31],
  ]);
  const flight = tweenKit([
    [0, 0, 0],
    [0.16, 2, 4],
    [0.46, 16, -19],
    [0.83, 69, -87],
    [1.24, 162, -215],
  ]);
  const wing = poseKit([
    { id: 1, ticks: 9 },
    { id: 2, ticks: 8 },
    { id: 3, ticks: 7 },
    { id: 4, ticks: 6 },
    { id: 3, ticks: 8 },
  ]);
  const bow = poseKit(
    [
      { id: 5, ticks: 16 },
      { id: 0, ticks: 8 },
      { id: 1, ticks: 12 },
      { id: 2, ticks: 24 },
      { id: 1, ticks: 17 },
    ],
    { loop: false },
  );
  return {
    seal,
    flight,
    pose: (age, done, yes, reduced) => {
      if (reduced) return yes ? 2 : 0;
      if (done && age >= 0) return wing.sample(age).frame.id;
      if (!yes) return 0;
      return age < 0 ? 5 : bow.sample(age).frame.id;
    },
  };
}
function createGame({ ctx: c, input, look, motion, cue = () => {} }) {
  const plate = backdropKit("radicals");
  let cn =
    typeof location === "undefined" ||
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (cn ? a : b);
  let bind = false;
  let round, game, selected, from, time, flight, note, help, dragged, started;
  let w = 1040,
    h = 680,
    small = false;
  const ink = "#243b39",
    clay = "#a83929",
    jade = "#267064",
    gold = "#d89a4e",
    paper = "#fff1d1";
  function resetStage() {
    bind = false;
    game = pressRules(round);
    selected = from = flight = null;
    note = "";
    help = false;
    time = 0;
    dragged = started = false;
  }
  function reset() {
    round = 0;
    resetStage();
  }
  reset();
  function layout(x, y) {
    small = x / y < 1.21;
    w = small ? 420 : 1040;
    h = small ? 785 : 680;
    return { width: w, height: h };
  }
  const col = (j) =>
    w * (small ? 0.13 : 0.17) + ((j + 0.5) * (small ? 0.84 : 0.7) * w) / 3;
  const row = (k) => (small ? 328 : 275) + k * (small ? 105 : 90);
  const width = () => (small ? 98 : 153);
  const height = () => (small ? 86 : 72);
  function hit() {
    for (let k = 0; k < 2; k++)
      for (let j = 0; j < 3; j++)
        if (
          Math.abs(col(j) - input.x) <= width() / 2 &&
          Math.abs(row(k) - input.y) <= height() / 2
        )
          return [k, j];
  }
  function apply(a, b) {
    if (a[0] !== b[0]) {
      note = T("只换同一行的字块。", "Swap within one row.");
      return;
    }
    if (game.swap(bind ? 2 : a[0], a[1], b[1])) {
      flight = { k: bind ? 2 : a[0], a: a[1], b: b[1], time };
      bind = false;
      note = "";
      cue(350, 600, 72, game.state() === "lost" ? "miss" : "action");
    } else
      note = bind
        ? T("两行都需换到不同的字块。", "Both rows need different tiles.")
        : T("相同部件不消耗次数。", "Identical blocks cost nothing.");
    selected = null;
  }
  function advance() {
    if (game.state() === "pass") {
      round++;
      resetStage();
    } else if (game.state() === "done") reset();
    else if (game.state() === "lost") resetStage();
    else help = true;
  }
  function undo() {
    bind = false;
    game.undo();
    selected = flight = from = null;
    note = "";
  }
  function action(type, key) {
    if (type === "key" && key === "KeyL") {
      cn = !cn;
      return;
    }
    if (help) {
      if (type === "down" || type === "key") help = false;
      return;
    }
    if (
      game.state() === "set" &&
      ((type === "key" && key === "KeyB") ||
        (type === "down" &&
          input.y < 65 &&
          input.x >= w - 167 &&
          input.x < w - 76))
    ) {
      if (!game.linked()) {
        bind = !bind;
        selected = from = null;
        note = "";
      }
      return;
    }
    if (type === "key") {
      if (key === "Enter" || key === "Space") advance();
      else if (key === "Backspace" || key === "KeyZ") undo();
      else if (key === "Escape") resetStage();
      else if (/^Digit[1-6]$/.test(key) && game.state() === "set") {
        const i = +key.at(-1) - 1,
          b = [Math.floor(i / 3), i % 3];
        if (selected && selected[0] === b[0]) apply(selected, b);
        else selected = b;
      }
      return;
    }
    if (type === "cancel") {
      from = null;
      started = false;
      return;
    }
    if (type === "down") {
      if (input.y < 70 && input.x > w - 76) {
        cn = !cn;
        return;
      }
      if (input.y >= h - 90) {
        if (input.x < w * 0.255) undo();
        else if (input.x > w * 0.75) resetStage();
        else advance();
        return;
      }
      if (game.state() !== "set") return;
      from = hit();
      started = !!from;
      dragged = false;
      note = "";
      return;
    }
    if (type === "drag" && started) {
      dragged = true;
      return;
    }
    if (type === "up" && started) {
      started = false;
      const b = hit();
      if (b && from) {
        if (dragged && b[1] !== from[1]) apply(from, b);
        else if (selected && b[0] === selected[0]) apply(selected, b);
        else selected = b;
      }
      from = null;
    }
  }
  function box(x, y, a, b, color, r = 0) {
    c.beginPath();
    c.roundRect(x, y, a, b, r);
    c.fillStyle = color;
    c.fill();
  }
  function line(color, d, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.strokeStyle = color;
    c.lineWidth = d;
    c.stroke();
  }
  function fill(color, ...p) {
    c.beginPath();
    for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
    c.fillStyle = color;
    c.fill();
  }
  function disk(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function txt(s, x, y, size, color = ink, max = w, align = "center") {
    c.textBaseline = "middle";
    c.textAlign = align;
    c.font = "bold " + size + 'px Georgia, "Songti SC", "STSong", serif';
    c.fillStyle = color;
    c.fillText(s, x, y, max);
  }
  function rand(n) {
    let a = Math.sin(n * 16.687 + 3) * 17321;
    return a - Math.floor(a);
  }
  function land(t) {
    plate.paint(c, 0, 0, w, h - 146, 0.52, 0.5);
    if (look === "dusk" || round >= 3) box(0, 0, w, h - 146, "#ba4a2025");
    const mist = c.createLinearGradient(0, 0, 0, 148);
    mist.addColorStop(0, "#ffedcbee");
    mist.addColorStop(0.64, "#ffedcbb0");
    mist.addColorStop(1, "#ffedcb00");
    box(0, 0, w, 148, mist);
    for (let i = 0; i < 15; i++) {
      const y = 103 + ((t * (12 + i * 0.9) + rand(i) * 426) % 426),
        x = (w + rand(i + 48) * w + t * 6 + 17 * Math.cos(i + t * 0.7)) % w;
      c.save();
      c.translate(x, y);
      c.rotate(i + 0.4 * t);
      c.scale(1, 0.6 + Math.cos(t * 2 + i) * 0.35);
      fill("#b7553480", -8, 2, -2, -4, 8, 1, 2, 4);
      line("#783c2d78", 0.8, -6, 2, 7, 1);
      c.restore();
    }
  }
  const paperBird = backdropKit("radicals-cast"),
    fold = foldingCues();
  function crane(x, y, j, yes) {
    const done = game.state() === "done",
      changed = flight && (done || j === flight.a || j === flight.b);
    const age = changed
      ? time - flight.time - 0.536 - (done ? 0.22 + j * 0.16 : 0)
      : 2;
    const [dx, dy] = !motion && done ? fold.flight.sample(age) : [0, 0];
    const id = fold.pose(age, done, yes, motion);
    const cuts = [0, 531, 1019, 1536],
      sx = cuts[id % 3],
      sy = id < 3 ? 0 : 512,
      sw = cuts[(id % 3) + 1] - sx;
    const [a, b] = [
      [250, 387],
      [773, 387],
      [1282, 387],
      [258, 818],
      [774, 801],
      [1272, 867],
    ][id];
    c.save();
    c.imageSmoothingQuality = "high";
    c.globalAlpha = Math.min(1, Math.max(0, (y + dy - 53) / 34));
    paperBird.part(
      c,
      [sx, sy, sw, 512],
      [x + dx, y + dy],
      sw * (small ? 0.146 : 0.171),
      { pivot: [(a - sx) / sw, (b - sy) / 512] },
    );
    c.restore();
  }
  function seal(x, y, j, t) {
    const recent = flight && (j === flight.a || j === flight.b) && !motion;
    const q = recent ? (t - flight.time - 0.32) / 0.48 : 1;
    c.save();
    c.translate(x, y);
    c.rotate(-0.13);
    c.lineJoin = "round";
    if (q >= 0.45) {
      box(-11, -11, 22, 22, clay, 2);
      box(-9, -9, 18, 18, paper, 1);
      txt("印", 0, 1, 16, clay);
    }
    if (q >= 0 && q < 1) {
      const [rise] = fold.seal.sample(q * 0.48);
      c.translate(0, -rise);
      c.scale(0.78, 0.78);
      box(-15, -8, 30, 9, "#81342b", 2);
      box(-15, -15, 30, 10, gold, 2);
      box(-8, -38, 16, 24, "#70372e", 6);
      box(-7, -37, 5, 20, "#a95939", 3);
      disk(0, -36, 9, "#9d543a");
      disk(-2, -39, 3, "#f6ae68");
    }
    c.restore();
  }
  function block(k, j) {
    const a = width(),
      b = height(),
      value = game.rows[k][j];
    const active =
      ((bind && selected) || selected?.[0] === k) && selected[1] === j;
    let x = col(j),
      y = row(k);
    if (
      (flight?.k === 2 || flight?.k === k) &&
      (j === flight.a || j === flight.b)
    ) {
      const q = Math.min(1, (time - flight.time) / 0.33),
        target = j === flight.a ? flight.b : flight.a;
      x += (col(target) - x) * (1 - q);
      y += (j === flight.a ? 1 : -1) * Math.sin(q * Math.PI) * 21;
    }
    if (started && dragged && from?.[0] === k && from[1] === j) {
      x = input.x;
      y = input.y;
    }
    box(x - a / 2, y - b / 2 + 6, a, b, "#4a291e", 6);
    box(x - a / 2, y - b / 2, a, b, active ? "#ffd76b" : k ? ink : paper, 6);
    box(
      x - a / 2 + 4,
      y - b / 2 + 4,
      a - 8,
      b - 8,
      k ? "#a7b89f" : "#a85533",
      4,
    );
    box(
      x - a / 2 + 5,
      y - b / 2 + 5,
      a - 10,
      b - 10,
      active ? "#ffd76b" : k ? ink : paper,
      4,
    );
    for (let j = 0; j < 9; j++) {
      const off = rand(j + 13) * a * 0.52;
      line(
        k ? "#ffe9af1c" : "#65402a1f",
        0.75,
        x - a * 0.45 + off,
        y - b * 0.39 + j * 7,
        x - a * 0.32 + off,
        y - b * 0.37 + j * 7,
      );
    }
    for (let side of [-1, 1])
      for (let v of [-1, 1]) {
        const u = x + side * (a / 2 - 10),
          r = y + v * (b / 2 - 10);
        line(
          k ? "#af9165" : "#ae6b42",
          1.2,
          u - 6 * side,
          r,
          u,
          r,
          u,
          r - 6 * v,
        );
      }
    const color = active ? ink : k ? paper : clay;
    txt(value, x, y - 7, small ? 38 : 35, color);
    const desc = k
      ? { 青: "qīng", 胡: "hú", 包: "bāo" }[value]
      : {
          氵: T("水", "water"),
          忄: T("心", "feeling"),
          目: T("眼", "eye"),
          讠: T("言", "speech"),
          日: T("太阳", "sun"),
          扌: T("手", "hand"),
          足: T("脚", "foot"),
          饣: T("食", "food"),
          虫: T("虫", "insect"),
        }[value];
    txt(desc, x, y + b / 2 - 14, small ? 14 : 15, color, a - 16);
    if (!small) txt(j + 1 + k * 3, x - a / 2 + 18, y - b / 2 + 18, 14, color);
  }
  function draw() {
    const t = motion ? 0 : time;
    land(t);
    const pad = small ? 14 : 28;
    txt(
      T("纸鹤字坊", "Crane Press"),
      pad,
      35,
      small ? 25 : 31,
      ink,
      w * 0.4,
      "left",
    );
    txt("0" + (round + 1) + " / 06", w * (small ? 0.48 : 0.57), 36, 17, clay);
    box(w - 166, 13, 88, 42, game.linked() ? ink : bind ? clay : jade, 8);
    txt(
      game.linked()
        ? T("已联印", "Used")
        : bind
          ? T("解开", "Unbind")
          : T("联印 ×1", "Link ×1"),
      w - 122,
      34,
      15,
      paper,
      80,
    );
    box(w - 68, 13, 56, 42, ink, 9);
    txt(T("EN", "中文"), w - 40, 34, 15, paper);
    txt(
      bind
        ? T(
            "联印会同时交换两行，每页一次。",
            "Swap both rows together once per page.",
          )
        : T(
            "同一行拖动换位，也可依次点两块。",
            "Drag or tap two tiles in the same row.",
          ),
      w / 2,
      small ? 78 : 63,
      small ? 17 : 19,
      ink,
      w - 45,
    );
    const y0 = small ? 156 : 132;
    for (let j = 0; j < 3; j++) {
      const x = col(j),
        [ch, meaning, sound, read, phrase, en] = game.targets[j],
        a = small ? 103 : 178;
      const yes = game.aligned(j);
      const ph = small ? 109 : 89;
      box(x - a / 2 + 3, y0 + 5, a, ph, "#38140c5c", 5);
      box(x - a / 2, y0, a, ph, "#ffeac5f2", 3);
      for (const side of [-1, 1]) {
        line(
          "#bc8353",
          1.2,
          x + side * (a / 2 - 5),
          y0 + 17,
          x + side * (a / 2 - 5),
          y0 + ph - 4,
          x + side * (a / 2 - 18),
          y0 + ph - 4,
        );
      }
      box(x - a / 2 - 3, y0 + ph - 2, a + 6, 5, "#7b4631", 2);
      box(x - a / 2, y0, a, 4, clay);
      txt(read, x, y0 + 24, small ? 20 : 21, clay);
      txt(cn ? phrase : en, x, y0 + 53, small ? 20 : 23, ink, a - 9);
      txt(
        yes ? T("已盖印", "Sealed") : T("待配字", "Pair tiles"),
        x,
        y0 + (small ? 85 : 75),
        14,
        yes ? jade : "#866443",
        a - 8,
      );
      line("#87623f", 1.5, x - a * 0.33, y0 - 21, x, y0, x + a * 0.33, y0 - 21);
      crane(x, y0 - 2, j, yes);
      box(
        x - a * 0.46,
        row(1) + height() / 2 + 21,
        a * 0.92,
        small ? 88 : 70,
        yes ? jade : "#eed3a4",
        3,
      );
      if (yes) seal(x + a * 0.46 - 16, row(1) + height() / 2 + 38, j, t);
      const pair = movableType.find(
        (d) => d[1] === game.rows[0][j] && d[2] === game.rows[1][j],
      );
      txt(
        pair ? pair[0] : "·",
        x,
        row(1) + height() / 2 + (small ? 57 : 48),
        small ? 38 : 32,
        yes ? paper : ink,
      );
      txt(
        pair ? pair[3] : T("未收录", "Not listed"),
        x,
        row(1) + height() / 2 + (small ? 89 : 76),
        small ? 15 : 14,
        yes ? paper : ink,
        a * 0.9,
      );
    }
    for (let k = 0; k < 2; k++) {
      const x = small ? 26 : 94;
      box(
        x - (small ? 22 : 51),
        row(k) - 26,
        small ? 44 : 102,
        52,
        k ? ink : clay,
        8,
      );
      txt(
        k ? T("声", "Sound") : T("义", "Sense"),
        x,
        row(k),
        small ? (cn ? 21 : 13) : 18,
        paper,
        small ? 41 : 93,
      );
      for (let j = 0; j < 3; j++) block(k, j);
    }
    const mode = game.state();
    const msg =
      mode === "lost"
        ? T("已用完次数，撤一步试试。", "No moves left. Undo a swap.")
        : mode === "done"
          ? T("六页印成，放飞纸鹤！", "Six pages printed!")
          : mode === "pass"
            ? game.history.length < game.limit
              ? T("联印省下一步！", "One move saved!")
              : T("这一页印好了。", "Page complete.")
            : note ||
              T("形旁提示意思，声旁提示近音。", "Meaning + approximate sound");
    box(0, h - 151, w, 151, "#102e30");
    txt(msg, pad, h - 119, small ? 15 : 20, paper, w * 0.69, "left");
    txt(
      game.history.length + " / " + game.limit,
      w - pad,
      h - 119,
      20,
      "#ffe184",
      w * 0.2,
      "right",
    );
    for (const [x, title, col, fg] of [
      [0.145, T("撤一步", "Undo"), jade, paper],
      [
        0.5,
        mode === "pass"
          ? T("下一页", "Next")
          : mode === "done"
            ? T("重开", "Replay")
            : mode === "lost"
              ? T("重试", "Retry")
              : T("看规则", "Rules"),
        "#f3bd6c",
        ink,
      ],
      [0.855, T("复位", "Reset"), jade, paper],
    ]) {
      const b = w * (x === 0.5 ? 0.39 : 0.22);
      box(w * x - b / 2, h - 83, b, 57, col, 9);
      txt(title, w * x, h - 54, 18, fg);
    }
    if (help) {
      box(0, 0, w, h, "#0c202ccd");
      box(pad, 129, w - 2 * pad, 405, paper, 8);
      const copy = cn
        ? [
            "活字印刷 · 六张订单",
            "每列上方给出目标的读音和词义。",
            "第一行放形旁，第二行放声旁。",
            "按 B 联印可同步换两行，争取省一步。",
            "下方会显示组合结果。未收录不代表不存在。",
            "声旁的读音不一定和整字相同。",
            "例如 青 qīng → 睛 jīng。",
            "点按任意位置返回",
          ]
        : [
            "Six printing orders",
            "The notes give a reading and a word clue.",
            "Match the meaning tile and sound tile.",
            "B links rows once. Try saving one move.",
            "The preview only lists words in this game.",
            "Sound clues are approximate, not exact.",
            "Example: 青 qīng → 睛 jīng.",
            "Tap anywhere to return.",
          ];
      copy.forEach((s, j) =>
        txt(
          s,
          w / 2,
          177 + j * 43,
          j ? 16 : 23,
          j === 0 ? clay : ink,
          w - 2 * pad - 33,
        ),
      );
    }
  }
  return {
    ready: Promise.all([plate.ready, paperBird.ready]),
    lang: T("zh-CN", "en"),
    title: T("纸鹤字坊", "Crane Press"),
    hint: T("同一行交换", "Swap on one row"),
    width: w,
    height: h,
    layout,
    action,
    draw,
    reset,
    tick(dt) {
      time += dt;
    },
    status: () =>
      [
        game.state(),
        round + 1,
        game.history.length,
        game.progress(),
        game.rows.flat().join(""),
        cn ? "zh" : "en",
        ...(game.linked() ? ["linked"] : bind ? ["bind"] : []),
      ].join(" "),
  };
}
