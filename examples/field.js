// Original sample content. These authoring conveniences are not part of the runtime.
const ivory = "#ffebc3";
const ink = "#232837";
const tones = (color, rough = 0.62, metal = 0.12, glow = 0, pattern = 0) => ({
  color,
  rough,
  metal,
  glow,
  pattern,
});
const box = (mat, at, size, bevel = 0.045, rot = [0, 0, 0]) => ({
  mat,
  at,
  size,
  bevel,
  rot,
});
const drum = (mat, at, size, top = 1, rot = [0, 0, 0], sides = 12) => ({
  shape: "cylinder",
  mat,
  at,
  size,
  rot,
  top,
  sides,
});
const orb = (mat, at, size, sides = 10) => ({
  shape: "ball",
  mat,
  at,
  size,
  sides,
});
const ring = (mat, at, d, tube = 0.06, rot = [90, 0, 0]) => ({
  shape: "ring",
  mat,
  at,
  size: [d, d, d],
  rot,
  tube,
  sides: 32,
});
const ref = (name, at, scale = 1, rot = [0, 0, 0]) => ({
  ref: name,
  at,
  scale,
  rot,
});
const copies = (item, repeat, step) => ({ ...item, repeat, step });
const spread = (n, map) => Array.from({ length: n }, (_, i) => map(i));
const both = (fn) => [-1, 1].flatMap(fn);
const socket = (socket, at) => ({ socket, at });
const shard = (mat, at, h, w, n = 6) => ({
  mat,
  at,
  size: [w, h, w],
  shape: "lathe",
  profile: [
    [-0.5, 0],
    [-0.24, 0.5],
    [0.1, 0.47],
    [0.5, 0],
  ],
  sides: n,
});
function directions() {
  const kit = (
    id,
    name,
    description,
    sky,
    air,
    sun,
    ambient,
    lightColor,
    accent,
    floor,
    wall,
    roof,
    leaf,
    edge,
    metal,
    stone,
    extra,
  ) => ({
    id,
    name,
    description,
    sky,
    air,
    sun,
    ambient,
    lightColor,
    accent,
    alarm: "#ff4c4a",
    materials: {
      floor: tones(floor, 0.82, 0.04, 0, 1),
      wall: tones(wall, 0.65, 0.06, 0, 1),
      roof: tones(roof, 0.47, 0.4, 0, 2),
      plant: leaf,
      glass: tones(edge, 0.22, 0.52, 0.12),
      stone: tones(stone, 0.96, 0.04, 0, 1),
      dark: tones(metal, 0.35, 0.68, 0, 2),
      trim: tones(edge, 0.32, 0.56, 0, 2),
      shell: tones(ivory, 0.36, 0.16, 0, 2),
      rubber: tones("#1a222a", 0.82, 0.09, 0, 4),
      lamp: tones(accent, 0.32, 0.38, 1.14),
      alert: tones("#ff3e21", 0.28, 0.2, 1),
      ice: tones("#77eff9", 0.3, 0.1, 0.84),
      linen: tones("#fff1ca", 0.58, 0, 0.2),
      signal: tones("#e75024", 0.5, 0.3, 0, 2),
      water: tones("#247676", 0.19, 0.32, 0, 3),
    },
    ...extra,
  });
  return [
    kit(
      "sol",
      "日轮观测站",
      "风蚀的石拱与铜制仪器。亮色浮标标出回程，巡游机展开双翼。",
      "#528aa9",
      "#fff0ca",
      [-0.75, 0.47, -0.67],
      "#777d8a",
      "#ffdfab",
      "#ffbe5c",
      "#bda584",
      "#eed5aa",
      "#206775",
      "#427061",
      "#e09249",
      "#2a3841",
      "#997256",
      { mist: 0.023, weather: "pollen", type: "book", steps: 4 },
    ),
    kit(
      "violet",
      "雨夜机库",
      "弧顶变成悬空结构，冷光巡游机和雨面反光突出移动方向。",
      "#172555",
      "#a48ab7",
      [0.52, 0.71, -0.45],
      "#64619e",
      "#e49ae5",
      "#57fff5",
      "#363f5e",
      "#455778",
      "#975ea2",
      "#346a7c",
      "#45bbc3",
      "#29233e",
      "#3c4057",
      {
        mist: 0.03,
        wet: 0.98,
        weather: "rain",
        variants: {
          spire: "relay",
          crown: "canopy",
          skiff: "sphere",
          pulse: "prism",
          flora: "crystals",
          spirelet: "mast",
          stand: "terminal",
        },
      },
    ),
    kit(
      "reed",
      "萤火山院",
      "木构挑檐和成片山林。灯笼替代引导灯柱，使用木铜手持设备。",
      "#888fc1",
      "#ffbe8d",
      [0.37, 0.58, -0.84],
      "#857373",
      "#ffb485",
      "#ffd081",
      "#80695e",
      "#b8744e",
      "#4b4653",
      "#455a44",
      "#cc5845",
      "#37282c",
      "#63535a",
      {
        mist: 0.036,
        wet: 0.48,
        weather: "pollen",
        type: "book",
        variants: {
          spire: "timber",
          crown: "eaves",
          flora: "pine",
          spirelet: "pillar",
          stand: "bell",
          skiff: "moth",
          pulse: "flute",
        },
      },
    ),
  ];
}
function forms() {
  const models = {};
  models.grip = [
    box("rubber", [0, -0.132, 0.015], [0.091, 0.21, 0.108], 0.13, [-14, 0, 0]),
    copies(
      box("dark", [0, -0.219, 0.045], [0.097, 0.012, 0.112], 0.08, [-14, 0, 0]),
      7,
      [0, 0.023, -0.005],
    ),
    box("trim", [0, -0.243, 0.049], [0.105, 0.024, 0.13], 0.1, [-14, 0, 0]),
  ];
  models.coil = [
    drum("dark", [0, 0, 0], [0.158, 0.41, 0.158], 1, [90, 0, 0], 16),
    copies(ring("lamp", [0, 0, -0.16], 0.18, 0.058), 5, [0, 0, 0.067]),
    copies(ring("roof", [0, 0, -0.144], 0.19, 0.069), 5, [0, 0, 0.067]),
    ...both((x) => [
      box("trim", [0.082 * x, 0.032, 0], [0.017, 0.031, 0.39], 0.12),
    ]),
  ];
  models.pulse = [
    ref("grip", [0, -0.008, 0.08]),
    ref("coil", [0, 0.01, -0.318]),
    box("dark", [0, 0.019, 0.042], [0.23, 0.222, 0.426], 0.12),
    box("shell", [0, 0.045, 0.026], [0.242, 0.164, 0.388], 0.14),
    box("rubber", [0, 0.018, 0.21], [0.218, 0.203, 0.125], 0.14),
    box("trim", [0, 0.022, 0.277], [0.192, 0.179, 0.021], 0.14),
    box("dark", [0, 0.024, 0.291], [0.154, 0.113, 0.023], 0.09),
    copies(
      box("lamp", [-0.051, 0.023, 0.304], [0.012, 0.065, 0.006], 0),
      6,
      [0.02, 0, 0],
    ),
    box("dark", [0, 0.141, 0.029], [0.143, 0.054, 0.27], 0.1),
    ring("dark", [0, 0.202, 0.052], 0.134, 0.076),
    ring("lamp", [0, 0.202, 0.053], 0.1, 0.022),
    box("signal", [0, 0.12, -0.12], [0.201, 0.034, 0.075], 0.08),
    drum("trim", [0, 0.01, -0.537], [0.203, 0.09, 0.203], 1, [90, 0, 0], 12),
    drum("rubber", [0, 0.01, -0.59], [0.149, 0.041, 0.149], 1, [90, 0, 0], 12),
    ...both((x) => [
      box("roof", [x * 0.122, 0.02, 0.006], [0.027, 0.098, 0.255], 0.08),
      copies(
        box(
          "dark",
          [x * 0.14, 0.03, -0.096],
          [0.009, 0.067, 0.012],
          0,
          [-22, 0, 0],
        ),
        6,
        [0, 0, 0.034],
      ),
      box("trim", [x * 0.124, -0.033, 0.076], [0.018, 0.021, 0.245], 0.04),
      ...[-0.108, 0.117].map((z) =>
        drum(
          "rubber",
          [x * 0.123, 0.085, z],
          [0.022, 0.016, 0.022],
          1,
          [0, 0, 90],
          7,
        ),
      ),
    ]),
    socket("tip", [0, 0.01, -0.61]),
  ];
  models.prism = [
    ref("grip", [0, 0, 0.095]),
    box("dark", [0, 0, 0], [0.19, 0.21, 0.512], 0.16),
    box("roof", [0, 0.044, 0.056], [0.22, 0.186, 0.408], 0.18),
    box("glass", [0, 0.074, 0.221], [0.162, 0.094, 0.167], 0.14),
    box("rubber", [0, 0.05, 0.301], [0.181, 0.116, 0.04], 0.09),
    box("lamp", [0, 0.057, 0.324], [0.115, 0.019, 0.01], 0),
    box("lamp", [0, 0.06, -0.32], [0.07, 0.06, 0.42], 0.1),
    ...both((x) => [
      box("dark", [0.089 * x, 0.05, -0.305], [0.095, 0.15, 0.65], 0.18),
      box("glass", [0.094 * x, 0.118, -0.313], [0.068, 0.045, 0.51], 0.16),
      box("lamp", [0.094 * x, 0.14, -0.341], [0.014, 0.018, 0.49], 0.09),
      box("trim", [0.069 * x, 0.163, 0.102], [0.02, 0.095, 0.059], 0.04, [
        0,
        0,
        -x * 15,
      ]),
    ]),
    socket("tip", [0, 0.07, -0.615]),
  ];
  models.flute = [
    ref("grip", [0, 0, 0.081]),
    drum("dark", [0, 0, -0.118], [0.17, 0.782, 0.17], 0.92, [90, 0, 0]),
    copies(ring("trim", [0, 0, -0.468], 0.209, 0.102), 8, [0, 0, 0.099]),
    drum("trim", [0, 0.013, 0.232], [0.242, 0.126, 0.242], 0.85, [90, 0, 0]),
    box("roof", [0, 0.129, -0.051], [0.186, 0.079, 0.535], 0.12),
    ring("trim", [0, 0.19, 0.088], 0.135, 0.11),
    ring("lamp", [0, 0.008, 0.301], 0.151, 0.044),
    shard("lamp", [0, 0.002, 0.317], 0.119, 0.028),
    socket("tip", [0, 0, -0.52]),
  ];
  models.lens = [
    box("rubber", [0, 0, 0], [0.43, 0.245, 0.176], 0.064),
    box("trim", [0, 0.065, 0], [0.447, 0.145, 0.184], 0.074),
    box("dark", [0, 0.114, 0], [0.155, 0.112, 0.187], 0.06),
    box("rubber", [0, 0, 0.095], [0.288, 0.178, 0.025], 0.06),
    box("glass", [0, 0.001, 0.11], [0.253, 0.14, 0.008], 0.01),
    drum("dark", [0, 0, -0.162], [0.237, 0.25, 0.237], 1, [90, 0, 0], 20),
    copies(ring("shell", [0, 0, -0.267], 0.265, 0.03), 3, [0, 0, 0.048]),
    drum("glass", [0, 0, -0.295], [0.2, 0.023, 0.2], 1, [90, 0, 0], 16),
    drum("signal", [0.155, 0.14, 0], [0.072, 0.045, 0.072]),
    copies(
      drum("lamp", [0.167, 0.047, 0.1], [0.032, 0.013, 0.032], 1, [90, 0, 0]),
      2,
      [0, -0.052, 0],
    ),
  ];
  models.wing = [
    {
      shape: "prism",
      outline: [
        [-0.5, -0.29],
        [0.5, -0.5],
        [0.22, 0.32],
        [-0.5, 0.5],
      ],
      mat: "shell",
      size: [0.64, 0.12, 0.36],
    },
    box("trim", [0.056, 0.068, -0.077], [0.47, 0.018, 0.07], 0, [0, 8, 0]),
    box(
      "signal",
      [0.226, -0.038, -0.052],
      [0.084, 0.09, 0.209],
      0.08,
      [0, 0, 0],
    ),
  ];
  models.skiff = [
    orb("dark", [0, 0.73, 0], [0.68, 0.58, 0.63], 10),
    ring("trim", [0, 0.77, 0.25], 0.44, 0.066),
    orb("alert", [0, 0.77, 0.323], [0.256, 0.24, 0.147], 10),
    ...both((x) => [
      ref("wing", [0.53 * x, 0.78, 0.01], 1, [0, x < 0 ? 180 : 0, 13 * x]),
      drum("roof", [x * 0.63, 0.687, 0], [0.335, 0.15, 0.335], 0.72),
      ring("ice", [x * 0.63, 0.607, 0], 0.281, 0.075, [0, 0, 0]),
    ]),
    box("shell", [0, 1.01, 0], [0.28, 0.125, 0.28], 0.09),
    ring("trim", [0, 1.177, 0], 0.3, 0.084),
  ];
  models.sphere = [
    orb("roof", [0, 0.72, 0], [0.91, 0.91, 0.91]),
    ring("glass", [0, 0.72, 0], 1.44, 0.041, [36, 0, 0]),
    ring("lamp", [0, 0.72, 0], 1.09, 0.038, [90, 0, 0]),
    orb("alert", [0, 0.72, 0.411], [0.23, 0.25, 0.21]),
    ring("dark", [0, 1.26, 0], 0.352, 0.09),
  ];
  models.moth = [
    orb("dark", [0, 0.72, 0], [0.33, 0.6, 0.39]),
    ...both((x) => [
      orb("trim", [x * 0.42, 0.991, 0], [0.84, 0.55, 0.12], 7),
      orb("lamp", [x * 0.34, 0.668, 0.04], [0.51, 0.46, 0.1], 6),
    ]),
    orb("alert", [0, 0.926, 0.207], [0.2, 0.21, 0.18]),
  ];
  models.runner = [
    box("dark", [0, 0.63, 0], [0.87, 0.54, 0.88], 0.19),
    box("roof", [0, 0.82, 0.23], [0.76, 0.42, 0.57], 0.14),
    box("alert", [0, 0.85, 0.51], [0.56, 0.08, 0.061]),
    ...both((x) => [
      box("trim", [0.45 * x, 0.6, 0], [0.14, 0.45, 0.75], 0.08),
      ...[-0.27, 0.27].map((z) =>
        drum(
          "rubber",
          [x * 0.36, 0.24, z],
          [0.47, 0.26, 0.47],
          1,
          [0, 0, 90],
          10,
        ),
      ),
    ]),
    ring("glass", [0, 1.16, 0.194], 0.36, 0.068),
  ];
  models.flora = [
    drum("dark", [0, 1.33, 0], [0.25, 2.71, 0.25], 0.61, [0, 0, 5], 7),
    ...spread(9, (i) => {
      const a = i * 2.4;
      return orb(
        i % 4 ? "plant" : "roof",
        [Math.sin(a) * 0.69, 2.68 + i * 0.105, Math.cos(a) * 0.66],
        [1.51, 1, 1.33],
        6,
      );
    }),
  ];
  models.pine = [
    drum("dark", [0, 1.2, 0], [0.21, 2.4, 0.21], 0.46),
    ...spread(4, (i) =>
      drum(
        "plant",
        [0, 1.9 + i * 0.71, 0],
        [2.36 - i * 0.4, 2.5, 2.36 - i * 0.4],
        0.02,
        [0, 22 * i, 0],
        8,
      ),
    ),
  ];
  models.crystals = [
    ...spread(6, (i) =>
      shard(
        i % 3 ? "glass" : "lamp",
        [
          Math.sin(i * 3.1) * 0.56,
          1 + Math.sin(i) * 0.6,
          Math.cos(i * 3.1) * 0.5,
        ],
        2.8 + Math.sin(i) * 1.3,
        0.66,
        5,
      ),
    ),
  ];
  models.stand = [
    drum("dark", [0, 0.16, 0], [1.17, 0.32, 1.17], 0.83),
    drum("trim", [0, 0.52, 0], [0.71, 0.51, 0.71], 0.58),
    drum("roof", [0, 0.835, 0], [0.667, 0.127, 0.667]),
    ring("lamp", [0, 0.91, 0], 0.61, 0.05, [0, 0, 0]),
    ring("trim", [0, 1.385, 0], 0.94, 0.031),
    shard("lamp", [0, 1.36, 0], 0.743, 0.29),
  ];
  models.terminal = [
    box("dark", [0, 0.203, 0], [1.04, 0.4, 1.04], 0.16),
    box("roof", [0, 0.822, 0], [0.74, 1.17, 0.54], 0.1),
    box("lamp", [0, 1.12, 0.285], [0.56, 0.286, 0.06], 0.07),
    copies(
      box("lamp", [0, 1.51, 0], [0.794, 0.048, 0.61], 0.1),
      3,
      [0, 0.092, 0],
    ),
  ];
  models.bell = [
    drum("dark", [0, 0.38, 0], [0.6, 0.76, 0.6], 0.69),
    orb("lamp", [0, 1.14, 0], [0.75, 0.96, 0.75]),
    drum("trim", [0, 1.67, 0], [1.15, 0.37, 1.15], 0.06),
    copies(
      ring("dark", [0, 0.87, 0], 0.707, 0.028, [0, 0, 0]),
      4,
      [0, 0.17, 0],
    ),
  ];
  models.exit = [
    ...both((x) => [
      box("roof", [x * 1.4, 1.62, 0], [0.38, 3.22, 0.68]),
      box("ice", [x * 1.4, 1.62, 0.36], [0.074, 3, 0.05]),
    ]),
    box("dark", [0, 3.38, 0], [3.8, 0.46, 1]),
    box("ice", [0, 3.39, 0.54], [2.6, 0.121, 0.05]),
    box("trim", [0, 0.03, 0], [3, 0.06, 1.6], 0),
  ];
  models.spirelet = [
    box("wall", [0, 2.4, 0], [1.68, 4.8, 1.48]),
    box("roof", [0, 4.6, 0], [1.77, 0.48, 1.54]),
    copies(
      box("trim", [0, 1.98, 0.75], [0.067, 3.84, 0.04], 0),
      3,
      [0.147, 0, 0],
    ),
    box("dark", [0, 0.33, 0], [1.79, 0.66, 1.56]),
  ];
  models.pillar = [
    drum("wall", [0, 2.34, 0], [0.949, 4.68, 0.949], 0.85),
    drum("dark", [0, 0.33, 0], [1.3, 0.667, 1.3]),
    drum("roof", [0, 4.5, 0], [1.49, 0.7, 1.49], 1.42),
  ];
  models.mast = [
    box("dark", [0, 2.6, 0], [1.407, 5.2, 1.4], 0.14),
    box("lamp", [0, 2.58, 0.71], [0.18, 4.14, 0.092]),
    copies(box("roof", [0, 4.31, 0], [1.63, 0.11, 1.64]), 4, [0, 0.244, 0]),
  ];
  models.crown = [
    box("wall", [0, 5.02, 0], [10.48, 0.82, 2.2]),
    box("trim", [0, 4.72, 1.14], [10.36, 0.175, 0.155]),
    box("roof", [0, 5.6, 0], [10.955, 0.33, 2.61]),
    ring("trim", [0, 6.237, 0], 3.26, 0.044),
    ring("lamp", [0, 6.237, 0.08], 2.83, 0.015),
    drum("roof", [0, 6.237, 0], [1.885, 0.35, 1.885], 1, [90, 0, 0], 24),
    shard("lamp", [0, 6.237, 0.3], 1.356, 0.53),
  ];
  models.canopy = [
    box("dark", [0, 5.16, 0], [10.85, 0.621, 1.955], 0.17),
    copies(
      box("glass", [-4.68, 5.57, 0], [0.196, 0.524, 3.188]),
      17,
      [0.59, 0, 0],
    ),
    box("lamp", [0, 4.84, 0], [8.5, 0.17, 0.24]),
    ring("lamp", [0, 6.92, 0], 3.8, 0.022, [13, 0, 25]),
  ];
  models.eaves = [
    box("trim", [0, 4.84, 0], [11.8, 0.62, 0.79]),
    box("roof", [0, 5.26, 0], [12, 0.49, 2.157]),
    box("dark", [0, 5.6, 0], [10.2, 0.34, 1.541]),
    ...both((x) => [
      box("roof", [x * 5.472, 5.57, 0], [1.81, 0.49, 2.146], 0.04, [
        0,
        0,
        x * 22,
      ]),
      copies(orb("lamp", [x * 1.84, 4.16, 0], [0.453, 0.71, 0.453], 7), 3, [
        x * 0.736,
        0,
        0,
      ]),
    ]),
  ];
  models.spire = [
    drum("wall", [0, 4.3, 0], [3.878, 8.6, 3.878], 0.716, [0, 0, 0], 8),
    drum("roof", [0, 8.63, 0], [3.6, 0.798, 3.6]),
    drum("glass", [0, 9.76, 0], [2.35, 1.675, 2.35]),
    drum("trim", [0, 11.6, 0], [3.49, 2.1, 3.49], 0.08),
  ];
  models.timber = [
    ...spread(3, (i) => [
      box(
        "wall",
        [0, 1.64 + i * 3, 0],
        [3.29 - i * 0.48, 3.23, 3.34 - i * 0.48],
      ),
      drum(
        "roof",
        [0, 3 + i * 3, 0],
        [7.52 - i * 0.71, 1.28, 7.52 - i * 0.71],
        0.27,
        [0, 45, 0],
        4,
      ),
    ]).flat(),
    drum("dark", [0, 10.3, 0], [0.32, 2.9, 0.32], 0.1),
  ];
  models.relay = [
    box("dark", [0, 5, 0], [3.771, 10, 3.66], 0.09),
    copies(box("glass", [0, 7.8, 0], [3.875, 0.126, 3.807]), 6, [0, 0.32, 0]),
    drum("trim", [0, 11.28, 0], [0.79, 2.56, 0.79], 0.86),
    ring("lamp", [0, 12.5, 0], 3, 0.027, [30, 0, 0]),
  ];
  models.bench = [
    box("wall", [0, 0.728, 0], [3.38, 1.46, 1.48]),
    box("dark", [0, 0.16, 0], [3.5, 0.32, 1.55]),
    box("roof", [0, 1.44, 0], [3.51, 0.18, 1.54]),
    copies(
      box("trim", [-1.516, 0.876, 0.739], [0.051, 0.88, 0.04], 0),
      10,
      [0.33, 0, 0],
    ),
    box("lamp", [0, 1.32, 0.785], [2.64, 0.049, 0.025], 0),
  ];
  models.hill = [
    drum("stone", [0, 3, 0], [13, 10, 13], 0.5, [0, 25, 0], 7),
    drum("plant", [0, 8.45, 0], [6.61, 1.2, 6.61], 0.77, [0, 25, 0], 7),
  ];
  models.bound = [
    box("stone", [0, 0.47, 0], [1, 0.94, 1]),
    box("wall", [0, 0.978, 0], [1.01, 0.111, 1.06]),
  ];
  models.flag = [
    box("dark", [0, 3.994, 0], [1.87, 0.07, 0.11]),
    box("roof", [0, 2.845, 0], [1.32, 2.29, 0.043], 0),
    ...both((x) => [
      box("trim", [x * 0.58, 2.845, 0.024], [0.033, 2.29, 0.014], 0),
    ]),
    ring("lamp", [0, 2.977, 0.035], 0.778, 0.037),
    shard("trim", [0, 2.971, 0.042], 1.14, 0.237),
  ];
  models.tile = [box("trim", [0, 0.01, 0], [0.14, 0.016, 0.62], 0)];
  models.mill = [
    drum("wall", [0, 4, 0], [0.71, 8, 0.71], 0.5),
    orb("roof", [0, 8, 0], [1, 1, 1]),
    ...spread(3, (i) =>
      box(
        "shell",
        [Math.sin(i * 2.094) * 1.85, 8 + Math.cos(i * 2.094) * 1.85, 0.5],
        [0.36, 3.83, 0.14],
        0.1,
        [0, 0, -120 * i],
      ),
    ),
  ];
  return models;
}
function plaza() {
  const objects = [];
  function put(model, x, z, block, scale = 1, y = 0, yaw = 0) {
    objects.push({ model, at: [x, y, z], rot: [0, yaw, 0], block, scale });
  }
  for (const sign of [-1, 1]) {
    put("bound", sign * 15.55, 0, [1, 1, 30], [1, 1, 30]);
    put("bound", 0, sign * 15.55, [32, 1, 1], [32, 1, 1]);
    for (const z of [-7, 3, 12])
      put("spirelet", sign * 4.41, z, [1.65, 4.8, 1.45]);
    for (const z of [6.4, -4.5])
      put("bench", sign * 1.02 + (z < 0 ? 5 : -5), z, [3.5, 1.5, 1.5]);
    for (const z of [-12, -5, 2, 9, 14]) {
      put(
        "flora",
        sign * 13.32,
        z,
        [0.62, 2.4, 0.62],
        1.2 + 0.35 * Math.cos(z),
      );
      put("spirelet", sign * 10.91, z, [1.7, 4.8, 1.5], 1);
    }
    for (const z of [-12, -1, 10]) put("spire", sign * 19.3, z, null, 1.1);
    for (let k = 0; k < 25; k++) put("tile", sign * 2.16, -12 + k, null, 1);
    for (let k = 0; k < 7; k++) {
      const x = sign * (k * 6 + 1),
        z = -23 - Math.sin(k * 36) * 3;
      put("hill", x, z, null, [1.45, 0.39 + 0.29 * Math.cos(k * 13), 1]);
      put("hill", sign * 23, -18 + k * 7, null, [
        1.2,
        0.93 + 0.66 * Math.sin(k),
        1,
      ]);
    }
    put("mill", sign * 7.9, -16, null, 1.38);
  }
  for (const z of [-7, 12]) put("crown", 0, z, null, 1, 0);
  // Lintels are above head height. Never approximate them with a solid wall.
  for (const sign of [-1, 1]) {
    put("flora", sign * 7.61, 1.3, [0.6, 3, 0.6], sign > 0 ? 1.72 : 1.2);
    put("flora", sign * 8.71, -5.8, [0.6, 3, 0.6], 1.64);
    put("flora", sign * 5.6, -11.41, [0.6, 3, 0.6], 1);
    put("flag", sign * 4.38, 3.78, null, 1, 0, sign > 0 ? 0 : 180);
  }
  return objects;
}
export function field(travel = false) {
  const scene = {
    size: [30, 30],
    start: [0, 10],
    yaw: travel ? -21 : 0,
    seed: 83021,
    floor: "floor",
    objects: plaza(),
    speed: 5,
    label: travel ? "FIELD JOURNAL" : "SOLAR RUN",
    winEn: travel ? "Journal complete" : "Light delivered",
    win: travel ? "图鉴已收齐" : "光已送达",
    tool: travel
      ? {
          mode: "observe",
          name: "野外观察镜",
          nameEn: "Field scope",
          model: "lens",
          pose: [0.301, -0.224, -0.634],
          scale: 0.79,
          lift: 0.043,
        }
      : {
          model: "pulse",
          name: "光束调节器",
          nameEn: "Pulse caster",
          pose: [0.254, -0.221, -0.688],
          scale: 0.78,
          lift: 0.059,
          capacity: 18,
          reserve: 108,
          power: 1.6,
          interval: 0.16,
          spread: 0.004,
        },
    objectives: travel
      ? [
          {
            id: "one",
            title: "记录浮空花",
            titleEn: "Record the floating blossom",
            kind: "scan",
            at: [-3.2, 2],
            model: "moth",
            float: true,
            height: 0.9,
            radius: 12,
            spin: 21,
            mark: "A",
            beacon: 1.8,
          },
          {
            id: "two",
            title: "记录风鸣钟",
            titleEn: "Record the wind chime",
            kind: "scan",
            at: [4, -1],
            model: "bell",
            height: 1.2,
            radius: 16,
            mark: "B",
          },
          {
            id: "three",
            title: "记录远方的星晶",
            titleEn: "Record the distant crystal",
            kind: "scan",
            at: [0, -9],
            model: "crystals",
            height: 1.54,
            radius: 11,
            mark: "C",
            beacon: 3.7,
          },
        ]
      : [
          {
            id: "charge",
            title: "为棱镜充能",
            titleEn: "Charge the prism",
            kind: "hold",
            at: [0, 1],
            height: 1.35,
            seconds: 1.6,
            radius: 2.3,
            model: "stand",
            spin: 27,
            wave: ["runner", "skiff", "skiff"],
            resupply: 18,
            mark: "A",
          },
          {
            id: "exit",
            title: "向东北穿过传送门",
            titleEn: "Reach the northeast gate",
            kind: "reach",
            at: [7.5, -11],
            radius: 1.8,
            model: "exit",
            requires: ["charge"],
            mark: "B",
          },
        ],
  };
  if (!travel)
    Object.assign(scene, {
      actors: {
        skiff: {
          model: "skiff",
          fly: 0.76,
          range: 9,
          sight: 14,
          delay: 2.4,
          health: 3,
          speed: 1.48,
        },
        runner: {
          model: "runner",
          range: 1.58,
          sight: 14,
          health: 4,
          speed: 2.1,
          power: 12,
        },
      },
      points: [
        [0, 4],
        [-7, -2],
        [6, 6],
        [7, -11],
        [-7, -12],
        [1, -8],
        [8, 10],
      ],
      cap: 5,
      attackers: 2,
      initial: ["skiff", "runner"],
    });
  return {
    titleEn: travel ? "Wind Journal" : "Before Eclipse",
    introEn: travel
      ? "Find three unusual objects. Move close, center the lens and hold Record."
      : "Follow the stone path. Hold Interact at the prism, then reach the gate on the right. You can evade the drones.",
    title: travel ? "风的图鉴" : "日蚀之前",
    intro: travel
      ? "寻找三种奇异的造物。靠近后，把镜头对准它们，按住记录。"
      : "沿石道找到棱镜，长按交互为它充能，再向右侧的传送门撤离。可以绕过巡游机。",
    scene,
    models: forms(),
    looks: directions().map((look, i) => ({
      ...look,
      nameEn: ["Solar Observatory", "Storm Hangar", "Firefly Court"][i],
      descriptionEn: [
        "Follow the bright buoys past weathered stone arches and brass instruments.",
        "Cold lights and wet reflections guide you through suspended arches.",
        "Lanterns light timber eaves and groves of pine. The hand tool is wood and copper.",
      ][i],
    })),
  };
}
