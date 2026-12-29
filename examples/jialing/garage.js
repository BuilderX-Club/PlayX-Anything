import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { V, rand, range, choose, tau } from "./track.js";
export function texture(w, h, draw) {
  let canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function environment() {
  const t = texture(1536, 512, (c, w, h) => {
    let g = c.createLinearGradient(0, 0, 0, h);
    for (let [s, col] of [
      [0, "#172b54"],
      [0.28, "#627da8"],
      [0.42, "#a6d8fd"],
      [0.48, "#ffb498"],
      [0.54, "#596178"],
      [0.56, "#251f34"],
      [1, "#0b111d"],
    ])
      g.addColorStop(s, col);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 19) {
      const y = range(88, 220),
        k = range(11, 42);
      c.fillStyle = choose(["#111c34", "#1c2336", "#142338", "#2e3f5a"]);
      c.fillRect(i, y, k, 292 - y);
      c.fillStyle = choose([
        "#62ceff",
        "#ff9941",
        "#ffca9a",
        "#ccccff",
        "#f9565d",
      ]);
      c.fillRect(i, y, 2, 260 - y);
      for (let j = y; j < 266; j += 4)
        if (rand() < 0.6) c.fillRect(i + 3, j, k - 6, 1);
    }
    for (let j = 0; j < 18; j++) {
      c.fillStyle = j % 2 ? "#d2f4ff" : "#ffc09e";
      c.fillRect(j * 89, range(45, 215), 32, 7);
    }
    c.fillStyle = "#bcf8ff";
    c.fillRect(0, 282, w, 4);
    c.fillStyle = "#f28155";
    c.fillRect(0, 296, w, 2);
  });
  t.mapping = T.EquirectangularReflectionMapping;
  return t;
}
export const halo = texture(128, 128, (c) => {
  let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [k, a] of [
    [0, 1],
    [0.1, 0.75],
    [0.28, 0.3],
    [0.58, 0.072],
    [1, 0],
  ])
    g.addColorStop(k, "rgba(255,255,255," + a + ")");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
const solid = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide });
const mat = (color, metalness = 0.5, roughness = 0.3) =>
  new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    side: T.DoubleSide,
  });
const shade = texture(128, 256, (c) => {
  c.fillStyle = "#fff";
  c.filter = "blur(9px)";
  c.fillRect(13, 20, 102, 216);
});
const alloy = mat(0x7b8898, 0.88, 0.21),
  black = mat(0x0a0c13, 0.32, 0.34),
  grille = mat(0x161820, 0.7, 0.33),
  rubber = mat(0x0d0d12, 0.03, 0.8),
  glass = mat(0x132035, 0.86, 0.085);
const red = solid(0xff093a),
  white = solid(0xd2f5ff);
function batch(group) {
  const by = new Map();
  for (let o of [...group.children])
    if (o.isMesh && !o.material.transparent) {
      o.updateMatrix();
      const shape = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      if (!shape.attributes.uv)
        shape.setAttribute(
          "uv",
          new T.Float32BufferAttribute(
            new Float32Array(shape.attributes.position.count * 2),
            2,
          ),
        );
      shape.applyMatrix4(o.matrix);
      if (!by.has(o.material)) by.set(o.material, []);
      by.get(o.material).push(shape);
      group.remove(o);
    }
  for (const [m, arr] of by) {
    group.add(new T.Mesh(mergeGeometries(arr, false), m));
    for (let geo of arr) geo.dispose();
  }
}
export function glow(root, x, y, z, w, h, color, power) {
  const el = new T.Sprite(
    new T.SpriteMaterial({
      map: halo,
      color,
      transparent: true,
      opacity: power,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  el.position.set(x, y, z);
  el.scale.set(w, h, 1);
  root.add(el);
  return el;
}
export function car(color, player = false, num = 0) {
  const group = new T.Group(),
    body = new T.Group();
  group.add(body);
  const paint = new T.MeshPhysicalMaterial({
    color,
    roughness: 0.18,
    metalness: 0.51,
    clearcoat: 1,
    clearcoatRoughness: 0.075,
    side: T.DoubleSide,
    envMapIntensity: 1.32,
  });
  const wheels = [],
    exhaust = [],
    brakes = [],
    pools = [];
  function mesh(geo, m, x = 0, y = 0, z = 0, root = body) {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    root.add(o);
    return o;
  }
  function cube(m, x, y, z, w, h, l, rot = 0, root = body) {
    const o = mesh(new T.BoxGeometry(w, h, l), m, x, y, z, root);
    o.rotation.x = rot;
    return o;
  }
  function rod(m, a, b, r) {
    const d = b.clone().sub(a);
    const o = mesh(new T.CylinderGeometry(r, r, d.length(), player ? 8 : 4), m);
    o.position.copy(a).lerp(b, 0.5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return o;
  }
  function skin(rows, m, smooth = false) {
    const a = [],
      idx = [],
      n = rows[0].length;
    for (let j = 0; j < rows.length; j++)
      for (let k = 0; k < n; k++) {
        a.push(...rows[j][k]);
        let v = j * n + k;
        if (j && k) idx.push(v - n - 1, v - n, v, v - n - 1, v, v - 1);
      }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(a, 3));
    geo.setIndex(idx);
    if (!smooth) geo = geo.toNonIndexed();
    geo.computeVertexNormals();
    return mesh(geo, m);
  }
  const stations = [
    [-2.32, 0.79, 0.65, 0.63],
    [-2.22, 1, 0.8, 0.77],
    [-1.96, 1.035, 0.86, 0.825],
    [-1.58, 1.076, 0.94, 0.88],
    [-1.21, 1.065, 0.94, 0.9],
    [-0.82, 1.01, 0.865, 0.86],
    [-0.21, 0.97, 0.83, 0.82],
    [0.58, 0.98, 0.82, 0.78],
    [1.08, 1.02, 0.865, 0.74],
    [1.53, 1.035, 0.86, 0.7],
    [1.95, 1.005, 0.751, 0.615],
    [2.23, 0.907, 0.632, 0.56],
    [2.34, 0.79, 0.58, 0.52],
  ];
  skin(
    stations.map(([z, w, h, d]) => [
      [-w, h - 0.08, z],
      [-w * 0.94, h, z],
      [-w * 0.76, h + 0.012, z],
      [-w * 0.53, d, z],
      [0, d - 0.017, z],
      [w * 0.53, d, z],
      [w * 0.76, h + 0.012, z],
      [w * 0.94, h, z],
      [w, h - 0.08, z],
    ]),
    paint,
    true,
  );
  for (let s of [-1, 1]) {
    const S = (x, y, z) => V(s * x, y, z);
    skin(
      stations.map(([z, w, h]) => {
        const d = Math.min(Math.abs(z - 1.47), Math.abs(z + 1.47)),
          cut = d < 0.52 ? 0.385 + Math.sqrt(0.52 ** 2 - d * d) * 0.85 : 0.2;
        return [
          [s * w, h - 0.08, z],
          [s * w * 1.005, Math.max(h - 0.19, cut), z],
          [s * w * 0.965, Math.min(h - 0.08, cut), z],
        ];
      }),
      paint,
    );
    cube(black, s * 0.945, 0.184, 0, 0.129, 0.104, 2.29);
    cube(paint, s * 0.999, 0.218, 0.025, 0.038, 0.055, 1.95);
    skin(
      [
        [
          [s * 0.986, 0.22, -1],
          [s * 0.992, 0.7, -1],
        ],
        [
          [s * 1.0, 0.29, -0.76],
          [s * 1.015, 0.694, -0.76],
        ],
        [
          [s * 1, 0.42, 0.38],
          [s * 1, 0.6, 0.38],
        ],
      ],
      black,
    );
    rod(black, S(0.76, 0.92, 0.5), S(1.127, 1, 0.55), 0.028);
    let mirror = mesh(
      new T.SphereGeometry(1, 10, 7),
      paint,
      s * 1.15,
      1.017,
      0.56,
    );
    mirror.scale.set(0.158, 0.079, 0.12);
    cube(glass, s * 1.15, 1.016, 0.476, 0.225, 0.09, 0.022).rotation.y =
      s * 0.25;
    for (let ax of [-1, 1]) {
      const x = s * 0.933,
        z = ax * 1.47,
        R = 0.388;
      const tire = new T.Group();
      group.add(tire);
      tire.position.set(x, R, z);
      wheels.push(tire);
      const cyl = (material, r, len, px) => {
        let o = mesh(
          new T.CylinderGeometry(r, r, len, player ? 32 : 14),
          material,
          px,
          0,
          0,
          tire,
        );
        o.rotation.z = Math.PI / 2;
      };
      cyl(rubber, R, 0.295, 0);
      cyl(alloy, 0.295, 0.302, 0);
      cyl(black, 0.27, 0.307, 0);
      cyl(alloy, 0.084, 0.317, 0);
      if (player) {
        for (let j = 0; j < 10; j++) {
          let theta = (j * tau) / 10;
          cube(
            alloy,
            s * 0.158,
            0.153 * Math.cos(theta),
            0.153 * Math.sin(theta),
            0.022,
            0.257,
            0.033,
            theta + 0.23,
            tire,
          );
        }
        const hub = mesh(
          new T.TorusGeometry(0.356, 0.034, 6, 32),
          rubber,
          s * 0.125,
          0,
          0,
          tire,
        );
        hub.rotation.y = Math.PI / 2;
        for (let j = 0; j < 12; j++) {
          let a = (j * Math.PI) / 12 + 0.035,
            b = a + Math.PI / 12;
          rod(
            grille,
            S(1.036, 0.384 + 0.45 * Math.sin(a), z + 0.462 * Math.cos(a)),
            S(1.036, 0.384 + 0.45 * Math.sin(b), z + 0.462 * Math.cos(b)),
            0.021,
          );
        }
      }
      batch(tire);
    }
  }
  cube(grille, 0, 0.307, 0, 1.86, 0.38, 4.27);
  cube(black, 0, 0.605, -0.434, 1.65, 0.308, 2.65);
  const canopy = [
    [-1.78, 0.73, 0.881],
    [-1.48, 0.775, 0.986],
    [-0.904, 0.765, 1.242],
    [-0.61, 0.708, 1.324],
    [-0.2, 0.676, 1.345],
    [0.245, 0.674, 1.285],
    [0.84, 0.763, 0.963],
    [1.078, 0.81, 0.784],
  ];
  const arch = ([z, w, y]) => [
    [-w - 0.062, 0.808, z],
    [-w * 0.868, y - 0.054, z],
    [-w * 0.67, y - 0.012, z],
    [0, y + 0.01, z],
    [w * 0.67, y - 0.012, z],
    [w * 0.868, y - 0.054, z],
    [w + 0.062, 0.808, z],
  ];
  skin(canopy.map(arch), glass, true);
  skin(
    canopy.slice(3, 6).map((a) =>
      arch(a)
        .slice(1, -1)
        .map(([x, y, z]) => [x, y + 0.021, z]),
    ),
    paint,
    true,
  );
  for (let s of [-1, 1]) {
    skin(
      canopy.map(([z, w, y]) => [
        [s * w * 0.87, y - 0.042, z],
        [s * w * 0.76, y + 0.006, z],
      ]),
      paint,
      true,
    );
    rod(black, V(0.828 * s, 0.848, -0.44), V(0.579 * s, 1.288, -0.38), 0.045);
    for (let j = 0; j < 5; j++) {
      cube(
        black,
        s * 0.82,
        0.91 - j * 0.01,
        -1.79 + j * 0.076,
        0.19,
        0.018,
        0.042,
        0.2,
      );
      cube(
        grille,
        s * 0.61,
        0.755 - 0.017 * j,
        1.31 + j * 0.1,
        0.235,
        0.026,
        0.058,
        0.22,
      );
    }
  }
  for (let j = 0; j < 6; j++)
    cube(
      black,
      0,
      0.958 + j * 0.053,
      -1.62 + j * 0.124,
      1.17 - j * 0.026,
      0.022,
      0.047,
      -0.425,
    );
  cube(paint, 0, 0.486, -2.172, 1.937, 0.538, 0.176);
  cube(black, 0, 0.655, -2.293, 1.896, 0.211, 0.104);
  cube(grille, 0, 0.387, -2.297, 1.922, 0.217, 0.1);
  cube(black, 0, 0.205, -2.266, 1.99, 0.131, 0.25);
  cube(grille, 0, 0.302, -2.335, 1.458, 0.055, 0.09);
  cube(paint, 0, 0.272, -2.37, 1.93, 0.043, 0.045);
  cube(red, 0, 0.683, -2.35, 1.777, 0.032, 0.019);
  cube(red, 0, 0.878, -1.852, 0.42, 0.028, 0.043);
  for (let s of [-1, 1]) {
    cube(paint, s * 0.96, 0.5, -2.213, 0.074, 0.48, 0.174);
    rod(red, V(s * 0.37, 0.693, -2.364), V(s * 0.87, 0.735, -2.352), 0.032);
    rod(red, V(s * 0.91, 0.71, -2.367), V(s * 0.81, 0.594, -2.371), 0.029);
    rod(red, V(s * 0.81, 0.594, -2.369), V(s * 0.506, 0.632, -2.37), 0.025);
    cube(red, s * 0.978, 0.706, -2.102, 0.032, 0.045, 0.31);
    for (let j = 0; j < 4; j++)
      cube(
        red,
        s * (0.51 + j * 0.078),
        0.65,
        -2.37,
        0.026,
        0.081,
        0.018,
      ).rotation.z = -s * 0.52;
    for (let i = 0; i < 2; i++) {
      let x = s * (0.59 + i * 0.197),
        y = 0.378;
      mesh(new T.TorusGeometry(0.085, 0.015, 6, 16), alloy, x, y, -2.373);
      mesh(
        new T.CylinderGeometry(0.078, 0.078, 0.045, 14),
        black,
        x,
        y,
        -2.36,
      ).rotation.x = Math.PI / 2;
    }
    for (let j = 0; j < 3; j++)
      cube(
        black,
        s * (0.13 + j * 0.17),
        0.154,
        -2.329,
        0.038,
        0.172,
        0.22,
        -0.23,
      );
    if (player)
      brakes.push(
        glow(body, s * 0.716, 0.685, -2.424, 1.04, 0.44, 0xff183a, 0.48),
      );
    glow(body, s * 0.7, 0.687, -2.452, 1.74, 0.114, 0xff2244, 0.9);
    if (player) {
      for (let angle of [0, 1.571]) {
        const geo = new T.PlaneGeometry(0.39, 1.34);
        geo.rotateX(Math.PI / 2);
        geo.rotateZ(angle);
        const jet = mesh(
          geo,
          new T.ShaderMaterial({
            side: T.DoubleSide,
            transparent: true,
            depthWrite: false,
            blending: T.AdditiveBlending,
            uniforms: { t: { value: 0 } },
            vertexShader:
              "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
            fragmentShader:
              "varying vec2 v;uniform float t;void main(){float d=abs(v.x-.5+sin(v.y*16.+t)*.056);float a=1.-smoothstep(.0,.03+.44*v.y,d);gl_FragColor=vec4(mix(vec3(.05,.45,1.),vec3(1.,.78,.35),a*v.y)*2.,a*v.y);}",
          }),
          s * 0.68,
          0.377,
          -3.025,
        );
        jet.visible = false;
        exhaust.push(jet);
      }
    }
    cube(black, s * 0.508, 0.964, -1.94, 0.058, 0.282, 0.11, 0.26);
    cube(black, s * 0.97, 1.132, -1.985, 0.034, 0.158, 0.408, 0.15);
    cube(paint, s * 0.982, 1.15, -2.0, 0.017, 0.045, 0.379, 0.14);
    cube(black, s * 0.692, 0.556, 2.307, 0.405, 0.109, 0.04).rotation.z =
      s * 0.18;
    cube(white, s * 0.692, 0.582, 2.337, 0.4, 0.03, 0.042).rotation.z =
      s * 0.18;
    for (let j = 0; j < 4; j++)
      cube(
        white,
        s * (0.592 + 0.061 * j),
        0.526 + j * 0.011,
        2.338,
        0.026,
        0.049,
        0.012,
      ).rotation.z = s * 0.38;
    cube(black, s * 0.758, 0.355, 2.335, 0.27, 0.166, 0.044).rotation.z =
      -s * 0.23;
    for (let j = 0; j < 3; j++)
      cube(alloy, s * 0.763, 0.302 + j * 0.041, 2.357, 0.196, 0.009, 0.02);
    rod(paint, V(s * 0.374, 0.588, 2.321), V(s * 0.523, 0.768, 1.113), 0.019);
    cube(paint, s * 0.528, 0.344, 2.36, 0.072, 0.23, 0.071).rotation.z =
      -s * 0.23;
  }
  for (let s of [-1, 1]) {
    rod(paint, V(0.827 * s, 0.844, -1.835), V(0.75 * s, 0.964, -1.51), 0.084);
    rod(paint, V(0.744 * s, 0.958, -1.54), V(0.578 * s, 1.291, -0.65), 0.076);
    rod(black, V(0.913 * s, 0.83, -1.677), V(0.835 * s, 0.823, 0.892), 0.031);
    cube(black, 0.856 * s, 0.502, -2.29, 0.08, 0.337, 0.155).rotation.z =
      -s * 0.24;
    cube(black, 0.916 * s, 0.513, -2.303, 0.076, 0.34, 0.16).rotation.z =
      -s * 0.24;
    cube(grille, 0.385 * s, 0.423, -2.372, 0.05, 0.206, 0.05).rotation.z =
      -s * 0.26;
    for (let j = 0; j < 5; j++)
      cube(alloy, 0.97 * s, 0.247 + j * 0.047, -2.194, 0.025, 0.013, 0.268);
    cube(black, 0.85 * s, 0.211, -2.407, 0.291, 0.018, 0.09);
  }
  for (let j = -10; j <= 10; j++) {
    const u = j * 0.019;
    cube(grille, u, 0.367, -2.365, 0.011, 0.115, 0.011).rotation.z = 0.39;
  }
  for (let i = -1; i < 2; i++)
    cube(alloy, i * 0.028, 0.588, -2.36, 0.014, 0.035, 0.014).rotation.z =
      -0.45;
  cube(black, 0, 1.106, -2.008, 1.985, 0.044, 0.285, 0.129);
  cube(paint, 0, 1.128, -2.136, 1.98, 0.027, 0.038);
  cube(paint, 0, 0.307, 2.206, 1.825, 0.464, 0.23);
  cube(black, 0, 0.2, 2.295, 1.94, 0.127, 0.19);
  cube(black, 0, 0.364, 2.34, 1.04, 0.202, 0.058);
  for (let j = -9; j <= 9; j++)
    cube(grille, j * 0.049, 0.369, 2.371, 0.011, 0.175, 0.015).rotation.z =
      0.235;
  cube(paint, 0, 0.211, 2.396, 1.92, 0.039, 0.037);
  cube(black, 0, 0.176, 2.371, 1.957, 0.035, 0.19);
  cube(alloy, 0, 0.514, 2.338, 0.074, 0.035, 0.02);
  for (let i = 0; i < 4; i++)
    cube(
      black,
      0,
      0.674 + 0.014 * i,
      1.64 - 0.075 * i,
      0.59,
      0.023,
      0.045,
      0.18,
    );
  const plate = texture(256, 64, (c, w, h) => {
    c.fillStyle = "#10141e";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#96d7e4";
    c.lineWidth = 4;
    c.strokeRect(4, 4, w - 8, h - 8);
    c.font = "900 39px system-ui";
    c.textAlign = "center";
    c.fillStyle = "#eaffff";
    c.fillText(player ? "渝 · PLAYX" : "CHQ   0" + num, 128, 47);
  });
  mesh(
    new T.PlaneGeometry(0.568, 0.152),
    new T.MeshBasicMaterial({ map: plate }),
    0,
    0.432,
    -2.37,
  ).rotation.y = Math.PI;
  batch(body);
  mesh(
    new T.PlaneGeometry(3.28, 6.05),
    new T.MeshBasicMaterial({
      color: 0x050413,
      map: shade,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    }),
    0,
    0.039,
    0,
    group,
  ).rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) {
    let po = mesh(
      new T.PlaneGeometry(1.39, 4.26),
      new T.MeshBasicMaterial({
        map: halo,
        color: 0xff0a2a,
        transparent: true,
        opacity: 0.67,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
      s * 0.76,
      0.044,
      -3.26,
      group,
    );
    po.rotation.x = -Math.PI / 2;
    pools.push(po);
  }
  return { group, body, wheels, exhaust, brakes, pools, paint };
}
