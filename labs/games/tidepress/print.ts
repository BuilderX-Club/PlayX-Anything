export function plate(
  c: CanvasRenderingContext2D,
  i: number,
  blue: boolean,
  goal: boolean,
  hint: boolean,
  pulse: number,
) {
  c.save();
  c.translate((i % 3) * 240 + 120, Math.floor(i / 3) * 240 + 120);
  const paper = "#fff0cf",
    indigo = ["#135690", "#174475", "#12639b"][i % 3],
    ink = blue ? paper : indigo,
    bg = blue ? indigo : paper;
  c.fillStyle = bg;
  c.fillRect(-117, -117, 234, 234);
  c.strokeStyle = ink;
  c.fillStyle = ink;
  c.lineWidth = 3;
  c.lineCap = "round";
  const draw = (d: string, fill = false) => {
    const p = new Path2D(d);
    if (fill) c.fill(p);
    else c.stroke(p);
  };
  const disk = (x: number, y: number, r: number) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fill();
  };
  c.save();
  c.scale(1 - pulse * 0.12, 1 - pulse * 0.12);
  // Relief prints, with knocked-out strokes
  if (i === 0 || i === 8) {
    if (!i) {
      disk(0, -14, 40);
      for (let a = 0; a < 24; a++) {
        c.save();
        c.translate(0, -14);
        c.rotate((a * Math.PI) / 12);
        draw("M0 49L0 " + (a % 2 ? 60 : 74));
        c.restore();
      }
    } else {
      draw("M18 -80 A72 72 0 1 0 70 12 Q-10 26 18 -80", true);
      draw("M49 -68L53 -49L71 -44L53 -40L49 -21L45 -40L27 -44L45 -49Z", true);
    }
    c.fillStyle = bg;
    c.fillRect(-96, 24, 192, 78);
    for (let j = 0; j < 5; j++)
      draw("M-85 " + (30 + j * 13) + "q20 -10 42 0t42 0t42 0t42 0");
  } else if (i === 1) {
    draw(
      "M-90 6 Q-30 -65 44 -13 L87 -55 Q70 0 87 45 L44 21 Q-25 73 -90 6Z",
      true,
    );
    c.fillStyle = c.strokeStyle = bg;
    disk(-55, 2, 6);
    draw("M-37 -27 Q-13 0 -37 36");
    for (let j = -16; j <= 33; j += 13) draw("M" + j + " -18 q15 20 0 38");
    c.fillStyle = ink;
    disk(-75, -35, 6);
    disk(-61, -53, 4);
  } else if (i === 2 || i === 6) {
    for (let a = 0; a < 3; a++) {
      c.save();
      c.translate(a === 1 ? 18 : -14, -48 + a * 49);
      c.scale(a === 1 ? 1 : 0.64, a === 1 ? 1 : 0.64);
      draw(
        "M-81 -17 Q-15 -15 0 12 Q30 -22 81 -17 Q26 -5 0 35 Q-28 -4 -81 -17Z",
        true,
      );
      c.restore();
    }
  } else if (i === 3) {
    draw(
      "M-28 42L-17 -38H17L28 42ZM-24 -41V-49H24V-41ZM-25 -73L0 -94L25 -73Z",
      true,
    );
    draw(
      "M-16 -49V-72H16V-49 M-34 -61L-85 -71 M34 -61L85 -71 M-34 -57L-82 -42 M34 -57L82 -42",
    );
    disk(0, -60, 6);
    c.fillStyle = bg;
    draw("M-22 -8L19 -28L21 -10L-25 12Z", true);
    for (let y = 48; y < 90; y += 12)
      draw("M-80 " + y + "q20 -10 40 0t40 0t40 0t40 0");
  } else if (i === 4) {
    draw("M-85 30H85L54 59H-53ZM-6 -86L-6 19H-76ZM6 -67L75 19H6Z", true);
    c.strokeStyle = bg;
    draw("M-20 -42L-51 8H-20 M-66 38H61");
    c.strokeStyle = ink;
    draw("M-84 71q14 -9 28 0t28 0t28 0t28 0t28 0t28 0");
  } else if (i === 5) {
    draw(
      "M-92 57Q-59 30 -31 -28C8 -105 81 -74 85 -20C36 -55 5 -7 37 15Q65 35 85 45L88 67H-92Z",
      true,
    );
    c.strokeStyle = bg;
    for (let y = 0; y < 4; y++)
      draw(
        "M-87 " + (59 + y * 10) + " C-21 " + (15 + y * 22) + " -35 -65 55 -53",
      );
    disk(-61, -27, 6);
    disk(-43, -52, 4);
    disk(7, -84, 5);
  } else {
    draw(
      "M-12 -31V-51H12V-31L27 22H67L91 -2 Q89 66 0 84 Q-89 66 -91 -2L-67 22H-27L-12 -31Z",
      true,
    );
    c.lineWidth = 8;
    c.beginPath();
    c.arc(0, -66, 16, 0, 7);
    c.stroke();
    draw("M-43 -25H43");
    c.strokeStyle = bg;
    c.lineWidth = 3;
    draw("M-71 33Q0 99 71 33");
  }
  c.restore();
  let seed = 348 + i;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = ink;
  c.globalAlpha = 0.22;
  for (let j = 0; j < 2200; j++)
    c.fillRect(rand() * 233 - 117, rand() * 233 - 117, rand() * 3, 1.4);
  c.globalAlpha = 1;
  c.fillStyle = ink;
  c.font = "bold 17px Georgia";
  c.fillText(String(i + 1), 82, 100);
  if (goal) {
    c.fillStyle = "#f5512b";
    disk(-90, -90, 17);
    c.fillStyle = paper;
    disk(-90, -90, 6);
  }
  if (hint || pulse) {
    c.strokeStyle = "#fe7939";
    c.lineWidth = 8;
    c.strokeRect(-111, -111, 222, 222);
  }
  c.restore();
}
