// A standalone performance test. Hold to climb and let go to dive.
function createGame({
  ctx: c,
  input,
  actor,
  sound,
  rect,
  text,
  dot,
  path,
  motion,
}) {
  const hash = globalThis.location?.hash;
  const cn =
    hash === "#zh" ||
    (hash !== "#en" && /^zh/i.test(globalThis.navigator?.language || "zh"));
  const say = (zh, en) => (cn ? zh : en);

  const ink = "#182445",
    cream = "#fff6d9",
    orange = "#ff6341",
    mint = "#69edcf";
  const route = [218, 328, 220, 146, 240, 347, 242, 161, 300, 185];
  let state, t, y, vy, score, passed, flash, hit, trail;
  function reset() {
    state = "ready";
    t = score = passed = vy = flash = 0;
    y = 245;
    hit = false;
    trail = [];
  }
  reset();
  function action(type, key) {
    if (type !== "down" && !(type === "key" && key === "Space")) return;
    if (state === "landed") {
      reset();
      return;
    }
    state = "fly";
    sound("action");
  }
  const X = 225;
  const at = (i) => 640 + i * 323 - t * 225;
  function tick(dt) {
    if (state !== "fly") return;
    t += dt;
    flash = Math.max(0, flash - dt);
    const up = input.down || input.keys.has("Space");
    vy += ((up ? -285 : 245) - vy) * (1 - Math.exp(-7 * dt));
    y = Math.min(393, Math.max(100, y + vy * dt));
    trail.unshift(y);
    if (trail.length > 37) trail.pop();
    if (passed < route.length && at(passed) < X) {
      hit = Math.abs(y - route[passed]) < 64;
      if (hit) {
        score++;
        sound("success");
      }
      flash = 0.7;
      passed++;
    }
    if (passed === route.length && flash === 0) state = "landed";
  }
  function draw() {
    const g = c.createLinearGradient(0, 0, 0, 470);
    g.addColorStop(0, "#5278c5");
    g.addColorStop(0.62, "#ffb795");
    g.addColorStop(1, "#ffde9b");
    rect(0, 0, 900, 510, g);
    dot(686, 168, 99, "#ffdb9f");
    dot(686, 168, 84, "#fff3bf");
    for (let i = 0; i < 12; i++) {
      const x = ((i * 277 + 1280 - (motion ? 0 : t * 22)) % 1280) - 160,
        h = 92 + ((i * 43) % 235);
      rect(x, h, 73 + (i % 3) * 38, 5, "#ffecd990", 3);
      rect(x + 41, h - 10, 59, 4, "#ffecd9aa", 3);
    }
    for (let j = 0; j < 3; j++) {
      const color = ["#a27995", "#625586", "#323760"][j];
      for (let i = 0; i < 25; i++) {
        const x =
          ((i * 48 + 1200 - (motion ? 0 : t * (16 + 22 * j))) % 1200) - 96;
        const top = 307 + 44 * j + 39 * Math.sin(i * 3.71 + j * 4);
        rect(x, top, 52, 510 - top, color);
        rect(x + 8, top - 10, 20, 12, color);
        if ((i + j) % 3 === 0) {
          rect(x + 14, top - 45, 2, 39, color);
          dot(x + 15, top - 45, 3, cream);
        }
        for (let k = 0; k < 6; k++)
          if ((i + k + j) % 4 !== 1)
            rect(
              x + 7 + 10 * (k % 3),
              top + 8 + 11 * Math.floor(k / 3),
              6,
              5,
              "#ffe3a083",
            );
      }
    }
    for (let i = passed; i < route.length; i++) {
      const x = at(i),
        h = route[i];
      if (x > 940) break;
      c.save();
      c.translate(x, h);
      c.lineWidth = 13;
      c.strokeStyle = ink;
      c.beginPath();
      c.ellipse(0, 0, 32, 64, 0, 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 7;
      c.strokeStyle = mint;
      c.stroke();
      rect(-17, -12, 34, 24, ink, 3);
      rect(-14, -9, 28, 18, cream, 2);
      path("M -14 -9 L 0 1 L 14 -9", null, orange, 3);
      c.restore();
    }
    for (let i = trail.length - 1; i >= 0; i -= 2)
      dot(
        X - 24 - i * 5,
        trail[i],
        (37 - i) * 0.16,
        i % 4 === 0 ? orange : cream,
      );
    c.save();
    c.translate(X, y);
    c.rotate(vy / 800);
    if (!actor("action", t * 1.34, 0, 0, 81))
      path("M -45 0 L 31 -19 L 0 17 Z", cream, ink, 4);
    c.restore();
    if (flash)
      text(hit ? "+1" : "MISS", X, y - 64, "900 30px Arial", ink, "center");
    rect(0, 0, 900, 62, ink);
    text("KITE   /   EXPRESS", 26, 33, "italic 900 26px Arial", cream);
    text(
      "AIR MAIL     " + String(passed).padStart(2, "0") + " / 10",
      450,
      32,
      "bold 18px monospace",
      mint,
      "center",
    );
    text("✦  " + score, 867, 32, "900 27px Arial", cream, "right");
    rect(0, 443, 900, 67, ink);
    text(
      state === "ready"
        ? say(
            "按住起飞   /   松开下降，穿过光环收集信件",
            "Hold to climb. Release to glide. Collect mail in the rings.",
          )
        : state === "fly"
          ? say(
              "长按屏幕或空格上升     ·     松开下降",
              "Hold Space or touch to climb  ·  Release to glide",
            )
          : say("送达 ", "Delivered ") +
            score +
            say(
              " / 10     ·     点击返回起点",
              " / 10     ·     Tap to return",
            ),
      450,
      477,
      "bold 22px system-ui",
      cream,
      "center",
    );
    if (state === "landed") {
      rect(260, 165, 380, 157, ink, 14);
      text("ROUTE COMPLETE", 450, 207, "bold 20px monospace", mint, "center");
      text(score + " / 10", 450, 265, "italic 900 60px Arial", cream, "center");
    }
  }
  return {
    title: "Kite Express",
    lang: say("zh-CN", "en"),
    hint: say("按住上升，松开下降", "Hold to climb. Release to descend."),
    width: 900,
    height: 510,
    reset,
    action,
    tick,
    draw,
    status: () => [state, passed, score].join(" "),
  };
}
