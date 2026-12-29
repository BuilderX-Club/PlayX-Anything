// Time passes only after boarding. Sleeping hides the place and changes the flow of time.
const directions = [
  {
    id: "morning",
    title: "清早的环线",
    note: "清晨薄雾、弯曲的车窗、暖色车厢和连绵屋顶。",
  },
  {
    id: "late",
    title: "夜行列车",
    note: "霓虹街灯、暗色窗框、方形灯箱和长桥。",
  },
];
function createGame({
  ctx: c,
  rect,
  dot,
  text,
  path,
  input,
  motion,
  cue,
  look,
}) {
  const hash = globalThis.location?.hash;
  const cn =
    hash === "#zh" ||
    (hash !== "#en" && /^zh/i.test(globalThis.navigator?.language || "zh"));
  const say = (zh, en) => (cn ? zh : en);

  const late = look === "late",
    ink = late ? "#dbe6f7" : "#193d38",
    paper = late ? "#202543" : "#ffe9b9",
    green = late ? "#ffc25f" : "#1a5247";
  const stations = [
    say("起点", "Origin"),
    say("枇杷巷", "Plum Lane"),
    say("老剧院", "Old Theater"),
    say("白鹭湾", "Egret Bay"),
    say("桂花街", "Olive St."),
    say("末站", "Terminus"),
  ];
  let elapsed, rest, shut, hold, mode, result;
  const stop = () => Math.floor(elapsed / 4);
  const platform = () => elapsed % 4 < 1.65;
  function reset() {
    elapsed = 0;
    rest = 0;
    shut = 0;
    hold = false;
    mode = "ready";
    result = "";
  }
  reset();
  function finish() {
    hold = false;
    mode = "end";
    result =
      stop() > 3
        ? "missed"
        : stop() < 3
          ? "early"
          : rest < 6
            ? "tired"
            : "rested";
    cue(result === "rested" ? 720 : 198, 300);
  }
  const messages = {
    missed: say("坐过站啦", "Missed it!"),
    early: say("下早了", "Too early!"),
    tired: say("到了，但还是很困", "Still tired"),
    rested: say("神清气爽，准点到站", "Rested. On time!"),
  };
  function action(type, k) {
    if (type === "cancel") {
      hold = false;
      return;
    }
    if (type === "up" || type === "release") hold = false;
    if (type !== "down" && type !== "key") return;
    const sleep =
      type === "down" ? input.y > 598 && input.x < 211 : k === "Space";
    const exit =
      type === "down" ? input.y > 598 && input.x >= 211 : k === "Enter";
    if (mode === "end") {
      if (sleep || exit) reset();
      return;
    }
    if (sleep) {
      mode = "ride";
      hold = true;
    }
    if (exit && mode === "ride" && platform() && shut < 0.2) finish();
  }
  function tick(dt) {
    if (mode !== "ride") return;
    shut = Math.max(0, Math.min(1, shut + (hold ? 1 : -2) * dt * 3.5));
    const prev = stop();
    const t = dt * (1 + shut * 1.25);
    elapsed += t;
    if (shut > 0.86) rest += t;
    if (stop() !== prev) cue(840, 660, 135);
    if (stop() === 4) finish();
  }
  function draw() {
    const eye = mode === "end" ? 0 : shut;
    const inStation = platform();
    const progress = Math.min(1, Math.max(0, ((elapsed % 4) - 1.65) / 2.35));
    const pan = motion
      ? stop() * 110
      : (stop() + progress ** 2 * (3 - 2 * progress)) * 437;
    const label =
      mode === "end"
        ? messages[result]
        : eye > 0.7
          ? say("呼……", "Zzz…")
          : inStation
            ? stations[stop()]
            : say("下一站 · ", "Next · ") + stations[stop() + 1];
    const txt = (
      s,
      x,
      y,
      f = "bold 16px system-ui",
      color = ink,
      align = "left",
    ) => text(s, x, y, f, color, align);
    rect(0, 0, 396, 724, paper);
    txt(
      say("就眯五分钟", "Five more minutes"),
      23,
      47,
      say("900 32px system-ui", "900 23px system-ui"),
    );
    txt(
      say("环线 03", "Loop 03"),
      370,
      45,
      "bold 14px monospace",
      ink,
      "right",
    );
    rect(24, 83, 348, 72, late ? "#0d1736" : "#f7ca79", 9);
    txt(
      say("前往白鹭湾　·　第三站下车", "Egret Bay  ·  Get off at stop 3"),
      40,
      105,
      "bold 17px system-ui",
    );
    txt(
      say("睡满 6 格，别睡过站。", "Fill 6 sleep bars. Don't miss your stop."),
      40,
      134,
      "14px system-ui",
    );
    rect(22, 176, 352, 313, late ? "#0e1532" : "#164037", late ? 18 : 65);
    rect(31, 185, 334, 295, late ? "#455387" : "#94ced3", late ? 12 : 57);
    c.save();
    c.clip();
    const g = c.createLinearGradient(0, 185, 0, 479);
    g.addColorStop(0, late ? "#212657" : "#56afa8");
    g.addColorStop(1, late ? "#aa6b9b" : "#fff3c8");
    rect(31, 185, 334, 295, g);
    dot(279 - pan * 0.032, 252, late ? 32 : 43, late ? "#fff6c8" : "#ffdd83");
    if (late)
      for (let i = 0; i < 24; i++)
        dot(36 + i * 13, 199 + ((i * 79) % 90), 1.2, "#ffeeab");
    else
      for (const [x, y] of [
        [70, 245],
        [194, 218],
        [305, 286],
      ]) {
        const left = (x + 396 - pan * 0.07) % 396;
        rect(left - 27, y, 90, 8, "#ffefbcab", 8);
        dot(left, y - 4, 10, "#fff1ce");
        dot(left + 16, y - 7, 14, "#fff1ce");
      }
    for (let i = 0; i < 10; i++) {
      const x = ((i * 60 + 600 - pan * 0.22) % 600) - 100;
      dot(
        x,
        378,
        40 + 30 * Math.sin(i * 6.9) ** 2,
        late ? "#404168" : "#408989",
      );
    }
    for (let i = 0; i < 13; i++) {
      const x = ((i * 46 + 598 * 4 - pan * 0.52) % 598) - 93,
        y = 326 + 22 * Math.cos(i * 12.9);
      rect(
        x,
        y,
        41,
        140,
        i % 2 ? (late ? "#252942" : "#ffcf8e") : late ? "#433552" : "#e29068",
      );
      if (!late) path("M" + (x - 4) + " " + y + "l24 -17 25 17Z", "#8e563f");
      for (let j = 0; j < 3; j++)
        for (let n = 0; n < 4; n++)
          rect(
            x + 6 + j * 10,
            y + 9 + n * 16,
            6,
            9,
            late && (i * j) % 3 ? "#ffca77" : late ? "#797096" : "#39676a",
          );
    }
    if (late) {
      rect(0, 397, 396, 10, "#10142c");
      for (let i = 0; i < 10; i++)
        rect(((i * 46 + 2300 - pan) % 460) - 32, 380, 5, 120, "#141832");
    }
    const signX = 198 - 440 * progress ** 1.45;
    rect(signX - 58, 321, 8, 160, "#29373e");
    rect(signX + 50, 321, 8, 160, "#29373e");
    rect(signX - 82, 284, 164, 66, "#fff8de", 8);
    rect(signX - 82, 330, 164, 12, "#1a7168");
    txt(
      stations[stop()],
      signX,
      307,
      "900 22px system-ui",
      "#133833",
      "center",
    );
    rect(0, 413, 396, 29, late ? "#272845" : "#548f75");
    rect(0, 433, 396, 8, "#eead52");
    rect(0, 441, 396, 41, late ? "#2e2843" : "#d49b68");
    if (eye > 0) {
      rect(14, 180, 370, 155 * eye, "#152436");
      rect(14, 480 - 155 * eye, 370, 155 * eye, "#152436");
      if (eye > 0.82)
        txt(
          "z  Z　z",
          198,
          302,
          "italic bold 28px Georgia",
          "#f4ecc8",
          "center",
        );
    }
    c.restore();
    // A dozing orange cat and suitcase travel with the player.
    const k = motion ? 0 : Math.sin(elapsed * 3) * 3;
    c.save();
    c.translate(108, 450 + k);
    c.rotate(eye * 0.18);
    path(
      "M-51 -20L-43 -71L-14 -47L21 -45L47 -68L54 -8Q58 30 3 36Q-61 37 -51 -20Z",
      "#e68231",
      ink,
      3,
    );
    for (let i = -1; i <= 1; i++)
      path("M" + i * 13 + " -44l4 15 6 -14Z", "#af4829");
    for (let x of [-21, 23]) {
      if (eye < 0.3) dot(x, -6, 5, "#20363b");
      else path("M" + (x - 8) + " -7q8 8 16 0", null, "#2c322f", 3);
    }
    dot(-8, 8, 10, "#f8dca2");
    dot(8, 8, 10, "#f8dca2");
    dot(0, 3, 4, "#613d35");
    c.restore();
    rect(219, 449, 105, 41, late ? "#c55d6d" : "#20675c", 6);
    path("M254 449v-13h34v13", null, ink, 5);
    rect(239, 449, 6, 41, "#f5bc65");
    rect(298, 449, 6, 41, "#f5bc65");
    for (let i = 0; i < 4; i++)
      dot(
        33 + i * 16,
        521,
        5,
        i < stop() ? green : late ? "#565776" : "#cbac74",
      );
    txt(
      label,
      370,
      521,
      say("bold 19px system-ui", "bold 15px system-ui"),
      ink,
      "right",
    );
    for (let i = 0; i < 6; i++) {
      rect(24 + 59 * i, 554, 53, 12, late ? "#515578" : "#ebc88d", 4);
      const w = Math.max(0, Math.min(1, rest - i)) * 53;
      if (w) rect(24 + 59 * i, 554, w, 12, green, 4);
    }
    if (mode === "end") {
      rect(24, 604, 348, 61, green, 13);
      txt(
        say("再坐一趟　↻", "Ride again  ↻"),
        198,
        634,
        "bold 20px system-ui",
        paper,
        "center",
      );
    } else {
      rect(24, 604, 175, 61, hold ? ink : green, 13);
      txt(
        hold
          ? say("松开睁眼", "Release to wake")
          : say("按住睡觉", "Hold to nap"),
        111,
        634,
        "bold 19px system-ui",
        paper,
        "center",
      );
      const possible = inStation && eye < 0.2 && mode === "ride";
      rect(
        210,
        604,
        162,
        61,
        possible ? "#fa8147" : late ? "#373958" : "#eac580",
        13,
      );
      txt(
        say("下车", "Get off"),
        291,
        634,
        "bold 20px system-ui",
        possible ? "#241813" : ink,
        "center",
      );
    }
    txt(
      say(
        "到站亮一格站点灯。松手睁眼后才能下车。",
        "Lights mark stops. Wake up before getting off.",
      ),
      198,
      694,
      "13px system-ui",
      ink,
      "center",
    );
  }
  return {
    title: say("就眯五分钟", "Five more minutes"),
    lang: say("zh-CN", "en"),
    hint: say(
      "按住空格睡觉，松开睁眼，回车下车",
      "Hold Space to sleep. Release to wake. Enter to get off.",
    ),
    width: 396,
    height: 724,
    background: late ? "#101528" : "#123b37",
    draw,
    tick,
    action,
    reset,
    status: () =>
      [mode, stop(), Math.floor(rest), result, messages[result] || ""].join(
        " ",
      ),
  };
}
