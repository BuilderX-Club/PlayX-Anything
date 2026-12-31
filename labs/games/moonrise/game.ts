import Phaser from "phaser";
import { Run, echo, maps, arrows, guide, maxTape, diff, type D } from "./rules";
import { Museum, fx, W, H, SX, SY, X, Y } from "./museum";
import cover from "./assets/cover.webp";
import { assets } from "./decor";
import { gallery } from "playx/stagecraft";
import { ActionTrack } from "playx/stagecraft";
import {
  guidance,
  hintCost,
  freshClue,
  rank,
  recordRun,
  rewindCost,
} from "playx/coach";
import { ui } from "./messages";

const el = (id: string) => document.getElementById(id)!;
const btn = (id: string) => el(id) as HTMLButtonElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const target = [
  [8, 13, 12, 16, 19, 18],
  [12, 16, 18, 20, 19, 18],
];
let encore = false,
  par = target[0],
  unlocked = false;

let stars = maps.map(() => 0),
  assisted = false,
  explain = false,
  restore = 0;
const en = () => document.documentElement.lang.startsWith("en");
const tr = (zh: string, english: string) => (en() ? english : zh);
const galleryNames = [
  ["月下巴黎", "PARIS"],
  ["沉海宝库", "ABYSS"],
  ["黎明钟塔", "DAWN"],
];

const rooms = ["l0", "l1", "l2", "l3", "l4", "l5"] as const;
const rules = ["rule0", "rule1", "rule2", "rule3", "rule4", "rule5"] as const;
const commands = {
  up: "U",
  left: "L",
  right: "R",
  down: "D",
  wait: "W",
  rewind: "E",
  undo: "Z",
  reset: "N",
  levels: "M",
  hint: "H",
} as const;
const keys: Record<string, string> = {
  ArrowUp: "U",
  ArrowDown: "D",
  ArrowLeft: "L",
  ArrowRight: "R",
  Space: "E",
  KeyZ: "Z",
  KeyR: "N",
  KeyW: "W",
  KeyH: "H",
  KeyM: "M",
  Enter: "F",
  Escape: "Q",
};
let memory = "playx-heist-nocturne-v3";
const tiles = Array.from({ length: maxTape }, () =>
  el("tape").appendChild(document.createElement("i")),
);
let g = new Run(),
  stamp = g.state,
  bump = 0,
  dir = 1,
  hinted = -1,
  advice = "",
  menu = false;
const motion = new ActionTrack({ r: g.room, s: g.state, prev: stamp, dir }, 2);
function showMove(policy: "snap" | "queue" | "interrupt") {
  const d = g.state.ghost.length && !stamp.ghost.length ? 365 : 183;
  motion.submit(
    { r: g.room, s: g.state, prev: stamp, dir },
    d,
    reduced.matches ? "snap" : policy,
  );
}
let note:
  | "wall"
  | "ready"
  | "locked"
  | "wrong"
  | "recordLock"
  | "full"
  | "empty"
  | "back"
  | "acquire"
  | "recordMedal"
  | "tap"
  | "" = "";
let medals = 0,
  bests: number[] = maps.map(() => 0);
function loadScores() {
  memory = encore ? "playx-heist-reprise-v3" : "playx-heist-nocturne-v3";
  bests = maps.map(() => 0);
  medals = 0;
  stars = maps.map(() => 0);
  try {
    const past = JSON.parse(localStorage.getItem(memory) || "null");
    if (
      Array.isArray(past?.bests) &&
      past.bests.length === maps.length &&
      past.bests.every((x: number) => Number.isSafeInteger(x) && x >= 0)
    ) {
      bests = past.bests;
      if (Array.isArray(past.stars) && past.stars.length === 6)
        stars = past.stars.map((x: number) =>
          Number.isInteger(x) && x >= 0 && x <= 3 ? x : 0,
        );
      medals = Number(past.medals) & 63;
    }
  } catch {}
  if (!encore) unlocked = bests.every(Boolean);
}
loadScores();
const total = () => medals.toString(2).split("1").length - 1;

const replay = () => !!g.state.ghost.length;
let prevFocus: HTMLElement | null = null;
function popup() {
  const modal = el("modal"),
    q = el("menu"),
    s = g.state,
    n = g.room.n;
  const hide = !menu && !s.win && !s.fall;
  if (hide) {
    if (!modal.hidden) {
      modal.hidden = true;
      document.querySelector("main")!.inert = false;
      prevFocus?.focus({ preventScroll: true });
      prevFocus = null;
    }
    return;
  }
  if (modal.hidden) prevFocus = document.activeElement as HTMLElement;
  document.querySelector("main")!.inert = true;
  modal.hidden = false;
  el("painting").hidden = s.fall && !menu;
  modal.classList.toggle("cleared", s.win && !menu);

  q.replaceChildren();
  function add(id: string, title: string, fn: () => void, style = "") {
    const b = document.createElement("button");
    b.id = id;
    b.textContent = title;
    b.className = style;
    b.onclick = () => {
      fx.unlock();
      fn();
    };
    q.append(b);
    return b;
  }
  if (menu) {
    el("emblem").textContent = "✦";
    el("result").textContent = encore
      ? tr("镜中六夜", "Mirror Nights")
      : ui.t("select");
    el("detail").textContent =
      ui.t("total", { n: total() }) +
      "   ★ " +
      stars.reduce((n, k) => n + k, 0) +
      "/18";
    rooms.forEach((_, i) => {
      const open = i === 0 || bests[i - 1] > 0 || bests[i] > 0;
      const b = add(
        "room" + i,
        (open ? String(i + 1).padStart(2, "0") : "—") +
          (stars[i] ? " " + "★".repeat(stars[i]) : ""),
        () => enter(i),
        "pick",
      );
      b.disabled = !open;
      b.title = open ? ui.t(rooms[i]) : ui.t("lockedroom");
    });
    const switcher = add(
      "encore",
      encore
        ? tr("返回原展厅", "Original rooms")
        : unlocked
          ? tr("✦ 解锁加赛 · 镜中六夜", "✦ Six mirror heists")
          : tr("通关六厅解锁 · 镜中六夜", "Clear all rooms for Mirror Nights"),
      () => {
        encore = !encore;
        par = target[Number(encore)];
        loadScores();
        enter(0);
      },
    );
    switcher.disabled = !unlocked && !encore;
    add(
      "close",
      ui.t("resume"),
      () => {
        menu = false;
        sync();
      },
      "primary",
    );
  } else if (s.fall) {
    el("emblem").textContent = "!";
    el("result").textContent = ui.t("alarm");
    el("detail").textContent = ui.t("recover");
    add("recover", ui.t("undo"), () => input("Z"), "primary");
    add("retry", ui.t("reset"), () => input("N"));
  } else {
    const last = n === rooms.length - 1;
    const earned = rank(s.line.length + s.t, par[n], s.medal, assisted);
    el("emblem").textContent = "★".repeat(earned) + "☆".repeat(3 - earned);
    el("result").textContent =
      last && encore
        ? tr("十二夜完美谢幕", "Twelve heists complete")
        : ui.t(last ? "win" : "stolen");
    el("detail").textContent =
      ui.t("note", { a: s.line.length, b: s.t, c: bests[n] }) +
      "\n" +
      (last ? ui.t("total", { n: total() }) : ui.t(s.medal ? "gold" : "miss"));
    el("detail").textContent +=
      "\n" +
      (earned === 3
        ? tr("完美行窃 · 三星！", "Flawless heist!")
        : tr(
            "三星目标 · 无指路和救援拿徽章，最多 " + par[n] + " 步",
            "3 stars · medal, no solution or rescue, max " + par[n] + " moves",
          ));
    if (last && !encore)
      el("detail").textContent += tr(
        "\n镜中六夜已开放 · 在选关页进入",
        "\nMirror Nights unlocked in Rooms",
      );
    add("next", ui.t(last ? "select" : "next"), () => input("F"), "primary");
    add("retry", ui.t("again"), () => input("N"));
    if (!last) add("collection", ui.t("menu"), () => input("M"));
  }
  q.querySelector("button:not(:disabled)")?.setAttribute("autofocus", "");
  (q.querySelector(".primary") as HTMLElement)?.focus({ preventScroll: true });
}
function sync() {
  const s = g.state,
    r = g.room,
    n = r.n,
    playing = replay();
  const a = ui.t.bind(ui);
  document.title = el("name").textContent = a("name");
  el("sub").textContent = a("sub");

  el("title").textContent = a(rooms[n]);
  const wing = galleryNames[Math.floor(n / 2)];
  el("stageNo").textContent =
    (encore ? tr("镜中六夜", "MIRROR") : wing[en() ? 1 : 0]) +
    "  /  0" +
    (n + 1);
  el("challenge").textContent = assisted
    ? tr("本局已辅助 · 重来可冲三星", "Assisted · restart for ★★★")
    : tr("三星 · 无辅助拿徽章 ≤ ", "★★★ Medal · unaided ≤ ") +
      par[n] +
      tr(" 步", " moves");
  el("challenge").dataset.assisted = String(assisted);
  el("hint").textContent = restore
    ? tr("回到分岔", "Rescue")
    : explain
      ? tr("指路", "Show")
      : a("hint");
  btn("rewind").disabled = !s.line.length;
  el("rewind").classList.toggle("ready", !playing && r.seals.includes(s.p));

  const count = playing ? s.t + s.line.length : s.t;
  el("steps").textContent = a("move", { n: count });
  el("score").textContent = total() + "/6";
  el("score").title = a("seal");
  btn("sound").textContent = a(
    btn("sound").getAttribute("aria-pressed") === "true" ? "off" : "on",
  );
  for (const id of ["undo", "reset", "wait"] as const)
    el(id).textContent = a(id);
  btn("levels").textContent = a("menu");
  el("coin").textContent = (s.medal ? "✓ " : "") + a("seal");
  el("plate").textContent = a("pressure");
  el("gem").textContent = a("take");
  el("hotkeys").textContent = a("hot");
  el("phase").textContent = a(
    playing ? (s.t >= s.line.length ? "hold" : "play") : "record",
  );
  el("counter").textContent = playing
    ? Math.min(s.t, s.line.length) + " / " + s.line.length
    : s.line.length + " / 8";
  btn("rewind").textContent = a(playing ? "edit" : "rewind");
  btn("undo").disabled = !g.history.length;
  document.body.classList.toggle("duet", playing);
  for (const [i, k] of ["up", "right", "down", "left"].entries())
    btn(k).setAttribute("aria-label", a((["u", "r", "d", "l"] as const)[i]));
  let pos = r.home;
  tiles.forEach((tile, i) => {
    if (s.line[i]) pos = r.move(pos, s.line[i] as D);
    const press = s.line[i] ? r.seals.indexOf(pos) : -1;
    tile.dataset.mark = press >= 0 ? ["◇", "△", "○"][press] : "";
    tile.style.setProperty(
      "--signal",
      ["#74fae9", "#ff9ce7", "#caff90"][press] ?? "transparent",
    );
    tile.className =
      (s.line[i] ? "used " : "") +
      (playing && s.line[i] ? (i < s.t ? "past" : i === s.t ? "now" : "") : "");
    tile.textContent = arrows[s.line[i] as D] || "·";
  });
  let msg: Parameters<typeof ui.t>[0] = note
    ? note
    : playing
      ? n === 0
        ? s.t < 2
          ? "first"
          : "after"
        : "live"
      : s.line.length >= 8
        ? "full"
        : rules[n];
  if (!note && !playing && n < 2 && r.seals.includes(s.p)) msg = "ready";
  if (!note && playing && r.seals.some((i) => i >= 0 && !s.ghost.includes(i)))
    msg = "wrong";
  else if (!note && playing && n === 0)
    msg =
      r.gate(s.p) >= 0 || s.p % 7 > 3
        ? "after"
        : s.t >= s.line.length && echo(s) !== r.seals[0]
          ? "wrong"
          : "first";
  const guideText = el("guide");
  if (playing && !note && !advice && n > 0 && s.t < s.line.length) {
    const pad = r.seals.indexOf(echo(s, 1));
    if (pad >= 0) msg = "open";
  }
  const how: Record<string, string> = {
    U: a("u"),
    L: a("l"),
    D: a("d"),
    R: a("r"),
    W: a("waitword"),
    Z: a("undo"),
    E: a("rewind"),
  };
  guideText.textContent = advice
    ? a("tip", { key: how[advice] ?? a("undo") })
    : a(msg);
  if (
    s.t === 0 &&
    !playing &&
    !note &&
    !advice &&
    !restore &&
    !explain &&
    n === 4
  )
    guideText.textContent = tr(
      "两块踏板，三道门。先过菱形，再过三角，最后必须折返菱形。",
      "Two plates, three gates. Cross the diamond, then triangle, then return to the diamond.",
    );
  if (restore)
    guideText.textContent = tr(
      "这条路已错过时机。点「回到分岔」撤回 " + restore + " 步。",
      "Past the last opening. Rescue rolls back " + restore + " actions.",
    );
  else if (explain)
    guideText.textContent = playing
      ? tr(
          "看录像槽亮起的下一拍，门上的 ✓ 表示可以进入。再点指路。",
          "Match the next beat to the gate. A check means open. Tap Show.",
        )
      : a(rules[n]);
  else if (!note && playing && !advice && n === 4)
    guideText.textContent = tr(
      "门序 ◇ → △ → ◇。最后一拍，回声必须回到菱形。",
      "Gates ◇ → △ → ◇. End the tape back on the diamond.",
    );
  else if (!note && !advice && !playing && n === 0 && s.line === "U")
    guideText.textContent = tr(
      "向右踩上发光的菱形。",
      "Step right onto the glowing diamond.",
    );
  if (
    !note &&
    playing &&
    !advice &&
    !explain &&
    !restore &&
    n > 0 &&
    s.t >= s.line.length &&
    guide(r, s) === "Z"
  )
    guideText.textContent = tr(
      "错过机关了。点提示可回到最后能通关的一步。",
      "Missed a gate. Hint can take you back to a winning fork.",
    );
  if (encore && !advice && !restore && !note) {
    guideText.textContent = playing
      ? tr(
          "看下一拍的光圈，门上出现 ✓ 时立刻穿过。",
          "Watch the next halo. Enter a checked gate.",
        )
      : tr(
          [
            "镜中展厅的起点变了，从右向左取宝。",
            "绕开墙，等激光转绿再走。",
            "先踩菱形，再去三角。",
            "上下两块踏板都重要，试试沿原路折返。",
            "这一回，门序从左向右，菱形要踩两次。",
            "从右往左，三个机关要接连开启。",
          ][n],
          "New starting point. Work right to left, except in room 5.",
        );
  }
  if (!encore && n === 3 && !playing && s.line === "LLUUU" && !advice)
    guideText.textContent = tr(
      "激光挡住了下一拍。试着录到菱形时多等一拍。",
      "The laser blocks the next beat. Wait on the diamond while recording.",
    );
  if (explain || restore) {
    const k = n + (encore ? 6 : 0);
    const clues = [
      [
        "踏板在起点右上。录像只需两步，倒带后朝门走。",
        "The plate is north-east. Record two steps, then rewind.",
      ],
      [
        "红灯时别进激光格。等一拍也会让回声前进一步。",
        "Wait on a safe tile. Waiting also advances the echo.",
      ],
      [
        "菱形开第一扇门，三角开第二扇。别在第一块停下。",
        "Cross the diamond, then leave it for the triangle.",
      ],
      [
        "在菱形上录一次等待，给本体留出避开红灯的时间。",
        "Record a pause on the diamond to avoid the red beam.",
      ],
      [
        "第一和第三道门用同一块踏板。给最后的折返留两拍。",
        "The outer gates share a plate. Save two beats to return.",
      ],
      [
        "三扇门相隔两格。把多出的一拍留给第一块踏板。",
        "Leave one extra beat on the first plate to align the gates.",
      ],
      [
        "先向上离开角落，回放时让本体早一点靠近门。",
        "Leave the corner first. Approach the gate during replay.",
      ],
      [
        "不用等回声。让它停在踏板上，本体再找安全的过道。",
        "Park the echo on the plate. Walk the safe corridor later.",
      ],
      [
        "录制要绕过右上方的墙。用相同的起步让两条路线同步。",
        "Go around the top wall. Start both routes together.",
      ],
      [
        "先经过上方，再回到下方踏板。三角可以踩两次。",
        "Visit the upper plate twice with the diamond in between.",
      ],
      [
        "先向右录一段往返。回放时本体从左边绕下去。",
        "Record a trip to the right. Replay around the left edge.",
      ],
      [
        "出发时多绕两步，让三次开门落在安全拍。",
        "Add two early steps so the doors meet the safe beats.",
      ],
    ];
    const warn = tr(" · 指路算辅助", " · Show costs ★");
    guideText.textContent = restore
      ? tr(
          "错过开门拍。撤回 " + restore + " 步将使用辅助。",
          "Rescue " + restore + " moves. Counts as help.",
        )
      : freshClue(guideText.textContent || "", [
          clues[k][en() ? 1 : 0],
          a("live"),
        ]) + warn;
  }
  guideText.dataset.type =
    advice || msg === "ready" || msg === "acquire"
      ? "good"
      : ["locked", "wrong", "recordLock", "wall", "full", "empty"].includes(msg)
        ? "bad"
        : "";
  el("state").textContent =
    g.status() +
    (encore ? " mirror" : "") +
    (menu ? " menu" : "") +
    (advice ? " tip=" + advice : "") +
    (note ? " " + note : "");
  popup();
}
function enter(level: number) {
  menu = false;
  g = new Run(level, encore);
  assisted = false;
  restore = 0;
  explain = false;
  stamp = g.state;

  dir = 1;
  showMove("snap");
  note = "";
  advice = "";
  hinted = -1;

  bump = 0;
  sync();
}
function input(a: string) {
  if (menu) {
    if (a === "M" || a === "Q" || a === "F") {
      menu = false;
      sync();
    }
    return;
  }
  if (a === "M") {
    menu = true;
    sync();
    return;
  }
  if (a === "F" && g.state.win) {
    if (g.room.n === rooms.length - 1) {
      menu = true;
      sync();
    } else enter(g.room.n + 1);
    return;
  }
  if (a === "F" && g.state.fall) a = "Z";
  if ((g.state.win || g.state.fall) && !["Z", "N"].includes(a)) return;
  note = "";
  advice = "";
  hinted = -1;
  const s = g.state;
  if (a === "H") {
    const move = guide(g.room, s);
    const step = guidance(
      restore ? "offer" : explain ? "clue" : "none",
      move === "Z",
    );
    if (hintCost(step)) assisted = true;
    if (step === "rescue") {
      while (restore > 0) {
        g.act("Z");
        restore--;
      }
      stamp = g.state;
      showMove("snap");
      sync();
      return;
    }
    explain = step === "clue";
    if (step === "offer") {
      restore = rewindCost(g.history, s, (t) => guide(g.room, t) !== "Z") ?? 0;
      sync();
      return;
    }
    if (explain) {
      sync();
      return;
    }
    advice = move;
    hinted = advice in diff ? g.room.move(s.p, advice as D) : -1;
    sync();
    return;
  }
  restore = 0;
  explain = false;
  if (a === "N") assisted = false;
  if (a === "E" && replay()) a = "X";
  if (!"URDLWEZXN".includes(a) || a.length !== 1) return;
  const effect = g.act(a as D | "E" | "Z" | "N" | "X");
  const next = g.state;
  if (next !== s) {
    stamp = s;
    bump = 0;
    if (a === "R" || a === "L") dir = a === "R" ? 1 : -1;
    if (effect === "reset" || effect === "rewind") dir = 1;
    showMove(
      next.win || next.fall || effect === "rewind"
        ? "interrupt"
        : a === "N" || a === "X" || a === "Z"
          ? "snap"
          : "queue",
    );
    if (next.win) {
      const n = g.room.n,
        cost = next.t + next.line.length;
      const result = recordRun(
        { best: bests[n], stars: stars[n] },
        cost,
        rank(cost, par[n], next.medal, assisted),
      );
      bests[n] = result.best;
      stars[n] = result.stars;
      if (!encore && bests.every(Boolean)) unlocked = true;
      if (next.medal) medals |= 1 << n;
      try {
        localStorage.setItem(memory, JSON.stringify({ medals, bests, stars }));
      } catch {}
    }
    if (effect === "back") note = "back";
    else if (next.medal && !s.medal)
      note = replay() ? "acquire" : "recordMedal";
    if (next.win) fx.play("win");
    else if (next.fall) fx.play("miss");
    else if (next.medal && !s.medal) fx.play("stamp");
    else if (effect === "rewind" || effect === "back") fx.play("jump");
    else if (next.p === s.p) fx.play("tick");
  } else {
    bump = 180;
    fx.play("miss");
    if (effect === "locked")
      note = !replay()
        ? "recordLock"
        : guide(g.room, s) === "Z"
          ? "wrong"
          : "locked";
    else if (effect === "full" || effect === "wall") note = effect;
    else note = "empty";
  }
  sync();
}
class Gallery extends Phaser.Scene {
  private museum!: Museum;
  create() {
    mount(this);
    (el("painting") as HTMLImageElement).src = cover;
    this.museum = new Museum(this);
    btn("sound").onclick = () => {
      fx.mute(!fx.muted);
      btn("sound").setAttribute("aria-pressed", String(fx.muted));
      if (!fx.muted) {
        fx.unlock();
        fx.play("tick");
      }
      sync();
    };
    const c = this.game.canvas;
    const controls = new AbortController(),
      opts = { signal: controls.signal };
    for (const id of ["lang", "sound"])
      btn(id).addEventListener("click", () => btn(id).blur(), opts);
    const unbind = ui.bind(btn("lang"), sync);
    for (const [id, act] of Object.entries(commands))
      btn(id).onclick = () => {
        fx.unlock();
        btn(id).blur();
        input(act);
      };
    window.addEventListener(
      "keydown",
      (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        if (
          (e.code === "Enter" || (e.code === "Space" && !el("modal").hidden)) &&
          document.activeElement instanceof HTMLButtonElement &&
          document.activeElement.matches(":focus-visible")
        )
          return;
        const a = keys[e.code];
        if (a) {
          e.preventDefault();
          // Do not let a restored touch button consume the next keyboard rewind.
          if (
            el("modal").hidden &&
            document.activeElement instanceof HTMLButtonElement
          )
            document.activeElement.blur();
          fx.unlock();
          input(a);
        }
      },
      opts,
    );
    let finger = -1,
      x = 0,
      y = 0;
    c.addEventListener(
      "pointerdown",
      (e) => {
        if (finger >= 0 || menu || g.state.fall || g.state.win) return;
        finger = e.pointerId;
        x = e.clientX;
        y = e.clientY;
        c.setPointerCapture(finger);
        fx.unlock();
      },
      opts,
    );
    c.addEventListener(
      "pointerup",
      (e) => {
        if (finger !== e.pointerId) return;
        finger = -1;
        const box = c.getBoundingClientRect();
        const dx = e.clientX - x,
          dy = e.clientY - y;
        if (Math.hypot(dx, dy) > Math.max(14, box.width * 0.042)) {
          input(
            Math.abs(dx) > Math.abs(dy)
              ? dx > 0
                ? "R"
                : "L"
              : dy > 0
                ? "D"
                : "U",
          );
          return;
        }
        const i = Math.round((((x - box.left) / box.width) * W - X) / SX);
        const j = Math.round((((y - box.top) / box.height) * H - Y) / SY);
        const delta = j * 7 + i - g.state.p;
        if (
          i >= 0 &&
          i < 7 &&
          j >= 0 &&
          j < 5 &&
          Math.abs(i - (g.state.p % 7)) +
            Math.abs(j - Math.floor(g.state.p / 7)) <=
            1
        )
          input(
            delta === 0
              ? "W"
              : delta === 1
                ? "R"
                : delta === -1
                  ? "L"
                  : delta === 7
                    ? "D"
                    : "U",
          );
        else {
          note = "tap";
          advice = "";
          hinted = -1;
          sync();
        }
      },
      opts,
    );
    c.addEventListener(
      "pointercancel",
      () => {
        finger = -1;
      },
      opts,
    );
    c.addEventListener(
      "lostpointercapture",
      (e) => {
        if (finger === e.pointerId) finger = -1;
      },
      opts,
    );
    window.addEventListener(
      "blur",
      () => {
        finger = -1;
        fx.suspend(true);
      },
      opts,
    );
    window.addEventListener("focus", () => fx.suspend(false), opts);
    document.addEventListener(
      "visibilitychange",
      () => {
        finger = -1;
        fx.suspend(document.hidden);
      },
      opts,
    );
    this.events.once("shutdown", () => {
      controls.abort();
      unbind();
      fx.dispose();
    });
    enter(0);
  }
  update(_time: number, dt: number) {
    if (menu) return;
    bump = Math.max(0, bump - dt);
    const frame = motion.advance(dt);
    this.museum.render(
      frame.r,
      frame.s,
      frame.prev,
      dt,
      frame.dir,
      hinted,
      reduced.matches,
      reduced.matches ? 0 : (Math.sin(bump * 0.07) * bump) / 30,
    );
  }
}
let mount: (scene: Phaser.Scene) => void;
gallery(assets).then((init) => {
  mount = init;
  new Phaser.Game({
    parent: "view",
    width: W,
    height: H,
    type: Phaser.AUTO,
    scene: Gallery,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    banner: false,
    fps: { smoothStep: false },
  });
});
