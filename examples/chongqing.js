// Original short game. All routes are fictional. A single elevation may have three street addresses.
const directions = [
  {
    id: "river",
    title: "江风落日",
    note: "暖金色夕阳，江面有倒影。用楼层落差展示山城。",
  },
  {
    id: "night",
    title: "山城灯火",
    note: "夜色中的轻轨、星点、霓虹窗和月亮。",
  },
];
const stops = [
  {
    name: "两个一楼",
    voice: "「我在山顶的一楼，你人在哪点嘛？」",
    levels: [
      [0, 2, 4],
      [2, 3, 5],
      [1, 3, 4],
    ],
    links: [
      [0, 2],
      [1, 3, 1],
    ],
    items: [],
  },
  {
    name: "冰汽水",
    voice: "「路过半山的小卖部，带瓶冰汽水！」",
    levels: [
      [0, 1, 4],
      [1, 2, 4, 5],
      [2, 4, 5],
    ],
    links: [
      [0, 1, 1],
      [0, 4],
      [1, 2],
      [1, 5],
    ],
    items: [["12", "汽水"]],
  },
  {
    name: "转个弯就到",
    voice: "「拿上楼顶的伞，再帮我带包花椒！」",
    levels: [
      [0, 3, 5],
      [1, 3, 4],
      [1, 2, 4],
    ],
    links: [
      [0, 3, 1],
      [1, 1],
      [1, 4],
    ],
    items: [
      ["05", "雨伞"],
      ["22", "花椒"],
    ],
  },
  {
    name: "火锅开席",
    voice: "「拿齐三样菜！毛肚拿到后限三步到。」",
    rush: "13",
    levels: [
      [0, 2, 5],
      [0, 2, 3, 5],
      [0, 3, 4, 5],
    ],
    links: [
      [0, 2],
      [0, 5, 1],
      [1, 0],
      [1, 3],
      [1, 5],
    ],
    items: [
      ["05", "莴笋"],
      ["13", "毛肚"],
      ["20", "藕片"],
    ],
  },
];
function neighbors(level, id) {
  const a = Number(id[0]),
    y = Number(id[1]);
  const list = level.levels[a].map((n) => "" + a + n).filter((n) => n !== id);
  for (const [i, h] of level.links)
    if (h === y && (a === i || a === i + 1))
      list.push("" + (a === i ? i + 1 : i) + y);
  return list;
}
function progress(level, prev, id) {
  const item = level.items.find((a) => a[0] === id);
  const fresh = level.rush === id ? 3 : Math.max(-1, (prev.fresh ?? -1) - 1);
  const got = prev.got.filter((k) => k !== level.rush || fresh >= 0);
  if (item && !got.includes(id)) got.push(id);
  return { got, fresh };
}
function shortest(level, start, got, fresh = -1) {
  const queue = [{ id: start, got, fresh, route: [] }],
    visited = new Set();
  for (let k = 0; k < queue.length; k++) {
    const p = queue[k],
      key = p.id + ":" + p.fresh + ":" + p.got.slice().sort().join("/");
    if (visited.has(key)) continue;
    visited.add(key);
    if (p.id === "24" && p.got.length === level.items.length) return p.route;
    for (const id of neighbors(level, p.id)) {
      queue.push({ id, ...progress(level, p, id), route: [...p.route, id] });
    }
  }
  throw Error("No route");
}
function createGame({
  ctx: c,
  rect,
  dot,
  text,
  path,
  input,
  cue,
  look,
  motion,
  still,
}) {
  const W = 432,
    H = 790;
  const cream = "#fff2cf",
    gold = "#ffbf47",
    navy = "#112641",
    white = "#fff9e8",
    carmine = "#f4442f",
    aqua = "#7ef3de";
  const hash = globalThis.location?.hash;
  let cn =
    hash === "#zh" ||
    (hash !== "#en" && /^zh/i.test(globalThis.navigator?.language || ""));
  const say = (zh, en) => (cn ? zh : en);
  const gameTitle = () =>
    say("一楼见！· 重庆山城换乘", "Meet at 1F! · Chongqing");
  const controls = () =>
    say(
      "去山顶一楼，点亮起的楼层，数字键可按顺序选下一站。H 指路，退格撤销。",
      "Reach Peak 1F. Tap a lit floor or use number keys. H for hints, Backspace to undo, L to switch languages.",
    );
  const itemNames = {
    汽水: "Soda",
    雨伞: "Umbrella",
    花椒: "Spice",
    莴笋: "Celtuce",
    毛肚: "Tripe",
    藕片: "Lotus",
  };
  const itemName = (name) => say(name, itemNames[name]);
  const stageNames = ["Two 1Fs", "Cold soda", "Detour", "Hot pot"];
  const voices = [
    "I'm at Peak 1F. Which 1F are you on?",
    "Grab a cold soda on the way up!",
    "Bring my umbrella and Sichuan pepper.",
    "Get all 3 items. Tripe lasts 3 moves!",
  ];
  const labels = () => say(["江边", "半山", "山顶"], ["River", "Hill", "Peak"]);
  const bold = "bold 15px system-ui",
    data = "bold 13px monospace";
  const floor = (id) => {
    const n = 1 + 3 * (Number(id[1]) - 2 * Number(id[0]));
    return n > 0 ? n + "F" : "B" + (1 - n);
  };
  const coord = (id) => [72 + Number(id[0]) * 144, 563 - Number(id[1]) * 66];
  const words = (
    s,
    x,
    y,
    font = bold,
    col = cream,
    align = "left",
    maxWidth = Infinity,
  ) => {
    if (!Number.isFinite(maxWidth)) return text(s, x, y, font, col, align);
    c.fillStyle = col;
    c.font = font;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.fillText(s, x, y, maxWidth);
  };
  const place = (id) => labels()[Number(id[0])] + " " + floor(id);
  const optima = stops.map((stage) => shortest(stage, "00", []).length);
  let wide = false,
    fresh = -1;
  let level = 0,
    current,
    trail,
    got,
    time = 0,
    move,
    hint,
    notice,
    until,
    win,
    day,
    score = [];
  let blocked = false;
  function flash(s, d = 2.5, invalid = false) {
    blocked = invalid;
    notice = s;
    until = time + d;
  }
  function refresh() {
    current = trail.at(-1);
    const state = trail.reduce((prev, id) => progress(stops[level], prev, id), {
      got: [],
      fresh: -1,
    });
    got = state.got;
    fresh = state.fresh;
    win = current === "24" && got.length === stops[level].items.length;
  }
  function reset() {
    trail = ["00"];
    move = null;
    hint = null;
    notice = "";
    blocked = false;
    until = 0;
    day = look === "night" ? level % 2 === 1 : level % 2 === 0;
    refresh();
  }
  reset();
  function travel(id) {
    if (!neighbors(stops[level], current).includes(id)) {
      if (id !== current) {
        flash(
          say(
            "先找相连的楼层，点亮着的按钮。",
            "Pick a lit floor connected to yours.",
          ),
          2.5,
          true,
        );
        cue(133, 87);
      }
      return;
    }
    const rail = stops[level].links.some(
      ([a, h, t]) =>
        t &&
        +id[1] === h &&
        Math.min(+id[0], +current[0]) === a &&
        id[0] !== current[0],
    );
    move = {
      from: current,
      id,
      rail,
      start: time,
      span: motion ? 0.06 : rail ? 0.86 : id[0] === current[0] ? 0.48 : 0.55,
    };
    cue(rail ? 528 : 341, rail ? 790 : 475, 0.12 * 1000);
    hint = null;
    until = 0;
  }
  function arrive() {
    const { id, rail, from } = move;
    const item = stops[level].items.find(
      (a) => a[0] === id && !got.includes(id),
    );
    const expired = fresh === 0 && id !== stops[level].rush;
    trail.push(id);
    move = null;
    refresh();
    if (win) {
      score[level] = Math.min(score[level] ?? Infinity, trail.length - 1);
      cue(462, 923, 235);
    } else if (expired) {
      flash(
        say(
          "超时了，回半山 4F 重新取毛肚。",
          "Too late! Get fresh tripe at Hill 4F.",
        ),
        3.6,
      );
    } else if (item) {
      flash(say("拿到了", "Picked up ") + itemName(item[1]) + say("！", "!"));
      cue(560, 760);
    } else if (id === "24") {
      flash(
        say(
          "东西还没拿齐，找标着橙色标签的楼层。",
          "Still missing items. Find the orange tags.",
        ),
      );
    } else if (rail)
      flash(
        say("轻轨穿楼，到", "Rail to ") + place(id) + say("了。", "."),
        1.6,
      );
    else if (id[0] !== from[0])
      flash(
        say("同一条连廊，", "One bridge, ") +
          floor(from) +
          say(" 走到 ", " to ") +
          floor(id) +
          say("。", "."),
        1.65,
      );
  }
  function help() {
    hint = shortest(stops[level], current, got, fresh)[0];
    flash(say("下一步，去", "Next stop · ") + place(hint) + say("。", "."), 4);
    cue(480, 580);
  }
  function undo() {
    if (!move && trail.length > 1) trail.pop();
    move = null;
    hint = null;
    until = 0;
    refresh();
    cue(380, 250);
  }
  function next() {
    if (level === stops.length - 1) {
      level = 0;
    } else level++;
    reset();
  }
  function action(type, key) {
    if (type !== "down" && type !== "key") return;
    let { x, y } = input;
    const k = type === "key";
    if (
      (k && key === "KeyL") ||
      (!win &&
        !k &&
        (wide
          ? x >= 218 && x <= 257 && y >= 51 && y <= 90
          : x >= 308 && x <= 366 && y >= 73 && y <= 111))
    ) {
      cn = !cn;
      until = 0;
      notice = "";
      blocked = false;
      document.title = gameTitle();
      document.documentElement.lang = say("zh-CN", "en");
      c.canvas.setAttribute("aria-label", gameTitle() + " · " + controls());
      return;
    }
    if (!k && wide) {
      if (win) {
        x -= 264;
        y += 95;
      } else if (x < 330) {
        if (y > 493 && y < 557) {
          x = x < 128 ? 78 : x < 211 ? 212 : 352;
          y = 734;
        } else if (y < 101 && x > 248) {
          x = 388;
          y = 42;
        } else return;
      } else {
        x = (x - 363) / 1.32;
        y = (y + 168) / 1.21;
      }
    }
    if (win) {
      if (
        (k && key === "Enter") ||
        (!k && y > 449 && y < 509 && x >= 201 && x < 375)
      )
        next();
      else if (
        (k && key === "Backspace") ||
        (!k && y > 449 && y < 509 && x > 58 && x < 196)
      )
        reset();
      return;
    }
    if ((k && key === "Backspace") || (!k && y >= 710 && y < 770 && x < 155))
      return undo();
    if (move) return;
    if (k) {
      if (key === "KeyH") return help();
      if (key === "KeyN") {
        day = !day;
        return;
      }
      const n = +key.replace(/^(Digit|Numpad)/, "") - 1;
      const to = neighbors(stops[level], current)[n];
      if (to) travel(to);
      return;
    }
    if (y < 76 && x > 360) {
      day = !day;
      return;
    }
    if (y >= 710 && y < 770) {
      if (x < 277) reset();
      else help();
      return;
    }
    if (y > 206 && y < 600) {
      const [i, j] = [Math.round((x - 72) / 144), Math.round((563 - y) / 66)];
      if (
        stops[level].levels[i]?.includes(j) &&
        Math.abs(x - 72 - 144 * i) < 50
      )
        travel("" + i + j);
      else
        flash(
          say(
            "竖着坐电梯，横着过连廊或轻轨。",
            "Ride lifts vertically. Cross by rail or bridge.",
          ),
        );
    }
  }
  function tick(dt) {
    time += dt;
    if (move && time - move.start >= move.span) arrive();
  }
  const line = (x, y, x2, y2, color, width = 1) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };
  const grad = (a, b, ...cols) => {
    const g = c.createLinearGradient(0, a, 0, b);
    cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
    return g;
  };
  const t = () => (motion ? 0 : time);
  function skyline() {
    const sky = day
      ? ["#3b517e", "#ec8373", "#ffcc86", "#f5673d"]
      : ["#10142e", "#323478", "#995289", "#517bb8"];
    rect(0, 0, W, 580, grad(0, 535, ...sky));
    if (!day)
      for (let i = 0; i < 50; i++)
        dot(
          (i * 71.99) % W,
          70 + ((i * 37.1) % 246),
          0.6 + (i % 2) * 0.48,
          cream,
        );
    const sun = day ? "#ffe1a0" : "#fff6c6";
    let g = c.createRadialGradient(302, 192, 20, 302, 192, 119);
    g.addColorStop(0, sun + "bb");
    g.addColorStop(1, sun + "00");
    rect(170, 81, 262, 261, g);
    dot(302, 192, day ? 42 : 30, sun);
    if (!day) dot(315, 183, 27, "#393875");
    for (let i = 0; i < 8; i++) {
      const x = 15 + i * 66 + 8 * Math.sin(i + t() * 0.12);
      rect(x, 161 + (i % 3) * 19, 32 + (i % 4) * 12, 1.8, cream + "5c", 1);
      rect(x + 6, 158 + (i % 3) * 19, 17, 1.3, cream + "4c", 1);
    }
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(0, 600);
      for (let x = 0; x < W + 4; x += 4) {
        const y =
          221 +
          i * 45 +
          Math.sin(x * 0.019 + i) * 48 +
          Math.cos(x * 0.05 + 2 * i) * 12 +
          6 * Math.cos(x * 0.16);
        c.lineTo(x, y);
      }
      c.lineTo(W, 590);
      c.fillStyle = (
        day
          ? ["#ad6467", "#915566", "#5f4963", "#363c5d"]
          : ["#444373", "#343264", "#27305a", "#14264d"]
      )[i];
      c.fill();
    }
    for (let i = 0; i < 36; i++) {
      let x = i * 13 - 12,
        y = 282 + ((i * 47) % 79);
      rect(x, y, 17, 329, "#354462");
      for (let n = 0; n < 8; n++)
        rect(
          x + 4,
          y + 4 + n * 8,
          2 + (i % 6),
          3,
          n % 3 ? "#405476" : "#ffe8a1a1",
        );
    }
    // Curving riverfront towers joined by a horizontal sky deck.
    c.save();
    c.translate(278, 194);
    for (let j = 0; j < 5; j++) {
      const x = j * 13 - 30,
        y = Math.abs(2 - j) * 10;
      path("M" + x + " " + y + "l10 0 6 146h-15Z", "#465779");
      for (let i = 0; i < 24; i++)
        rect(
          x + 1 + i * 0.18,
          y + 4 + i * 5,
          8,
          2,
          i % 3 ? "#65728b" : "#ffd694",
        );
      rect(x, y, 10, 2, "#ffd897");
    }
    rect(-39, 30, 82, 10, "#665061", 5);
    rect(-39, 30, 82, 5, "#ffcd89", 4);
    c.restore();
    // Suspension bridge, layered pier houses and water
    for (let tower of [8, 286]) {
      for (let i = 0; i < 12; i++) {
        line(tower, 326, tower + i * 9, 412, "#f7805c", 1);
        line(tower, 326, tower - i * 9, 412, "#d36b59", 1);
      }
      rect(tower - 3, 319, 7, 185, "#ed8056");
    }
    rect(0, 409, W, 6, "#ec7852");
    rect(0, 415, W, 3, "#763d46");
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 10; i++) {
        const x = i * 48 - j * 6,
          y = 475 + j * 41 - ((i * 23) % 32);
        rect(x, y, 45, 77, "#502d42");
        path("M" + (x - 5) + " " + (y + 3) + "q23 -25 55 0Z", "#252b4c");
        rect(x - 2, y + 3, 49, 4, "#ea813e");
        for (let a = 0; a < 5; a++)
          rect(x + 2 + a * 9, y + 11, 6, 17, a === 2 ? "#ce5329" : "#ffd084");
      }
    rect(0, 574, W, 103, grad(574, 667, "#266783", "#132644"));
    for (let i = 0; i < 112; i++)
      rect(
        ((i * 43.132) % W) + 4 * Math.sin(t() * 1.4 + i),
        575 + ((i * 7.7) % 62),
        (i % 4) * 7 + 2,
        1.8,
        ["#79b5b8aa", "#ffe392aa", "#e2756190", "#23376899"][i % 4],
      );
  }
  function cable() {
    for (let n = 0; n < 2; n++)
      line(-20, 249 + n * 4, 461, 124 + n * 4, navy, 1.6);
    const cx = motion || still ? 147 : ((time * 14 + 187) % 510) - 40,
      cy = 249 - ((cx + 20) * 125) / 481;
    c.save();
    c.translate(cx, cy);
    line(-8, 2, 8, -2, navy, 5);
    rect(-1, 0, 3, 15, navy);
    rect(-20, 10, 40, 25, carmine, 5);
    rect(-22, 9, 44, 4, navy, 2);
    for (let j = 0; j < 3; j++)
      rect(-17 + j * 12, 15, 10, 11, j === 1 ? "#ffd68e" : "#b0e7dd", 2);
    rect(-15, 32, 30, 3, "#9f3340", 2);
    dot(-16, 30, 1.4, cream);
    dot(16, 30, 1.4, cream);
    c.restore();
  }
  function building(i, levels) {
    const x = coord("" + i + 0)[0],
      y =
        coord("" + i + Math.max(...levels))[1] -
        ((i === 2 && Math.max(...levels) === 4) ||
        (i === 0 && Math.max(...levels) === 5)
          ? 50
          : 38);
    const main = ["#244b62", "#673e51", "#244456"][i],
      shade = ["#13324b", "#382b42", "#163049"][i];
    // Side wall and street on a different datum for each block
    rect(x - 48, y, 96, 601 - y, main);
    rect(x + 43, y, 16, 601 - y, shade);
    for (let j = 0; j < 6; j++) {
      const yy = 563 - 66 * j;
      if (yy < y) continue;
      rect(x - 48, yy - 33, 92, 2, shade);
      for (let n = 0; n < 5; n++) {
        const xx = x - 42 + n * 17;
        const on = ((n + 4) * (j + 2) + i) % 5 < 2;
        rect(xx, yy - 20, 12, 27, on ? "#eb9e55" : shade, 1);
        rect(xx + 1, yy - 19, 10, 6, on ? "#ffd07c" : "#41617e");
        rect(xx + 5, yy - 9, 1, 16, main);
      }
      rect(x + 47, yy - 21, 7, 24, j % 3 ? "#e39753" : "#24455f");
      if (j === i * 2) {
        rect(x - 59, yy + 21, 119, 11, shade, 2);
        rect(x - 59, yy + 21, 119, 4, gold, 1);
        for (let n = -1; n < 2; n += 2) {
          rect(x + n * 49, yy + 16, 3, 10, navy);
          dot(x + 1 + n * 49, yy + 13, 4, cream);
        }
      }
    }
    rect(x - 52, y - 5, 113, 8, shade, 2);
    rect(x - 52, y - 6, 113, 3, "#e1ab72", 1);
    rect(x - 27, y - 19, 56, 23, cream, 4);
    words(labels()[i], x, y - 8, "bold 15px system-ui", navy, "center");
    line(x + 38, y, x + 38, y - 32, navy, 2);
    dot(x + 38, y - 32, 3, day ? "#ff6844" : gold);
    c.setLineDash([3, 4]);
    line(x, y + 10, x, 561, "#9cc6c6", 2);
    c.setLineDash([]);
  }
  function bridge(a, y, rail) {
    const x = coord("" + a + y)[0];

    const z = coord("" + a + y)[1];
    rect(x + 25, z + 8, 94, 8, navy, 1);
    rect(x + 25, z + 8, 94, 3, rail ? "#83ebcd" : "#ff9d48");
    if (rail) {
      rect(x + 25, z + 17, 94, 4, "#425e6a");
      rect(x + 63, z - 4, 18, 5, aqua, 2);
      path("M" + (x + 83) + " " + (z - 1) + "l-6 -7v14Z", aqua);
    } else {
      rect(x + 24, z - 6, 94, 3, "#f2a761");
      for (let i = 0; i < 8; i++) rect(x + 26 + i * 13, z - 4, 2, 12, navy);
    }
  }
  function train(x, y) {
    c.save();
    c.translate(x, y);
    for (let i = 0; i < 3; i++) {
      const k = -49 + i * 34;
      rect(k, -13, 33, 23, "#ecefd6", i === 2 ? 7 : 3);
      rect(k, -8, 33, 10, "#1e3655", 2);
      rect(k, 3, 33, 4, "#3bc4b8");
      for (let j = 0; j < 3; j++) rect(k + 3 + j * 10, -6, 7, 6, "#abddd1", 1);
      dot(k + 7, 11, 3, navy);
      dot(k + 25, 11, 3, navy);
    }
    dot(50, 0, 2.3, cream);
    c.restore();
  }
  function person(x, y, friend = false) {
    c.save();
    c.translate(x, y);
    const col = friend ? carmine : gold;
    rect(-8, -4, 16, 20, col, 5);
    rect(-6, 13, 5, 5, navy);
    rect(2, 13, 5, 5, navy);
    dot(0, -7, 12, navy);
    dot(0, -5, 10, "#ffdfa7");
    dot(-4, -6, 1.5, navy);
    dot(4, -6, 1.5, navy);
    path("M-12 -10Q-12 -23 0 -22Q12 -22 12 -10Z", col);
    rect(-14, -12, 28, 4, col, 2);
    if (friend) line(7, 3, 14, -2 + Math.sin(t() * 6) * 4, col, 5);
    else {
      rect(-12, 0, 7, 12, "#e86938", 3);
      rect(-7, -1, 14, 4, "#f97936");
    }
    c.restore();
  }
  function node(id, available) {
    const [x, y] = coord(id),
      here = id === current && !move,
      ready = available.includes(id);
    const lit = here || ready,
      tag = hint === id;
    const item = stops[level].items.find(
      (o) => o[0] === id && !got.includes(id),
    );
    const dest = id === "24";
    const col = here ? gold : tag ? aqua : ready ? white : "#314258";
    if (lit || dest) {
      c.save();
      c.shadowColor = here || tag ? gold : "#eee0aa";
      c.shadowBlur = 12;
      rect(x - 30, y - 18, 60, 36, col, 10);
      c.restore();
    }
    rect(
      x - 31,
      y - 19,
      62,
      38,
      here ? gold : dest ? "#ff6b46" : ready ? cream : "#698597",
      9,
    );
    rect(x - 29, y - 17, 58, 34, col, 7);
    words(
      floor(id),
      x,
      y + 1,
      "bold 19px monospace",
      lit ? navy : "#c2d3d9",
      "center",
    );
    if (here) person(x - 39, y);
    if (dest && !win) {
      person(x + 35, y, true);
      rect(x - 28, y - 38, 56, 18, carmine, 5);
      words(
        say("等你哟", "Here!"),
        x,
        y - 29,
        "700 12px system-ui",
        white,
        "center",
      );
    }
    if (item) {
      rect(x - 29, y - 38, 58, 21, "#ff8246", 6);
      words(
        itemName(item[1]),
        x,
        y - 28,
        "bold 12px system-ui",
        navy,
        "center",
        53,
      );
    }
    if (tag) {
      path("M" + (x - 7) + " " + (y + 24) + "l7 -7 7 7Z", aqua);
      dot(x, y + 29, 4, aqua);
    }
  }
  function draw() {
    const stage = stops[level],
      available = neighbors(stage, current);
    if (wide) {
      c.save();
      c.scale(960 / W, 1.16);
      c.translate(0, -108);
      skyline();
      c.restore();
      c.save();
      c.translate(212, -68);
      c.scale(1.8, 0.93);
      cable();
      c.restore();
      c.save();
      c.translate(363, -168);
      c.scale(1.32, 1.21);
    } else {
      skyline();
      cable();
      c.save();
      c.shadowColor = "#632c41a3";
      c.shadowBlur = 8;
      words(
        say("一楼见！", "Meet at 1F!"),
        20,
        58,
        say("900 46px system-ui", "900 31px system-ui"),
        cream,
      );
      c.restore();
      words(
        say("重庆  ·  山城换乘", "Chongqing · Hillside transit"),
        23,
        95,
        "bold 15px system-ui",
        cream,
      );
      rect(310, 75, 55, 32, navy, 12);
      words(say("EN", "中文"), 337, 91, bold, cream, "center");
      rect(231, 30, 123, 33, navy + "d6", 17);
      words(
        level + 1 + " / 4　" + say(stage.name, stageNames[level]),
        292,
        47,
        "bold 13px system-ui",
        white,
        "center",
      );
      dot(392, 46, 20, navy);
      words(
        day ? say("夜", "☾") : say("昼", "☀"),
        392,
        46,
        bold,
        cream,
        "center",
      );
      rect(22, 115, 388, 42, "#fff3d9", 11);
      words(
        say(stage.voice, voices[level]),
        35,
        136,
        "bold 16px system-ui",
        navy,
        "left",
        360,
      );
    }
    for (let i = 0; i < 3; i++) building(i, stage.levels[i]);
    for (const [a, y, r] of stage.links) {
      bridge(a, y, r);
      if (r && !move?.rail)
        train(145 + 144 * a + Math.sin(t() * 0.92) * 12, 563 - 66 * y - 5);
    }
    stage.levels.forEach((rows, i) =>
      rows.forEach((j) => node("" + i + j, available)),
    );
    if (move) {
      const f = Math.min(1, (time - move.start) / move.span),
        k = f * f * (3 - 2 * f);
      const [u, v] = coord(move.from),
        [a, b] = coord(move.id);
      const x = u + (a - u) * k,
        y = v + (b - v) * k;
      if (move.rail) train(x, y - 4);
      person(x, y - 6);
    }
    if (wide) c.restore();
    const todo = stage.items
      .filter(([id]) => !got.includes(id))
      .map(([, n]) => itemName(n));
    const tip = hint
      ? say("去 ", "Tap ") + place(hint) + say("，点青色按钮", " in teal")
      : time < until
        ? notice
        : todo.length
          ? say("待取　", "Get ") +
            todo.join(" · ") +
            say("　｜　取齐后去山顶 1F", " then Peak 1F")
          : say(
              "点亮着的楼层，坐电梯或横穿到邻楼。",
              "Tap lit floors to ride or cross.",
            );
    if (wide) {
      c.save();
      c.shadowColor = "#211f4855";
      c.shadowBlur = 17;
      c.shadowOffsetY = 8;
      rect(24, 28, 303, 542, cream, 17);
      c.restore();
      rect(24, 28, 303, 136, navy, 16);
      rect(24, 110, 303, 54, navy);
      words("CHONGQING / 8D CITY", 48, 60, data, aqua);
      words(
        say("一楼见！", "Meet at 1F!"),
        44,
        109,
        say("900 50px system-ui", "900 31px system-ui"),
        cream,
      );
      rect(218, 52, 39, 36, cream, 9);
      words(say("EN", "中文"), 237, 70, "bold 13px system-ui", navy, "center");
      dot(283, 77, 21, gold);
      words(
        day ? say("夜", "☾") : say("昼", "☀"),
        283,
        77,
        bold,
        navy,
        "center",
      );
      words(say("重庆   山城换乘", "Hillside transit"), 48, 145, bold, white);
      for (let j = 0; j < 4; j++)
        rect(194 + j * 26, 141, 21, 6, j <= level ? gold : "#486279", 3);
      words(
        "0" + (level + 1) + "   " + say(stage.name, stageNames[level]),
        46,
        197,
        "bold 23px system-ui",
        navy,
      );
      words(
        say(stage.voice, voices[level]).replace(/[「」]/g, ""),
        46,
        233,
        "600 14px system-ui",
        navy,
        "left",
        260,
      );
      line(46, 257, 300, 257, "#d2b885");
      words(say("当前位置", "Current stop"), 46, 283, bold, "#845643");
      words(place(current), 46, 314, "900 27px system-ui", navy);
      words(
        trail.length - 1 + say(" 步", trail.length === 2 ? " step" : " steps"),
        303,
        312,
        "bold 19px system-ui",
        navy,
        "right",
      );
      rect(43, 347, 265, 73, "#ffe0a3", 10);
      const caption = !cn
        ? tip.length > 26
          ? tip.slice(0, tip.lastIndexOf(" ", 26) + 1)
          : tip
        : tip.length > 15
          ? tip.slice(0, tip.includes("，") ? tip.indexOf("，") + 1 : 10)
          : tip;
      words(caption, 56, 371, "600 15px system-ui", navy, "left", 239);
      words(
        tip.slice(caption.length) || say("目标　山顶 1F", "Goal · Peak 1F"),
        56,
        396,
        "600 15px system-ui",
        navy,
        "left",
        239,
      );
      words(
        fresh >= 0
          ? say("毛肚剩余 ", "Tripe · ") +
              fresh +
              say(
                " 步　/　重新取可续时",
                fresh === 1
                  ? " step left. Revisit to reset."
                  : " steps left. Revisit to reset.",
              )
          : say(
              "金色是你，白色是可达的楼层",
              "Gold is you. White is reachable.",
            ),
        46,
        449,
        bold,
        "#7d412b",
        "left",
        260,
      );
      words(
        say(
          "点楼层移动　·　H 指路　·　R 重来",
          "Tap floors  ·  H hint  ·  R reset",
        ),
        46,
        476,
        "14px system-ui",
        navy,
      );
      for (const [x, n] of [
        [44, say("退一步", "Undo")],
        [133, say("重来", "Reset")],
        [222, say("指个路", "Hint")],
      ]) {
        rect(x, 501, 81, 43, x === 222 ? carmine : navy, 7);
        words(n, x + 40, 523, bold, cream, "center");
      }
      if (win) {
        rect(0, 0, 960, 600, "#0e1d359f");
        c.save();
        c.translate(264, -95);
      }
    } else {
      rect(0, 622, W, 168, navy);
      words(
        say("你在　", "At ") + place(current),
        22,
        652,
        "bold 20px system-ui",
        white,
      );
      words(
        (fresh >= 0
          ? say("毛肚剩 ", "Tripe · ") + fresh + say(" 步　", " left   ·   ")
          : "") +
          say("走了 ", "") +
          (trail.length - 1) +
          say(" 步", trail.length === 2 ? " step" : " steps"),
        408,
        652,
        "bold 15px system-ui",
        gold,
        "right",
      );
      words(tip, 22, 691, "15px system-ui", aqua, "left", 382);
      for (const [x, w, name] of [
        [22, 118, say("↶ 退一步", "↶ Undo")],
        [152, 118, say("重来", "Reset")],
        [282, 128, say("指个路", "Hint")],
      ]) {
        rect(x, 718, w, 45, x === 282 ? gold : "#29425b", 10);
        words(name, x + w / 2, 741, bold, x === 282 ? navy : white, "center");
      }
    }
    if (win) {
      if (!wide) rect(0, 0, W, H, "#0e1d359f");
      rect(40, 249, 352, 288, cream, 20);
      if (level === 3) {
        person(145, 294);
        person(287, 294, true);
        rect(177, 283, 78, 28, navy, 14);
        rect(172, 281, 88, 13, carmine, 6);
        rect(176, 281, 80, 4, gold, 2);
        for (let n = 0; n < 7; n++)
          dot(
            184 + n * 10,
            285 + Math.sin(n + time * 3) * 1.8,
            3,
            n % 2 ? "#f28b27" : "#823b25",
          );
        for (const a of [-1, 0, 1]) {
          const x = 216 + a * 19;
          path(
            "M" + x + " 277q" + Math.sin(time * 2 + a) * 10 + " -8 0 -15",
            null,
            "#c57640",
            2,
          );
        }
      } else {
        person(187, 291);
        person(236, 291, true);
      }
      words(
        say("碰头啦！", "Found you!"),
        216,
        341,
        "900 34px system-ui",
        navy,
        "center",
      );
      const best = optima[level],
        steps = trail.length - 1;
      words(
        level === 3
          ? say("毛肚七上八下，开吃！", "Hot pot's ready. Dig in!")
          : say(
              "「嘿，你那个一楼在底下呀！」",
              "“Oh, your 1F is way down there!”",
            ),
        216,
        381,
        bold,
        navy,
        "center",
      );
      words(
        say("走了 ", "") +
          steps +
          say(" 步  ·  最短 ", " steps  ·  Best ") +
          best +
          say(" 步", " steps") +
          (steps === best ? say("  ·  山城活地图", "  ·  Perfect!") : ""),
        216,
        410,
        "bold 14px system-ui",
        "#a3452c",
        "center",
      );
      if (level === 3)
        words(
          say("四关最佳合计 ", "Your best ") +
            score.reduce((sum, v) => sum + v, 0) +
            say(" 步 · 全程最短 ", " steps · Optimal ") +
            optima.reduce((sum, v) => sum + v, 0) +
            say(" 步", " steps"),
          216,
          435,
          "bold 13px system-ui",
          navy,
          "center",
        );
      rect(60, 455, 128, 47, "#e2cfa8", 10);
      rect(202, 455, 169, 47, carmine, 10);
      words(say("再走一遍", "Retry"), 124, 479, bold, navy, "center");
      words(
        level === 3
          ? say("从第一关再来", "Play all again")
          : say("下一关　→", "Next  →"),
        286,
        479,
        bold,
        white,
        "center",
      );
      if (wide) c.restore();
    }
  }
  return {
    width: W,
    height: H,
    layout(w, h) {
      wide = w / h > 1.13;
      return wide ? { width: 960, height: 600 } : { width: W, height: H };
    },
    title: gameTitle(),
    lang: say("zh-CN", "en"),
    hint: controls(),
    background: "#112641",
    draw,
    tick,
    action,
    reset,
    status: () =>
      [
        level + 1,
        current,
        win ? "met" : "search",
        ...got,
        win ? say("碰头啦", "Together") : say("找朋友", "Meet your friend"),
        blocked && time < until ? "blocked" : "",
        time < until ? notice : "",
      ].join(" "),
  };
}
