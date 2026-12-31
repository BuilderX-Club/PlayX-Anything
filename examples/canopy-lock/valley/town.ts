import { details } from "./street";
import * as T from "three";
import { random } from "../../../runtime/walk";
import { Batch, type P, V, tex, tau, wall, solid } from "./mesh";
const dark = "#233938",
  cream = "#ffeed1",
  red = "#bf4622",
  metal = "#455652",
  wood = "#eed3ae";
const round = new T.SphereGeometry(1, 10, 7);
const shops = [
  "MORNING MARKET",
  "茶 事   ·   TEA",
  "PORT 12",
  "小 巷   BAKERY",
  "杏 霞   /   FRUIT",
  "THE CORNER",
  "花 市  ·  FLORA",
  "PIER  N° 5",
  "工 具 · TOOLS",
  "SLOW GOODS",
  "河 岸   POST",
  "EAST BANK",
];
function labels() {
  const sheet = document.createElement("canvas");
  sheet.width = 1024;
  sheet.height = 1536;
  const c = sheet.getContext("2d")!;
  shops.forEach((s, i) => {
    c.fillStyle = ["#315350", "#a23a21", "#283532", "#a86438"][i % 4];
    c.fillRect(0, i * 128, 1024, 128);
    c.font = "800 67px system-ui";
    c.textAlign = "center";
    c.fillStyle = "#ffe6bf";
    c.fillText(s, 512, 128 * i + 87);
    c.strokeStyle = "#fbe8ba";
    c.lineWidth = 2;
    c.strokeRect(9, 128 * i + 8, 1006, 112);
  });
  tex.sign = new T.CanvasTexture(sheet);
  tex.sign.colorSpace = T.SRGBColorSpace;
  tex.sign.anisotropy = 4;
}
export function town(scene: T.Scene) {
  const group = new T.Group();
  scene.add(group);
  group.position.y = 1.168;
  details(group);
  const b = new Batch(),
    rng = random(421, 873);
  const box = b.box.bind(b),
    rod = b.rod.bind(b);
  const pot = (x: number, z: number, h: number) => {
    rod([x, 0, z], [x, h, z], h * 0.31, "#bc5831", "", 1.38);
    rod([x, h * 0.89, z], [x, h, z], h * 0.46, "#d4794b", "");
    rod([x, h, z], [x, h + 0.005, z], h * 0.37, "#241c0b", "");
    for (let k = 0; k < 13; k++) {
      const a = k * 2.4,
        l = h * (1.15 + 0.7 * rng());
      const g = new T.PlaneGeometry(0.33 * l, l, 1, 6);
      const u = g.attributes.uv,
        p = g.attributes.position;
      for (let j = 0; j < u.count; j++) {
        const q = u.getY(j);
        p.setY(j, Math.sin(q * 1.75) * l * 0.73);
        p.setZ(j, q * q * l * 0.68);
        u.setXY(j, 0.07 + u.getX(j) * 0.17, 0.05 + q * 0.86);
      }
      g.computeVertexNormals();
      b.add(
        g,
        "fern",
        cream,
        [x, h - 0.05, z],
        [1, 1, 1],
        [rng() * 0.37, a, 0],
      );
    }
    solid.push({ x, z, r: h * 0.41 });
  };
  const crate = (x: number, y: number, z: number, fruit: boolean) => {
    for (const dx of [-0.27, 0.27])
      for (const dz of [-0.19, 0.19])
        box(x + dx, y + 0.15, z + dz, 0.044, 0.3, 0.04, wood, "wood", 0.54);
    for (let j = 0; j < 3; j++) {
      for (const d of [-1, 1]) {
        box(
          x + 0.294 * d,
          y + 0.05 + j * 0.101,
          z,
          0.019,
          0.085,
          0.45,
          wood,
          "wood",
          0.54,
        );
        box(
          x,
          y + 0.05 + j * 0.101,
          z + d * 0.215,
          0.6,
          0.085,
          0.019,
          cream,
          "wood",
          0.54,
        );
      }
    }
    box(x, y + 0.13, z, 0.55, 0.04, 0.4, "#653d27");
    if (fruit)
      for (let j = 0; j < 38; j++) {
        const p = rng() * 0.021 + 0.048;
        b.add(
          round,
          "",
          j % 3 ? "#e88218" : "#d44b12",
          [
            x + (rng() - 0.5) * 0.49,
            y + 0.2 + 0.16 * rng(),
            z + (rng() - 0.5) * 0.32,
          ],
          [p, p * 0.96, p],
        );
      }
    wall(x, z, 0.6, 0.44);
  };
  function bike(x: number, z: number) {
    const rim = (r: number, t: number, y: number, off: number, c: string) =>
      b.add(
        new T.TorusGeometry(r, t, 6, 42),
        "iron",
        c,
        [x, y, z + off],
        [1, 1, 1],
        [0, Math.PI / 2, 0],
      );
    for (const side of [-0.56, 0.56]) {
      rim(0.336, 0.026, 0.36, side, "#202020");
      rim(0.305, 0.012, 0.36, side, "#c3b8a8");
      for (let i = 0; i < 22; i++) {
        const a = (tau * i) / 22;
        rod(
          [x, 0.36, z + side],
          [x, 0.36 + Math.sin(a) * 0.302, z + side + Math.cos(a) * 0.302],
          0.0022,
          "#adb3a1",
        );
      }
    }
    const q = (w: number, y: number): P => [x, y, z + w];
    const seat = q(-0.22, 0.91),
      hub = q(-0.08, 0.32),
      bar = q(0.36, 0.88),
      rear = q(-0.56, 0.36);
    for (const [a, d] of [
      [hub, seat],
      [seat, rear],
      [rear, hub],
      [hub, bar],
      [seat, bar],
      [bar, q(0.56, 0.36)],
      [bar, q(0.31, 1.09)],
    ])
      rod(a, d, 0.022, "#d78138");
    rod([x - 0.26, 1.09, z + 0.31], [x + 0.26, 1.09, z + 0.31], 0.018, dark);
    b.add(round, "", "#42261a", [x, 0.941, z - 0.22], [0.083, 0.034, 0.159]);
    rim(0.115, 0.013, 0.32, -0.08, metal);
    for (const h of [0, 0.1])
      rod(q(-0.56, 0.33 + h), q(-0.08, 0.29 + h), 0.006, dark);
    wall(x, z, 0.16, 1.68);
  }
  function cafe(x: number, z: number) {
    rod([x, 0.715, z], [x, 0.76, z], 0.44, cream, "wood");
    rod([x, 0, z], [x, 0.72, z], 0.037, dark);
    rod([x, 0, z], [x, 0.047, z], 0.25, dark);
    for (const d of [-1, 1]) {
      const a = z + d * 0.77;
      for (const k of [-1, 1])
        for (const j of [-1, 1])
          rod(
            [x + 0.206 * k, 0.01, a + 0.205 * j],
            [x + 0.16 * k, 0.44, a + 0.155 * j],
            0.014,
            dark,
          );
      for (const k of [-1, 1])
        rod(
          [x + k * 0.18, 0.42, a + d * 0.17],
          [x + k * 0.18, 0.89, a + d * 0.235],
          0.014,
          dark,
        );
      for (let j = 0; j < 4; j++)
        box(
          x,
          0.448,
          a - 0.152 + j * 0.101,
          0.4,
          0.026,
          0.092,
          wood,
          "wood",
          0.53,
        );
      for (let j = 0; j < 2; j++)
        box(
          x,
          0.739 + j * 0.108,
          a + d * 0.222,
          0.414,
          0.084,
          0.027,
          wood,
          "wood",
          0.47,
        );
    }
    rod([x, 0.76, z], [x, 0.92, z], 0.049, "#3f6751", "glass", 0.88);
    rod([x, 0.92, z], [x, 1.02, z], 0.02, "#3f6751", "glass");
  }
  function building(
    x: number,
    z: number,
    f: number,
    id: number,
    detail: boolean,
  ) {
    const h = 6.6 + 3.02 * Math.floor(rng() * 3);
    const color = [
      "#ffad78",
      "#f0af7f",
      "#ffe4b9",
      "#e58357",
      "#a4c0b7",
      "#ffcc95",
    ][id % 6];
    const trim = [dark, "#28635e", "#70422e", "#435466"][id % 4];
    const side = (a: number) => x + f * a;
    box(
      side(-4.6),
      h / 2 - 0.08,
      z,
      9.2,
      h + 0.16,
      8.12,
      color,
      id % 3 === 0 ? "worn" : "plaster",
      3.1,
    );
    wall(side(-4.6), z, 9.2, 8.12);
    box(side(-4.6), 0.22, z, 9.25, 0.49, 8.14, "#d0c2ab", "worn", 2);
    for (const y of [3.32, h - 0.13])
      box(side(-4.6), y, z, 9.55, 0.18, 8.33, cream, "plaster", 2);
    for (const k of [-1, 1])
      box(
        side(-4.6 + 2.37 * k),
        h + 0.75,
        z,
        5.2,
        0.27,
        8.52,
        "#ffc39a",
        "tile",
        2,
        [0, 0, -k * 0.334],
      );
    const chimney = side(-2.8);
    box(chimney, h + 1.29, z - 2, 0.61, 2.23, 0.81, color, "worn", 1.6);
    box(chimney, h + 2.41, z - 2, 0.75, 0.1, 0.96, cream, "concrete", 0.91);
    for (const k of [-1, 1])
      rod(
        [chimney, h + 2.44, z - 2 + 0.19 * k],
        [chimney, h + 2.74, z - 2 + 0.19 * k],
        0.136,
        metal,
      );
    if (id % 2 === 0) {
      const mast = side(-4.72);
      rod([mast, h + 1.12, z + 2], [mast, h + 3.98, z + 2], 0.028, dark);
      rod(
        [mast - 0.84, h + 3.77, z + 2],
        [mast + 0.84, h + 3.77, z + 2],
        0.024,
        metal,
      );
      for (let i = -2; i <= 2; i++)
        rod(
          [mast + i * 0.36, h + 3.77, z + 1.74],
          [mast + i * 0.36, h + 3.77, z + 2.26],
          0.018,
          metal,
        );
    }
    const label = new T.PlaneGeometry(5.4, 0.62);
    const uv = label.attributes.uv;
    for (let j = 0; j < 4; j++)
      uv.setY(j, 1 - ((id % 12) + 0.98 - 0.96 * uv.getY(j)) / 12);
    b.add(
      label,
      "sign",
      "#ffffff",
      [side(0.18), 2.86, z],
      [1, 1, 1],
      [0, (f * Math.PI) / 2, 0],
    );
    for (const d of [-2.6, 0, 2.6]) {
      for (let y = 1.28; y < h - 1; y += 3.18) {
        const w = y < 2 ? 2.31 : 1.42;
        box(side(0.043), y, z + d, 0.135, 2.36, w, trim);
        box(
          side(0.117),
          y,
          z + d,
          0.04,
          2.14,
          w - 0.19,
          y < 2 ? ["#ffe3b1", "#c68a60", "#c3aaaa"][id % 3] : "#646d71",
          y < 2 && d !== 0 && id % 4 !== 1
            ? "shelves"
            : y < 2 && d === 0
              ? "wood"
              : "glass",
        );
        if (y < 2 && d === 0) {
          box(side(0.165), 1.42, z, 0.051, 0.96, 1.61, "#425151", "glass");
          box(
            side(0.22),
            1.12,
            z + 0.82,
            0.086,
            0.29,
            0.054,
            "#c69047",
            "iron",
          );
          box(
            side(0.185),
            0.104,
            z,
            0.313,
            0.185,
            2.42,
            "#d3c8bd",
            "concrete",
            1.4,
          );
        }
        box(side(0.144), y + 0.38, z + d, 0.038, 0.065, w, trim);
        box(side(0.15), y, z + d, 0.04, 2.21, 0.052, trim);
        box(side(0.158), y - 1.1, z + d, 0.31, 0.083, w + 0.17, cream);
        if (y > 3 && detail) {
          for (const k of [-1, 1])
            box(
              side(0.092),
              y,
              z + d + k * 0.917,
              0.087,
              2.23,
              0.35,
              cream,
              "wood",
              1.65,
            );
          box(side(0.33), y - 1.08, z + d, 0.73, 0.105, 1.86, cream);
          box(side(0.652), y - 0.42, z + d, 0.05, 0.05, 1.84, dark);
          for (let i = -4; i <= 4; i++)
            box(
              side(0.652),
              y - 0.752,
              z + d + i * 0.215,
              0.029,
              0.7,
              0.029,
              dark,
            );
        }
      }
    }
    if (!detail) return;
    // Brass hanging blade sign, perpendicular to the storefront.
    rod(
      [side(0.06), 3.61, z + 2.33],
      [side(1.35), 3.61, z + 2.33],
      0.038,
      dark,
    );
    for (const off of [0.37, 1.12])
      rod(
        [side(off), 3.61, z + 2.33],
        [side(off), 3.34, z + 2.33],
        0.013,
        dark,
      );
    box(side(0.77), 3.19, z + 2.33, 1.11, 0.403, 0.091, dark);
    const strip = label.clone();
    strip.scale(0.194, 0.54, 1);
    b.add(strip, "sign", cream, [side(0.77), 3.19, z + 2.38]);
    b.add(
      strip,
      "sign",
      cream,
      [side(0.77), 3.19, z + 2.28],
      [1, 1, 1],
      [0, Math.PI, 0],
    );

    const striped = id % 2 === 0 ? red : trim;
    for (let i = 0; i < 24; i++) {
      const col = i % 2 ? striped : "#ffe6bb";
      box(
        side(0.869),
        2.3,
        z - 3.45 + 0.3 * i,
        1.77,
        0.044,
        0.301,
        col,
        "plaster",
        0.93,
        [0, 0, -f * 0.267],
      );
      box(side(1.72), 1.97, z - 3.45 + 0.3 * i, 0.046, 0.21, 0.301, col);
    }
    for (const q of [-3.65, 3.65])
      rod([side(0.16), 2.66, z + q], [side(1.71), 2.04, z + q], 0.024, dark);
    rod([side(0.13), 0, z + 3.86], [side(0.13), h, z + 3.86], 0.074, metal);
    box(side(0.28), 3.99, z + 1.26, 0.44, 0.65, 0.89, cream, "plaster", 1);
    rod(
      [side(0.5), 3.99, z + 1.26],
      [side(0.52), 3.99, z + 1.26],
      0.263,
      metal,
    );
    for (let l = -4; l <= 4; l++)
      box(side(0.528), 3.99 + 0.049 * l, z + 1.26, 0.012, 0.011, 0.51, cream);
    for (const q of [-2.8, 2.8]) {
      rod([side(1), 2.28, z + q], [side(1), 1.99, z + q], 0.012, dark);
      b.add(round, "lamp", cream, [side(1), 1.89, z + q], [0.114, 0.17, 0.114]);
    }
  }
  for (const [x, width] of [
    [-24.5, 55],
    [34.5, 19],
  ]) {
    box(x, -0.045, 0, width, 0.09, 96, "#fff9f1", "cobble", 2.83);
  }
  for (const [x, f] of [
    [-3.15, 1],
    [-17.4, -1],
    [-25, 1],
    [-39, -1],
    [30, -1],
  ]) {
    for (let j = -2; j <= 2; j++) {
      const z = 26 * j;
      if (Math.abs(z) > 45) continue;
      for (let n = -1; n <= 1; n++) {
        const k = z + n * 8.35;
        const id = (n + j * 3 + 16 + Math.round(Math.abs(x))) % 12;
        building(x, k, f, id, x === -3.15 || Math.abs(k) < 10);
        if (x === -3.15 || x === -17.4 || x === 30) {
          pot(x + f * 0.84, k - 3.17, 0.33 + rng() * 0.37);
          if (n === 1) cafe(x + f * 1.42, k - 0.28);
          else if (n === -1) bike(x + f * 0.65, k - 0.2);
          else {
            crate(x + f * 0.8, 0, k + 1, true);
            crate(x + f * 1.45, 0, k + 1, false);
          }
        }
      }
      b.flush(group);
    }
  }
  bike(-2.12, 1.95);
  pot(-1.82, 3.48, 0.47);
  crate(-1.98, 0, -0.13, false);
  crate(-1.98, 0.31, -0.13, true);
  cafe(1.83, -2.9);
  pot(2.58, 4.17, 0.55);
  pot(2.25, 4.6, 0.32);
  for (const x of [2.91, 25.09]) {
    for (let i = -23; i <= 23; i++) {
      const z = i * 2;
      if (Math.abs(z + 12) < 3 || z === 12) continue;
      rod([x, 0, z], [x, 1.01, z], 0.049, metal);
      rod([x, 0, z], [x, 0.17, z], 0.091, dark);
      b.add(round, "iron", metal, [x, 1, z], [0.087, 0.079, 0.087]);
      if (z !== -16 && z !== 10 && z < 46)
        for (const h of [0.52, 0.95])
          rod([x, h, z], [x, h, z + 2], 0.026, dark);
      if (i % 5 === 0) {
        rod([x, 0, z], [x, 4, z], 0.084, metal, "iron", 0.59);
        rod([x, 3.96, z], [x, 4.4, z], 0.16, "#ffe7b4", "lamp", 1.35);
        rod([x, 4.4, z], [x, 4.65, z], 0.333, dark, "iron", 0.08);
      }
      solid.push({ x, z, r: 0.08 });
    }
  }
  box(14, -0.155, -12, 22.2, 0.31, 4.7, "#dbb989", "wood", 1.87);
  for (const z of [-14.29, -9.71]) {
    box(14, -0.08, z, 22.3, 0.6, 0.19, metal);
    box(14, 1.12, z, 22, 0.075, 0.095, metal);
    for (let i = 3; i < 25; i++) {
      rod([i, 0.15, z], [i + 1, 1.12, z], 0.035, metal);
      rod([i, 1.12, z], [i + 1, 0.15, z], 0.035, metal);
    }
    for (const x of [5, 14, 23])
      rod([x, -3, z], [x, -0.17, z], 0.49, "#ab967d", "concrete");
  }
  for (const x of [-15, -0.34]) {
    for (let j = -2; j < 2; j++) {
      const z = j * 22 + 8;
      for (let d = 0; d < 3; d++) {
        const pts = Array.from({ length: 9 }, (_, i) =>
          V(
            x + d * 0.34,
            6.7 - 0.91 * Math.sin((i * Math.PI) / 8),
            z + (i * 22) / 8,
          ),
        );
        b.add(
          new T.TubeGeometry(new T.CatmullRomCurve3(pts), 16, 0.014, 5),
          "",
          dark,
        );
      }
      rod([x, 0, z], [x, 7.3, z], 0.095, wood, "wood");
      box(x + 0.32, 6.6, z, 1.6, 0.115, 0.14, dark);
      solid.push({ x, z, r: 0.1 });
    }
  }
  b.flush(group);
}
