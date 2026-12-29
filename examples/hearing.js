// Clocktower Council. A fictional archive charter, with no real-world legal rules.
const directions = [
  { id: "indigo", title: "雨夜钟楼", note: "青蓝花窗与黄铜钟摆。" },
  { id: "rose", title: "绯红议场", note: "石榴红幕布与暖灯。" },
];
const records = [
  [
    "桥上的灯",
    "Bridge lights",
    [
      ["七点 · 灯笼 3 盏", "7 PM · 3 lanterns"],
      ["八点 · 灯笼 5 盏", "8 PM · 5 lanterns"],
    ],
    [
      [
        0,
        0,
        0,
        "七点，我在桥上挂了三盏灯。",
        "At 7 PM I hung three lights on the bridge.",
      ],
      [
        1,
        1,
        0,
        "听船夫说，八点有五盏灯。",
        "The boatman said there were five at 8 PM.",
      ],
      [
        2,
        1,
        1,
        "我八点数了两遍，只有四盏灯。",
        "I counted twice at 8 PM. Only four lights.",
      ],
    ],
  ],
  [
    "雨夜的渡口",
    "Rainy pier",
    [
      ["红船 · 东岸", "Red boat · East"],
      ["蓝船 · 西岸", "Blue boat · West"],
    ],
    [
      [
        2,
        0,
        1,
        "我把红船系在西岸石阶下。",
        "I tied the red boat to the west bank.",
      ],
      [
        0,
        1,
        0,
        "我在西岸，亲眼看到蓝船靠岸。",
        "I watched the blue boat dock on the west bank.",
      ],
      [
        1,
        0,
        1,
        "据说红船停在西岸了。",
        "I heard that the red boat docked in the west.",
      ],
      [
        0,
        0,
        0,
        "我一直坐在东岸的红船里。",
        "I was sitting in the red boat on the east bank.",
      ],
    ],
  ],
  [
    "谁敲响了钟",
    "The bell ringer",
    [
      ["九点 · 铜钟 2 声", "9 PM · 2 chimes"],
      ["十点 · 铜钟 4 声", "10 PM · 4 chimes"],
    ],
    [
      [
        1,
        1,
        1,
        "市集上都说，十点敲了五声。",
        "People at the market say five chimes at 10 PM.",
      ],
      [
        2,
        1,
        1,
        "我十点在钟楼下，只听到三声。",
        "At 10 PM I heard only three from below the tower.",
      ],
      [0, 0, 0, "我九点记下了两声钟响。", "I wrote down two chimes at 9 PM."],
      [
        2,
        0,
        1,
        "九点是我拉的钟绳。我只拉了一次。",
        "I pulled the rope once at 9 PM.",
      ],
      [
        0,
        1,
        0,
        "十点我在台上，敲了四声。",
        "I struck the bell four times at 10 PM.",
      ],
    ],
  ],
];
function clerk() {
  let seal = false,
    opened = -1,
    rotation = 0;
  function toggle() {
    if (mode !== "brief") return;
    seal = !seal;
    if (seal) rotation++;
  }
  function inspect(j) {
    if (mode !== "hearing" || !seal || opened !== -1 || ![0, 1].includes(j))
      return false;
    opened = j;
    return true;
  }
  let chapter, index, mode, left, score, notes, issue;
  function start(ch = 0) {
    chapter = ch;
    opened = -1;
    index = score = 0;
    notes = [];
    left = 0;
    mode = "brief";
    issue = "";
  }
  start();
  function active() {
    const claims = records[chapter][3];
    return claims[(index + (seal ? rotation : 0)) % claims.length];
  }
  function decide(choice, timed = false) {
    if (mode !== "hearing" && mode !== "cite") return;
    const [source, record, conflict] = active();
    const expected = source === 1 ? "source" : conflict ? "clash" : "accept";
    if (
      mode === "hearing" &&
      seal &&
      ((source !== 1 && opened !== record) || (source === 1 && opened !== -1))
    ) {
      mode = "failed";
      issue = source === 1 ? "leak" : "seal";
      return;
    }
    if (mode === "hearing" && choice === "clash" && expected === "clash") {
      mode = "cite";
      left = Math.max(left, 5);
      return;
    }
    const valid =
      mode === "cite" ? choice === "log" + record : choice === expected;
    if (!valid) {
      mode = "failed";
      issue = timed
        ? "timeout"
        : choice.startsWith("log")
          ? "wrongLog"
          : expected;
      return;
    }
    score++;
    notes.push(expected);
    mode =
      score === records[chapter][3].length
        ? chapter === records.length - 1
          ? "done"
          : "cleared"
        : "marked";
    issue = expected;
  }
  function next() {
    if (mode === "done") {
      start();
      return;
    }
    if (mode === "failed") {
      start(chapter);
      return;
    }
    if (mode === "cleared") {
      start(chapter + 1);
      return;
    }
    if (mode === "marked") index++;
    else if (mode !== "brief") return;
    opened = -1;
    mode = "hearing";
    left = [14, 12, 10][chapter];
    issue = "";
  }
  function tick(dt) {
    if (mode !== "hearing" && mode !== "cite") return;
    left = Math.max(0, left - dt);
    if (left < 1e-6) {
      left = 0;
      decide(mode === "cite" ? "expired" : "accept", true);
    }
  }
  return {
    start,
    toggle,
    inspect,
    next,
    decide,
    tick,
    active,
    get s() {
      return {
        seal,
        opened,
        chapter,
        index,
        mode,
        left,
        score,
        notes: notes.slice(),
        issue,
      };
    },
  };
}
// A pose uses the actor's seat as its root. Crop boundaries avoid neighbouring feathers.
// The hem registration is independent of ear, elbow and quill height.
const councilSeats = [
  {
    row: 0,
    hem: 321,
    cuts: [0, 307, 610, 930, 1232, 1536],
    roots: [154, 465, 775, 1076, 1398],
  },
  {
    row: 1,
    hem: 666,
    cuts: [0, 307, 605, 925, 1232, 1536],
    roots: [154, 464, 771, 1075, 1395],
  },
  {
    row: 2,
    hem: 1005,
    cuts: [0, 305, 600, 928, 1232, 1536],
    roots: [153, 453, 754, 1072, 1389],
  },
];
function witnessFrame(seat, pose) {
  const { row, hem, cuts, roots } = councilSeats[seat],
    rows = [0, 332, 682, 1024];
  const x = cuts[pose],
    y = rows[row],
    w = cuts[pose + 1] - x,
    h = rows[row + 1] - y;
  return { box: [x, y, w, h], pivot: [(roots[pose] - x) / w, (hem - y) / h] };
}
function witnessCues() {
  // Five complete drawings: listening, intake, emphatic delivery, withdrawal, assent.
  const track = (pairs, loop = false) =>
    poseKit(
      pairs.map(([id, ticks]) => ({ id, ticks })),
      { loop },
    );
  const speech = [
    track(
      [
        [1, 13],
        [2, 20],
        [1, 23],
        [0, 17],
        [1, 24],
        [2, 15],
        [1, 12],
        [0, 47],
      ],
      true,
    ),
    track(
      [
        [1, 9],
        [2, 23],
        [1, 17],
        [0, 12],
        [1, 11],
        [2, 29],
        [1, 20],
        [0, 42],
      ],
      true,
    ),
    track(
      [
        [1, 19],
        [2, 25],
        [1, 21],
        [0, 28],
        [1, 22],
        [2, 16],
        [1, 19],
        [0, 53],
      ],
      true,
    ),
  ];
  const verdict = {
    cite: track([
      [1, 17],
      [0, 23],
    ]),
    failed: track([
      [1, 6],
      [0, 6],
      [3, 42],
    ]),
    approved: track([
      [1, 7],
      [0, 8],
      [4, 31],
    ]),
    observer: track([
      [0, 9],
      [4, 28],
      [0, 23],
    ]),
  };
  return (seat, speaker, mode, elapsed, reduced = false) => {
    if (speaker < 0 || mode === "brief") return 0;
    const active = seat === speaker;
    if (mode === "hearing")
      return active ? (reduced ? 2 : speech[seat].sample(elapsed).frame.id) : 0;
    if (mode === "cite")
      return active ? (reduced ? 1 : verdict.cite.sample(elapsed).frame.id) : 0;
    if (mode === "failed")
      return active
        ? reduced
          ? 3
          : verdict.failed.sample(elapsed).frame.id
        : 0;
    if (active) return reduced ? 4 : verdict.approved.sample(elapsed).frame.id;
    const delay = 0.27 * ((seat - speaker + 3) % 3);
    if (mode === "done" || mode === "cleared")
      return reduced || elapsed > 0.22 + delay ? 4 : 0;
    return reduced ? 0 : verdict.observer.sample(elapsed - delay).frame.id;
  };
}
function createGame({ ctx: c, input, look, motion, cue = () => {} }) {
  let cn =
    typeof location === "undefined" ||
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language));
  const T = (a, b) => (cn ? a : b);
  const ink = "#1b1b32",
    cream = "#fff0c8",
    gold = "#f6ba54",
    teal = "#76e4c4",
    red = "#eb7856";
  const plate = backdropKit("hearing"),
    cast = backdropKit("hearing-cast"),
    poseAt = witnessCues();
  const g = clerk();
  let change = 0;
  let w = 1040,
    h = 690,
    small = false,
    t = 0,
    paused = false;
  function layout(W, H) {
    small = W / H < 1.22;
    w = small ? 420 : 1040;
    h = small ? 800 : 690;
    return { width: w, height: h };
  }
  function reset() {
    g.start();
    if (g.s.seal) g.toggle();
    t = change = 0;
    paused = false;
  }
  function sounds(mode) {
    if (mode !== g.s.mode) change = t;
    if (mode !== g.s.mode)
      cue(
        g.s.mode === "failed" ? 115 : 380,
        g.s.mode === "failed" ? 60 : 670,
        90,
        g.s.mode === "failed" ? "miss" : "action",
      );
  }
  function tick(dt) {
    if (paused) return;
    t += dt;
    const mode = g.s.mode;
    g.tick(dt);
    sounds(mode);
  }
  function action(type, key) {
    if (type !== "down" && type !== "key") return;
    const { mode } = g.s,
      play = mode === "hearing" || mode === "cite",
      tap = type === "down";
    if ((tap && input.y <= 66 && input.x > w - 67) || key === "KeyL") {
      cn = !cn;
      return;
    }
    if (
      mode === "brief" &&
      (key === "KeyS" || (tap && input.y < 60 && input.x > w - 171))
    ) {
      g.toggle();
      return;
    }
    if ((tap && input.y <= 66 && input.x > w - 134) || key === "KeyP") {
      if (play) paused = !paused;
      return;
    }
    if (paused) return;
    if (mode === "hearing" && g.s.seal) {
      const start = small ? 367 : 387;
      const j =
        tap && input.y >= start && input.y < start + (small ? 64 : 49)
          ? +(input.x >= w / 2)
          : key === "KeyA"
            ? 0
            : key === "KeyB"
              ? 1
              : -1;
      if (g.inspect(j)) {
        cue(250, 550, 90);
        return;
      }
    }
    if (!play) {
      if ((tap && input.y > h - 116) || ["Enter", "Space"].includes(key))
        g.next();
    } else {
      const options =
        mode === "cite" ? ["log0", "log1"] : ["source", "clash", "accept"];
      let j = -1;
      if (tap && input.y >= h - 113)
        j = Math.floor((input.x * options.length) / w);
      if (!tap && /^Digit[1-3]$/.test(key)) j = +key.at(-1) - 1;
      if (options[j]) g.decide(options[j]);
    }
    sounds(mode);
  }
  const box = (x, y, b, d, f, r = 0) => {
    c.beginPath();
    c.roundRect(x, y, b, d, r);
    c.fillStyle = f;
    c.fill();
  };
  const oval = (x, y, a, b, f, angle = 0) => {
    c.beginPath();
    c.ellipse(x, y, a, b, angle, 0, Math.PI * 2);
    c.fillStyle = f;
    c.fill();
  };
  const line = (f, s, ...p) => {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.lineWidth = s;
    c.strokeStyle = f;
    c.stroke();
  };
  function tx(
    str,
    x,
    y,
    s,
    f = cream,
    max = w,
    align = "center",
    face = "system-ui",
  ) {
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = "bold " + s + "px " + face;
    c.fillStyle = f;
    c.fillText(str, x, y, max);
  }
  function wrap(str, x, y, s, max, f) {
    c.font = "bold " + s + "px system-ui";
    const parts = cn ? [...str] : str.split(" "),
      lines = [];
    let current = "";
    for (const word of parts) {
      let next = current + (cn || !current ? "" : " ") + word;
      if (c.measureText(next).width > max && current) {
        lines.push(current);
        current = word;
      } else current = next;
    }
    if (current) lines.push(current);
    lines.forEach((row, i) =>
      tx(row, x, y + (i - (lines.length - 1) / 2) * s * 1.34, s, f, max),
    );
  }
  function chamber(Y, time) {
    const velvet = look === "rose" || g.s.chapter === 2;
    plate.paint(c, 0, 56, w, Y - 54, 0.5, 0.28);
    box(0, 56, w, Y - 54, velvet ? "#76233845" : "#16163222");
    // A brass pendulum behind the speakers and a clock tied to the actual countdown.
    c.save();
    const frameHeight = Math.max(Y - 54, (w * 500) / 756);
    c.translate(
      w / 2,
      56 + frameHeight * 0.249 - (frameHeight - (Y - 54)) * 0.28,
    );
    c.scale(small ? 0.48 : 0.92, small ? 0.48 : 0.92);
    const ax = 19 * Math.sin(time * 3.1);
    line("#371c22", 8, 0, 0, ax, 92);
    line("#c28d47", 4, 0, 0, ax, 92);
    oval(ax, 92, 12, 14, "#543142");
    oval(ax, 92, 9, 11, gold);
    oval(0, 0, 60, 60, "#69331750");
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      line(gold, 2.6, 0, -52, 0, -44);
    }
    const angle =
      g.s.mode === "hearing" || g.s.mode === "cite"
        ? Math.PI * 2 * (1 - g.s.left / [14, 12, 10][g.s.chapter])
        : 0;
    line(ink, 5, 0, 0, 39 * Math.sin(angle), -39 * Math.cos(angle));
    line(red, 5, 0, 0, -24, -12);
    oval(0, 0, 6, 6, gold);
    c.restore();
  }
  const seatX = (n) => w * (small ? 0.17 + 0.33 * n : 0.2 + 0.3 * n);
  function council(y, speaker, mode) {
    const space = small ? 0.421 : 0.687;
    // The rail occludes the waist. No animated scaling, body distortion or alpha-bounds alignment.
    c.save();
    c.beginPath();
    c.rect(0, 57, w, y - 57);
    c.clip();
    c.imageSmoothingQuality = "high";
    for (let seat = 0; seat < 3; seat++) {
      const x = seatX(seat),
        pose = poseAt(seat, speaker, mode, t - change, motion);
      const { box: source, pivot } = witnessFrame(seat, pose);
      // The owl's painted gaze is rightward; its seat is on the right, facing the assembly.
      const flip = seat === 2;
      c.save();
      c.shadowColor = "#150d1bc9";
      c.shadowBlur = small ? 5 : 9;
      c.shadowOffsetY = 4;
      cast.part(c, source, [x, y + 5], source[2] * space, { pivot, flip });
      c.restore();
    }
    // A shared occlusion shadow places the sleeves behind the polished wood.
    const contact = c.createLinearGradient(0, y - 14, 0, y);
    contact.addColorStop(0, "#2d110b00");
    contact.addColorStop(1, "#2d110ba8");
    box(0, y - 14, w, 14, contact);
    c.restore();
  }
  function draw() {
    const { chapter, index, mode, left, score, issue } = g.s;
    const time = motion ? 1.1 : t;
    const play = mode === "hearing" || mode === "cite";
    const pad = small ? 13 : 26,
      Y = small ? 290 : 310;
    box(0, 0, w, h, ink);
    chamber(Y, time);
    box(0, Y + 34, w, h - Y - 34, ink);
    const active = mode === "brief" ? -1 : (index + chapter) % 3;
    council(Y, active, mode);
    box(0, Y, w, 34, "#431c29");
    box(0, Y, w, 7, "#bc6745");
    box(0, Y + 8, w, 3, gold);
    for (let j = 0; j < w; j += 29) {
      line("#743433", 2, j, Y + 14, j + 11, Y + 30, j + 24, Y + 14);
      oval(j + 11, Y + 18, 2, 2, gold);
    }
    for (let j = 0; j < 3; j++) {
      const x = seatX(j);
      box(x - 39, Y + 6, 78, 24, active === j ? gold : ink, 4);
      tx(
        cn ? ["兔叟", "赤狐", "灰鸮"][j] : ["Hare", "Fox", "Owl"][j],
        x,
        Y + 18,
        14,
        active === j ? ink : cream,
      );
    }
    box(0, 0, w, 57, "#191b2b");
    tx(
      T("钟楼听证会", "Clocktower Council"),
      pad,
      28,
      small ? 20 : 25,
      cream,
      small ? 180 : 330,
      "left",
      "Georgia",
    );
    tx(chapter + 1 + " / 3", w * (small ? 0.52 : 0.55), 29, 16, gold);
    if (play) {
      box(w - 128, 9, 54, 38, "#355364", 6);
      tx(paused ? "▶" : "Ⅱ", w - 101, 28, 18);
    }
    box(w - 66, 9, 54, 38, "#355364", 6);
    tx(T("EN", "中文"), w - 39, 28, 14);
    if (mode === "brief") {
      box(w - 168, 9, 94, 38, g.s.seal ? gold : "#355364", 6);
      tx(
        g.s.seal ? T("S 密封", "S Sealed") : T("S 公开", "S Open"),
        w - 121,
        28,
        14,
        g.s.seal ? ink : cream,
      );
      tx(
        T("小镇自订章程", "Fictional town charter") +
          "  ·  " +
          records[chapter][cn ? 0 : 1],
        w / 2,
        Y + 69,
        small ? 20 : 25,
        gold,
        w - 2 * pad,
      );
      const lines = cn
        ? [
            "你是记录员。每句发言结束前，决定是否打断。",
            "一、听说或转述，先追问来源。",
            "二、亲历但与底账冲突，打断并指出哪一条。",
            "三、亲历且吻合，直接入册或等钟响自动入册。",
            "失误后可重听本场。P 暂停 · L 切换语言。",
          ]
        : [
            "As clerk, decide before each speaker’s bell.",
            "1. Ask for a source first if the speaker relays a rumor.",
            "2. Contradicting firsthand claims need a log entry as proof.",
            "3. Accept matching firsthand accounts, or let the bell do it.",
            "Retry a failed chapter. P pauses · L switches language.",
          ];
      if (g.s.seal) {
        lines[0] = T(
          "每句只准开一封。亲历先点对应底账，再判。",
          "Firsthand? Open the matching log first. One seal only.",
        );
        lines[1] = T(
          "遇到转述，必须保持两封完好，直接追问。",
          "Rumor? Leave both sealed and ask for the source.",
        );
      } else
        lines[4] = T(
          "右上角 S 可改用密封底账。P 暂停。",
          "S toggles sealed records. P pauses.",
        );
      lines.forEach((s, j) =>
        tx(
          s,
          w / 2,
          Y + 113 + j * (small ? 47 : 32),
          small ? 16 : 18,
          j === 4 ? teal : cream,
          w - 2 * pad - 10,
        ),
      );
    } else {
      const base = Y + 54;
      tx(
        records[chapter][cn ? 0 : 1],
        pad,
        base,
        small ? 17 : 21,
        gold,
        w * 0.52,
        "left",
      );
      tx(
        T("已核 ", "Logged ") + score + " / " + records[chapter][3].length,
        w - pad,
        base,
        small ? 15 : 19,
        teal,
        w * 0.38,
        "right",
      );
      for (let j = 0; j < 2; j++) {
        const x = pad + j * (w / 2 - pad + 4),
          bw = w / 2 - pad - 4;
        const closed = play && g.s.seal && g.s.opened !== j;
        const entry = records[chapter][2][j][cn ? 0 : 1];
        box(
          x,
          base + 23,
          bw,
          small ? 64 : 49,
          closed ? "#813f47" : "#344157",
          8,
        );
        tx(
          (j ? "B" : "A") +
            "   " +
            (closed
              ? entry.split(" · ")[0] + T(" · 密封", " · Sealed")
              : entry),
          x + bw / 2,
          base + (small ? 55 : 47),
          small ? 14 : 18,
          cream,
          bw - 10,
        );
      }
      const cy = base + (small ? 112 : 87),
        height = small ? 121 : 88;
      box(pad, cy, w - 2 * pad, height, cream, 12);
      wrap(
        g.active()[cn ? 3 : 4],
        w / 2,
        cy + height / 2,
        small ? 20 : 22,
        w - 2 * pad - 34,
        ink,
      );
      const hints = {
        seal: T(
          "亲历需先开对应的底账，再判断。",
          "Open the relevant log first for a firsthand claim.",
        ),
        leak: T(
          "转述不得拆封。先追问来源。",
          "Rumors require both seals intact.",
        ),
        source: T(
          "转述须先查来源，即使内容碰巧正确。",
          "Check a rumor’s source first, even if the details match.",
        ),
        clash: T(
          "亲历发言与底账不符，要指出具体记录。",
          "The firsthand account conflicts with a log entry.",
        ),
        accept: T(
          "亲历发言与底账吻合，可以入册。",
          "The firsthand account matches the log.",
        ),
        timeout: T(
          "钟已响：需要打断或举证的发言不能自动通过。",
          "The bell rang before the required intervention.",
        ),
        wrongLog: T(
          "另一条底账才对应这句发言。",
          "That entry belongs to a different claim.",
        ),
      };
      if (play) {
        const y = cy + height + 25;
        tx(
          (mode === "cite"
            ? T("指出冲突的底账", "Choose the conflicting log")
            : g.s.seal && g.s.opened === -1
              ? T(
                  "亲历开 A/B · 转述不拆封",
                  "Firsthand opens A/B · rumor stays sealed",
                )
              : T("钟响后自动入册", "Bell accepts claim")) +
            "  " +
            Math.ceil(left) +
            " s",
          w / 2,
          y,
          small ? 16 : 18,
          mode === "cite" ? gold : cream,
        );
        box(pad, y + 17, w - pad * 2, 5, "#354563", 3);
        box(
          pad,
          y + 17,
          ((w - pad * 2) * left) / [14, 12, 10][chapter],
          5,
          left < 3 ? red : teal,
          3,
        );
      } else {
        const head =
          mode === "failed"
            ? T("重听", "Retry")
            : mode === "done"
              ? T("全册完成", "Archive complete")
              : T("已核对", "Verified");
        tx(
          head + "  ·  " + hints[issue],
          w / 2,
          cy + height + 30,
          small ? 14 : 16,
          mode === "failed" ? red : teal,
          w - 2 * pad,
        );
      }
    }
    const options = play
      ? mode === "hearing"
        ? cn
          ? ["追问来源", "打断举证", "直接入册"]
          : ["Source?", "Challenge", "Accept"]
        : cn
          ? ["底账 A", "底账 B"]
          : ["Log A", "Log B"]
      : [
          mode === "brief"
            ? T("开场", "Start")
            : mode === "failed"
              ? T("重听本场", "Retry chapter")
              : mode === "done"
                ? T("再开新卷", "New archive")
                : mode === "cleared"
                  ? T("下一场", "Next chapter")
                  : T("下一句", "Next claim"),
        ];
    const n = options.length,
      step = (w - 2 * pad + 9) / n;
    for (let j = 0; j < n; j++) {
      box(
        pad + step * j,
        h - 99,
        step - 9,
        66,
        j === 1 ? red : j === 2 ? teal : gold,
        9,
      );
      tx(
        (n === 1 ? "" : j + 1 + "  ") + options[j],
        pad + step * j + (step - 9) / 2,
        h - 66,
        small ? 16 : 19,
        ink,
        step - 18,
      );
    }
    if (paused) {
      box(0, 0, w, h, "#121429c9");
      box(w - 128, 9, 54, 38, gold, 6);
      tx("▶", w - 101, 28, 18, ink);
      tx(
        T("暂歇 · 按 P 或点右上角继续", "Paused · P or ▶ resumes"),
        w / 2,
        h / 2,
        19,
        cream,
      );
    }
  }
  return {
    ready: Promise.all([plate.ready, cast.ready]),
    lang: T("zh-CN", "en"),
    title: T("钟楼听证会", "Clocktower Council"),
    hint: T("发言结束前决定是否打断", "Decide before the bell"),
    width: w,
    height: h,
    layout,
    reset,
    tick,
    action,
    draw,
    status: () =>
      [
        g.s.mode,
        g.s.chapter + 1,
        g.s.index + 1,
        g.s.score,
        paused ? "pause" : "live",
        cn ? "zh" : "en",
        ...(g.s.seal ? ["seal", g.s.opened] : []),
      ].join(" "),
  };
}
