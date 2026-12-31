type Ctx = CanvasRenderingContext2D;
export const pigments = ["#ce1539", "#354bc4", "#e49c25", "#508c31"];
export const skies = ["#f7bd92", "#f7dc92", "#a9d3ee", "#f6c6cf"];
const tau = Math.PI * 2;
function ellipse(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string | CanvasGradient,
) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function gradient(g: CanvasGradient, stops: string[]) {
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
// Paint at double resolution once per drink. No remote texture, brand or video.
export function brew(index: number) {
  let seed = 604223;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 880;
  const c = canvas.getContext("2d")!;
  c.scale(2, 2);
  const [deep, mid, light] = [
    ["#4c0612", "#b40022", "#fa2a40"],
    ["#0a1148", "#2536a9", "#8487ff"],
    ["#9d3b08", "#d17815", "#f8c24a"],
    ["#123415", "#39751b", "#add838"],
  ][index];
  const silhouette = new Path2D(
    "M20 26 Q120 20 220 26 L205 409 Q204 426 120 427 Q36 426 35 409Z",
  );
  const shade = (...s: string[]) =>
    gradient(c.createLinearGradient(19, 0, 220, 0), s);
  c.fillStyle = shade(
    "#6c493799",
    "#ffffff70",
    "#ffffff15",
    "#f2ceb111",
    "#fffbef88",
    "#53372077",
  );
  c.fill(silhouette);
  c.save();
  c.clip(silhouette);
  c.fillStyle = shade(
    "#341523",
    "#eee5dd",
    "#a89988",
    "#f5d3ba",
    "#ffead4",
    "#9f8474",
    "#340519",
  );
  c.fillRect(24, 394, 200, 34);
  ellipse(c, 120, 412, 87, 8, "#44172dcc");
  ellipse(c, 120, 409, 79, 7, "#ffefdbc9");
  ellipse(c, 120, 403, 86, 6, deep);
  c.fillStyle = shade(deep, mid, mid, light, mid, mid, deep);
  c.fillRect(22, 59, 196, 339);
  c.globalAlpha = 0.8;
  const syrup = gradient(c.createLinearGradient(0, 66, 0, 402), [
    light,
    mid,
    deep,
    mid,
    deep,
  ]);
  c.fillStyle = syrup;
  c.fillRect(23, 65, 194, 333);
  c.globalAlpha = 1;
  ellipse(c, 120, 62, 96, 6, mid);
  // Refracted edges and bubbles inside hand-cut ice.
  for (let i = 0; i < 13; i++) {
    c.save();
    c.translate(
      i < 4 ? 51 + i * 44 : 36 + rand() * 166,
      i < 4 ? 61 + rand() * 21 : 116 + rand() * 247,
    );
    c.rotate((rand() - 0.45) * 1.55);
    c.globalAlpha = i < 4 ? 0.93 : 0.36;
    const sz = 25 + rand() * 16;
    c.beginPath();
    c.roundRect(-sz, -sz, sz * 2, sz * 2, 13);
    c.fillStyle = gradient(c.createLinearGradient(-sz, -sz, sz * 0.7, sz), [
      "#fff8f1",
      light,
      mid,
      light,
      deep,
    ]);
    c.fill();
    c.strokeStyle = "#ffe4deac";
    c.lineWidth = 1.1;
    c.stroke();
    c.clip();
    for (let k = 0; k < 12; k++) {
      c.fillStyle = k % 3 === 0 ? "#fff8fc40" : "#45142c23";
      c.beginPath();
      c.moveTo(-sz + rand() * sz * 2, -sz);
      c.lineTo(-sz + rand() * sz * 2, rand() * sz);
      c.lineTo(rand() * sz * 2, -sz + rand() * sz * 0.5);
      c.fill();
    }
    for (let j = 0; j < 35; j++)
      ellipse(
        c,
        (rand() - 0.5) * sz * 2,
        (rand() - 0.5) * sz * 2,
        rand() * 1.7,
        0.8,
        "#fff1f375",
      );
    c.restore();
  }
  c.fillStyle = shade(
    "#20131170",
    "#fffdfc4a",
    "#fff5f70d",
    "#10081814",
    "#51112522",
    "#f0ebf611",
    "#ffffff32",
    "#200e1c80",
  );
  c.fillRect(18, 18, 207, 400);
  for (let i = 0; i < 3400; i++) {
    const x = 24 + 196 * rand(),
      y = 61 + 333 * rand(),
      r = rand() ** 4 * 1.7 + 0.14;
    ellipse(c, x, y, r, r, rand() > 0.48 ? "#fffdf745" : "#16001525");
  }
  for (let i = 0; i < 450; i++) {
    const x = 24 + 193 * rand(),
      y = 39 + 365 * rand(),
      r = rand() ** 3 * 3.4 + 0.34;
    const g = c.createRadialGradient(x - r * 0.34, y - r * 0.31, 0, x, y, r);
    g.addColorStop(0, "#ffffffc0");
    g.addColorStop(0.45, "#f7ecea10");
    g.addColorStop(0.78, "#28082844");
    g.addColorStop(1, "#ffe4df88");
    ellipse(c, x, y, r, r * 1.16, g);
  }
  for (const sign of [-1, 1]) {
    c.lineWidth = 1.4;
    for (const [k, alpha] of [
      [0, 0.8],
      [2, 0.28],
      [6, 0.58],
      [12, 0.16],
      [20, 0.15],
    ]) {
      c.strokeStyle = "rgba(255,255,255," + alpha + ")";
      c.beginPath();
      c.moveTo(120 + sign * (98 - k), 28);
      c.lineTo(120 + sign * (84 - k), 405);
      c.stroke();
    }
  }
  c.restore();
  c.lineWidth = 2;
  c.strokeStyle = "#57383499";
  c.stroke(silhouette);
  for (let r = 0; r < 3; r++) {
    c.beginPath();
    c.ellipse(120, 25 + r, 99, 3, 0, 0, tau);
    c.strokeStyle = r === 0 ? "#4f271e99" : "#fffdf5b0";
    c.lineWidth = 1.4;
    c.stroke();
  }
  return canvas;
}
