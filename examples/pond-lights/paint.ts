import { arrows, has, count, type Pond, type Position } from "./rules";
type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2,
  gold = "#ffe180",
  aqua = "#aaffd1",
  ink = "#092d38";
export const xy = (i: number) =>
  [99 + (i % 4) * 134, 99 + Math.floor(i / 4) * 134] as const;
function disk(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string | CanvasGradient,
  rot = 0,
) {
  c.beginPath();
  c.ellipse(x, y, w, h, rot, 0, tau);
  c.fillStyle = color;
  c.fill();
}
function glow(c: Pen, x: number, y: number, r: number, color: string) {
  const f = c.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, color);
  f.addColorStop(1, color.slice(0, 7) + "00");
  disk(c, x, y, r, r, f);
}
function stroke(
  c: Pen,
  x: number,
  y: number,
  dx: number,
  dy: number,
  color: string,
  w: number,
) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + dx, y + dy);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function arc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  a: number,
  b: number,
  color: string,
  w: number,
) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
function ring(c: Pen, x: number, y: number, r: number, color: string, w = 1) {
  c.beginPath();
  c.ellipse(x, y, r, r * 0.81, 0, 0, tau);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}
function petal(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  r: number,
  color: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-0.38 * r, -r * 0.35, -r * 0.2, -r * 0.76, 0, -r);
  c.bezierCurveTo(0.25 * r, -r * 0.73, 0.34 * r, -r * 0.18, 0, 0);
  c.fillStyle = color;
  c.fill();
  c.restore();
}
function lotus(c: Pen, x: number, y: number, r: number, open: number) {
  c.save();
  c.translate(x, y);
  c.scale(r / 40, r / 40);
  disk(c, 0, 7, 38, 10, "#082c40aa");
  for (const sign of [-1, 1]) {
    petal(c, 0, 5, sign * 1.22 * open, 40, "#da577e");
    petal(c, 0, 3, sign * 0.88 * open, 42, "#ffa2ac");
    petal(c, 0, 0, sign * 0.44 * open, 38, "#ffd4c4");
  }
  petal(c, 0, 3, 0, 34, "#ffecd3");
  for (const sign of [-1, 1]) {
    petal(c, 0, 5, sign * 0.72 * open, 29, "#fc8c9b");
    petal(c, 0, 5, sign * 1.23 * open, 25, "#ffd1c3");
  }
  disk(c, 0, 3, 10, 4, "#ffe18d");
  c.restore();
}
export function water(c: Pen, level: number) {
  const bg = c.createLinearGradient(0, 0, 430, 630);
  bg.addColorStop(0, ["#226966", "#285978", "#5a506f"][level]);
  bg.addColorStop(0.58, ["#0c4048", "#103c51", "#20394d"][level]);
  bg.addColorStop(1, "#061c2a");
  c.fillStyle = bg;
  c.fillRect(0, 0, 600, 600);
  glow(c, 350, 48, 320, "#66ffd326");
  for (let i = 0; i < 400; i++) {
    const x = (i * 499) % 600,
      y = (i * 137 + Math.sin(i) * 160 + 600) % 600;
    stroke(
      c,
      x,
      y,
      6 + 12 * Math.cos(i * 3),
      0,
      i % 3 ? "#fff3b71a" : "#011f3244",
      1 + (i % 2),
    );
  }
  for (let i = 0; i < 5; i++)
    ring(
      c,
      49 + i * 142,
      90 + ((i * 227) % 445),
      65 + i * 14,
      "#57959526",
      1.6,
    );
  // Reeds frame the water without covering a landing spot.
  for (let k = 0; k < 4; k++) {
    c.save();
    c.translate(300, 300);
    c.rotate((k * Math.PI) / 2);
    c.translate(-300, -300);
    for (let i = 0; i < 22; i++) {
      const x = 5 + ((i * 67) % 594);
      petal(
        c,
        x,
        617,
        0.92 * Math.sin(i * 4.1 + k),
        35 + ((i * 11) % 34),
        ["#052c32", "#124341", "#20705c", "#0c4949"][i % 4],
      );
    }
    for (const x of [10, 34, 549, 581]) {
      disk(c, x, 592, 21, 16, "#1e6253", 0.37);
      disk(c, x - 3, 589, 18, 12, "#4a9270", 0.37);
    }
    lotus(c, 25, 586, 19, 0.93);
    c.restore();
  }
}
function koi(c: Pen, x: number, y: number, t: number) {
  c.save();
  c.translate(x, y);
  c.rotate(t * 0.43);
  c.globalAlpha = 0.54;
  const sweep = Math.sin(t * 2) * 0.32;
  for (const sign of [-1, 1]) {
    petal(c, 0, 22, Math.PI + sweep + sign * 0.35, 29, "#ef9c69");
    petal(c, sign * 3, -7, sign * 2, 20, "#ffe2a4");
  }
  disk(c, 0, 0, 10, 29, "#fcd6ab", sweep * 0.35);
  disk(c, 1, -16, 9, 10, "#fa7546");
  disk(c, -4, 3, 6, 9, "#f27647");
  for (const sign of [-1, 1]) disk(c, 6 * sign, -21, 2, 2, ink);
  c.restore();
}
function leaf(
  c: Pen,
  i: number,
  x: number,
  y: number,
  active: boolean,
  light: boolean,
) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.85);
  const notch = (i * 2.19 + 1) % tau;
  if (active) {
    glow(c, 0, 0, 77, light ? "#ffd58960" : "#96ffda59");
    arc(c, 0, 0, 56, 0, tau, light ? gold : aqua, 2.5);
  }
  c.rotate(notch);
  const cut = (r: number) => {
    c.beginPath();
    c.moveTo(5, 0);
    c.arc(0, 0, r, 0.19, tau - 0.19);
    c.closePath();
  };
  c.save();
  c.translate(6 * Math.sin(notch), 6 * Math.cos(notch));
  cut(51);
  c.fillStyle = "#062d37";
  c.fill();
  c.restore();
  const g = c.createLinearGradient(-48, -40, 38, 36);
  g.addColorStop(0, active ? "#aae189" : "#579e6c");
  g.addColorStop(0.55, active ? "#519f68" : "#2b735f");
  g.addColorStop(1, "#13534e");
  cut(50);
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 1.6;
  c.strokeStyle = active ? "#deffab" : "#84cb8222";
  c.stroke();
  for (let j = 1; j < 14; j++) {
    const a = (j * tau) / 14;
    stroke(c, 2, 0, Math.cos(a) * 44, Math.sin(a) * 44, "#d3ffc131", 1.2);
  }
  disk(c, 3, 0, 4, 4, "#abd581");
  disk(c, 17, -26, 4.5, 3.5, "#ddffde98");
  disk(c, 16, -27, 1.7, 1.5, "#fff");
  disk(c, 26, -18, 2, 2, "#f3ffffb0");
  c.restore();
}
function firefly(c: Pen, x: number, y: number, t: number) {
  y += 3 * Math.sin(t * 2 + x);
  glow(c, x, y, 48, "#ffc636ab");
  glow(c, x, y, 21, "#ffed76da");
  for (const sign of [-1, 1])
    disk(
      c,
      x + sign * 9,
      y - 7,
      10,
      4.8,
      "#fcfbd0e8",
      sign * (-0.55 + 0.28 * Math.sin(14 * t)),
    );
  disk(c, x, y - 2, 6, 10, "#6c4835");
  disk(c, x, y + 4, 8, 8, "#ffcb45");
  disk(c, x, y + 2, 5, 5, "#fffbd1");
}
export function pads(c: Pen, b: Pond, p: Position, t: number, hint: number) {
  const options = b.choices(p),
    complete = count(p.lights) === b.target;
  for (let i = 0; i < 16; i++) {
    const [x, y] = xy(i),
      cell = b.board[i];
    if (cell === "#") {
      koi(c, x + 15 * Math.sin(t * 0.61), y + 13 * Math.cos(t * 0.72), t + i);
      continue;
    }
    if (has(p.sunk, i) || (cell === "b" && !p.bridge)) {
      ring(c, x, y, 32 + 3 * Math.sin(t + i), "#b7e5db55", 1.5);
      ring(c, x - 3, y, 22, "#b7e5db33");
      if (cell === "b" && !has(p.sunk, i)) disk(c, x, y, 9, 9, "#85deff77");
      continue;
    }
    const active = options.includes(i);
    leaf(c, i, x, y, active, hint === i);
    if (hint === i) arc(c, x, y, 57, t, t + 5.65, gold, 4);
    if (cell === "*" && !has(p.lights, i)) firefly(c, x, y - 10, t);
    if (cell === "X") {
      if (complete) glow(c, x, y, 64, "#ffbd7399");
      lotus(c, x, y + 9, 43, complete ? 1 : 0.39);
    }
    if (cell === "B" && !p.bridge) {
      glow(c, x, y, 38, "#73dbffff");
      petal(c, x, y + 10, 0, 38, "#95eaff");
      disk(c, x, y + 4, 12, 12, "#74d1ef");
      disk(c, x - 4, y, 4, 4, "#fff");
    }
    if (cell in arrows) {
      c.save();
      c.translate(x, y);
      c.rotate(
        Math.atan2(
          Math.sign(arrows[cell]) * Number(Math.abs(arrows[cell]) === 4),
          Math.sign(arrows[cell]) * Number(Math.abs(arrows[cell]) === 1),
        ),
      );
      for (const dx of [-10, 5])
        for (const dy of [-12, 12])
          stroke(c, dx - 4, dy, 11, -dy, "#fff8bc", 5);
      c.restore();
    }
  }
  if (b.board[p.at] === "X") {
    const [wx, wy] = xy(p.at);
    for (let j = 0; j < 25; j++) {
      const a = t * 0.25 + j * 2.4,
        r = 38 + j * 3.2,
        xx = wx + r * Math.cos(a),
        yy = wy - 18 + r * 0.76 * Math.sin(a);
      glow(c, xx, yy, 11, "#ffd868aa");
      disk(c, xx, yy, 2.3, 2.3, "#ffef9a");
    }
  }
  for (let n = 0; n < 22; n++) {
    const x = 38 + ((n * 173) % 520) + 10 * Math.sin(n + t),
      y = 35 + ((n * 221) % 520) + 6 * Math.cos(n + t);
    glow(c, x, y, 9, "#fffbb442");
    disk(c, x, y, 1.6, 1.6, "#fff6aeaa");
  }
}
export function frog(
  c: Pen,
  x: number,
  y: number,
  height: number,
  stretch: number,
  t: number,
  face: number,
  win: boolean,
) {
  c.save();
  c.translate(x, y);
  c.lineCap = "round";
  disk(c, 0, 7, 32 - height * 0.18, 10, "#041d36aa");
  c.translate(0, -height);
  c.scale(face, 1);
  const kick = height / 66;
  for (let i = 0; i < 2; i++)
    petal(
      c,
      -4,
      -14,
      -1.55 - 0.18 * i + Math.sin(t * 3 + i) * 0.14,
      43 + 13 * kick,
      "#ff8361",
    );
  c.scale(1 - stretch * 0.12, 1 + stretch * 0.2 + Math.sin(t * 3) * 0.027);
  const body = c.createLinearGradient(0, -58, 0, 9);
  body.addColorStop(0, "#e1f989");
  body.addColorStop(0.63, "#7fcb60");
  body.addColorStop(1, "#329872");
  for (const k of [-1, 1]) {
    disk(c, 23 * k, -3, 14, 10, "#3a9962", k * 0.5);
    stroke(c, 22 * k, -7, k * 7, 12 + kick * 17, "#78c365", 7);
    disk(c, k * 30, 6 + kick * 17, 9, 4, "#c6e979", k * 0.22);
  }
  disk(c, 0, -12, 24, 22, body);
  disk(c, 2, -9, 17, 16, "#fff1a6");
  stroke(c, -19, -21, 38, 2, "#f05c47", 10);
  for (const k of [-1, 1]) {
    const hand = win ? -38 : -1 - kick * 31;
    stroke(c, k * 16, -15, k * (11 + kick * 7), hand + 15, "#aade69", 7);
    disk(c, k * (27 + kick * 7), hand, 6, 6, "#d2f886");
  }
  disk(c, 0, -35, 34, 21, body);
  disk(c, 2, -27, 23, 9, "#c9ee83");
  for (const k of [-1, 1]) {
    disk(c, k * 19, -50, 14, 15, "#bcf078");
    const open = Math.cos(t * 1.6) < -0.987 ? 1 : 10;
    disk(c, k * 19, -51, 10, open, "#133b39");
    if (open > 1) disk(c, k * 19 + 3, -55, 3.8, 3.8, "#fff");
    disk(c, k * 24, -31, 5, 3, "#ff967d");
  }
  arc(c, 3, -36, 7, 0.26, 2.84, ink, 2.2);
  petal(c, 1, -55, 0.58, 20, "#56b957");
  petal(c, 1, -55, -0.76, 15, "#e0ed71");
  c.restore();
}
