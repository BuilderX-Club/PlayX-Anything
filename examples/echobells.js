// Isolated pitch comparisons. Each new round is a short randomized ear-training exercise.
const directions = [
  { id: "grotto", title: "矿洞回声", note: "透光晶体与黄铜钟架。" },
];
function bellTrial(level, seed) {
  let state = Math.imul(seed + level * 314159, 2654435761) >>> 0;
  const draw = (n) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
  const count = level + 3;
  const a = Array.from({ length: count }, () => draw(5));
  const b = a.slice(),
    slot = draw(count + 1);
  if (slot < count) b[slot] = (a[slot] + 1 + draw(4)) % 5;
  return { a, b, slot };
}
function bellAnswer(trial, position, note, echo) {
  if (position !== trial.slot) return "miss";
  if (!echo) return "pass";
  const target = trial.b[Math.min(position, trial.b.length - 1)];
  return note == null ? "echo" : note === target ? "pass" : "miss";
}
// Listen without reading hidden pitch data in ear-only mode.
function owlCues() {
  const cheer = poseKit(
    [
      { id: 3, ticks: 8 },
      { id: 4, ticks: 25 },
      { id: 3, ticks: 7 },
      { id: 4, ticks: 30 },
    ],
    { loop: false },
  );
  const miss = poseKit(
    [
      { id: 1, ticks: 7 },
      { id: 5, ticks: 29 },
    ],
    { loop: false },
  );
  const attend = poseKit(
    [
      { id: 3, ticks: 5 },
      { id: 1, ticks: 12 },
    ],
    { loop: false },
  );
  return (state, n, show, age, reduced) => {
    if (state === "pass" || state === "miss") {
      if (reduced) return state === "pass" ? 4 : 5;
      return (state === "pass" ? cheer : miss).sample(age).frame.id;
    }
    if (!show || n < 0 || age > 0.58 || !["ready", "play"].includes(state))
      return 1;
    if (!reduced && attend.sample(age).frame.id === 3) return 3;
    return n < 2 ? 0 : n > 2 ? 2 : 1;
  };
}
function createGame({ ctx: c, input, rect, text, dot, cue, motion }) {
  const bg = "#0d182d",
    gold = "#ffce79",
    paper = "#f5efd6",
    lineColor = "#63719c";
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  let trial,
    level,
    seed = 55,
    state,
    elapsed,
    step,
    sound = true,
    show = true,
    active,
    small,
    misses,
    attempts,
    ac,
    idx;
  let decided = 0,
    echo = false,
    now = 0,
    pulse = -10;
  function challenge() {
    if (state === "ready") echo = !echo;
  }
  function load(k) {
    level = k;
    trial = bellTrial(k, seed);
    state = "ready";
    elapsed = 0;
    step = -1;
    active = -1;
    idx = -1;
  }
  function reset() {
    echo = false;
    seed = 55;
    misses = 0;
    attempts = 0;
    load(0);
  }
  reset();
  function unlock() {
    if (sound && typeof AudioContext !== "undefined") {
      ac ??= new AudioContext();
      ac.resume().catch(() => {});
    }
  }
  function ring(n) {
    pulse = now;
    active = n;
    if (!sound || !ac) return;
    const at = ac.currentTime;
    for (const [mult, peak] of [
      [1, 0.095],
      [2.01, 0.025],
      [3.94, 0.011],
    ]) {
      const node = ac.createOscillator(),
        v = ac.createGain();
      node.frequency.value = 330 * 2 ** ((n * 2) / 12) * mult;
      v.gain.setValueAtTime(0.00001, at);
      v.gain.exponentialRampToValueAtTime(peak, at + 0.006);
      v.gain.exponentialRampToValueAtTime(0.00001, at + 0.31 / mult);
      node.connect(v);
      v.connect(ac.destination);
      node.start(at);
      node.stop(at + 0.33);
    }
  }
  function start() {
    if (state === "pass") {
      if (level === 3) {
        seed = (seed + 6673) >>> 0;
        load(0);
        misses = 0;
        attempts = 0;
      } else load(level + 1);
      return;
    }
    if (state === "miss") {
      load(level);
      return;
    }
    if (state === "play") return;
    unlock();
    state = "play";
    step = -1;
    elapsed = 0;
    idx = -1;
    attempts++;
  }
  function answer(k) {
    if (state !== "pick" || k < 0 || k > trial.a.length) return;
    decided = now;
    idx = k;
    state = bellAnswer(trial, k, null, echo);
    if (state === "miss") misses++;
  }
  function replayPitch(n) {
    if (state !== "echo") return;
    ring(n);
    decided = now;
    state = bellAnswer(trial, idx, n, true);
    if (state === "miss") misses++;
  }
  function tick(dt) {
    now += dt;
    if (state === "ready" && now - pulse > 0.78) active = -1;
    if (state !== "play") return;
    elapsed += dt;
    const beat = Math.floor(elapsed / 0.47),
      len = trial.a.length;
    if (beat === step) return;
    step = beat;
    if (beat < len) ring(trial.a[beat]);
    else if (beat < len + 2) active = -1;
    else if (beat < len * 2 + 2) ring(trial.b[beat - len - 2]);
    else {
      active = -1;
      state = "pick";
    }
  }
  function action(type, key) {
    const w = small ? 450 : 960,
      h = small ? 760 : 600;
    if (type === "key") {
      if (key === "Enter" || key === "Space") start();
      if (key === "KeyE") challenge();
      if (state === "echo" && /^Digit[1-5]$/.test(key)) {
        replayPitch(+key.at(-1) - 1);
        return;
      }
      if (key === "KeyL") zh = !zh;
      if (key === "KeyM") {
        sound = !sound;
        if (!sound) show = true;
        unlock();
      }
      if (key === "KeyV" && sound) show = !show;
      if (/^Digit[1-6]$/.test(key) && +key.at(-1) <= trial.a.length)
        answer(+key.at(-1) - 1);
      if (key === "Digit0") answer(trial.a.length);
      return;
    }
    if (type !== "down") return;
    const { x, y } = input;
    if (y < 72 && x > w - 237) {
      if (x > w - 68) zh = !zh;
      else if (x > w - 146) {
        sound = !sound;
        if (!sound) show = true;
        unlock();
      } else if (sound) show = !show;
      return;
    }
    if (y > 64 && y < 129 && x >= w - 179) {
      challenge();
      return;
    }
    if (state === "echo" && y >= 130 && y < h - 240) {
      replayPitch(Math.min(4, Math.floor(x / (w / 5))));
      return;
    }
    if (y > h - 96) {
      start();
      return;
    }
    if (state === "pick" && y > h - 177 && y <= h - 100)
      answer(Math.floor((x - 16) / ((w - 32) / (trial.a.length + 1))));
    else if (state === "ready" && y > 120 && y < h - 240) {
      unlock();
      ring(Math.min(4, Math.max(0, Math.floor(x / (w / 5)))));
    }
  }
  function label(s, x, y, n = 18, col = paper, align = "center", weight = 650) {
    text(s, x, y, weight + " " + n + "px system-ui", col, align);
  }
  function line(points, col, b = 1) {
    c.lineWidth = b;
    c.strokeStyle = col;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.stroke();
  }
  function lamp(x, y, r, color) {
    const f = c.createRadialGradient(x, y, 0, x, y, r);
    f.addColorStop(0, color + "ba");
    f.addColorStop(1, color + "00");
    dot(x, y, r, f);
  }
  function bell(n, x, y, s, lighting) {
    const tone = ["#f18274", "#ffcf7c", "#73d6bf", "#8abcf8", "#cb9af6"][n];
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    const sway =
      lighting && !motion
        ? Math.sin((now - pulse) * 19) * 0.24 * Math.exp(-3 * (now - pulse))
        : 0;
    c.rotate(sway);
    if (lighting) lamp(0, 65, 124, tone);
    dot(0, -8, 10, gold);
    dot(0, -8, 5, bg);
    const g = c.createLinearGradient(-54, 0, 55, 0);
    g.addColorStop(0, "#121b37");
    g.addColorStop(0.19, tone);
    g.addColorStop(0.28, paper);
    g.addColorStop(0.36, tone);
    g.addColorStop(0.66, "#263054");
    g.addColorStop(0.91, tone);
    g.addColorStop(1, "#172944");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-54, 102);
    c.bezierCurveTo(-23, 79, -55, 3, 0, 0);
    c.bezierCurveTo(55, 3, 23, 79, 54, 102);
    c.closePath();
    c.fill();
    c.strokeStyle = tone;
    c.lineWidth = 2;
    c.stroke();
    for (let j = 0; j < 5; j++)
      line(
        [-36, 70 + j * 3, 0, 75 + j * 3, 36, 70 + j * 3],
        j % 2 ? gold : bg,
        1.3,
      );
    c.beginPath();
    c.ellipse(0, 102, 55, 11, 0, 0, Math.PI * 2);
    c.fillStyle = "#1a1836";
    c.fill();
    c.strokeStyle = gold;
    c.stroke();
    const q = lighting && !motion ? Math.cos((now - pulse) * 28) * 12 : 0;
    line([0, 99, q, 126], gold, 3);
    dot(q, 126, 8, tone);
    dot(q - 2, 124, 2, paper);
    for (let k = -2; k <= 2; k++) {
      const dx = k * 14;
      line([dx - 5, 62, dx, 68, dx + 5, 62], tone, 1.5);
      dot(dx, 63, 1.9, paper);
    }
    dot(0, 44, 20, gold);
    dot(0, 44, 18, bg);
    label(String(n + 1), 0, 44, 23, tone);
    if (lighting)
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.arc(0, 78, 84 + 12 * j, 0.46, 2.68);
        c.strokeStyle = tone;
        c.stroke();
      }
    c.restore();
  }
  const cavern = backdropKit("echobells"),
    expressions = backdropKit("echobells-cast"),
    faceAt = owlCues();
  function owl(x, y, z) {
    const outcome = state === "pass" || state === "miss";
    const id = faceAt(
      state,
      active,
      show,
      now - (outcome ? decided : pulse),
      motion,
    );
    const crop = [512 * (id % 3), 512 * Math.floor(id / 3), 512, 512];
    const feet = [249, 257, 265, 254, 261, 273][id];
    c.save();
    c.translate(x, y);
    c.scale(z, z);
    c.lineCap = "round";
    line([-66, 40, 0, 44, 66, 40], "#4a2d56", 11);
    line([-66, 39, 0, 43, 66, 39], gold, 2);
    c.imageSmoothingQuality = "high";
    expressions.part(c, crop, [0, 45], small ? 158 : 111, {
      pivot: [feet / 512, 472 / 512],
    });
    c.restore();
  }
  function draw() {
    const w = small ? 450 : 960,
      h = small ? 760 : 600,
      len = trial.a.length;
    const back = c.createLinearGradient(0, 0, 0, h);
    back.addColorStop(0, "#0c1430");
    back.addColorStop(0.58, "#27345c");
    back.addColorStop(1, bg);
    rect(0, 0, w, h, back);
    cavern.paint(c, 0, 0, w, h - 226, 0.48, 0.7);
    rect(0, 0, w, 65, "#0c102791");
    const shimmer = motion ? 0 : now;
    for (let j = 0; j < 52; j++) {
      const px = (j * 173.87) % w,
        py = 96 + ((j * 84.25) % (h - 348));
      dot(
        px,
        py,
        1.08 + 0.66 * Math.sin(shimmer * 2 + j),
        j % 2 ? "#ffcf9296" : "#9bd7ffbb",
      );
    }
    for (let i = 0; i < 5; i++) {
      let x = (w * (i + 0.5)) / 5,
        y = small ? 126 : 109;
      dot(x, y, 7, bg);
      dot(x, y, 4.5, gold);
      dot(x + 1, y + 1, 2, bg);
    }
    const haze = c.createLinearGradient(0, h - 335, 0, h - 242);
    haze.addColorStop(0, "#161e3a00");
    haze.addColorStop(1, "#141e39");
    rect(0, h - 335, w, 120, haze);

    label(T("星钟回廊", "Star Chimes"), 22, 34, small ? 22 : 30, paper, "left");
    for (const [x, v] of [
      [w - 191, show ? T("灯光开", "Light") : T("纯听", "Ear")],
      [w - 108, sound ? T("声音开", "Audio") : T("静音", "Mute")],
      [w - 35, T("EN", "中")],
    ]) {
      rect(x - 34, 13, 68, 42, "#354368", 14);
      label(v, x, 34, 14);
    }
    label(
      level + 1 + " / 4     ·     " + T("比较两次回声", "Compare two echoes"),
      small ? 137 : w / 2,
      small ? 102 : 84,
      17,
      gold,
    );
    rect(w - 173, small ? 80 : 64, 155, 41, echo ? "#925531" : "#394973", 13);
    label(
      echo
        ? T("复敲挑战 ✓", "Echo mode ✓")
        : T("复敲挑战 · E", "Echo mode · E"),
      w - 95,
      small ? 100 : 84,
      15,
    );
    for (let j = 0; j < 5; j++) {
      let x = (w * (j + 0.5)) / 5,
        y = (small ? 206 : 135) + Math.abs(2 - j) * (small ? 22 : 10);
      line([x, small ? 126 : 108, x, y], gold, 1.5);
      for (let k = 0; k < 3; k++) dot(x, y - 18 - 8 * k, 2.5 - k * 0.45, gold);
      bell(
        j,
        x,
        y,
        small ? 0.66 : 0.92,
        active === j && (show || state === "ready"),
      );
    }
    owl(w / 2, h - (small ? 302 : 282), small ? 1.1 : 0.91);
    const msg = {
      echo:
        idx === len
          ? T("相同 · 点最后一声对应的钟", "Same. Tap the final bell.")
          : T("点钟复敲 B 中改变的音", "Tap the changed bell in B."),
      ready: echo
        ? T("先找变化位置，再敲出新音。", "Find the change, then play it.")
        : T(
            "先点钟试听，越靠右音越高。",
            "Try each bell. Pitch rises to the right.",
          ),
      play: step < len ? "A" : step < len + 2 ? "…" : "B",
      pick: T("第二次的第几声变了？", "Which position changed in B?"),
      miss:
        echo && idx === trial.slot
          ? T(
              "应敲 " + (trial.b[Math.min(idx, len - 1)] + 1) + " 号钟",
              "Expected bell " + (trial.b[Math.min(idx, len - 1)] + 1),
            )
          : T("听错了，再听一遍。", "Try the pair again."),
      pass:
        level === 3
          ? T("四关完成 · 失误 " + misses, "Complete · " + misses + " misses")
          : T("听对了！", "Correct!"),
    };
    label(msg[state], w / 2, h - 214, small ? 21 : 24);
    const cell = (w - 32) / (len + 1);
    for (let j = 0; j <= len; j++) {
      let current =
        state === "play" && j < len && (j === step || j === step - len - 2);
      let solved = state === "miss" || state === "pass";
      let color =
        solved && j === trial.slot
          ? "#86e4bb"
          : j === idx
            ? "#f98269"
            : current
              ? gold
              : "#364568";
      rect(17 + j * cell, h - 173, cell - 4, 63, color, 10);
      label(
        j === len ? T("相同", "Same") : String(j + 1),
        16 + cell * (j + 0.5),
        h - 141,
        small ? 16 : 22,
        color === "#364568" ? paper : bg,
      );
    }
    rect(18, h - 91, w - 36, 65, state === "play" ? "#344364" : gold, 18);
    const btn = {
      ready: T("听两遍", "Listen"),
      play: T("听完再选", "Listen first"),
      echo: T("重新听题", "Replay pair"),
      pick: T("再听一次", "Replay"),
      miss: T("回到练习", "Study again"),
      pass: level === 3 ? T("新一组", "New set") : T("下一关", "Next"),
    };
    label(btn[state], w / 2, h - 59, 22, state === "play" ? paper : bg);
  }
  return {
    ready: Promise.all([cavern.ready, expressions.ready]),
    width: 960,
    height: 600,
    title: T("星钟回廊", "Star Chimes"),
    hint: T("找出变化的那一声", "Find the changed chime"),
    lang: zh ? "zh-CN" : "en",
    draw,
    action,
    tick,
    reset,
    layout(w, h) {
      small = w / h < 1.17;
      return small ? { width: 450, height: 760 } : { width: 960, height: 600 };
    },
    status: () =>
      [state, level + 1, idx, step, seed, echo ? "echo" : "simple"].join(" "),
  };
}
