import * as T from "three";
import { scales } from "./skin";
type Vec = [number, number, number];
type Section = [number, number, number, number]; // x, center y, vertical and lateral radii
const tau = 2 * Math.PI;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
function mesh(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material) {
  const m = new T.Mesh(geo, mat);
  parent.add(m);
  return m;
}
function oval(parent: T.Object3D, mat: T.Material, pos: Vec, radii: Vec) {
  const g = new T.SphereGeometry(1, 36, 24);
  g.scale(...radii);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * tau * radii[0], uv.getY(i) * Math.PI * radii[1]);
  const m = mesh(parent, g, mat);
  m.position.set(...pos);
  return m;
}
function smooth(a: number, b: number, c: number, d: number, t: number) {
  return (
    b +
    0.5 *
      t *
      (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
  );
}
function loft(
  parent: T.Object3D,
  mat: T.Material,
  keys: Section[],
  flat = false,
) {
  const data: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  const n = 10 * (keys.length - 1),
    w = 64;
  const at = (i: number, k: number) =>
    keys[Math.max(0, Math.min(keys.length - 1, i))][k];
  for (let i = 0; i <= n; i++) {
    const f = i / 10,
      k = Math.floor(f);
    const [x, y, h, r] = [0, 1, 2, 3].map((a) =>
      smooth(at(k - 1, a), at(k, a), at(k + 1, a), at(k + 2, a), f - k),
    );
    for (let j = 0; j <= w; j++) {
      const ang = (j * tau) / w,
        sy = Math.cos(ang);
      const ridge = flat
        ? 1
        : 1 + 0.014 * Math.cos(17 * x + ang) * Math.sin(ang) ** 2;
      data.push(
        x,
        y + sy * Math.max(0.004, h),
        Math.sin(ang) * Math.max(0.005, r) * ridge * (1 - 0.15 * sy),
      );
      uv.push(x, ang * Math.min(0.63, Math.max(0.15, (r + h) * 0.5)));
      if (i < n && j < w) {
        const a = i * (w + 1) + j,
          b = a + w + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(data, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return mesh(parent, g, mat);
}
function limb(
  parent: T.Object3D,
  mat: T.Material,
  knots: Vec[],
  sizes: number[],
  steps = 50,
  sides = 14,
) {
  const pts = knots.map((p) => v(...p)),
    curve = new T.CatmullRomCurve3(pts);
  const length = curve.getLength(),
    g = new T.TubeGeometry(curve, steps, 1, sides, false);
  const post = g.attributes.position,
    uv = g.attributes.uv;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps,
      mid = curve.getPointAt(u);
    const t = curve.getUtoTmapping(u, 0) * (sizes.length - 1),
      k = Math.min(sizes.length - 2, Math.floor(t));
    const radius = T.MathUtils.lerp(sizes[k], sizes[k + 1], t - k);
    for (let j = 0; j <= sides; j++) {
      const a = i * (sides + 1) + j;
      post.setXYZ(
        a,
        mid.x + (post.getX(a) - mid.x) * radius,
        mid.y + (post.getY(a) - mid.y) * radius,
        mid.z + (post.getZ(a) - mid.z) * radius,
      );
      uv.setXY(a, u * length, (j / sides) * tau * radius);
    }
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return mesh(parent, g, mat);
}
function solid(hex: string) {
  return new T.MeshBasicMaterial({ color: hex });
}
export function creature(scene: T.Scene) {
  const skin = scales(),
    m = skin.mats;
  const root = new T.Group();
  scene.add(root);
  const body = new T.Group();
  root.add(body);
  const black = solid("#1c1017"),
    white = solid("#fff8db");
  const profile: Section[] = [
    [-3.83, -0.45, 0.21, 0.18],
    [-3.45, -0.37, 0.32, 0.25],
    [-3.08, -0.32, 0.46, 0.33],
    [-2.7, -0.22, 0.65, 0.445],
    [-2.21, -0.095, 0.79, 0.49],
    [-1.72, 0.055, 0.885, 0.5],
    [-1.29, 0.165, 0.88, 0.48],
    [-0.84, 0.31, 0.748, 0.428],
    [-0.52, 0.435, 0.57, 0.388],
    [-0.29, 0.47, 0.435, 0.29],
    [-0.14, 0.52, 0.14, 0.1],
  ];
  loft(body, m.body, profile);
  // Dorsal spines follow the spine rather than a row of screen-space marks.
  for (let i = 0; i < 36; i++) {
    const f = 1 + i * 0.19,
      k = Math.floor(f),
      left = profile[k],
      right = profile[k + 1];
    const x = T.MathUtils.lerp(left[0], right[0], f - k),
      y = T.MathUtils.lerp(left[1] + left[2], right[1] + right[2], f - k);
    const h = 0.064 + 0.053 * Math.sin(i * 0.079) + 0.017 * Math.sin(4.6 * i);
    const tooth = mesh(body, new T.ConeGeometry(0.047, h, 7), m.head);
    tooth.position.set(x, y + 0.021, 0);
    tooth.rotation.z = 0.54;
  }
  const tail = new T.Group();
  tail.position.set(-3.45, -0.37, 0);
  root.add(tail);
  const line: Vec[] = [
    [0.26, 0.04, 0.02],
    [-0.18, -0.06, 0],
    [-0.53, -0.05, 0.04],
    [-0.93, 0.012, 0.09],
  ];
  const radii = [0.285, 0.255, 0.218, 0.184];
  for (let i = 0; i <= 65; i++) {
    const u = i / 65,
      theta = Math.PI / 2 + u * tau * 1.84,
      r = 0.59 * (1 - u) + 0.051;
    line.push([
      -1.475 + r * Math.cos(theta),
      -0.61 + r * Math.sin(theta),
      0.08 + 0.1 * u,
    ]);
    radii.push(0.15 * (1 - u) ** 1.25 + 0.018);
  }
  limb(tail, m.tail, line, radii, 205, 25);
  const skull = new T.Group();
  skull.position.set(-0.53, 0.53, 0);
  body.add(skull);
  const crown: Section[] = [
    [-0.24, 0.33, 0.16, 0.08],
    [-0.05, 0.331, 0.48, 0.21],
    [0.16, 0.23, 0.67, 0.347],
    [0.42, 0.17, 0.65, 0.42],
    [0.73, 0.145, 0.574, 0.46],
    [0.99, 0.12, 0.462, 0.407],
    [1.22, 0.12, 0.33, 0.325],
    [1.46, 0.125, 0.198, 0.201],
    [1.63, 0.128, 0.106, 0.105],
    [1.69, 0.12, 0.03, 0.02],
  ];
  loft(skull, m.head, crown, true);
  const jaw = new T.Group();
  skull.add(jaw);
  loft(
    jaw,
    m.dark,
    [
      [0.05, -0.108, 0.1, 0.11],
      [0.4, -0.28, 0.243, 0.37],
      [0.83, -0.24, 0.229, 0.36],
      [1.23, -0.132, 0.156, 0.245],
      [1.54, 0.019, 0.063, 0.118],
      [1.663, 0.086, 0.02, 0.03],
    ],
    true,
  );
  const eyes: T.Group[] = [];
  for (const sign of [-1, 1]) {
    const z = (value: number) => sign * value;
    limb(
      skull,
      m.head,
      [
        [-0.202, 0.41, 0],
        [-0.08, 0.725, z(0.13)],
        [0.2, 0.9, z(0.09)],
        [0.6, 0.756, z(0.08)],
        [1.05, 0.528, z(0.095)],
        [1.56, 0.26, 0],
      ],
      [0.06, 0.09, 0.081, 0.04, 0.04, 0.017],
    );
    const lip: Vec[] = [
      [0.2, -0.041, z(0.319)],
      [0.53, -0.139, z(0.43)],
      [0.9, -0.125, z(0.391)],
      [1.18, -0.05, z(0.31)],
      [1.52, 0.061, z(0.16)],
      [1.67, 0.11, z(0.048)],
    ];
    limb(skull, black, lip, [0.018, 0.015, 0.013, 0.012, 0.009, 0.005]);
    limb(
      skull,
      m.freckle,
      lip.map(([x, y, t]) => [x, y + 0.046, t]),
      [0.018, 0.045, 0.039, 0.038, 0.028, 0.007],
    );
    limb(
      jaw,
      m.head,
      lip.map(([x, y, t]) => [x, y - 0.054, t * 0.96]),
      [0.04, 0.052, 0.048, 0.044, 0.033, 0.004],
    );
    oval(skull, m.dark, [1.437, 0.231, z(0.187)], [0.061, 0.043, 0.019]);
    oval(skull, black, [1.449, 0.234, z(0.204)], [0.031, 0.019, 0.009]);
    const eye = new T.Group();
    eye.position.set(0.855, 0.332, z(0.385));
    skull.add(eye);
    eyes.push(eye);
    oval(eye, m.eye, [0, 0, 0], [0.318, 0.304, 0.256]);
    for (let i = 0; i < 4; i++) {
      const radius = 0.305 - i * 0.048;
      const ring = mesh(
        eye,
        new T.TorusGeometry(radius, 0.012 - i * 0.0018, 7, 62),
        i === 0 ? m.dark : m.head,
      );
      ring.position.z = z(0.26 * Math.sqrt(1 - (radius * radius) / 0.1024));
    }
    const center = new T.Group();
    center.position.set(0.025, 0.01, z(0.242));
    eye.add(center);
    oval(center, m.dark, [0, 0, 0], [0.124, 0.118, 0.042]);
    oval(center, solid("#de8d32"), [0, 0, z(0.023)], [0.097, 0.092, 0.04]);
    oval(center, black, [0, 0, z(0.046)], [0.077, 0.075, 0.047]);
    oval(center, white, [-0.024, 0.026, z(0.093)], [0.023, 0.022, 0.009]);
    // Scute row wrapping the cheek to give the jaw a distinct silhouette.
    for (let k = 0; k < 14; k++) {
      const u = k / 13;
      oval(
        skull,
        k % 4 === 0 ? m.freckle : m.head,
        [0.21 + u * 0.44, -0.025 + u * 0.11, z(0.345 + 0.102 * u)],
        [0.029, 0.032, 0.029],
      );
    }
  }
  // Opposing fused digits curl around the perch with separate terminal claws.
  const arms: T.Group[] = [];
  for (const sign of [-1, 1]) {
    const far = sign < 0;
    for (const front of [false, true]) {
      const pivot: Vec = front
        ? [-0.76, 0.098, sign * 0.31]
        : [-2.89, -0.385, sign * 0.26];
      const arm = new T.Group();
      arm.position.set(...pivot);
      root.add(arm);
      arms.push(arm);
      const wrist = front ? (far ? 0.49 : 1.13) : far ? 0.54 : -0.61,
        ground = -1.47 - pivot[1];
      const z = sign * (far ? 0.29 : 0.46);
      const knee = front ? (far ? -0.25 : 0.035) : far ? 0.3 : -0.12;
      const reach: Vec[] = [
        [0, 0, 0],
        [knee * 0.5, -0.31, z * 0.56],
        [knee, ground * 0.53, z],
        [wrist * 0.51, ground * 0.73, z * 1.05],
        [wrist, ground + 0.11, z * 0.86],
      ];
      limb(
        arm,
        far ? m.dark : m.feet,
        reach,
        [front ? 0.209 : 0.25, front ? 0.191 : 0.214, 0.155, 0.168, 0.103],
        48,
        19,
      );
      oval(arm, far ? m.dark : m.feet, reach[2], [0.162, 0.165, 0.163]);
      for (const dir of [-1, 1])
        for (let i = 0; i < (dir === 1 ? 3 : 2); i++) {
          const t = z * 0.86 + sign * (i - 1) * 0.062,
            len = 0.18 + i * 0.04;
          const offsets: Vec[] = [
            [wrist, ground + 0.14, z * 0.86],
            [wrist + 0.04 * dir, ground + 0.038, t],
            [wrist + len * 0.76 * dir, ground + 0.04, t],
            [wrist + len * dir, ground + 0.015, t],
          ];
          limb(
            arm,
            far ? m.dark : m.feet,
            offsets,
            [0.067, 0.063, 0.044, 0.024],
            14,
            8,
          );
          limb(
            arm,
            black,
            [
              offsets[3],
              [wrist + (len + 0.031) * dir, ground + 0.009, t],
              [wrist + (len + 0.046) * dir, ground - 0.022, t],
            ],
            [0.025, 0.016, 0.001],
            6,
            6,
          );
        }
    }
  }
  return {
    root,
    update(
      time: number,
      from: number,
      to: number,
      progress: number,
      distance: number,
      walking: boolean,
      reduced: boolean,
    ) {
      root.updateWorldMatrix(true, false);
      skin.inverse.copy(root.matrixWorld).invert();
      skin.update(from, to, progress);
      const idle = reduced ? 0 : Math.sin(time * 1.95);
      const gait = (distance * tau) / 1.24;
      const sway = walking ? Math.sin(gait) * 0.028 : 0;
      body.rotation.z = 0.007 * idle + sway * 0.4;
      body.position.y = 0.014 * idle + Math.abs(sway);
      tail.rotation.z = 0.04 * idle + sway * 1.4;
      tail.rotation.y = sway * 2;
      skull.rotation.z = 0.016 * idle + sway;
      jaw.rotation.z = -0.012 * (idle + 1);
      for (const [i, arm] of arms.entries()) {
        const phase = gait + (i === 0 || i === 3 ? 0 : Math.PI);
        arm.rotation.z = walking ? Math.cos(phase) * 0.18 : 0;
        arm.position.y =
          (i % 2 ? 0.098 : -0.385) +
          (walking ? Math.max(0, Math.sin(phase)) * 0.23 : 0);
      }
      for (const [i, eye] of eyes.entries()) {
        eye.rotation.y = (i ? 1 : -1) * (0.29 + 0.08 * idle);
        eye.rotation.x = (i ? -1 : 1) * 0.1 * Math.sin(time * (i ? 2.4 : 1.1));
      }
    },
  };
}
