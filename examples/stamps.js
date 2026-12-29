const directions = [{ id: "hills", title: "山间游票", note: "朱印和青山" }];
function createGame({ ctx: c, input, rect, dot, path, text, cue, motion }) {
  const hash = globalThis.location?.hash;
  const cn =
    hash === "#zh" ||
    (hash !== "#en" && /^zh/i.test(globalThis.navigator?.language || "zh"));
  const say = (zh, en) => (cn ? zh : en);

  const ink = "#123e3b",
    paper = "#fff6db",
    red = "#ca412e",
    gold = "#ffcf53",
    stamps = [12, 11, 6, 2];
  const xy = (i) => [67 + 113 * (i % 3), 155 + 82 * Math.floor(i / 3)];
  let route, phase, age, held, notice;
  const tip = say(
    "沿虚线拖动小旗，原路退回能撤销",
    "Drag the flag. Retrace to undo.",
  );
  const last = () => route.at(-1),
    count = () => stamps.filter((i) => route.includes(i)).length;
  function reset() {
    route = [13];
    phase = false;
    held = false;
    notice = tip;
    age = 0;
  }
  reset();
  function near(i, j) {
    return (
      j >= 0 &&
      j < 15 &&
      Math.abs((i % 3) - (j % 3)) +
        Math.abs(Math.floor(i / 3) - Math.floor(j / 3)) ===
        1
    );
  }
  function step(i) {
    if (phase || i === last()) return;
    if (!near(last(), i)) {
      notice = say(
        "只能沿虚线走到相邻的一站",
        "Follow a dotted line to the next stop.",
      );
      return;
    }
    if (route.at(-2) === i) {
      route.pop();
      notice = tip;
      cue(410, 220);
      return;
    }
    if (route.includes(i)) {
      notice = say(
        "不能走回老路，往回拖一站",
        "Already visited. Retrace one step.",
      );
      return;
    }
    route.push(i);
    notice = stamps.includes(i)
      ? [
          "",
          say("就差三枚，拐个弯吧！", "Three left. Take a detour?"),
          say("都一半了，再绕一站？", "Halfway there. One more stop?"),
          say("就差最后一枚了！", "One stamp left!"),
          say("集齐了，去山顶看看！", "All four! Head for the peak."),
        ][count()]
      : tip;
    cue(stamps.includes(i) ? 550 : 260, stamps.includes(i) ? 1050 : 320, 100);
    if (i === 1) {
      phase = true;
      age = 0;
      held = false;
      cue(780, 160, 450);
    } else if (
      ![i - 3, i + 3, i - 1, i + 1].some(
        (j) => near(i, j) && !route.includes(j),
      )
    )
      notice = say(
        "走进死胡同了，往回拖几站试试",
        "Dead end. Retrace a few steps.",
      );
  }
  function label(s, x, y, n = 15, col = ink, b = 700) {
    text(s, x, y, b + " " + n + 'px "PingFang SC",sans-serif', col, "center");
  }
  function close(i) {
    let [x, y] = xy(i);
    return Math.hypot(input.x - x, input.y - y) < 34;
  }
  function back() {
    if (route.length > 1) step(route.at(-2));
  }
  function segments(i, j, col, w) {
    let [x, y] = xy(i),
      [u, v] = xy(j);
    path("M" + x + " " + y + " L" + u + " " + v, null, col, w);
  }
  function flag(i) {
    let [x, y] = xy(i);
    dot(x, y, 21, ink);
    dot(x, y, 18, gold);
    rect(x - 5, y - 11, 2.8, 23, ink, 1);
    path("M" + (x - 4) + " " + (y - 11) + "l16 5 -16 7Z", red, ink, 1.4);
  }
  function tourist(x, y, j) {
    let col = [red, ink, "#33847e", "#605687", gold][j % 5];
    dot(x, y + 3, 6, ink);
    dot(x, y + 2, 5, col);
    dot(x, y - 4, 5.3, ink);
    dot(x, y - 4, 4.2, "#ffdaaa");
    rect(x - 6, y - 8, 12, 3, ink, 1);
    rect(x - 4, y - 11, 8, 4, col, 2);
  }
  return {
    width: 360,
    height: 660,
    dragStep: 12,
    title: say("来都来了 · 山顶见", "While we're here"),
    lang: say("zh-CN", "en"),
    hint: tip,
    background: "#143f3a",
    reset,
    status() {
      return (
        (phase ? "crowd" : "hiking") +
        " " +
        count() +
        "/4 " +
        route.join("-") +
        " " +
        (phase ? say("人山人海", "Crowded") : say("在途", "In progress"))
      );
    },
    action(e, k) {
      if (e === "key") {
        if (phase) {
          if (k === "Enter") reset();
          return;
        }
        if (k === "Backspace") back();
        let d = { ArrowUp: -3, ArrowDown: 3, ArrowLeft: -1, ArrowRight: 1 }[k];
        if (d) step(last() + d);
      }
      if (e === "down") {
        if (phase) {
          if (input.y > 579 && input.y < 642 && age > 0.35) reset();
          return;
        }
        if (input.y > 578 && input.y < 640) {
          if (input.x < 180) back();
          else reset();
          return;
        }
        held = close(last());
        if (!held)
          notice = say(
            "按住黄色小旗，拖向相邻的一站",
            "Drag the yellow flag to the next stop.",
          );
      }
      if (held && (e === "drag" || e === "up")) {
        const i =
          Math.round((input.x - 67) / 113) +
          3 * Math.round((input.y - 155) / 82);
        if (i >= 0 && i < 15 && close(i)) step(i);
      }
      if (e === "cancel" || e === "up") held = false;
    },
    tick(dt) {
      age += dt;
    },
    draw() {
      rect(0, 0, 360, 660, paper);
      dot(301, 58, 43, "#cf452d");
      path(
        "M0 130 Q38 94 63 125 T151 110 L210 84 L251 102 L288 85 L337 94 L360 78 V525 H0Z",
        "#abd4bd",
      );
      path(
        "M0 122 L23 101 L77 156 L116 120 L152 157 L213 109 L270 180 L339 108 L360 119 V530 H0Z",
        "#73afa0",
      );
      path("M0 191 Q44 150 98 201 T194 198 T360 174 V533 H0Z", "#42877d");
      path(
        "M0 294 L34 243 L78 304 L142 258 L208 304 L295 224 L360 271 V530 H0Z",
        "#296861",
      );
      path("M0 407 Q62 314 133 380 T271 365 L360 316 V530 H0Z", ink);
      for (let j = 0; j < 55; j++) {
        let x = ((j * 137) % 378) - 9,
          y = 263 + ((j * 61) % 255);
        path("M" + x + " " + y + "l-9 21h18Z", "#eff7ca22");
      }
      for (let [x, y] of [
        [10, 161],
        [251, 116],
        [277, 345],
        [26, 374],
        [167, 273],
      ]) {
        rect(x, y, 42, 4, "#fff6db90", 2);
        rect(x + 20, y - 6, 34, 3, "#fff6db90", 2);
      }
      label(
        phase
          ? say("人 山 人 海", "A sea of people")
          : say("来 都 来 了", "While we're here"),
        117,
        42,
        say(33, 22),
        ink,
        900,
      );
      label(
        phase
          ? say("山顶唯一景点 · 俯瞰排队的人", "The view? Your own queue.")
          : say("一笔登顶，顺路盖满四枚章", "One trail. Four stamps."),
        118,
        79,
        say(16, 13),
      );
      label(count() + " / 4", 302, 42, 22, paper, 900);
      label(say("纪念章", "Stamps"), 302, 65, 14, paper);
      c.lineCap = "round";
      if (!phase) {
        c.setLineDash([3, 7]);
        for (let i = 0; i < 15; i++)
          for (let j of [i + 1, i + 3])
            if (near(i, j)) segments(i, j, paper, 3);
        c.setLineDash([]);
      }
      for (let i = 1; i < route.length; i++)
        segments(route[i - 1], route[i], ink, 13);
      for (let i = 1; i < route.length; i++)
        segments(route[i - 1], route[i], gold, 7);
      if (!phase) {
        for (let i = 0; i < 15; i++) {
          let [x, y] = xy(i),
            s = stamps.indexOf(i),
            on = route.includes(i);
          if (s !== -1) {
            dot(x, y, 24, ink);
            dot(x, y, 22, paper);
            dot(x, y, 19, red);
            dot(x, y, 17, on ? red : paper);
            label(
              on ? "✓" : say("松云泉月", "ABCD")[s],
              x,
              y,
              21,
              on ? paper : red,
              900,
            );
          } else if (i === last()) continue;
          else if (i === 1 || i === 13) {
            rect(x - 34, y - 17, 68, 34, ink, 7);
            rect(x - 32, y - 15, 64, 30, paper, 6);
            label(
              i === 1 ? say("山顶", "Peak") : say("山脚", "Base"),
              x,
              y,
              16,
            );
          } else {
            dot(x, y, 10, ink);
            dot(x, y, 7, on ? gold : paper);
          }
        }
        if (held) {
          let [x, y] = xy(last());
          path(
            "M" + x + " " + y + "L" + input.x + " " + input.y,
            null,
            gold,
            3,
          );
        }
        flag(last());
        if (last() === 13)
          label(say("从这里出发", "Start here"), 180, 511, 13, paper);
      } else {
        let total = 0;
        for (let i = 1; i < route.length; i++) {
          let [x, y] = xy(route[i - 1]),
            [u, v] = xy(route[i]),
            n = x === u ? 4 : 6;
          for (let j = 0; j < n; j++) {
            if (motion || age * 48 > total)
              tourist(x + ((u - x) * j) / n, y + ((v - y) * j) / n, total);
            total++;
          }
        }
        flag(1);
        rect(0, 505, 360, 25, ink);
        label(
          say("你身后跟来了 ", "Followers · ") + total + say(" 个人", ""),
          180,
          516,
          15,
          gold,
        );
      }
      rect(0, 530, 360, 130, paper);
      if (!phase) {
        label(notice, 180, 556, 15);
        rect(19, 583, 154, 49, ink, 11);
        rect(187, 583, 154, 49, ink, 11);
        label(say("退一站", "Undo"), 96, 608, 17, paper);
        label(say("重新走", "Restart"), 264, 608, 17, paper);
      } else {
        label(
          count() === 4
            ? say(
                "为集齐四枚章，你替景区排出了一条队。",
                "Four stamps. One giant queue.",
              )
            : say(
                "你刚才绕出的队，就是山顶的风景。",
                "Your trail became the view.",
              ),
          180,
          548,
          15,
        );
        label(
          say(
            "队尾说「排这么长，来都来了……」",
            "At the back: “While we're here…”",
          ),
          180,
          571,
          14,
          red,
        );
        rect(20, 591, 320, 45, red, 10);
        label(say("来都来了，再走一趟", "Walk again"), 180, 614, 17, paper);
      }
    },
  };
}
