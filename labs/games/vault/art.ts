// Original canvas artwork. All dimensions are in museum design pixels.
import { Room, echo, diff, type State, type D } from "./rules";
export type Ink = CanvasRenderingContext2D;
export const W = 1000,
  H = 786,
  SX = 116,
  SY = 96,
  X = 152,
  Y = 241;
const pi = Math.PI,
  T = pi * 2;
export const px = (n: number) => X + (n % 7) * SX,
  pz = (n: number) => Y + Math.floor(n / 7) * SY;
export const neon = ["#59f5ee", "#fb85dc", "#a9ee6b"],
  gold = "#ffd786",
  ivory = "#fff3cd",
  ink = "#10152e";
const gems = ["#ff385f", "#5be6ff", "#ffb93b", "#c084ff", "#6cffa2", "#fb4666"];
type Paint = string | CanvasGradient;
let c: Ink;
function rect(
  x: number,
  y: number,
  w: number,
  h: number,
  a: Paint,
  r = 0,
  s?: string,
  l = 1,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = a;
  c.fill();
  if (s) {
    c.lineWidth = l;
    c.strokeStyle = s;
    c.stroke();
  }
}
function grad(y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
function dot(
  x: number,
  y: number,
  w: number,
  h: number,
  a: Paint,
  s?: string,
  l = 1,
) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, T);
  c.fillStyle = a;
  c.fill();
  if (s) {
    c.lineWidth = l;
    c.strokeStyle = s;
    c.stroke();
  }
}
function glow(x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  dot(x, y, r, r, g);
}
function poly(nums: number[], fill: Paint | null, line?: string, w = 1) {
  c.beginPath();
  for (let i = 0; i < nums.length; i += 2) c.lineTo(nums[i], nums[i + 1]);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.lineWidth = w;
    c.strokeStyle = line;
    c.stroke();
  }
}
function path(d: string, fill: Paint | null, stroke?: string, w = 1) {
  const p = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke(p);
  }
}
function text(s: string, x: number, y: number, size: number, col: string) {
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "900 " + size + "px system-ui";
  c.fillStyle = col;
  c.fillText(s, x, y);
}
function move(x: number, y: number, k = 1, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(k, k);
}
function end() {
  c.restore();
}
function star(x: number, y: number, r: number, col: string) {
  poly(
    [
      x,
      y - r,
      x + r * 0.22,
      y - r * 0.23,
      x + r * 0.8,
      y,
      x + r * 0.22,
      y + r * 0.23,
      x,
      y + r,
      x - r * 0.22,
      y + r * 0.23,
      x - r * 0.8,
      y,
      x - r * 0.22,
      y - r * 0.23,
    ],
    col,
  );
}
function symbol(i: number, x: number, y: number, k: number, col: string) {
  move(x, y, k);
  if (i === 0) poly([0, -18, 18, 0, 0, 18, -18, 0], null, col, 4);
  if (i === 0) poly([-18, 0, 0, -18], null, col, 4);
  if (i === 1) poly([0, -19, 18, 14, -18, 14, 0, -19], null, col, 4);
  if (i === 2) dot(0, 0, 15, 15, "#0000", col, 4);
  dot(0, 0, 3.6, 3.6, col);
  end();
}
function lamp(x: number, y: number, k = 1) {
  move(x, y, k);
  poly([0, -20, 0, -80], null, "#c49755", 2);
  glow(0, 0, 75, "#ff993b6e");
  poly([-16, -19, 0, -30, 16, -19, 10, 18, 0, 29, -10, 18], ink, "#eba45e", 2);
  poly(
    [-11, -14, 11, -14, 7, 14, 0, 20, -7, 14],
    grad(-13, 30, "#ffac49", "#fff7bf", "#ff9342"),
  );
  star(0, 40, 5, gold);
  glow(0, 0, 36, "#ffb958ad");
  end();
}
function column(x: number, y: number, k = 1) {
  move(x, y, k);
  rect(-35, -233, 70, 245, "#0e1228", 4, "#07091b", 4);
  rect(-29, -233, 58, 230, grad(-174, 167, "#273457", "#11192e"), 3);
  for (let j = -2; j <= 2; j++)
    rect(10 * j - 3, -162, 5, 148, "#070f28", 3, "#39425f");
  for (let j = 0; j < 3; j++) {
    rect(
      -38 + j * 3,
      -3 - j * 9,
      76 - j * 6,
      10,
      j === 2 ? "#bf8252" : "#354362",
      2,
      "#09112c",
      2,
    );
    rect(
      -40 + j * 3,
      -196 + j * 9,
      80 - j * 6,
      10,
      j === 1 ? "#d6a869" : "#293356",
      2,
      "#15152d",
      2,
    );
  }
  poly([-21, -151, 0, -89, 21, -151, 0, -166, -21, -151], ink, "#b08860", 1.6);
  star(0, -137, 11, "#f6c580");
  end();
}
export function environment(ctx: Ink, r: Room, flat = false) {
  c = ctx;
  c.lineJoin = c.lineCap = "round";
  let seed = 47 + r.n;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const night = [
    "#354c8a",
    "#2c6672",
    "#594989",
    "#354776",
    "#703951",
    "#3c3275",
  ][r.n];
  rect(0, 0, W, H, grad(0, H, "#171a37", "#22274a", "#0a1021", "#060a18"));
  // One long arched skylight over the city's rooftops.
  rect(
    12,
    -21,
    976,
    208,
    grad(0, 180, "#1b234d", night, "#eb956f"),
    35,
    "#e9b876",
    4,
  );
  for (let i = 0; i < 128; i++) {
    const x = 20 + 960 * rnd(),
      y = 155 * rnd();
    if (i % 12 === 0) star(x, y, 4, "#fceac6");
    else dot(x, y, rnd() * 1.8, 0.96, "#cddfffaa");
  }
  const mx = 500 + Math.sin(r.n * 1.2) * 43;
  glow(mx, 88, 154, "#ffefa471");
  dot(mx, 88, 58, 58, "#ffe5a5");
  dot(mx, 88, 54, 54, grad(38, 120, "#fff8db", "#ffc681"));
  for (let i = 0; i < 16; i++)
    dot(
      mx + (rnd() - 0.5) * 72,
      52 + rnd() * 70,
      rnd() * 6,
      rnd() * 8,
      "#d3966414",
    );
  for (let j = 0; j < 2; j++)
    for (let x = 12; x < 990;) {
      let w = 21 + Math.floor(rnd() * 44),
        y = 71 + 59 * rnd() + j * 36;
      if (Math.abs(x - 500) < 103) y += 27;
      const col = j ? "#161f40" : "#343564";
      rect(x, y, w, 190 - y + 30, col);
      if (rnd() < 0.5) poly([x, y, x + w * 0.5, y - w * 0.51, x + w, y], col);
      if (rnd() < 0.3) rect(x + 8, y - 22, 2, 23, col);
      for (let a = x + 5; a < x + w - 3; a += 9)
        for (let b = y + 8; b < 178; b += 13)
          if (rnd() < 0.53)
            rect(a, b, 3, 6, rnd() < 0.35 ? "#ffd38a" : "#837a99");
      x += w - 1;
    }
  for (const x of [83, 309, 691, 917]) {
    rect(x - 6, -10, 12, 186, "#10132c");
    rect(x - 5, 0, 1, 182, "#b59468");
  }
  for (let j = 0; j < 3; j++) {
    const x = [83, 309, 691][j],
      w = [226, 382, 226][j];
    c.lineWidth = 14;
    c.strokeStyle = "#101632";
    c.beginPath();
    c.arc(x + w / 2, w / 2 + 1, w / 2, pi, T);
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = "#bb956d";
    c.stroke();
  }
  for (const x of [260, 740]) lamp(x, 81, 0.76);
  for (let i = 0; i < 2; i++) {
    c.save();
    if (i) {
      c.translate(W, 0);
      c.scale(-1, 1);
    }
    path(
      "M0 0H293Q225 112 71 128L137 280 0 344Z",
      grad(0, 235, "#8c3148", "#4b1e40", "#22132e"),
      "#190f26",
      5,
    );
    for (let j = 0; j < 7; j++)
      path(
        "M" + (112 + j * 25) + " 0 Q140 100 54 124 L" + (59 + j * 12) + " 250",
        null,
        j % 2 ? "#391634" : "#bd556035",
        10,
      );
    path("M277 0Q214 100 58 120L116 273", null, "#e1aa68", 4);
    column(68, 215, 1.13);
    column(334, 174, 0.89);
    lamp(67, 113, 1.14);
    rect(0, 205, 89, 578, grad(205, 565, "#171734", "#0a1027", "#0a0d20"), 0);
    for (let k = 0; k < 3; k++) {
      const y = 282 + k * 152;
      rect(9, y - 29, 72, 144, "#10172d", 12, "#7f633e", 2);
      rect(16, y - 20, 58, 127, "#162345", 9, "#384468");
      poly(
        [
          22,
          y - 8,
          45,
          y + 41,
          68,
          y - 8,
          68,
          y + 91,
          45,
          y + 46,
          22,
          y + 91,
          22,
          y - 8,
        ],
        null,
        "#6e5b53",
        2,
      );
      star(45, y + 44, 12, "#c39352");
    }
    lamp(47, 343, 0.78);
    lamp(47, 635, 0.78);
    end();
  }
  rect(
    86,
    157,
    828,
    44,
    grad(157, 44, "#435075", "#13182d", "#10122a"),
    6,
    "#0a0b17",
    4,
  );
  for (let j = 0; j < 3; j++)
    rect(89, 163 + j * 9, 822, 2, j ? "#7c654c" : gold);
  rect(
    61,
    181,
    878,
    555,
    grad(180, 570, "#38415c", "#141931", "#081226"),
    29,
    "#070c19",
    9,
  );
  rect(71, 190, 858, 530, "#0a1026", 20, "#c09661", 3);
  rect(79, 198, 842, 509, "#101327", 13, "#564338", 2);
  for (let i = 0; i < 35; i++) {
    const x = px(i),
      y = pz(i),
      hole = r.grid[i] === "#",
      s = (i + Math.floor(i / 7)) % 2;
    move(x, y);
    if (hole) {
      rect(-56, -44, 112, 93, "#070d20", 4);
      rect(-53, -41, 106, 84, "#111b33", 6, "#27334c");
      for (let j = 0; j < 6; j++) rect(-44, -29 + j * 11, 88, 6, "#040718", 2);
      for (let j = -1; j <= 1; j++) rect(j * 29 - 1, -32, 3, 69, "#343952");
      glow(0, 26, 37, "#3353ab24");
    } else {
      rect(-57, -43, 114, 96, "#0a0c1b", 8);
      rect(-56, -44, 112, 95, "#202745", 7, "#080b1d", 2);
      const m = s ? ["#45567d", "#2b3956"] : ["#3a496c", "#26324e"];
      rect(
        -56,
        -45,
        112,
        89,
        flat ? "#384963" : grad(-45, 89, ...m),
        7,
        "#62759a",
        1.5,
      );
      if (!flat) {
        rect(-49, -38, 98, 75, "#17234218", 4, "#9db5df26", 1.5);
        poly([-47, -32, -47, -37, -38, -37], null, "#dcc89d83", 2);
        poly([46, 32, 46, 37, 38, 37], null, "#dcc89d83", 2);
        if (i % 3 === 2)
          poly([-52, 22, -25, 1, -34, 2, -18, -9], null, "#18244255", 1.7);
        for (let j = 0; j < 80; j++)
          rect(-50 + 98 * rnd(), -40 + 78 * rnd(), 0.7 + rnd(), 1, "#d2d7ff1a");
      }
    }
    end();
  }
  // Fluted proscenium, with a geometric brass lock.
  for (let j = 0; j < 4; j++)
    rect(93, 713 + j * 7, 814, 2, j === 0 ? "#ddb075" : "#654d3f");
  for (let x = 127; x < 900; x += 44)
    poly([x, 718, x + 9, 725, x, 732, x - 9, 725], ink, "#d49d5c", 1.6);
  for (const x of [77, 923]) {
    column(x, 786, 0.45);
  }
  for (let i = 0; i < 4200; i++)
    dot(rnd() * 1000, rnd() * 786, 0.6, 0.6, i % 2 ? "#ffda9f10" : "#0407101e");
}
function thief(
  x: number,
  y: number,
  t: number,
  dir: number,
  k: number,
  cameo: boolean,
  bob: number,
  flat = false,
) {
  move(x, y, k);
  const fur = cameo ? "#71e9e7" : "#a9bac8",
    shade = cameo ? "#21869a" : "#48526c",
    face = cameo ? "#d3ffff" : "#fff1d4",
    outline = cameo ? "#0d4c67" : "#100f24",
    scarf = cameo ? "#e2ffff" : "#ff455c";
  if (cameo) {
    glow(0, -37, 75, "#45ece67f");
    c.globalAlpha = 0.86;
  }
  c.scale(dir, 1);
  if (flat) {
    rect(-30, -69, 58, 64, fur, 14, outline, 5);
    rect(-30, -48, 60, 20, outline, 6);
    for (const u of [-1, 1]) dot(u * 12, -38, 4, 4, face);
    rect(-31, -19, 62, 9, scarf);
    end();
    return;
  }
  // Tail swings from its hip. Bands and tip share the same pivot.
  move(-10, -21, 1, 0.145 * Math.sin(t * 2) + bob * 0.24);
  path(
    "M2 12Q-38 20-50-11Q-56-27-49-34Q-29-37-26-16Q-25-8 1-6Z",
    fur,
    outline,
    4,
  );
  path(
    "M-49-33Q-39-38-31-27L-51-18Q-55-25-49-33M-47-6L-25-15L-21-8L-38 4Z M-26 10L-15-7L-6-4L-14 14Z",
    outline,
  );
  end();
  // Legs keep one foot still at contact.
  for (const v of [-1, 1]) {
    move(v * 10, -6 - Math.max(0, bob * v) * 7, 1, v * bob * 0.3);
    rect(-8, -9, 18, 15, outline, 6);
    rect(-5, -7, 12, 4, shade, 2);
    end();
  }
  c.translate(0, -Math.abs(bob) * 4 + 0.9 * Math.cos(t * 2.8));
  path("M-16-39Q-24-15-14-9Q1-5 17-11Q20-33 12-39Z", "#24253e", outline, 4);
  path("M-16-24L15-29L16-22L-15-17Z", "#ae7041");
  rect(-4, -27, 10, 9, gold, 2, outline, 1.5);
  for (const d of [-1, 1]) {
    move(d * 16, -30, 1, -d * 0.35 + bob * 0.75);
    rect(-6, -2, 13, 18, shade, 7, outline, 3);
    dot(1, 14, 7, 6, outline);
    end();
  }
  move(-14, -38, 1, Math.sin(5 * t) * 0.18 + bob * 0.26);
  path("M0-5Q-18-4-28-15L-38-10L-30-4L-38 1Q-19 11 0 4Z", scarf, outline, 3);
  end();
  rect(-20, -45, 40, 14, scarf, 6, outline, 3);
  move(1, -59, 1, 0.04 * Math.sin(t * 1.7) + 0.04 * bob);
  for (const e of [-1, 1]) {
    c.save();
    c.scale(e, 1);
    path("M9-16Q35-48 29-4Z", fur, outline, 4);
    path("M17-15Q29-30 25-6Z", cameo ? "#036988" : "#d39789");
    c.restore();
  }
  path(
    "M-31 2Q-32-21-13-23Q-1-26 14-23Q32-19 32 1L37 9 30 10 33 15Q9 32-17 23L-34 16 -29 11 -38 10Z",
    grad(-23, 44, fur, shade),
    outline,
    4,
  );
  path("M-29 10Q-16-12-1 6Q19-11 31 10Q22 24 4 25Q-19 24-29 10Z", face);
  for (const u of [-1, 1]) {
    c.save();
    c.scale(u, 1);
    path("M0 3Q6-10 20-9Q27-8 33-2L30 3L35 8Q27 12 20 15Q7 18 0 9Z", outline);
    const blink = Math.sin(t * 2.61) > 0.984;
    if (blink) rect(10, 4, 10, 2, face, 1);
    else {
      dot(14 + u * 2, 3, 4.7, 6.1, cameo ? "#b3ffff" : "#fdf0bd");
      dot(14 + u * 3, 4, 2.9, 4, ink);
      dot(14 + u, 1, 1.8, 1.8, "#fff");
    }
    c.restore();
  }
  dot(3, 14, 9, 6, face);
  dot(3, 12, 5, 3.6, outline);
  path("M-6-21 L0-14 5-22", shade);
  end();
  end();
}
function diamond(x: number, y: number, t: number, color: string) {
  move(x, y);
  dot(0, 11, 43, 22, "#06091fc4");
  rect(-31, -14, 62, 30, grad(-12, 28, "#92613a", "#49302d"), 6, "#18142a", 4);
  rect(-34, -16, 68, 8, gold, 3);
  rect(-26, -8, 52, 18, "#282238", 4);
  for (const i of [-1, 1]) rect(i * 21 - 2, -6, 4, 15, "#bd854a");
  star(0, 1, 8, gold);
  glow(0, -44, 85, color + "65");
  c.translate(0, -53 + 3 * Math.sin(t * 3));
  poly([-35, -3, -19, -22, 19, -22, 35, -3, 0, 31], color, ivory, 3);
  poly([-35, -3, -12, -3, 0, 31], "#350a495e");
  poly([35, -3, 12, -3, 0, 31], "#33092988");
  poly([-12, -3, 0, -22, 12, -3], "#ffffff66");
  poly([-33, -3, -12, -3, -19, -21], "#ffffffa9");
  poly([19, -22, 12, -3, 34, -3], "#ffffff53");
  poly(
    [-35, -3, 35, -3, 0, 31, -12, -3, 0, -22, 12, -3, 0, 31],
    null,
    "#fffed790",
    1.7,
  );
  star(23, -13, 9 + 5 * Math.cos(t * 4), "#fffbdf");
  star(-32, 15, 5 + 3 * sin(t * 4.6), ivory);
  end();
}
const sin = Math.sin;

export function draw(
  ctx: Ink,
  r: Room,
  s: State,
  t: number,
  prev: State,
  f: number,
  dir: number,
  bump: number,
  hint: number,
  flat = false,
) {
  c = ctx;
  c.lineCap = c.lineJoin = "round";
  const ghost = echo(s),
    ahead = echo(s, 1),
    record = !s.ghost.length,
    wave = (sin(t * 3) + 1) / 2;
  for (let i = 0; i < 52; i++) {
    const x = (i * 137.53 + sin(t + i) * 15) % 1000,
      y = (i * 181 + 800 - ((t * (6 + (i % 9))) % 800)) % 800;
    dot(x, y, 1.4, 1.4, "#ffd89655");
  }
  const route = [r.home];
  for (const ch of s.line) route.push(route[route.length - 1] + diff[ch as D]);
  const pathPoints = route.flatMap((n) => [px(n), pz(n) + 9]);
  if (pathPoints.length > 2) {
    c.setLineDash([6, 13]);
    c.lineDashOffset = -t * 22;
    poly(pathPoints, null, record ? "#ffe8a789" : "#67ede6b3", 5);
    c.setLineDash([]);
    for (const n of route) dot(px(n), pz(n) + 9, 4, 4, record ? gold : neon[0]);
  }
  for (let i = 0; i < 35; i++) {
    const kind = r.grid[i],
      x = px(i),
      y = pz(i);
    move(x, y);
    if (kind === "#") {
      end();
      continue;
    }
    if (i === r.home) {
      dot(0, 6, 36, 24, "#030d2038", "#b3c8ff66", 2);
      star(0, 6, 13, "#9eb6de66");
    }
    const a = r.seals.indexOf(i),
      g = r.gate(i);
    if (a !== -1) {
      const h = i === s.p || i === ghost,
        k = neon[a];
      glow(0, 1, 66, h ? k + "ab" : k + "58");
      dot(0, 7, 41, 30, "#14233c", ink, 5);
      dot(0, h ? 6 : 1, 41, 30, h ? k : "#122c43", k, 4);
      symbol(a, 0, h ? 6 : 1, 1.09, h ? "#0d3342" : k);
      if (!h && (!s.line.length || hint === i)) {
        poly(
          [-10, -43 - wave * 6, 0, -35 - wave * 6, 10, -43 - wave * 6],
          null,
          k,
          5,
        );
      }
    }
    if (g >= 0) {
      const k = neon[g],
        open = ghost === r.seals[g],
        next = ahead === r.seals[g],
        was = echo(prev) === r.seals[g];
      const lift = was === open ? +open : open ? f : 1 - f;
      rect(-46, 18, 92, 17, "#090e21", 5, k, 2);
      for (const v of [-1, 1]) {
        rect(
          v * 41 - 9,
          -59,
          18,
          94,
          grad(-60, 94, "#9c7951", "#3f3752", "#13162e"),
          4,
          ink,
          3,
        );
        rect(v * 41 - 5, -52, 10, 74, "#0d182b", 2);
        rect(v * 41 - 2, -50, 4, 68, k);
        rect(v * 41 - 11, -65, 22, 12, gold, 3, ink, 2);
      }
      if (lift < 1) {
        c.save();
        c.beginPath();
        c.rect(-34, -70, 68, 97);
        c.clip();
        c.translate(0, lift * 95);
        for (let j = -2; j <= 2; j++)
          rect(
            j * 14 - 4,
            -54,
            8,
            84,
            grad(-55, 85, "#cec2a8", "#645e67", "#ad8857"),
            2,
            "#0c1632",
            2,
          );
        rect(-34, -59, 68, 10, "#c69a66", 2, ink, 3);
        dot(0, -16, 23, 23, "#10192e", k, 3);
        symbol(g, 0, -16, 0.79, k);
        end();
      }
      if (next && !open) poly([-12, 31, 0, 24, 12, 31], null, ivory, 3);
      if (open && !next) text("×", 0, 3, 30, "#ffa586");
      if (next) {
        glow(0, 2, 57, k + "70");
        path("M-13 5L-4 13 15-9", null, k, 6);
      }
    }
    if (kind === "!" || kind === "~") {
      const danger = r.trap(i, s.t + 1),
        color = danger ? "#ff465b" : "#79f5bd";
      for (const d of [-1, 1]) {
        rect(d * 41 - 8, -32, 16, 67, ink, 5, "#a89888", 2);
        rect(d * 41 - 4, -24, 8, 47, color, 3);
      }
      for (let j = -1; j <= 1; j++) {
        c.setLineDash(danger ? [] : [5, 8]);
        poly(
          [-38, j * 17, 38, j * 17],
          null,
          color + (danger ? "77" : "8a"),
          danger ? 9 : 3,
        );
        if (danger) poly([-38, j * 17, 38, j * 17], null, "#ffd5b9", 2);
        c.setLineDash([]);
      }
      dot(0, -22, 15, 15, ink, color, 2);
      text(danger ? "!" : "✓", 0, -23, 19, color);
    }
    if (kind === "*" && !s.medal) {
      glow(0, -8, 48, "#ffbe414d");
      dot(0, 14, 18, 7, "#11132690");
      const y = -7 + 3 * sin(t * 3.4);
      dot(0, y, 19, 22, "#a96023", "#32182b", 4);
      dot(0, y - 2, 18, 20, grad(-27, 38, "#fff9ae", "#fdb935"), "#ffe099", 2);
      dot(0, y - 2, 13, 15, "#eb9333", "#a85b22", 1.8);
      star(0, y - 3, 12, ivory);
    }
    if (kind === "G" && !s.win) diamond(0, 0, t, gems[r.n]);
    if (i === hint)
      rect(-50, -40, 100, 81, "#fff4c525", 9, ivory, 3 + wave * 2);
    end();
  }
  // Actual body and echo have distinct silhouettes and contact shadows.
  if (ghost >= 0 && ahead !== ghost) {
    const x = px(ahead),
      y = pz(ahead);
    dot(x, y + 10, 24, 15, "#10c9b522", neon[0], 2);
    text("＋", x, y + 8, 19, neon[0]);
  }
  const same = s.p === ghost;
  const drawOne = (isGhost: boolean) => {
    const target = isGhost ? ghost : s.p,
      old = isGhost ? echo(prev) : prev.p;
    const prevTile = old < 0 ? target : old;
    const jump = target !== prevTile ? sin(pi * f) : 0;
    let x =
      px(prevTile) * (1 - f) +
      px(target) * f +
      (same ? (isGhost ? -25 : 20) : 0);
    const y = pz(prevTile) * (1 - f) + pz(target) * f + 28;
    if (!isGhost) x += bump * 7;
    dot(x, y, 34, 10, "#0c10278a");
    if (isGhost) {
      glow(x, y - 26, 59, "#2cffef6a");
    }
    const k = same ? 0.81 : isGhost ? 0.92 : 1.04;
    thief(
      x,
      y - jump * 16,
      t,
      isGhost ? (px(target) < px(prevTile) ? -1 : 1) : dir,
      k,
      isGhost,
      sin(2 * pi * f) * jump,
      flat,
    );
    if (!isGhost) poly([x - 7, y + 8, x, y + 14, x + 7, y + 8], null, gold, 3);
    if (isGhost) text("◷", x, y - 90, 20, neon[0]);
  };
  if (ghost >= 0) drawOne(true);
  drawOne(false);
  if (f < 1 && s.ghost.length && !prev.ghost.length) {
    glow(px(s.p), pz(s.p), 170, "#77fff8a6");
    dot(px(s.p), pz(s.p), 40 + 90 * f, 30 + 55 * f, "#0000", "#e1ffed", 2);
  }
  if (s.win || s.fall) {
    const x = px(s.p),
      y = pz(s.p);
    glow(x, y - 33, 125, s.win ? "#ffce6280" : "#ff162ac1");
    for (let k = 0; k < 19; k++) {
      const a = (T * k) / 19 + 0.3 * t,
        r = 58 + 43 * sin(t * 2 + k) ** 2;
      star(
        x + r * Math.cos(a),
        y - 40 + r * sin(a),
        4 + wave * 6,
        s.win ? gold : "#ff7681",
      );
    }
  }
}
