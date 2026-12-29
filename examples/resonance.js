// Chord Ferries. Isolated, player-triggered classroom triads; no soundtrack.
const directions = [
  { id: "brass", title: "海岸唱片", note: "橘红、蓝黑和奶油色的套印层" },
];
function harmonicLab() {
  const triads = [
    [0, 4, 7],
    [2, 5, 9],
    [5, 9, 0],
    [7, 11, 2],
    [9, 0, 4],
  ];
  const roman = ["I", "ii", "IV", "V", "vi"];
  const names = ["C", "D", "E", "F", "G", "A", "B"];
  const pitches = [0, 2, 4, 5, 7, 9, 11];
  const groups = [0, 1, 1, 2, 0];
  const charts = [
    {
      key: 0,
      notes: [4, 5, 11, 0],
      functions: [0, 1, 2, 0],
      beat: 1.25,
      window: 0.32,
    },
    {
      key: 0,
      notes: [9, 2, 0, 7, 4],
      functions: [0, 1, 1, 2, 0],
      beat: 1.04,
      window: 0.26,
    },
    {
      key: 7,
      notes: [7, 4, 9, 2, 11, 0],
      functions: [0, 0, 1, 1, 2, 0],
      beat: 0.93,
      window: 0.22,
    },
  ];
  function check(level, j, id, delta) {
    const a = charts[level];
    if (Math.abs(delta) > a.window) return delta < 0 ? "early" : "late";
    if (groups[id] !== a.functions[j] || (j === a.notes.length - 1 && id !== 0))
      return "role";
    if (!triads[id].includes(a.notes[j])) return "pitch";
    return "hit";
  }
  function voices(id, turn) {
    const tones = triads[id].map((n) => (n < triads[id][0] ? n + 12 : n));
    for (let k = 0; k < turn; k++) tones.push(tones.shift() + 12);
    return tones;
  }
  function parallel(before, after) {
    if (!before) return false;
    for (let i = 0; i < after.length; i++)
      for (let j = i + 1; j < after.length; j++) {
        const interval = (before[j] - before[i]) % 12;
        if (
          (interval === 7 || interval === 0) &&
          (after[j] - after[i]) % 12 === interval &&
          (after[i] - before[i]) * (after[j] - before[j]) > 0
        )
          return true;
      }
    return false;
  }
  return {
    triads,
    roman,
    names,
    pitches,
    groups,
    charts,
    check,
    voices,
    parallel,
  };
}
function createGame({ ctx: c, rect, dot, text, input, cue, look, motion }) {
  const lab = harmonicLab(),
    { triads, roman, groups, charts } = lab;
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (zh ? a : b);
  const navy = "#1a2242",
    paper = "#ffedc2",
    red = "#e7462b",
    gold = "#ffb832",
    jade = "#168877",
    blue = "#5bcad0",
    colors = [gold, blue, "#ff7252"];
  let phase,
    level,
    index,
    time,
    beatTime,
    last,
    flash,
    played,
    small,
    points,
    audio,
    sound = true;

  const roles = () => [T("主", "T"), T("预属", "PD"), T("属", "D")];
  let expert = false,
    rotation = 0,
    previous = null;

  function invert() {
    if (expert && ["study", "run"].includes(phase))
      rotation = (rotation + 1) % 3;
  }
  function toggle() {
    if (phase === "study") {
      expert = !expert;
      rotation = 0;
    }
  }
  function init(k) {
    previous = null;
    rotation = 0;
    level = k;
    phase = "study";
    index = 0;
    time = 0;
    beatTime = 0;
    flash = -4;
    played = -1;
    last = "";
    points = 0;
  }
  function reset() {
    expert = false;
    init(0);
  }
  reset();
  function label(
    str,
    x,
    y,
    n = 18,
    color = navy,
    align = "center",
    weight = 760,
  ) {
    text(str, x, y, weight + " " + n + "px system-ui", color, align);
  }
  function stroke(a, col, w = 2) {
    c.lineWidth = w;
    c.strokeStyle = col;
    c.beginPath();
    for (let j = 0; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
    c.stroke();
  }
  function shape(a, col) {
    c.fillStyle = col;
    c.beginPath();
    for (let j = 0; j < a.length; j += 2) c.lineTo(a[j], a[j + 1]);
    c.fill();
  }
  function note(semi) {
    const scale =
      level === 2 ? ["G", "A", "B", "C", "D", "E", "F♯"] : lab.names;
    return scale[lab.pitches.indexOf(semi)];
  }
  function soundChord(id) {
    if (!sound || typeof AudioContext === "undefined") return;
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
    const t = audio.currentTime;
    for (const n of lab.voices(id, rotation)) {
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.type = "triangle";
      const midi = 60 + charts[level].key + n;
      osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.058, t + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    }
  }
  function play(id) {
    if (phase === "clear" || phase === "miss") return;
    played = id;
    flash = time;
    soundChord(id);
    if (phase === "study") return;
    const d = time - beatTime;
    last = lab.check(level, index, id, d);
    const current = lab.voices(id, rotation);
    if (expert && last === "hit" && lab.parallel(previous, current))
      last = "parallel";
    if (last !== "hit") {
      failedAt = time;
      phase = "miss";
      return;
    }
    previous = current;
    points += Math.round(100 - (40 * Math.abs(d)) / charts[level].window);
    index++;
    if (index === charts[level].notes.length) phase = "clear";
    else beatTime += charts[level].beat;
  }
  function start() {
    if (phase === "clear") {
      init((level + 1) % charts.length);
      return;
    }
    if (phase === "miss") {
      init(level);
      return;
    }
    if (phase !== "study") return;
    phase = "run";
    time = 0;
    played = -1;
    flash = -5;
    beatTime = charts[level].beat;
  }
  function action(type, key) {
    if (type === "key") {
      if (key === "KeyV") toggle();
      if (key === "KeyI") invert();
      if (key === "KeyL") zh = !zh;
      if (key === "KeyM") sound = !sound;
      if (key === "Space" || key === "Enter") start();
      if (/^Digit[1-5]$/.test(key)) play(+key.at(-1) - 1);
    }
    if (type !== "down") return;
    if (small ? input.y >= 280 && input.y < 333 : input.y < 54) {
      if (input.x > (small ? 390 : 931)) zh = !zh;
      else if (input.x > (small ? 280 : 842)) sound = !sound;
      return;
    }
    const x = input.x - (small ? 0 : 531),
      y = input.y - (small ? 280 : 0);
    if (x >= 0 && y > 54 && y < 107) {
      if (x >= 264 && expert) invert();
      else toggle();
      return;
    }
    if (x < 0) return;
    if (y >= 297 && y < 435 && x > 14 && x < 453)
      play(Math.max(0, Math.min(4, Math.floor((x - 14) / 88))));
    if (y >= 489) start();
  }
  function tick(dt) {
    time += dt;
    if (phase === "run" && time > beatTime + charts[level].window) {
      failedAt = time;
      phase = "miss";
      last = "late";
      played = -1;
    }
  }
  const harbor = backdropKit("resonance"),
    cast = backdropKit("resonance-cast");
  // Full figure, including the prop. Pivot X is the planted foot line, not the face or cell center.
  const figures = [
    [
      [82, 2, 204, 337, 0.46],
      [376, 2, 216, 337, 0.44],
      [653, 10, 224, 329, 0.44],
      [946, 2, 212, 337, 0.32],
      [1254, 2, 202, 337, 0.47],
      [82, 1030, 217, 338, 0.465],
      [379, 1030, 209, 349, 0.407],
    ],
    [
      [99, 343, 169, 336, 0.47],
      [388, 343, 183, 336, 0.5],
      [644, 345, 210, 334, 0.54],
      [954, 344, 237, 335, 0.4],
      [1260, 345, 180, 334, 0.48],
    ],
    [
      [79, 684, 213, 340, 0.43],
      [361, 684, 226, 340, 0.43],
      [634, 688, 231, 336, 0.48],
      [917, 680, 254, 343, 0.46],
      [1251, 686, 209, 338, 0.43],
    ],
  ];
  const sequence = (...pairs) =>
    poseKit(
      pairs.map(([id, ticks]) => ({ id, ticks })),
      { loop: false },
    );
  const attacks = [
    sequence([2, 5], [6, 5], [3, 7], [5, 5], [0, 5]),
    sequence([2, 12], [3, 13], [2, 7], [1, 5], [0, 5]),
    sequence([2, 7], [3, 12], [2, 5], [0, 6]),
  ];
  const auditions = attacks.map((seq, j) =>
    j === 0
      ? sequence([5, 2], [1, 3], [2, 6], [6, 3], [3, 5], [5, 3], [0, 3])
      : sequence([1, 5], [2, j === 1 ? 11 : 6], [3, j === 1 ? 11 : 7], [0, 7]),
  );
  const slump = sequence([0, 4], [4, 24]);
  let failedAt = -1;
  function performance(j) {
    const age = time - flash,
      playing = played >= 0 && groups[played] === j;
    if (phase === "miss")
      return motion ? 4 : slump.sample(time - failedAt - j * 0.044).frame.id;
    if (phase === "clear" && (!playing || age > 0.18)) return 3;
    if (motion) return playing && age < 0.32 ? 2 : 0;
    if (playing) {
      const r = (phase === "study" ? auditions : attacks)[j].sample(age);
      if (!r.done) return r.frame.id;
    }
    if (
      phase === "run" &&
      charts[level].functions[index] === j &&
      beatTime - time < (j === 0 ? 0.3 : 0.26)
    )
      return j === 0 && beatTime - time > 0.16 ? 5 : 1;
    return 0;
  }
  function band() {
    const hit = Math.exp(-Math.max(0, time - flash) * 7);
    rect(0, 0, 531, 582, paper);
    harbor.paint(c, 0, 0, 531, 437, 0.42, 0.52);
    for (let k = 0; k < 61; k++) {
      const x = (k * 139.81) % 536,
        y = 362 + Math.sin(k * 115.2) * 32;
      stroke(
        [x, y, x + 8 + Math.sin(k * 1.2 + (motion ? 0 : time) * 2) * 5, y],
        "#fff1b161",
        1.1,
      );
    }
    const now = motion ? 0 : time;
    const target = phase === "run" ? charts[level].functions[index] : -1;
    for (let i = 0; i < 7; i++) {
      const x = ((now * 12 + 173 * i) % 670) - 90,
        y = 74 + 19 * (i % 4),
        q = 5 * Math.sin(now * 4 + i);
      stroke([x - 13, y - 4 + q, x, y, x + 15, y - 7 + q], navy, 2.5);
    }
    shape([0, 432, 531, 402, 531, 501, 0, 501], "#cb7140");
    for (let n = 0; n < 10; n++)
      stroke(
        [0, 440 + n * 7, 531, 410 + n * 10],
        n % 2 ? "#8c3d315e" : "#ffdc7e9c",
        2,
      );
    const anchors = [85, 253, 422];
    for (let j = 0; j < 3; j++) {
      const pose = performance(j),
        x = anchors[j],
        y = 484;
      const [sx, sy, sw, sh, root] = figures[j][pose];
      const size = sw * 0.79;
      const active = played >= 0 && groups[played] === j;
      if (target === j || phase === "clear" || (active && hit > 0.04)) {
        const light = c.createRadialGradient(x, y - 123, 6, x, y - 123, 142);
        light.addColorStop(0, "#ffefadf5");
        light.addColorStop(1, "#ffc55a00");
        dot(x, y - 123, 142, light);
      }
      c.beginPath();
      c.ellipse(x, y, 68, 9, 0, 0, Math.PI * 2);
      c.fillStyle = "#40203bb5";
      c.fill();
      c.save();
      c.shadowColor = "#24102f66";
      c.shadowOffsetX = 3;
      c.shadowOffsetY = 4;
      c.shadowBlur = 4;
      cast.part(c, [sx, sy, sw, sh], [x, y + 2], size, {
        pivot: [root, 1 - 4 / sh],
      });
      c.restore();
      if (active && time - flash < 0.31 && phase !== "miss" && !motion) {
        const u = (time - flash) / 0.31;
        for (let k = 0; k < 4; k++) {
          const a = -2.4 + k * 0.64,
            d = 23 + u * 24;
          const xx = x + Math.cos(a) * d,
            yy = 202 + Math.sin(a) * d;
          stroke(
            [xx, yy, xx + Math.cos(a) * 10, yy + Math.sin(a) * 10],
            paper,
            3 * (1 - u) + 0.2,
          );
        }
      }
    }
    rect(0, 497, 531, 85, navy);
    label(T("和弦渡船", "CHORD FERRY"), 265, 538, 34, paper);
  }
  function draw() {
    const chart = charts[level],
      j = Math.min(index, chart.notes.length - 1);
    c.save();
    if (small) {
      c.beginPath();
      c.rect(0, 0, 468, 280);
      c.clip();
      c.scale(468 / 531, 468 / 531);
      c.translate(0, -195);
    }
    band();
    c.restore();
    c.save();
    c.translate(small ? 0 : 531, small ? 280 : 0);
    rect(0, 0, 468, 582, navy);
    label(
      "0" + (level + 1) + " / 03    " + (chart.key ? "G" : "C") + " MAJOR",
      20,
      29,
      17,
      paper,
      "left",
    );
    {
      label(sound ? "SFX ON" : "SFX OFF", 352, 29, 14, paper);
      label(T("EN", "中"), 431, 29, 17, blue);
    }
    rect(17, 55, 239, 44, expert ? jade : "#393d60", 9);
    label(
      expert
        ? T("声部挑战 ✓", "Voice leading ✓")
        : T("声部挑战 · V", "Voice leading · V"),
      137,
      77,
      17,
      paper,
    );
    if (expert) rect(266, 55, 184, 44, "#864933", 9);
    label(
      expert
        ? T("切换转位 ", "Invert · I  ") + rotation
        : T("主 → 预属 → 属 → 主", "T → PD → D → T"),
      358,
      77,
      16,
      expert ? paper : gold,
    );
    let cell = 432 / chart.notes.length;
    chart.notes.forEach((v, k) => {
      let x = 17 + cell * k,
        active = k === j;
      rect(
        x,
        111,
        cell - 6,
        89,
        k < index ? jade : active ? paper : "#343856",
        6,
      );
      const col = active ? navy : paper;
      label(note(v), x + cell / 2 - 3, 139, 26, col);
      label(roles()[chart.functions[k]], x + cell / 2 - 3, 176, 16, col);
      if (k < index) label("✓", x + cell - 19, 126, 14, paper);
    });
    rect(31, 235, 406, 14, "#495378", 7);
    const width = (chart.window / chart.beat) * 202;
    rect(233 - width, 228, 2 * width, 28, gold, 6);
    stroke([233, 220, 233, 266], red, 3);
    let u =
      phase === "run"
        ? Math.min(1, Math.max(-1, (time - beatTime) / chart.beat))
        : 0;
    dot(233 + 201 * u, 242, 12, paper);
    dot(233 + 201 * u, 242, 6, navy);
    label(
      T(
        "白点到达黄区时，按下匹配的和弦",
        "In yellow: match both note and function",
      ),
      234,
      277,
      15,
      paper,
    );
    roman.forEach((r, k) => {
      let x = 17 + k * 88,
        a = played === k && time - flash < 0.43;
      rect(x, 303 - (a ? 7 : 0), 81, 123, colors[groups[k]], 7);
      label(r, x + 40, 334, 28);
      const voicing = lab.voices(k, rotation);
      label(voicing.map((n) => note(n % 12)).join(" "), x + 40, 368, 15);
      if (expert && lab.parallel(previous, voicing))
        rect(x + 6, 309, 69, 7, "#b02b22", 3);
      label(roles()[groups[k]] + " · " + (k + 1), x + 40, 402, 14);
    });
    const messages = {
      study: expert
        ? T(
            "换转位避开红线标出的平行五度",
            "Invert to avoid red parallel fifths.",
          )
        : T("先试听。最后一拍用 I 回家。", "Audition first. Resolve on I."),
      run: expert
        ? T("红线为平行五度，切换转位", "Invert to avoid parallel fifths.")
        : T("连续命中 ", "Streak ") + index,
      clear: T("完成！得分 ", "Cleared · ") + points,
    };
    const miss = {
      early: T("早了，等白点靠近中央", "Early. Wait for the center."),
      late: T("错过了这一拍", "That beat passed."),
      role: T("功能不符，末拍要用 I", "Wrong function. End on I."),
      parallel: T(
        "出现平行五度，试试换转位",
        "Parallel fifths. Change inversion.",
      ),
      pitch: T("和弦里没有目标音", "The target note is missing."),
    };
    label(phase === "miss" ? miss[last] : messages[phase], 234, 460, 18, paper);
    rect(20, 496, 428, 64, phase === "run" ? jade : paper, 10);
    const btn = {
      study: T("启航", "Start"),
      run: points + "  /  " + chart.notes.length * 100,
      miss: T("回到试听", "Study again"),
      clear:
        level === 2 ? T("重新开始", "Play again") : T("下一首", "Next chart"),
    };
    label(btn[phase], 234, 528, 22, phase === "run" ? paper : navy);
    c.restore();
  }
  return {
    title: T("和弦渡船", "Chord Ferry"),
    lang: zh ? "zh-CN" : "en",
    width: 999,
    height: 582,
    ready: Promise.all([harbor.ready, cast.ready]),
    background: navy,
    hint: T("按 1 至 5 演奏和弦", "Play with 1 through 5"),
    layout(w, h) {
      small = w / h < 1.13;
      return small ? { width: 468, height: 862 } : { width: 999, height: 582 };
    },
    reset,
    draw,
    tick,
    action,
    status: () =>
      [
        phase,
        level + 1,
        index,
        last || "-",
        played,
        expert ? "voices" : "simple",
        rotation,
      ].join(" "),
  };
}
