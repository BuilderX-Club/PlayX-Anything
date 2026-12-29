// Emberline. A fictional route inspired by Chongqing's riverfront, in world units.
const directions = [
  { id: "dusk", title: "嘉陵暮色", note: "朱砂、靛蓝和灯笼纸。" },
];
function emberCourse(level = 0) {
  // [walkable length, step up, gap after this roof]
  const sections = [
    [
      [535, 0, 85],
      [410, 24, 105],
      [395, -35, 100],
      [425, 12, 0],
    ],
    [
      [458, 0, 108],
      [387, -30, 120],
      [382, 44, 108],
      [348, 12, 118],
      [412, -33, 0],
    ],
    [
      [436, 0, 125],
      [328, 24, 128],
      [364, -45, 135],
      [354, 27, 128],
      [348, 24, 140],
      [422, -33, 0],
    ],
  ][level];
  let x = 0,
    y = 0;
  const roofs = sections.map(([width, step, gap], i) => {
    y -= step;
    let r = {
      start: x,
      end: x + width,
      y,
      gap,
      post: x + width - (i === sections.length - 1 ? 190 : 163),
    };
    x += width + gap;
    return r;
  });
  const speed = [194, 222, 249][level],
    quota = roofs.length - 1;
  const s = {
    mode: "ready",
    x: 98,
    y: 0,
    vy: 0,
    ground: 0,
    age: 0,
    grace: 0,
    buffer: 0,
    air: true,
    impact: -2,
    lit: [],
    caught: [],
    pulse: -2,
    target: -1,
    sparks: 1,
    score: 0,
    combo: 0,
    tip: "",
    tipTime: -1,
    walk: 0,
    perfect: 0,
  };
  function near() {
    return roofs.findIndex(
      (r, i) =>
        !s.lit.includes(i) &&
        Math.abs(r.post - s.x) <= 92 &&
        Math.abs(r.y - s.y) < 150,
    );
  }
  function hint(name) {
    s.tip = name;
    s.tipTime = s.age;
  }
  function launch(extra) {
    if (extra) {
      s.sparks--;
      s.air = false;
    }
    s.vy = extra ? -417 : -570;
    s.grace = 0;
    s.ground = -1;
    s.buffer = 0;
  }
  function action(key) {
    if (s.mode === "ready") {
      s.mode = "run";
      return "go";
    }
    if (s.mode !== "run") return;
    if (key === "jump") {
      if (s.ground >= 0 || s.grace > 0) {
        launch(false);
        return "jump";
      }
      if (s.air && s.sparks && s.y > -165) {
        launch(true);
        return "boost";
      }
      s.buffer = 0.12;
    }
    if (key === "light" && s.age - s.pulse > 0.28) {
      const n = near();
      s.pulse = s.age;
      s.target = n;
      if (n < 0) {
        s.combo = 0;
        hint("wait");
        return "miss";
      }
      s.lit.push(n);
      s.combo++;
      const perfect = Math.abs(roofs[n].post - s.x) < 25;
      if (perfect) s.perfect++;
      s.score += 100 + 20 * (s.combo - 1) + (perfect ? 60 : 0);
      hint(perfect ? "perfect" : "lit");
      return "lit";
    }
  }
  function tick(dt) {
    if (s.mode !== "run") return;
    const prevY = s.y,
      prevX = s.x;
    s.age += dt;
    s.x += dt * speed;
    s.grace = Math.max(0, s.grace - dt);
    s.buffer = Math.max(0, s.buffer - dt);
    if (s.ground >= 0) {
      s.walk += s.x - prevX;
      if (s.x > roofs[s.ground].end + 4) {
        s.ground = -1;
        s.grace = 0.082;
      }
    }
    if (s.ground < 0) {
      s.vy += 1270 * dt;
      s.y += s.vy * dt;
      if (s.vy >= 0)
        for (const [i, r] of roofs.entries()) {
          if (
            prevY <= r.y + 0.0001 &&
            s.y >= r.y &&
            s.x >= r.start - 4 &&
            s.x <= r.end + 4
          ) {
            s.y = r.y;
            s.vy = 0;
            s.ground = i;
            s.air = true;
            s.impact = s.age;
            s.grace = 0;
            if (s.buffer > 0) launch(false);
            break;
          }
        }
    }
    for (const [i, r] of roofs.entries()) {
      if (
        r.gap &&
        !s.caught.includes(i) &&
        Math.hypot(s.x - r.end - r.gap / 2, s.y + 78) < 38
      ) {
        s.caught.push(i);
        s.sparks = Math.min(3, s.sparks + 1);
        s.score += 45;
        hint("koi");
      }
      if (prevX < r.post + 93 && s.x >= r.post + 93 && !s.lit.includes(i)) {
        s.combo = 0;
        hint("lost");
      }
    }
    if (s.y > 188) s.mode = "fall";
    else if (s.x >= roofs.at(-1).end - 40)
      s.mode = s.lit.length >= quota ? "win" : "dark";
  }
  return { s, roofs, quota, speed, action, tick, near };
}
function createGame({ ctx: c, rect, dot, text, input, cue, motion }) {
  let zh =
      location.hash === "#zh" ||
      (location.hash !== "#en" && /^zh/i.test(navigator.language)),
    muted = false;
  const T = (a, b) => (zh ? a : b),
    ink = "#11182f",
    ivory = "#fff1cb",
    gold = "#ffcd72",
    pink = "#f85431",
    jade = "#8ce7dd";
  const city = backdropKit("ember-city"),
    actor = backdropKit("ember-run"),
    art = backdropKit("ember-roofs");
  let w = 1120,
    h = 630,
    small = false,
    level = 0,
    run,
    paused,
    prior = 0,
    best = 0,
    clock = 0;
  const names = () => [
    T("洪崖入夜", "Hongya dusk"),
    T("嘉陵过江", "Jialing crossing"),
    T("千厮流光", "Qiansimen lights"),
  ];
  const course = () => {
    run = emberCourse(level);
    paused = false;
    clock = 0;
  };
  function reset() {
    level = 0;
    prior = 0;
    course();
  }
  reset();
  function tick(dt) {
    if (paused) return;
    clock += dt;
    const s = run.s,
      n = s.caught.length,
      mode = s.mode;
    run.tick(dt);
    if (!muted && n !== s.caught.length) cue(650, 1140, 85);
    if (mode !== s.mode) {
      if (!muted) s.mode === "win" ? cue(480, 1080, 230) : cue(208, 66, 270);
      if (level === 2 && s.mode === "win")
        best = Math.max(best, prior + s.score);
    }
  }
  function pause() {
    if (run.s.mode === "run") paused = !paused;
  }
  function action(type, key) {
    const tap = type === "down";
    if (type !== "key" && !tap) return;
    let x = input.x,
      y = input.y;
    if (key === "KeyL" || (tap && x > w - 65 && y < 72)) {
      zh = !zh;
      return;
    }
    if (key === "KeyM" || (tap && x > w - 122 && y < 72)) {
      muted = !muted;
      return;
    }
    if (key === "KeyP" || key === "Escape" || (tap && x > w - 180 && y < 72)) {
      pause();
      return;
    }
    if (paused) {
      if (tap || key === "Space" || key === "Enter") paused = false;
      return;
    }
    const jump = ["Space", "ArrowUp", "KeyJ"].includes(key),
      light = ["KeyK", "Enter", "KeyX"].includes(key);
    if (!tap && !jump && !light) return;
    const s = run.s;
    if (!["run", "ready"].includes(s.mode)) {
      if (s.mode === "win") {
        if (level === 2) {
          reset();
          return;
        }
        prior += s.score;
        level++;
      }
      course();
      run.action("go");
      return;
    }
    const event = run.action((tap ? x > w * 0.5 : light) ? "light" : "jump");
    if (event && !muted) {
      const tone = {
        jump: [214, 495],
        boost: [361, 780],
        miss: [193, 146],
        lit: [550, 1060],
        go: [208, 448],
      }[event];
      cue(...tone, 126);
    }
  }
  const label = (s, x, y, size, color = ivory, align = "left", weight = 700) =>
    text(String(s), x, y, weight + " " + size + "px system-ui", color, align);
  function line(points, color, width = 1) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, color + "c5");
    g.addColorStop(0.45, color + "53");
    g.addColorStop(1, color + "00");
    dot(x, y, r, g);
  }
  // Per-frame foot and hip registration, measured on the common sheet (not auto-fit per sprite).
  const poses = [
    [17, 8, 320, 333, 0.48],
    [396, 7, 238, 334, 0.54],
    [754, 3, 248, 339, 0.47],
    [1100, 2, 341, 292, 0.48],
    [40, 359, 256, 341, 0.48],
    [404, 363, 246, 337, 0.48],
    [767, 358, 256, 313, 0.45],
    [1117, 358, 325, 334, 0.45],
    [49, 724, 204, 361, 0.55],
    [375, 719, 299, 351, 0.44],
    [763, 725, 248, 305, 0.47],
    [1125, 804, 248, 279, 0.45],
    [48, 1092, 301, 318, 0.54],
    [445, 1092, 254, 328, 0.53],
  ];
  const sprint = poseKit(
    [0, 1, 2, 3, 7, 4, 5, 6].map((id, i) => ({
      ticks: i % 4 === 1 ? 3 : 4,
      id,
    })),
  );
  function character(x, y) {
    const s = run.s,
      t = motion ? 0 : clock;
    let pose =
      s.mode === "ready" || s.mode === "win" || s.mode === "dark"
        ? 8
        : s.ground === -1
          ? s.vy < -150
            ? 9
            : s.vy < 85
              ? 12
              : s.vy < 300
                ? 10
                : 13
          : s.age - s.impact < 0.084
            ? 11
            : sprint.distance(s.walk, 119).frame.id;
    const [sx, sy, sw, sh, pivot] = poses[pose];
    const unit = 0.34;
    if (s.ground !== -1) {
      c.beginPath();
      c.ellipse(x, y + 1, 37, 5, 0, 0, Math.PI * 2);
      c.fillStyle = "#0d0e29c9";
      c.fill();
    }
    if (s.age - s.impact < 0.2 && !motion)
      for (let i = -3; i <= 3; i++)
        dot(
          x + i * 14 * (0.3 + (s.age - s.impact) * 3),
          y - Math.sin((s.age - s.impact) * 14) * (6 + i * i),
          2,
          gold,
        );
    c.save();
    c.shadowColor = "#ffb25499";
    c.shadowBlur = 6;
    const pin = actor.part(
      c,
      [sx, sy, sw, sh],
      [x, y + 1 - (pose === 3 ? 9 : pose === 6 ? 6 : 0)],
      sw * unit,
      { pivot: [pivot, 0.984] },
    );
    c.restore();
    if (s.age - s.pulse < 0.44 && s.target >= 0) {
      const k = (s.age - s.pulse) / 0.44,
        from = pin(0.52, 0.55),
        r = run.roofs[s.target];
      const endX = x + r.post - s.x,
        endY = y + r.y - s.y - 92;
      const px = from[0] + (endX - from[0]) * k,
        py = from[1] + (endY - from[1]) * k - 52 * Math.sin(Math.PI * k);
      glow(px, py, 23, "#ff961e");
      dot(px, py, 5, ivory);
    }
  }
  const boxes = {
    post: [34, 447, 250, 542],
    lantern: [329, 476, 225, 511],
    car: [589, 505, 400, 422],
    fish: [986, 549, 533, 353],
  };
  function environment(t, scroll) {
    rect(0, 0, w, h, ink);
    const panel = small ? 1.04 : 1.1;
    city.paint(
      c,
      -(w * panel - w) * scroll,
      0,
      w * panel,
      h,
      small ? 0.21 + scroll * 0.52 : 0.48,
      0.53,
    );
    if (level) rect(0, 0, w, h, level === 1 ? "#09487536" : "#41206143");
    c.save();
    c.globalCompositeOperation = "screen";
    for (let i = 0; i < 96; i++) {
      const x = (i * 147.19 + w) % w,
        y = h * (0.675 + ((i * 2.913) % 1) * 0.22);
      line(
        [x, y, x + 8 + 7 * Math.sin(i + t), y],
        i % 2 ? "#f4a44744" : "#72dff233",
        1,
      );
    }
    c.restore();
    // The tram follows a sagging cable on the far bank, independently of the rooftops.
    const cable = (x) =>
      h * (small ? 0.27 : 0.16) + 0.085 * x + 19 * Math.sin((Math.PI * x) / w);
    for (const rise of [0, 6]) {
      const cord = [];
      for (let i = 0; i <= 32; i++)
        cord.push((i * w) / 32, cable((i * w) / 32) + rise);
      line(cord, "#111736be", 1.6);
    }
    const car = ((0.695 * w + t * 16 + scroll * 156) % (w + 158)) - 79;
    art.part(c, boxes.car, [car, cable(car)], small ? 54 : 80, {
      pivot: [0.5, 0.036],
      angle: Math.sin(t * 2.7) * 0.033,
    });
    if (!motion)
      for (let i = 0; i < 68; i++) {
        const x = (i * 134.79 + t * 27) % w,
          y = h - ((i * 187.13 + t * (13 + (i % 23))) % (h * 0.78));
        dot(
          x,
          y,
          1.1 + 0.8 * Math.sin(t * 3 + i),
          i % 3 ? "#ffefb1b5" : "#ffb14ed1",
        );
      }
    const top = c.createLinearGradient(0, 0, 0, h * 0.34);
    top.addColorStop(0, "#0b122bdb");
    top.addColorStop(1, "#0b1b4200");
    rect(0, 0, w, h * 0.34, top);
  }
  function house(x, y, width, i) {
    if (x > w / (small ? 0.74 : 1) + 70 || x + width < -70) return;
    const ww = width * 1.105;
    const height = ww * 0.44;
    rect(
      x + width * 0.054,
      y + height * 0.58,
      width * 0.89,
      Math.max(1, h - y + 70),
      "#140f23",
    );
    for (let j = 0; j < 6; j++) {
      rect(x + width * (0.09 + j * 0.14), y + height * 0.82, 12, h, "#2c1c2b");
      rect(
        x + width * (0.105 + j * 0.14),
        y + height * 0.95,
        1,
        h,
        "#cc63436f",
      );
    }
    const box = i % 2 ? [768, 91, 767, 346] : [2, 89, 765, 348];
    art.part(c, box, [x + width / 2, y - 1], ww, { pivot: [0.5, 0.017] });
    line([x + 3, y, x + width - 3, y], "#ffda8ac4", 2);
  }
  function beacon(x, y, id, t) {
    const lit = run.s.lit.includes(id),
      can = run.near() === id;
    if (x < -80 || x > w / (small ? 0.74 : 1) + 80) return;
    if (!lit && !can) c.filter = "brightness(0.58) saturate(0.25)";
    art.part(c, boxes.post, [x, y], 61, { pivot: [0.5, 0.988] });
    c.filter = "none";
    const cy = y - 101;
    if (lit || can) glow(x, cy, lit ? 72 : 55, lit ? "#ff8f21" : "#6aeaff");
    if (lit) dot(x, cy, 6, ivory);
    if (!lit) {
      c.beginPath();
      c.arc(x, cy, 26 + (can ? Math.sin(t * 12) * 3 : 0), 0, Math.PI * 2);
      c.lineWidth = can ? 3 : 1.7;
      c.strokeStyle = can ? jade : ivory;
      c.stroke();
      rect(x - 33, y - 167, 66, 27, can ? jade : ink, 14);
      label(
        can ? T("点灯！", "LIGHT!") : "0" + (id + 1),
        x,
        y - 154,
        14,
        can ? ink : ivory,
        "center",
      );
    }
    if (run.s.target === id && !motion) {
      const k = run.s.age - run.s.pulse - 0.28;
      if (k > 0 && k < 0.63)
        for (let j = 0; j < 17; j++) {
          const ang = j * 2.4,
            l = k * (61 + 13 * (j % 6));
          dot(
            x + Math.cos(ang) * l,
            cy + Math.sin(ang) * l + 78 * k * k,
            3 * (1 - k),
            gold,
          );
        }
    }
  }
  function vista(t) {
    const s = run.s;
    const k = small ? 0.74 : 1,
      base = small ? 568 : 447;
    const start = small ? 105 : 235,
      offset = start / k - s.x;
    c.save();
    c.translate(0, base);
    c.scale(k, k);
    c.save();
    for (let i = 0; i < run.roofs.length; i++) {
      const r = run.roofs[i],
        x = r.start + offset;
      if (x > w / k + 125 || x + r.end - r.start < -240) continue;
      house(x, r.y, r.end - r.start, i);
      if (i === 0) house(x - 420, r.y, 420, 1);
      if (r.gap) {
        const fx = offset + r.end + r.gap / 2;
        if (!s.caught.includes(i)) {
          glow(fx, -120, 43, "#ffcd38");
          art.part(c, boxes.fish, [fx, -123 + Math.sin(t * 4 + i) * 6], 70, {
            angle: -0.28 + 0.17 * Math.sin(t * 6 + i),
          });
        }
        for (let j = 0; j < 3; j++) {
          const ex = offset + r.end - 55 + j * 14;
          line([ex, r.y - 22, ex + 6, r.y - 16, ex, r.y - 10], gold, 3);
        }
      }
      beacon(offset + r.post, r.y, i, t);
    }
    c.restore();
    character(start / k, s.y);
    c.restore();
    const dark = c.createLinearGradient(0, h - 196, 0, h);
    dark.addColorStop(0, "#0a132700");
    dark.addColorStop(1, "#090e23ed");
    rect(0, h - 196, w, 196, dark);
  }
  function pill(x, y, bw, bh, str, accent = false, n = 17) {
    rect(x, y, bw, bh, accent ? gold : "#0e1d36ed", bh * 0.46);
    c.beginPath();
    c.roundRect(x + 1, y + 1, bw - 2, bh - 2, bh * 0.46);
    c.strokeStyle = accent ? "#ffefb8" : "#ffe4a178";
    c.lineWidth = 1.4;
    c.stroke();
    label(str, x + bw / 2, y + bh / 2, n, accent ? ink : ivory, "center", 760);
  }
  function hud() {
    const s = run.s,
      can = run.near() >= 0;
    const x = small ? 16 : 28;
    rect(x, 18, small ? 252 : 306, 64, "#0a1835eb", 15);
    label("0" + (level + 1) + "    " + names()[level], x + 15, 38, 16, ivory);
    label(
      T("灯 ", "LIT ") +
        s.lit.length +
        "/" +
        run.quota +
        "     " +
        T("分 ", "PTS ") +
        (prior + s.score),
      x + 15,
      64,
      16,
      gold,
    );
    rect(x, 89, small ? 252 : 306, 4, "#141a32", 2);
    rect(
      x,
      89,
      (small ? 252 : 306) * Math.min(1, s.x / run.roofs.at(-1).end),
      4,
      gold,
      2,
    );
    pill(w - 173, 20, 48, 43, paused ? "▶" : "Ⅱ");
    const left = small ? 14 : 26,
      bw = small ? 213 : 234;
    pill(
      left,
      h - 86,
      bw,
      61,
      T("跳跃", "JUMP") + "    " + (small ? "↑" : "SPACE") + "   · " + s.sparks,
      false,
      17,
    );
    pill(
      w - left - bw,
      h - 86,
      bw,
      61,
      T("点灯", "LIGHT") + (small ? "  ✦" : "    K"),
      can,
      18,
    );
    if (s.mode === "run" && s.age - s.tipTime < 0.86) {
      const tips = {
        wait: T("靠近灰灯再点", "Move closer"),
        perfect: T("正中灯芯", "Perfect timing"),
        lit: T("灯火已传", "Light passed"),
        koi: T("金鲤 · 额外跳跃", "Koi · extra jump"),
        lost: T("错过一盏", "Lamp missed"),
      };
      const width = small ? 224 : 250;
      pill(
        (w - width) / 2,
        small ? 127 : 79,
        width,
        40,
        tips[s.tip],
        s.tip === "perfect",
        17,
      );
    } else if (s.mode === "run" && level === 0 && s.age < 4) {
      const message =
        s.x < run.roofs[0].post + 50
          ? T("灯圈变青时点灯", "Light the lamp when its ring turns teal")
          : T("屋檐金箭头处起跳", "Jump at the gold arrows");
      pill(w / 2 - 165, small ? 132 : 78, 330, 40, message, false, 16);
    }
  }
  function opening(t) {
    const cy = small ? 547 : 462,
      cx = small ? 110 : 237;
    house(-78, cy, small ? 405 : 574, 0);
    if (!small) house(703, cy + 20, 562, 1);
    const stand = poses[8];
    c.save();
    c.shadowColor = "#ffaf67a6";
    c.shadowBlur = 9;
    actor.part(c, stand.slice(0, 4), [cx, cy], small ? 102 : 127, {
      pivot: [0.55, 0.977],
    });
    c.restore();
    const fx = small ? 259 : 466,
      fy = cy - (small ? 104 : 146) + Math.sin(t * 2.6) * 7;
    glow(fx, fy, 90, "#ff9716");
    art.part(c, boxes.fish, [fx, fy], small ? 100 : 133, {
      angle: -0.22 + 0.12 * Math.sin(t * 3),
    });
    if (!small) {
      glow(w - 97, 134, 108, "#ff7222");
      line([w - 93, 0, w - 93, 51], ink, 3);
      art.part(c, boxes.lantern, [w - 93, 41], 77, {
        pivot: [0.5, 0],
        angle: Math.sin(t * 1.8) * 0.09,
      });
    }
    const titleY = small ? 118 : 113;
    c.save();
    c.shadowColor = "#07132c";
    c.shadowBlur = 12;
    c.shadowOffsetY = 4;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font =
      "900 " +
      (zh ? (small ? 69 : 88) : small ? 52 : 80) +
      'px "Songti SC","Noto Serif CJK SC",serif';
    c.fillStyle = ivory;
    c.fillText(T("雾 都 灯 行", "EMBERLINE"), w / 2, titleY);
    label(
      T("重  庆    /    嘉  陵  江", "CHONGQING     /     JIALING RIVER"),
      w / 2,
      titleY + 61,
      small ? 15 : 18,
      gold,
      "center",
      800,
    );
    c.restore();
    const g = c.createLinearGradient(0, h - 209, 0, h);
    g.addColorStop(0, "#08122900");
    g.addColorStop(0.48, "#08132bdc");
    g.addColorStop(1, "#08142cf9");
    rect(0, h - 209, w, 209, g);
    label(
      T("越过屋脊，传一城灯火", "Carry the flame across the rooftops"),
      w / 2,
      h - 144,
      small ? 21 : 25,
      ivory,
      "center",
    );
    pill(
      w / 2 - 127,
      h - 118,
      254,
      58,
      T("踏上屋脊   →", "START   →"),
      true,
      22,
    );
    label(
      small
        ? T(
            "左侧跳跃  ·  右侧点灯  ·  金鲤补二段跳",
            "Left to jump · Right to light · Koi refill air jumps",
          )
        : T(
            "空格跳跃    /    K 点灯    /    金鲤补充二段跳",
            "SPACE to jump     /     K to light     /     Koi refill air jumps",
          ),
      w / 2,
      h - 30,
      small ? 15 : 17,
      ivory,
      "center",
    );
  }
  function draw() {
    const s = run.s,
      t = motion ? 0 : clock;
    environment(t, Math.min(1, s.x / run.roofs.at(-1).end));
    if (s.mode === "ready") opening(t);
    else {
      vista(t);
      hud();
      if (s.mode !== "run" || paused) {
        const ok = s.mode === "win",
          final = ok && level === 2;
        rect(0, 0, w, h, "#050d2077");
        const width = small ? 414 : 505,
          top = h / 2 - 111;
        rect((w - width) / 2, top, width, 222, "#0a1a33f2", 22);
        label(
          paused
            ? T("歇一歇", "Paused")
            : ok
              ? final
                ? T("万家灯火", "All roofs alight")
                : T("灯火已传", "Stage clear")
              : s.mode === "fall"
                ? T("错过了屋檐", "Missed the roof")
                : T("灯火未连成线", "Too few lights"),
          w / 2,
          top + 42,
          31,
          ivory,
          "center",
        );
        const info = paused
          ? T("点按继续", "Tap to resume")
          : final
            ? T("总分 ", "Score ") +
              (prior + s.score) +
              T("   最佳 ", "    Best ") +
              best
            : T("点亮 ", "Lit ") +
              s.lit.length +
              "/" +
              run.quota +
              T("    完美 ", "    Perfect ") +
              s.perfect +
              T("    金鲤 ", "    Koi ") +
              s.caught.length;
        label(info, w / 2, top + 91, 18, gold, "center");
        pill(
          w / 2 - 131,
          top + 134,
          262,
          55,
          paused
            ? T("继续", "Resume")
            : ok
              ? final
                ? T("返回江畔", "Back to title")
                : T("下一程", "Next crossing")
              : T("从本段重试", "Retry this stage"),
          true,
          19,
        );
      }
    }
    pill(
      w - 118,
      20,
      52,
      43,
      muted ? T("静音", "OFF") : T("声音", "SFX"),
      false,
      14,
    );
    pill(w - 59, 20, 47, 43, T("EN", "中"), false, 15);
  }
  return {
    title: T("雾都灯行", "Emberline"),
    lang: zh ? "zh-CN" : "en",
    hint: T("左跳右点灯", "Jump left, light right"),
    background: ink,
    width: w,
    height: h,
    ready: Promise.all([city.ready, actor.ready, art.ready]),
    action,
    reset,
    tick,
    draw,
    layout(a, b) {
      small = a / b < 1.19;
      w = small ? 480 : 1120;
      h = small ? 800 : 630;
      return { width: w, height: h };
    },
    status() {
      const s = run.s;
      return [
        paused ? "pause" : s.mode,
        level + 1,
        s.lit.length,
        s.caught.length,
        prior + s.score,
        s.ground,
        zh ? "zh" : "en",
      ].join(" ");
    },
  };
}
