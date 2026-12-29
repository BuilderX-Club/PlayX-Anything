// Solar Grind. Independent poses, scenery and screen inks. Times are relative to the encounter.
const directions = [
  {
    id: "lemon",
    title: "Lemon & punch",
    note: "Sunlit rooftops, cobalt shadows and hot pink trails.",
  },
  {
    id: "dusk",
    title: "Afterglow",
    note: "Violet skyline and acid green glass.",
  },
];
const runs = [
  { name: ["Palm Strip", "棕榈大街"], pattern: "jjdjd", beat: 1.72 },
  { name: ["Signal Hill", "信号山"], pattern: "djdjjdd", beat: 1.39 },
  { name: ["Solar Loop", "日冕环线"], pattern: "jdjddjjdj", beat: 1.23 },
];
function remixRun(base, lap, level, variant) {
  if (!lap) return base;
  const pattern = variant(
    911 * lap + level,
    (rand) =>
      Array.from({ length: base.pattern.length + 2 }, () =>
        rand() > 0.45 ? "j" : "d",
      ).join(""),
    (s) => !/(.)\1\1/.test(s) && s.includes("jd") && s.includes("dj"),
  );
  return {
    ...base,
    pattern: pattern || base.pattern,
    beat: Math.max(1.02, base.beat - 0.07 * Math.min(4, lap)),
  };
}
function createGame({
  settings = {},
  ctx: c,
  rect,
  dot,
  path,
  text,
  cue,
  input,
  look,
  motion,
  still,
}) {
  const dusk = look === "dusk",
    ink = "#251948",
    milk = "#fff3d1",
    pink = dusk ? "#ff7368" : "#ff4587",
    blue = dusk ? "#7258da" : "#334ec8",
    lime = dusk ? "#aff551" : "#ffca25",
    skin = "#fc702d";
  const { plate, print, dots, grain, burst, pose } = inkStudio(c, {
    ink,
    paper: milk,
    seed: 219,
  });
  const { track, bend, variant } = directionKit(motion);
  let lap = 0,
    flipAt = -10,
    comboMax = 0;
  const stip = dots(ink + "6c", 7, 1.6),
    fine = dots(ink + "80", 4, 1),
    light = dots(milk + "a6", 6, 1.3);
  const line = (d, w, col = ink) => path(d, null, col, w);
  const label = (s, x, y, size, col, align = "left") =>
    text(s, x, y, "italic 900 " + size + "px Arial,system-ui", col, align);
  const stamp = (s, x, y, size, col, align = "center") => {
    c.save();
    c.font = "italic 900 " + size + "px Arial,system-ui";
    c.textAlign = align;
    c.textBaseline = "middle";
    c.strokeStyle = ink;
    c.lineWidth = size * 0.15;
    c.lineJoin = "round";
    c.strokeText(s, x, y);
    c.fillStyle = col;
    c.fillText(s, x, y);
    c.restore();
  };
  const drawShape = (d, col, weight = 4, screen = null) =>
    print(d, col, { weight, screen });
  const chip = (x, y, w, h, col) => {
    rect(x + 5, y + 5, w, h, ink, 7);
    rect(x, y, w, h, ink, 7);
    rect(x + 3, y + 3, w - 6, h - 6, col, 5);
  };
  const dual = (en, zh) => (cn ? zh : en);
  let cn = settings.lang
      ? settings.lang === "zh"
      : location.hash === "#zh" ||
        (location.hash !== "#en" &&
          /^zh/i.test(globalThis.navigator?.language || "")),
    compact = false,
    W = 960,
    H = 600,
    floor = 441,
    runner = 228,
    level = 0,
    run,
    t,
    state,
    score,
    hits,
    streak,
    jump,
    duck,
    flip,
    flash,
    feedback,
    checked,
    scroll,
    boost,
    stars = 0;
  function reset() {
    if (state === "won") stars = Math.max(0, stars - score);
    const base = remixRun(runs[level], lap, level, variant);
    run = {
      ...base,
      beat: Math.max(1.02, (base.beat * (settings.interval ?? 100)) / 100),
    };
    comboMax = 0;
    flipAt = -10;
    state = "ready";
    score = 0;
    hits = settings.lives ?? 3;
    streak = t = scroll = checked = 0;
    jump = -5;
    duck = -5;
    flip = false;
    flash = 0;
    feedback = "";
    boost = 0;
  }
  reset();
  function action(type, key) {
    if (type !== "down" && type !== "key") return;
    if (
      type === "key" &&
      ![
        "Space",
        "ArrowDown",
        "ArrowUp",
        "KeyW",
        "KeyS",
        "KeyL",
        "KeyP",
        "Enter",
      ].includes(key)
    )
      return;
    if (
      key === "KeyL" ||
      (type === "down" && input.y < 83 && input.x > W - 95)
    ) {
      cn = !cn;
      if (globalThis.document)
        document.documentElement.lang = cn ? "zh-CN" : "en";
      return;
    }
    if (key === "KeyP") {
      if (state === "ride" || state === "pause")
        state = state === "ride" ? "pause" : "ride";
      return;
    }
    if (state === "pause") {
      state = "ride";
      return;
    }
    if (state === "ride" && type === "down" && input.y < 72) {
      state = "pause";
      return;
    }
    if (state !== "ride") {
      if (state === "won") {
        level = (level + 1) % runs.length;
        if (level === 0) {
          stars = 0;
          lap++;
        }
        state = "next";
      }
      reset();
      state = "ride";
      cue(280, 720, 80, "action", runner + 78, floor - 145 - lift());
      return;
    }

    const low =
      key === "ArrowDown" ||
      key === "KeyS" ||
      (type === "down" && input.x > W / 2);
    if (low) {
      if (t - jump >= 0.81) {
        duck = t;
        cue(310, 112, 80, "action", runner + 78, floor - 145 - lift());
      }
      return;
    }
    if (t - jump >= 0.81) {
      jump = t;
      duck = -5;
      flip = false;
      cue(330, 730, 120, "action", runner + 78, floor - 145 - lift());
    } else if (t - jump > 0.18 && t - jump < 0.53 && !flip) {
      flip = true;
      flipAt = t;
      cue(610, 1090, 80, "action", runner + 78, floor - 145 - lift());
    }
  }
  function nextAt(n) {
    return 1.32 + n * run.beat;
  }
  const lift = () => Math.max(0, 1 - ((t - jump - 0.405) / 0.405) ** 2) * 136;
  function tick(dt) {
    if (state !== "ride") return;
    t += dt;
    scroll += (dt * (W - runner + 80)) / 1.74;
    flash = Math.max(0, flash - dt);
    boost = Math.max(0, boost - dt);
    if (checked < run.pattern.length && t >= nextAt(checked)) {
      const high = run.pattern[checked] === "j";
      const ok = high ? lift() > 74 : t - duck < 0.57;
      if (ok) {
        streak++;
        comboMax = Math.max(comboMax, streak);
        score += 10 + streak * 2 + (flip && high ? 10 : 0);
        boost = 0.52;
        feedback = flip && high ? "FLIP +10" : "×" + streak + " NICE!";
        cue(710, 980, 80, "success", runner + 78, floor - 145 - lift());
      } else {
        streak = 0;
        hits--;
        flash = 0.55;
        feedback = high ? dual("JUMP!", "要跳！") : dual("DUCK!", "快蹲！");
        cue(196, 60, 170, "miss", runner + 78, floor - 145 - lift());
      }
      checked++;
    }
    if (!hits && flash < 0.18) state = "lost";
    if (
      checked === run.pattern.length &&
      hits > 0 &&
      t > nextAt(checked - 1) + 0.74
    ) {
      state = "won";
      stars += score;
    }
  }
  function city(g, w, h) {
    const r = (x, y, W, H, col) => {
      g.fillStyle = col;
      g.fillRect(x, y, W, H);
    };
    r(0, 0, w, h, lime);
    g.fillStyle = dots(pink + "88", 8, 1.38);
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      g.fillStyle = milk + "80";
      g.beginPath();
      g.moveTo(675, 232);
      g.lineTo(675 + 1200 * Math.cos(a), 232 + 1200 * Math.sin(a));
      g.lineTo(
        675 + 1200 * Math.cos(a + 0.06),
        232 + 1200 * Math.sin(a + 0.06),
      );
      g.fill();
    }
    g.fillStyle = pink;
    g.beginPath();
    g.arc(675, 226, 125, 0, 7);
    g.fill();
    g.fillStyle = light;
    g.fill();
    for (let i = 0; i < 18; i++) {
      const x = i * 66 - 12,
        y = 211 + Math.floor(Math.cos(i * 2.16) * 71);
      r(x, y, 63, 255, blue);
      r(x + 4, y + 3, 43, 260, pink);
      r(x + 4, y + 3, 43, 260, stip);
      r(x + 18, y - 15, 23, 15, ink);
      r(x + 26, y - 53, 3, 47, ink);
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 3; k++)
          r(
            x + 9 + 12 * k,
            y + 13 + 17 * j,
            7,
            10,
            (i * j + k) % 4 ? ink : lime,
          );
    }
    r(0, 323, w, 133, blue);
    r(0, 323, w, 133, light);
  }
  function palm(x, y, s) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    drawShape("M-7 188 Q40 100 0 0 Q56 78 17 188Z", ink, 2);
    for (let j = 0; j < 8; j++) {
      c.rotate(0.785);
      drawShape("M0 0 Q34 -38 102 4 L67 -1L57 -9L60 0L24 -7Z", ink, 2);
    }
    c.restore();
  }
  function arm(a, b, d, width, col) {
    const shape = "M" + a.join(" ") + "L" + b.join(" ") + "L" + d.join(" ");
    line(shape, width + 8);
    line(shape, width, col);
  }
  function rider(x, y, s, stance) {
    const crouch = stance === "duck",
      air = stance === "jump";
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.lineJoin = "round";
    c.lineCap = "round";
    c.save();
    if (flip && air && !motion) {
      const f = Math.min(
        1,
        (t - flipAt) / Math.max(0.2, 0.81 - (flipAt - jump)),
      );
      c.translate(0, 9 * Math.sin(f * Math.PI));
      c.rotate(0.17 * Math.sin(f * Math.PI * 2));
      c.scale(1, 0.12 + 0.88 * Math.abs(Math.cos(f * Math.PI)));
    }
    for (const u of [-59, 52]) {
      dot(u, 0, 12, ink);
      dot(u, 0, 7, pink);
      dot(u, 0, 3, milk);
    }
    drawShape(
      "M-98 -23Q-77 -12 -52 -14L57 -14Q83 -13 98 -23L93 -11Q82 -4 65 -4H-69Q-92 -5 -98 -23Z",
      lime,
    );
    c.restore();
    for (let j = -1; j <= 1; j++) line("M" + (j * 22 - 9) + " -14l8 8", 3, ink);
    const land = track(
      t - jump,
      [
        [0.73, 0],
        [0.84, 16],
        [0.94, -3],
        [1.14, 0],
      ],
      0,
    );
    const sweep = track(
      t - duck,
      [
        [0, 0],
        [0.1, 1],
        [0.46, 1],
        [0.63, 0],
      ],
      crouch ? 1 : 0,
    );
    const hip =
      (air ? -72 : -84) +
      land +
      sweep * 32 +
      (motion ? 0 : Math.sin(t * 12) * 2);
    const knee = bend([6, hip], [34, -24], 51, 47, -1);
    const tailWave = motion ? 0 : Math.sin(t * 7) * 0.13;
    const spring = track(
      t - flipAt,
      [
        [0, 0],
        [0.13, 1],
        [0.38, 0],
      ],
      0,
    );
    const footX = -52 - 23 * spring;
    const footY = -26 - 16 * spring;
    arm([-8, hip], [-54, hip + 18], [footX, footY], 24, blue);
    arm([6, hip], knee, [34, -24], 26, blue);
    line("M8 " + hip + "L" + knee.join(" ") + "L34 -26", 4, milk);
    for (const x of [footX, 36]) {
      c.save();
      c.translate(x, x < 0 ? footY : -25);
      drawShape("M-15 -12L9 -12Q13 1 26 2Q32 3 31 11L-19 10Z", milk);
      line("M-17 5H30", 4, pink);
      line("M4 -6L11 -9M10 -1L16 -4", 2);
      c.restore();
    }
    c.save();
    c.translate(0, hip);
    c.rotate(
      (air ? -0.18 : stance === "push" ? 0.31 : 0.19) +
        0.62 * sweep -
        0.54 * flash,
    );
    c.scale(1 - 0.23 * sweep, 1 - 0.32 * sweep);
    c.save();
    c.rotate(tailWave);
    drawShape(
      "M-16 -4Q-78 45 -130 -5Q-110 -1 -110 -31Q-97 -78 -66 -67Q-90 -31 -53 -29Q-32 -31 -16 -4Z",
      skin,
    );
    drawShape(
      "M-115 -9Q-106 -33 -104 -43Q-90 -72 -66 -67Q-84 -44 -70 -33L-85 -38L-83 -29L-99 -30Z",
      milk,
      3,
    );
    drawShape("M-32 -22Q-82 12 -116 -5L-92 7Q-63 18 -33 -4Z", pink, 0, fine);
    c.restore();
    line("M-50 -17Q-76 -14 -89 -37", 4, milk);
    arm([22, -58], [63, -36], [air ? 93 : 87, air ? -85 : -50], 19, pink);
    dot(air ? 93 : 87, air ? -85 : -50, 15, ink);
    dot(air ? 93 : 87, air ? -85 : -50, 11, milk);
    drawShape("M-29 -77Q-4 -88 25 -69L36 -16L21 0L-34 2L-46 -34Z", pink, 5);
    drawShape("M-14 -67L22 -64L6 -43L21 -43L-9 -13L-3 -34L-21 -34Z", lime, 3);
    arm([-27, -56], [-62, -48], [-99, air ? -96 : -43], 23, pink);
    line(air ? "M-72 -76L-86 -60" : "M-74 -62L-76 -36", 4, milk);
    const fist = air ? -96 : -43;
    dot(-103, fist, 17, ink);
    dot(-103, fist, 12, milk);
    line("M-113 " + fist + "h9", 3);
    line("M-38 -28l11 8 -8 8M11 -9l19 -7", 3, ink);
    drawShape("M-38 -38l11 3 -4 18 -10 -2Z", blue, 2);
    c.save();
    c.rotate(tailWave * 0.57);
    // scarf, ears, goggles and muzzle form independent animated layers
    drawShape(
      "M-33 -73 Q-70 -75 -101 -97 L-99 -111L-124 -120Q-83 -132 -30 -91Z",
      blue,
      4,
      light,
    );
    c.restore();
    c.save();
    c.rotate(spring * 0.14 + flash * 0.3);
    drawShape(
      "M-32 -89Q-53 -117 -39 -165L-6 -142L32 -168L42 -115L57 -105L39 -79Q13 -62 -32 -89Z",
      skin,
      5,
    );
    drawShape("M-33 -127L-32 -151L-13 -133Z", pink, 3);
    drawShape(
      "M-32 -107Q-9 -92 6 -103L51 -114L68 -105Q58 -75 22 -76Q-18 -73 -32 -107Z",
      milk,
      4,
    );
    dot(60, -109, 9, ink);
    line("M25 -89 Q36 -84 42 -93", 3);
    drawShape(
      "M-44 -124L5 -133L54 -139L52 -114L31 -105L17 -113L10 -102L-7 -102Z",
      ink,
      3,
    );
    drawShape(
      "M-9 -126L12 -128L5 -109L-4 -109Z M22 -130L46 -133L43 -119L34 -114Z",
      blue,
      0,
    );
    line("M-4 -115L5 -126M29 -119L39 -131", 4, milk);
    drawShape("M-38 -140Q-31 -180 2 -164Q21 -163 32 -140L-40 -130Z", lime, 4);
    drawShape("M-24 -139L39 -147Q57 -147 67 -141L-19 -131Z", pink, 3);
    dot(-33, -109, 17, ink);
    dot(-33, -109, 13, blue);
    dot(-33, -109, 8, lime);
    line("M-34 -111l5 6M-27 -124q-10 4 -16 17", 2, milk);
    line("M22 -94l-8 1M21 -98l-5 -1M-8 -148l5 6 9 -7", 2, ink);
    dot(29, -101, 1.7, ink);
    dot(35, -99, 1.7, ink);
    c.restore();
    c.restore();
    c.restore();
  }
  function fan(x, y, j) {
    const excited = track(
      0.52 - boost,
      [
        [0, 0],
        [0.1, 1],
        [0.28, 0.4],
        [0.36, 0.64],
        [0.52, 0],
      ],
      boost > 0 ? 0.4 : 0,
    );
    const wave = Math.sin(j * 4 + t * 8) * (motion ? 0 : 1);
    c.save();
    c.translate(x, y - excited * 11 + wave * 2 + flash * 11);
    c.rotate(flash * (j % 2 ? 0.29 : -0.29));
    const col = [pink, lime, milk, blue][j % 4],
      coat = [blue, pink, ink, lime][j % 4];
    drawShape("M-22 45L-16 16Q0 6 16 16L22 45Z", coat, 3);
    for (const side of [-1, 1]) {
      const lift = 7 - excited * 34 + (flash ? 17 : 0);
      arm(
        [side * 13, 21],
        [side * 25, 22 + wave * 2],
        [side * 32, lift],
        6,
        coat,
      );
      dot(side * 32, lift, 7, ink);
      dot(side * 32, lift, 4, col);
    }
    if (j % 3 === 0) drawShape("M-17 -2L-20 -25L-6 -14L13 -21L19 0Z", col, 3);
    dot(0, 0, 18, ink);
    dot(0, 0, 15, col);
    if (j % 3 === 1) {
      for (let u = -1; u <= 1; u++) {
        dot(u * 12, -13, 11, ink);
        dot(u * 12, -13, 8, coat);
      }
    }
    if (j % 3 === 2) {
      drawShape("M-19 -7L-14 -22H8L15 -11L24 -7Z", coat, 3);
      rect(-17, -5, 34, 7, ink);
    } else for (const x of [-6, 6]) dot(x, 0, 2, ink);
    if (boost > 0) dot(0, 7, 4, ink);
    else line(flash ? "M-5 10Q0 4 5 10" : "M-5 6Q0 12 5 6", 2);
    c.restore();
  }
  function draw() {
    const zoom = compact ? 0.81 : 1;
    rect(0, 0, W, H, milk);
    c.save();
    if (compact) {
      c.translate(-180, 72);
      c.scale(0.93, 1.19);
    }
    c.drawImage(plate("sky", 1080, 465, city), 0, 0);
    for (let i = 0; i < 4; i++)
      palm(
        ((((i * 346 + 1160 - (motion ? 0 : scroll * 0.3)) % 1384) + 1384) %
          1384) -
          130,
        182 + (i % 2) * 48,
        1.08,
      );
    c.restore();
    rect(0, floor - 87, W, 95, ink);
    rect(0, floor - 83, W, 71, blue);
    rect(0, floor - 83, W, 71, stip);
    for (let j = 0; j < 14; j++) {
      const x = ((((j * 100 - scroll * 0.54) % 1400) + 1400) % 1400) - 60;
      if (Math.abs(x - runner) > 92) fan(x, floor - 46, j);
    }
    for (let i = 0; i < 6; i++) {
      const x = (i * 171 + 1026 - ((scroll * 0.23) % 1026)) % 1026;
      if (x > runner + 124 && x < W - 30)
        print(burst(x, 185 + (i % 3) * 28, 9, 16, 4), milk, { weight: 1.4 });
    }
    rect(0, floor, W, H - floor, blue);
    rect(0, floor, W, H - floor, light);
    rect(0, floor, W, 8, ink);
    rect(0, floor + 8, W, 5, milk);
    for (let i = 0; i < 14; i++)
      rect(
        ((((i * 100 - scroll) % 1400) + 1400) % 1400) - 90,
        floor + 20,
        70,
        6,
        lime,
      );
    const y = floor - 10 - lift() * zoom;
    for (let j = 0; j < run.pattern.length; j++) {
      const hi = run.pattern[j] === "j";
      const x = runner + ((nextAt(j) - t) * (W - runner + 80)) / 1.74;
      if (x < -75 || x > W + 75) continue;
      c.save();
      c.translate(x, floor);
      c.scale(zoom, zoom);
      if (hi) {
        drawShape("M-53 0L-36 -72H36L53 0Z", pink, 5);
        for (let u = -31; u < 20; u += 27)
          line("M" + u + " -60l17 46", 11, milk);
        stamp("↑", 0, -110, 58, lime);
      } else {
        chip(-72, -219, 144, 80, lime);
        rect(-51, -212, 7, 59, ink);
        rect(42, -212, 7, 59, ink);
        stamp("↓", 0, -176, 63, pink);
      }
      c.restore();
    }
    for (let j = 0; j < 6; j++)
      line(
        "M" +
          (runner - 170 + j * 5) +
          " " +
          (y - 24 - j * 10) +
          "h" +
          (58 + Math.sin(t * 35 + j) * 25),
        4,
        j % 2 ? pink : milk,
      );
    c.fillStyle = ink + "77";
    c.beginPath();
    c.ellipse(runner, floor, 77 * zoom, 6, 0, 0, 7);
    c.fill();
    const stance =
      t - duck < 0.57
        ? "duck"
        : lift() > 0
          ? "jump"
          : pose(
              [
                [180, "cruise"],
                [220, "push"],
              ],
              t,
              true,
            );
    rider(
      runner + (flash && !motion ? 5 * Math.sin(t * 89) : 0),
      y,
      zoom,
      stance,
    );
    if (boost || flash) {
      print(
        burst(runner + 113, y - 117, 97, 54, 13, t * 0.3),
        flash ? pink : lime,
        { under: ink },
      );
      label(feedback, runner + 113, y - 117, 21, ink, "center");
    }
    grain(0, 0, W, H, 0.22);
    rect(0, 0, W, 72, ink);
    if (compact) {
      rect(0, 74, W, 78, milk);
      rect(0, 148, W, 4, ink);
    }
    stamp("SOLAR", 16, 36, compact ? 25 : 35, lime, "left");
    stamp("GRIND", compact ? 119 : 159, 36, compact ? 25 : 35, pink, "left");
    label("♥".repeat(hits), W - 204, 35, 28, pink);
    if (state === "ride") label("Ⅱ", W - 111, 36, 17, milk);
    chip(W - 77, 13, 60, 43, milk);
    label(cn ? "EN" : "中", W - 47, 34, 19, ink, "center");
    if (!compact)
      label(
        (state === "won" ? stars : stars + score).toString().padStart(5, "0") +
          " PTS",
        W / 2,
        37,
        26,
        milk,
        "center",
      );
    chip(16, 89, compact ? 300 : 344, 46, milk);
    label(
      level +
        1 +
        "/3  " +
        (lap ? "MIX " + lap : run.name[Number(cn)]) +
        "  ·  " +
        checked +
        "/" +
        run.pattern.length,
      30,
      112,
      19,
      ink,
    );
    if (compact)
      label(
        (state === "won" ? stars : stars + score) + " PTS",
        W - 23,
        111,
        18,
        ink,
        "right",
      );
    const bar = floor + 48;
    rect(0, bar - 10, W, H, ink);
    for (let j = 0; j < 2; j++) {
      const x = 15 + (j * W) / 2,
        w = W / 2 - 30;
      chip(x, bar, w, 68, j ? pink : lime);
      label(
        j ? dual("↓  DUCK", "↓  滑铲") : dual("↑  JUMP", "↑  起跳"),
        x + w / 2,
        bar + 32,
        compact ? 22 : 27,
        ink,
        "center",
      );
    }
    label(
      state === "ready"
        ? dual(
            "Tap to launch  /  Jump stripes · Duck signs",
            "点一下出发  /  跳过路障，滑过招牌",
          )
        : dual(
            "Double tap at the peak to flip",
            "跳到最高点，再按一次起跳翻板",
          ),
      W / 2,
      H - 20,
      compact ? 15 : 17,
      milk,
      "center",
    );
    if (
      state === "ride" &&
      checked < run.pattern.length &&
      nextAt(checked) - t < 0.55
    ) {
      const hi = run.pattern[checked] === "j";
      rect(18 + (hi ? 0 : W / 2), bar + 57, W / 2 - 36, 6, ink, 2);
    }
    if (!compact && state === "ride")
      stamp("BEST ×" + comboMax, W - 166, 113, 20, milk, "left");
    if (state === "pause") {
      chip(W / 2 - 168, H / 2 - 52, 336, 104, milk);
      label(
        dual("Tap to resume", "点一下继续"),
        W / 2,
        H / 2,
        24,
        ink,
        "center",
      );
    }
    if (state === "won" || state === "lost") {
      chip(W / 2 - 208, H / 2 - 89, 416, 186, milk);
      label(
        state === "won"
          ? level === 2
            ? "SOLAR LEGEND!"
            : "CLEAR!"
          : "WIPEOUT!",
        W / 2,
        H / 2 - 42,
        39,
        ink,
        "center",
      );
      label(
        (state === "won" ? stars : stars + score) + " PTS",
        W / 2,
        H / 2 + 3,
        22,
        pink,
        "center",
      );
      label(
        state === "won"
          ? level === 2
            ? dual("Tap for a remix", "点一下挑战新路线")
            : dual("Tap to continue", "点一下继续")
          : dual("Tap to retry", "点一下重试"),
        W / 2,
        H / 2 + 52,
        19,
        ink,
        "center",
      );
    }
  }
  return {
    width: 960,
    height: 600,
    layout(w, h) {
      compact = w / h < 1.12;
      W = compact ? 480 : 960;
      H = compact ? 716 : 600;
      floor = H - 159;
      runner = compact ? 119 : 225;
      return { width: W, height: H };
    },
    title: "Solar Grind",
    lang: cn ? "zh-CN" : "en",
    hint: cn
      ? "点按左侧跳跃，右侧滑铲。方向键或空格操作，L 切换语言。"
      : "Tap left to jump, right to duck. Arrow keys or space. L switches language.",
    reset,
    action,
    tick,
    draw,
    status: () => [level + 1, state, checked, hits, score].join(" "),
  };
}
