import * as T from "three";
import { random } from "../../../runtime/walk";
import { Batch, tex, wall, solid, tau, type P } from "./mesh";
const iron = "#293b3e",
  rubber = "#191d1f",
  cream = "#ffedcd";
export function details(group: T.Group) {
  const b = new Batch(),
    rnd = random(31, 336);
  const box = b.box.bind(b),
    rod = b.rod.bind(b);
  // A glazed shopfront with timber shelves, labels and loaves behind the mullions.
  const sheet = document.createElement("canvas");
  sheet.width = 512;
  sheet.height = 640;
  const ctx = sheet.getContext("2d")!;
  ctx.fillStyle = "#27221d";
  ctx.fillRect(0, 0, 512, 640);
  const bg = ctx.createLinearGradient(0, 0, 0, 640);
  bg.addColorStop(0, "#3b2718");
  bg.addColorStop(0.6, "#a65324");
  bg.addColorStop(1, "#241a14");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 640);
  for (let j = 0; j < 5; j++) {
    const y = 175 + j * 105;
    ctx.fillStyle = "#201915";
    ctx.fillRect(0, y - 5, 512, 16);
    ctx.fillStyle = "#90583b";
    ctx.fillRect(0, y - 4, 512, 3);
    for (let i = 0; i < 16; i++) {
      const x = i * 32 + 3,
        h = 42 + 26 * rnd();
      ctx.fillStyle = ["#bb5921", "#6a3219", "#3d482c", "#e1ad68"][
        Math.floor(rnd() * 4)
      ];
      ctx.fillRect(x, y - h, 24, h - 6);
      ctx.fillRect(x + 6, y - h - 10, 12, 12);
      ctx.fillStyle = "#d7b075";
      ctx.fillRect(x, y - h * 0.65, 24, 19);
      ctx.fillStyle = "#ffebaf69";
      ctx.fillRect(x + 2, y - h + 1, 3, h - 10);
      ctx.fillStyle = "#4b251c";
      ctx.fillRect(x + 6, y - h * 0.65 + 5, 11, 5);
    }
  }
  for (let j = 0; j < 3; j++) {
    const x = 80 + j * 168,
      y = 56 + 31 * rnd();
    ctx.strokeStyle = "#34271a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, y);
    ctx.stroke();
    const c = ctx.createRadialGradient(x, y, 2, x, y, 74);
    c.addColorStop(0, "#fff9bd");
    c.addColorStop(0.21, "#ffbe5e99");
    c.addColorStop(1, "#ffdb8000");
    ctx.fillStyle = c;
    ctx.fillRect(x - 74, y - 74, 148, 148);
  }
  tex.shelves = new T.CanvasTexture(sheet);
  tex.shelves.colorSpace = T.SRGBColorSpace;
  function van(x: number, z: number, tint: string) {
    box(x, 0.31, z, 1.73, 0.18, 3.95, rubber);
    box(x, 0.71, z, 1.78, 0.69, 3.91, tint, "plaster", 2);
    box(x, 1.52, z - 0.71, 1.83, 1.58, 2.76, cream, "plaster", 2);
    box(x, 1.424, z + 1.05, 1.71, 0.76, 1.16, "#3f5c61", "glass");
    box(x, 1.82, z + 1.05, 1.81, 0.096, 1.32, tint);
    box(x, 0.4, z + 2.02, 1.86, 0.14, 0.15, iron);
    box(x, 0.78, z + 1.98, 0.85, 0.32, 0.068, iron);
    for (let i = 0; i < 5; i++)
      box(x, 0.66 + i * 0.057, z + 2.017, 0.81, 0.021, 0.018, cream);
    for (const s of [-1, 1]) {
      box(x + s * 0.632, 0.813, z + 1.99, 0.313, 0.208, 0.054, cream, "lamp");
      for (const t of [-1, 1]) {
        box(
          x + s * 0.823,
          1.41,
          z + 1.05 + t * 0.58,
          0.071,
          0.754,
          0.085,
          tint,
        );
        rod(
          [x + s * 0.61, 0.361, z + t * 1.32],
          [x + s * 0.94, 0.361, z + t * 1.32],
          0.36,
          rubber,
        );
        rod(
          [x + s * 0.939, 0.361, z + t * 1.32],
          [x + s * 0.96, 0.361, z + t * 1.32],
          0.195,
          cream,
        );
        rod(
          [x + s * 0.958, 0.361, z + t * 1.32],
          [x + s * 0.986, 0.361, z + t * 1.32],
          0.088,
          iron,
        );
      }
      box(x + s * 0.907, 0.969, z + 1, 0.034, 0.055, 0.27, iron);
      box(x + s * 0.921, 1.611, z - 0.667, 0.021, 0.148, 2.77, tint);
      box(x + s * 0.921, 1.764, z - 0.667, 0.021, 0.057, 2.77, tint);
      box(x + s * 1.017, 1.45, z + 1.46, 0.131, 0.216, 0.099, iron);
    }
    wall(x, z, 1.88, 4.12);
  }
  van(-19.37, 8.47, "#327375");
  van(-1.34, -18.48, "#b33e1b");
  van(28, 16, "#214f47");
  van(-36, 5.8, "#c78643");
  function cone(x: number, z: number) {
    box(x, 0.028, z, 0.305, 0.056, 0.305, iron);
    rod([x, 0.055, z], [x, 0.521, z], 0.129, "#e66320", "", 0.256);
    rod([x, 0.27, z], [x, 0.36, z], 0.088, cream, "", 0.8);
    solid.push({ x, z, r: 0.135 });
  }
  for (const k of [0, 1, 2, 3]) {
    cone(-18, 7 + k);
    cone(1.6, -14.8 - k * 1.6);
  }
  function bin(x: number, z: number, shade: string) {
    box(x, 0.508, z, 0.67, 0.92, 0.76, shade, "plaster", 0.64);
    box(x, 1, z, 0.756, 0.064, 0.849, iron);
    box(x, 0.685, z + 0.387, 0.36, 0.161, 0.025, cream);
    for (const s of [-1, 1])
      rod(
        [x + 0.24 * s, 0.1, z - 0.254],
        [x + 0.36 * s, 0.1, z - 0.254],
        0.122,
        rubber,
      );
    wall(x, z, 0.67, 0.76);
  }
  for (const s of [0, 1, 2])
    bin(-24.37, 7.6 + s * 0.92, [iron, "#376453", "#aa502e"][s]);
  bin(-1.87, 19, iron);
  function bench(x: number, z: number) {
    for (let i = 0; i < 6; i++) {
      box(
        x - 0.206 + i * 0.077,
        0.447,
        z,
        0.067,
        0.055,
        1.82,
        cream,
        "wood",
        0.87,
      );
      box(
        x + 0.24 + i * 0.014,
        0.535 + i * 0.082,
        z,
        0.047,
        0.075,
        1.82,
        cream,
        "wood",
        0.92,
      );
    }
    for (const dz of [-0.67, 0.67]) {
      box(x, 0.382, z + dz, 0.56, 0.081, 0.084, iron);
      for (const j of [-1, 1])
        box(x + j * 0.166, 0.177, z + dz, 0.076, 0.396, 0.076, iron);
      box(x + 0.285, 0.702, z + dz, 0.046, 0.67, 0.058, iron);
    }
  }
  bench(2.23, -6.42);
  bench(2.22, 8.31);
  bench(2.09, 18.71);
  function tree(x: number, z: number) {
    const shade = "#9a8a77";
    box(x, 0.123, z, 0.87, 0.246, 0.87, shade, "concrete", 0.79);
    rod([x, 0, z], [x + 0.081, 3.72, z], 0.147, cream, "bark", 0.58);
    const leaf = new T.PlaneGeometry(1, 1),
      u = leaf.attributes.uv;
    for (let i = 0; i < 4; i++)
      u.setXY(i, 0.156 + u.getX(i) * 0.829, 0.514 + u.getY(i) * 0.48);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        r = 0.56 + rnd() * 0.71;
      const tip: P = [
        x + r * Math.sin(a),
        3.02 + rnd() * 1.62,
        z + r * Math.cos(a),
      ];
      rod([x + 0.05, 2.27 + rnd() * 0.79, z], tip, 0.057, cream, "bark", 0.25);
      for (let k = 0; k < 14; k++) {
        const theta = k * 2.4 + Math.PI * 0.5,
          L = 0.83 + rnd() * 0.72;
        b.add(
          leaf,
          "leaf",
          "#efe69b",
          [
            tip[0] + Math.sin(theta) * 0.53,
            tip[1] + rnd() * 0.86 - 0.4,
            tip[2] + Math.cos(theta) * 0.53,
          ],
          [L, L * 0.62, 1],
          [rnd() * 1.7, theta, 1 - rnd() * 2],
        );
      }
    }
    solid.push({ x, z, r: 0.395 });
  }
  for (const x of [2.19, -22.81]) {
    for (const z of [-21, -7.9, 0.48, 12.6, 20.1]) tree(x, z);
    b.flush(group);
  }
  // Scattered individual dry leaves, pebbles and curb drains at ground level.
  for (let i = 0; i < 470; i++) {
    const z = rnd() * 32 - 16,
      x = (i % 2 ? 1 : -1) * (2.6 - rnd() ** 2 * 2.5);
    const l = 0.039 + rnd() * 0.088;
    b.add(
      new T.OctahedronGeometry(1),
      "",
      ["#965027", "#bd7630", "#bd973b", "#58441e", "#826c54"][i % 5],
      [x, 0.006, z],
      [l * 0.56, l * 0.093, l * 0.21],
      [rnd() * 0.43, rnd() * 6, 0.033],
    );
  }
  for (let i = -4; i <= 4; i++) {
    for (const x of [1.29, -1.67])
      box(x, 0.002, i * 6, 0.16, 0.005, 6, "#cbb296", "concrete", 0.41);
    box(1.3, 0.009, i * 6, 0.27, 0.014, 0.49, iron);
    for (let j = 0; j < 9; j++)
      box(1.3, 0.018, i * 6 - 0.22 + j * 0.055, 0.25, 0.018, 0.021, "#7b7061");
  }
  b.flush(group);
}
