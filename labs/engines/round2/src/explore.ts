export const W = 896,
  H = 512,
  T = 64;
export const rows = [
  "#####################",
  "#S..*...#......*..#.#",
  "#..#..#.#.###.#.#...#",
  "#.#.......#...#.#.#.#",
  "#.#.#.###.#.#.#.#.#.#",
  "#...#...#...#.#.#...#",
  "###.###..##......##.#",
  "#....##..#..#.##....#",
  "#.##....##.#..#..##.#",
  "#.##.##..#.#.##.#...#",
  "#......#...#*......##",
  "#.###..###..#.###...#",
  "#...##.....##.#..#..#",
  "#.#....##.....#...G.#",
  "#####################",
];
export function tileAt(i: number, j: number) {
  if (rows[j][i] === "#") return 1;
  if (rows[j][i] === "*" || rows[j][i] === "G") return 4;
  const hash = (i * 31 + j * 17 + i * j * 11) % 11;
  return hash === 3 || hash === 7 ? 2 : hash === 6 || hash === 2 ? 3 : 0;
}
const el = (id: string) => document.getElementById(id)!;
const canvas = (w = 64, h = 64) =>
  Object.assign(document.createElement("canvas"), { width: w, height: h });
function assets() {
  const tiles = canvas(320),
    hero = canvas(),
    gem = canvas(),
    exit = canvas();
  let c = tiles.getContext("2d")!;
  const rect = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    f: string,
    stroke = "",
    sw = 1,
  ) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = f;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = sw;
      c.stroke();
    }
  };
  const dot = (x: number, y: number, r: number, f: string) => {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = f;
    c.fill();
  };
  const poly = (a: number[], f: string, stroke = "", sw = 1) => {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
    c.closePath();
    c.fillStyle = f;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = sw;
      c.stroke();
    }
  };
  const star = (x: number, y: number, r: number, f: string) =>
    poly(
      [
        x - r,
        y,
        x - r * 0.24,
        y - r * 0.22,
        x,
        y - r * 1.27,
        x + r * 0.24,
        y - r * 0.22,
        x + r,
        y,
        x + r * 0.24,
        y + r * 0.22,
        x,
        y + r * 1.27,
        x - r * 0.24,
        y + r * 0.22,
      ],
      f,
    );
  rect(0, 0, 128, 64, 0, "#0b1826");
  rect(1, 1, 62, 62, 6, "#314662", "#47667d");
  rect(2, 2, 60, 57, 5, "#415675");
  poly([3, 6, 6, 3, 58, 3, 24, 36, 3, 42], "#6980a233");
  poly([7, 5, 43, 5, 10, 6, 5, 13], "#86a5bf");
  poly([47, 59, 60, 48, 56, 58], "#2135527a");
  poly([32, 28, 36, 32, 32, 36, 28, 32], "#5c7291");
  let seed = 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 47; i++)
    dot(
      rnd() * 58 + 3,
      rnd() * 55 + 3,
      rnd() * 1.3,
      rnd() > 0.4 ? "#7d99b62d" : "#172d472a",
    );
  rect(65, 1, 62, 62, 6, "#112135", "#061420", 2);
  rect(67, 1, 58, 50, 6, "#213449", "#0a1724", 2);
  rect(68, 3, 56, 43, 5, "#203f48", "#397064");
  rect(71, 7, 50, 36, 3, "#12303d", "#11232f");
  poly([96, 6, 116, 25, 96, 44, 76, 25], "#203f48", "#426c62", 2);
  poly([96, 13, 106, 25, 96, 37, 86, 25], "#0d2031", "#1f4f54", 2);
  star(96, 25, 5, "#629d7d");
  for (let i = 0; i < 22; i++) {
    const x = 66 + rnd() * 58,
      y = (x < 77 || x > 114 ? rnd() * 35 : rnd() * 9) + 3;
    const r = 1 + rnd() * 3;
    dot(x, y + 2, r, "#0b2931");
    dot(x, y, r, ["#20534d", "#22725d", "#278266", "#499b74"][i % 4]);
  }
  for (const x of [75, 117]) dot(x, 54, 1.8, "#547981");
  for (let k = 2; k <= 4; k++) {
    c.drawImage(tiles, 0, 0, T, T, k * T, 0, T, T);
    c.save();
    c.translate(T * k, 0);
    if (k === 2) {
      poly([12, 3, 23, 21, 19, 29, 35, 44, 23, 29, 27, 22], "#253c54");
      poly([23, 21, 34, 25, 26, 25], "#2b435e");
      for (let a = 0; a < 12; a++)
        dot(
          rnd() * 21 + 1,
          rnd() * 15 + 2,
          rnd() * 4 + 1,
          a % 3 ? "#1c4b49" : "#3e7766",
        );
    } else if (k === 3) {
      for (let a = 0; a < 3; a++) {
        const x = 12 + rnd() * 40,
          y = 12 + rnd() * 40;
        poly(
          [x - 4, y + 2, x, y - 2, x + 6, y - 2, x + 1, y + 2],
          a === 0 ? "#a27043" : "#548378",
        );
      }
    } else {
      c.beginPath();
      c.ellipse(32, 37, 28, 22, 0, 0, 2 * Math.PI);
      c.fillStyle = "#10212e";
      c.fill();
      c.strokeStyle = "#daac6b";
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.ellipse(32, 33, 23, 19, 0, 0, 2 * Math.PI);
      c.fillStyle = "#274358";
      c.fill();
      c.strokeStyle = "#af8351";
      c.lineWidth = 1;
      c.stroke();
    }
    c.restore();
  }
  c = hero.getContext("2d")!;
  c.lineJoin = "round";
  dot(32, 45, 18, "#0b172b91");
  rect(18, 46, 11, 12, 4, "#131e34");
  rect(35, 46, 11, 12, 4, "#131e34");
  poly(
    [25, 26, 6, 49, 18, 49, 11, 56, 37, 52, 53, 56, 43, 27],
    "#de5a29",
    "#241d30",
    3,
  );
  rect(19, 28, 26, 24, 9, "#f89e39", "#241d30", 2);
  poly(
    [12, 32, 11, 21, 20, 5, 33, 11, 44, 4, 52, 19, 54, 31, 47, 39, 22, 40],
    "#ffad45",
    "#2b1b2a",
    3,
  );
  poly(
    [15, 20, 21, 9, 25, 15, 39, 14, 46, 9, 48, 23, 43, 16, 24, 17],
    "#ffdc82",
  );
  rect(17, 20, 32, 17, 8, "#131833");
  dot(27, 28, 3, "#c1fffc");
  dot(40, 28, 3, "#c1fffc");
  rect(17, 36, 32, 6, 3, "#ed4d35", "#713032");
  star(31, 40, 4, "#fff7b2");
  dot(50, 47, 8, "#d68121");
  dot(50, 47, 5, "#fff0a3");
  c = gem.getContext("2d")!;
  let halo = c.createRadialGradient(32, 31, 0, 32, 31, 32);
  halo.addColorStop(0, "#ffcf73cf");
  halo.addColorStop(1, "#e6aa4022");
  c.fillStyle = halo;
  c.fillRect(0, 0, T, T);
  poly(
    [32, 6, 44, 23, 42, 40, 32, 55, 19, 38, 19, 22],
    "#ffa02c",
    "#fff4b0",
    2,
  );
  poly([32, 7, 31, 30, 19, 22], "#fffdd1");
  poly([32, 7, 31, 30, 44, 23], "#ffdd68");
  poly([19, 22, 31, 30, 32, 54, 19, 38], "#e77726");
  poly([31, 30, 44, 23, 42, 40, 32, 54], "#ffc23e");
  star(47, 17, 7, "#fff9d6");
  star(11, 40, 4, "#fff9d6");
  c = exit.getContext("2d")!;
  rect(6, 12, 52, 47, 9, "#0f2433", "#0a1427", 3);
  rect(10, 6, 44, 52, 22, "#297779", "#c4fff4", 2);
  rect(15, 11, 34, 42, 17, "#0d3645", "#57d4bb", 2);
  star(32, 32, 11, "#8dffe0");
  star(32, 32, 4, "#fff");
  return { tiles, hero, gem, exit };
}
export async function setup() {
  document.documentElement.dataset.playxArt = "loading";
  const map = canvas();
  map.width = rows[0].length * 7;
  map.height = rows.length * 7;
  const c = map.getContext("2d")!;
  let i = 1,
    j = 1,
    count = 0,
    steps = 0,
    bumps = 0,
    busy = false,
    mode = "ready";
  let step: (dx: number, dy: number) => boolean, reset: () => void;
  const collected = new Set<number>();
  const at = (i: number, j: number) => j * rows[0].length + i;
  let audio: AudioContext | undefined,
    mute = false;
  function cue(hz: number, end: number, ms: number) {
    if (mute || !audio) return;
    const t = audio.currentTime,
      osc = audio.createOscillator(),
      g = audio.createGain();
    osc.type = "sine";
    osc.frequency.value = hz;
    osc.frequency.exponentialRampToValueAtTime(end, t + ms / 1000);
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    osc.connect(g).connect(audio.destination);
    osc.start(t);
    osc.stop(t + ms / 1000);
  }
  function sync() {
    el("state").textContent = [mode, i, j, count, steps, bumps].join(" ");
    el("score").textContent = "星石　" + count + " / 3";
    el("moves").textContent = steps + " 步";
    el("bumps").textContent = "碰壁 " + bumps;
    el("notice").hidden = mode === "play";
    el("title").textContent =
      mode === "ready" ? "拾星人，出发吧" : "星井已苏醒";
    el("objective").textContent =
      mode === "ready"
        ? "收齐三枚金色星石，再回到右下角的青色星井。"
        : "走了 " +
          steps +
          " 步，碰壁 " +
          bumps +
          " 次。" +
          (bumps
            ? "试着一趟不碰墙。"
            : steps === 39
              ? "最短路线，完美归来！"
              : "再试试更短的路线。");
    el("start").textContent = mode === "ready" ? "开始探索　→" : "再探一次　→";
    c.fillStyle = "#17273a";
    c.fillRect(0, 0, map.width, map.height);
    rows.forEach((row, y) =>
      [...row].forEach((t, x) => {
        if (t === "#") return;
        c.fillStyle =
          t === "G"
            ? "#61f1ca"
            : t === "*" && !collected.has(at(x, y))
              ? "#ffbd42"
              : "#4e6982";
        c.fillRect(x * 7, y * 7, 7, 7);
      }),
    );
    c.fillStyle = "white";
    c.beginPath();
    c.arc(i * 7 + 3.5, j * 7 + 3.5, 4.7, 0, Math.PI * 2);
    c.fill();
    (el("mini") as HTMLImageElement).src = map.toDataURL();
  }
  let shake = 0;
  function feedback(dt: number) {
    if (!shake) return;
    shake = Math.max(0, shake - dt);
    const offset = Math.round(3 * Math.sin(2 * Math.PI * shake / 125));
    el("view").style.transform = offset ? "translateX(" + offset + "px)" : "";
  }
  function begin(play: boolean) {
    shake = 0;
    el("view").style.transform = "";
    i = j = 1;
    count = steps = bumps = 0;
    busy = false;
    mode = play ? "play" : "ready";
    collected.clear();
    reset();
    el("hint").textContent = "金色是星石，白点是你。";
    sync();
  }
  function move(dx: number, dy: number) {
    if (mode !== "play" || busy) return;
    busy = true;
    if (!step(dx, dy)) {
      busy = false;
      bumps++;
      cue(165, 54, 110);
      el("hint").textContent = "石墙挡路，试试换个方向。";
      if (!matchMedia("(prefers-reduced-motion:reduce)").matches)
        shake = 125;
      sync();
    }
  }
  function moved(x: number, y: number) {
    i = x;
    j = y;
    steps++;
    busy = false;
    const id = at(x, y),
      t = rows[y][x];
    if (t === "*" && !collected.has(id)) {
      collected.add(id);
      count++;
      cue(1140, 780, 320);
      el("hint").textContent =
        count === 3
          ? "三枚齐了！去右下角的星井。"
          : "拾到第 " + count + " 枚星石！";
    } else if (t === "G" && count === 3) {
      mode = "won";
      el("hint").textContent = "三枚星石照亮了遗迹。";
      cue(510, 1740, 540);
    } else if (t === "G") {
      el("hint").textContent = "还差 " + (3 - count) + " 枚星石。";
    } else {
      cue(320, 130, 68);
      el("hint").textContent =
        count === 3 ? "抵达青色星井。" : "在小地图寻找金色星石。";
    }
    sync();
  }
  function bind(go: typeof step, back: typeof reset) {
    step = go;
    reset = back;
    const start = () => {
      try {
        audio ??= new AudioContext();
        void audio.resume().catch(() => {});
      } catch {}
      begin(true);
    };
    el("start").onclick = start;
    el("retry").onclick = () => begin(false);
    el("sound").onclick = () => {
      mute = !mute;
      el("sound").textContent = mute ? "已静音" : "声音开";
    };
    const actions: Record<string, [number, number]> = {
      up: [0, -1],
      right: [1, 0],
      left: [-1, 0],
      down: [0, 1],
    };
    for (const [name, [x, y]] of Object.entries(actions))
      el(name).onclick = () => move(x, y);
    window.addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
      const d = actions[e.key.replace("Arrow", "").toLowerCase()];
      if (d) {
        e.preventDefault();
        move(...d);
      } else if (e.code === "KeyR") begin(false);
      else if (e.code === "Enter" && mode !== "play") {
        e.preventDefault();
        start();
      }
    });
    let touch: number[] = [];
    const area = el("view");
    area.onpointerdown = (e) => {
      area.setPointerCapture(e.pointerId);
      touch = [e.clientX, e.clientY, e.pointerId];
    };
    area.onpointercancel = () => {
      touch = [];
    };
    area.onpointerup = (e) => {
      if (!touch.length || e.pointerId !== touch[2]) return;
      const dx = e.clientX - touch[0],
        dy = e.clientY - touch[1];
      touch = [];
      if (Math.hypot(dx, dy) < 18) return;
      move(
        Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0,
        Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy),
      );
    };
    begin(false);
    document.documentElement.dataset.playxArt = "decoded";
  }
  return { ...assets(), bind, moved, feedback };
}
