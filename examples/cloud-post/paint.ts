import { deck, edge, type Route } from "./route";
type Pen = CanvasRenderingContext2D;
function circle(c: Pen, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.fillStyle = color;
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function line(
  c: Pen,
  x: number,
  y: number,
  a: number,
  b: number,
  w: number,
  color: string,
) {
  c.beginPath();
  c.lineWidth = w;
  c.strokeStyle = color;
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.stroke();
}
export function district(c: Pen, r: Route) {
  const night = r.level === 2;
  const ink = "#172642",
    wood = "#74445a",
    ice = "#fff0c0",
    gold = "#ffc260";
  const g = c.createLinearGradient(0, 0, 0, 405);
  g.addColorStop(0, night ? "#242056" : "#315493");
  g.addColorStop(0.74, night ? "#97619f" : "#ff9973");
  g.addColorStop(1, night ? "#ffc29c" : "#ffe19a");
  c.fillStyle = g;
  c.fillRect(0, 0, 950, 405);
  circle(c, 462, 192, 79, night ? "#fff7c9" : "#ffdf89");
  if (night) circle(c, 434, 164, 70, "#664483");
  for (let i = 0; i < 56; i++)
    circle(
      c,
      (i * 113) % 950,
      21 + ((i * i * 7) % 154),
      i % 3 ? 1 : 1.6,
      "#ffffff99",
    );
  for (let i = 0; i < 14; i++) {
    const y = 114 + ((i * 41) % 170),
      x = (i * 257) % 950;
    for (let j = 0; j < 4; j++)
      circle(c, x + 27 * j, y, 15 + Math.sin(j) * 12, "#fff4d333");
  }
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 26; i++) {
      const x = i * 40 - 16,
        y = 234 + 42 * k + Math.sin(i * 17 + 2 * k) * 44;
      c.fillStyle = ["#70517d88", "#633f69bb", "#383660"][k];
      c.fillRect(x, y, 39, 220);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 19, y - 18);
      c.lineTo(x + 39, y);
      c.fill();
      for (let row = 0; row < 5; row++)
        for (let j = 0; j < 3; j++) {
          c.fillStyle = (i + row + j * 2) % 4 === 0 ? gold : "#1d355433";
          c.fillRect(x + 6 + j * 10, y + 9 + row * 14, 5, 7);
        }
    }
  }
  for (const [left, right] of [
    [0, edge],
    [r.start, r.end],
  ]) {
    c.fillStyle = ink;
    c.fillRect(left, deck, right - left, 105);
    c.fillStyle = wood;
    c.fillRect(left, deck + 7, right - left, 9);
    for (let x = left + 8; x < right; x += 22) {
      c.fillStyle = "#283e5a";
      c.fillRect(x, deck + 22, 12, 80);
    }
    line(c, left, deck, right, deck, 5, gold);
  }
  const pole = r.end - 16;
  line(c, pole, deck, pole, deck - 96, 4, ink);
  c.fillStyle = "#ef574b";
  c.fillRect(pole - 32, deck - 90, 32, 23);
  c.strokeStyle = ice;
  c.lineWidth = 2;
  c.strokeRect(pole - 26, deck - 84, 20, 12);
  line(c, pole - 26, deck - 84, pole - 16, deck - 77, 2, ice);
  line(c, pole - 16, deck - 77, pole - 6, deck - 84, 2, ice);
  circle(c, pole, deck - 96, 5, gold);
  if (night) {
    line(c, 372, 0, 372, 145, 3, ink);
    line(c, 430, 0, 430, 145, 3, ink);
    line(c, 372, 145, 430, 145, 9, ink);
    for (let x = 376; x <= 430; x += 10) line(c, x, 142, x - 4, 148, 4, gold);
    circle(c, 402, 157, 5, "#ff6256");
  }
  for (let i = 0; i < 7; i++) {
    const x = 300 + i * 22,
      y = 202 + Math.cos(i) * 15;
    line(c, x - 5, y - 3, x, y, 1.8, ink);
    line(c, x, y, x + 6, y - 4, 1.8, ink);
  }
}
export function courier(c: Pen, r: Route) {
  c.clearRect(0, 0, 110, 94);
  c.save();
  c.translate(58, 80);
  const dark = "#15213b",
    glove = "#ffb658",
    milk = "#fff1d1",
    red = "#ff473a";
  const swing = Math.sin((r.foot * Math.PI) / 4) * 11;
  const lift = r.phase === "jump";
  c.lineCap = "round";
  for (const sign of [-1, 1]) {
    const dx = sign * (lift ? 14 : swing);
    line(c, 0, -18, dx, -4, 8, dark);
    line(c, dx, -4, dx + 6, -4, 6, glove);
  }
  if (r.pose >= 0) c.translate(0, [8, 4, -2][r.pose]);
  if (r.phase === "charge") c.translate(0, 6 * r.power);
  line(c, 2, -34, -35, -29 + swing / 4, 7, red);
  line(c, 1, -35, -27, -40, 5, "#f79446");
  c.fillStyle = dark;
  c.fillRect(-14, -37, 25, 21);
  c.fillStyle = glove;
  c.fillRect(-21, -33, 14, 16);
  c.fillStyle = milk;
  c.fillRect(-19, -30, 10, 6);
  circle(c, 3, -46, 16, dark);
  circle(c, 6, -44, 12, milk);
  circle(c, 12, -46, 2.6, dark);
  line(c, -13, -54, 23, -54, 6, red);
  line(c, -9, -59, 11, -59, 9, red);
  line(c, 3, -29, 15, lift ? -42 : -23, 7, dark);
  circle(c, 16, lift ? -42 : -23, 4, glove);
  if (lift) {
    line(c, 16, -42, -5, -69, 2, milk);
    line(c, -31, -69, 26, -69, 5, glove);
  }
  if (r.stamps)
    for (let i = 0; i < 9; i++)
      circle(
        c,
        38 * Math.cos(i * 0.7),
        -40 + 38 * Math.sin(i * 0.7),
        2.4,
        glove,
      );
  c.restore();
}
