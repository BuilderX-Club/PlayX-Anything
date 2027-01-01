// Solids in metres. +Y up, camera looks down -Z. A local transform uses scale, XYZ degrees, translation.
export const V = {
  add: (a, b) => a.map((x, i) => x + b[i]),
  sub: (a, b) => a.map((x, i) => x - b[i]),
  mul: (a, s) => a.map((x) => x * s),
  dot: (a, b) => a.reduce((n, x, i) => n + x * b[i], 0),
  cross: ([x, y, z], [u, v, w]) => [
    y * w - z * v,
    z * u - x * w,
    x * v - y * u,
  ],
  unit: (a) => V.mul(a, 1 / (Math.hypot(...a) || 1)),
  bound: (a, min, max) => Math.max(min, Math.min(max, a)),
};
const ZERO3 = [0, 0, 0];
export function basis(p = {}) {
  const rot = p.rot || ZERO3,
    a = (rot[0] * Math.PI) / 180,
    b = (rot[1] * Math.PI) / 180,
    c = (rot[2] * Math.PI) / 180;
  const u = Math.sin(a),
    v = Math.sin(b),
    w = Math.sin(c),
    i = Math.cos(a),
    j = Math.cos(b),
    k = Math.cos(c);
  const scale = p.scale ?? 1,
    x = typeof scale === "number" ? scale : scale[0],
    y = typeof scale === "number" ? scale : scale[1],
    z = typeof scale === "number" ? scale : scale[2];
  const t = p.at || ZERO3;
  return [
    j * k * x,
    j * w * x,
    -v * x,
    0,
    (u * v * k - i * w) * y,
    (u * v * w + i * k) * y,
    u * j * y,
    0,
    (i * v * k + u * w) * z,
    (i * v * w - u * k) * z,
    i * j * z,
    0,
    ...t,
    1,
  ];
}
export function compose(m, n) {
  const r = [];
  for (let j = 0; j < 16; j += 4)
    for (let i = 0; i < 4; i++)
      r.push(
        m[i] * n[j] +
          m[4 + i] * n[j + 1] +
          m[8 + i] * n[j + 2] +
          m[12 + i] * n[j + 3],
      );
  return r;
}
export function point(m, [x, y, z]) {
  return [0, 1, 2].map(
    (i) => m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i],
  );
}
export function rgb(hex) {
  if (!/^#[\da-f]{6}$/i.test(hex)) throw Error("Use #rrggbb: " + hex);
  return hex
    .slice(1)
    .match(/../g)
    .map((h) => parseInt(h, 16) / 255);
}
export function bounds(data, stride = 13) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < data.length; i += stride)
    for (let j = 0; j < 3; j++) {
      min[j] = Math.min(min[j], data[i + j]);
      max[j] = Math.max(max[j], data[i + j]);
    }
  return {
    min,
    max,
    center: V.mul(V.add(min, max), 0.5),
    size: V.sub(max, min),
  };
}
const check = (ok, why) => {
  if (!ok) throw Error(why);
};
const triple = (v) =>
  Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const get = (dict, name) => (Object.hasOwn(dict, name) ? dict[name] : null);
export function material(palette, id) {
  const entry = get(palette, id) ?? id;
  const obj = typeof entry === "string" ? { color: entry } : entry;
  check(obj, "Missing material " + id);
  const { color, rough = 0.65, metal = 0, glow = 0, pattern = 0 } = obj;
  check(
    [rough, metal, glow, pattern].every(Number.isFinite) &&
      rough >= 0 &&
      rough <= 1 &&
      metal >= 0 &&
      metal <= 1 &&
      glow >= 0 &&
      glow <= 8 &&
      Number.isInteger(pattern) &&
      pattern >= 0 &&
      pattern <= 4,
    "Invalid material " + id,
  );
  return [...rgb(color), rough, metal, glow, pattern];
}
// Returns a reusable triangle buffer and named part ranges. No model-specific identifiers.
export function makeForm(
  models,
  name,
  look,
  transform = {},
  onPart,
  validateOnly = false,
  collect = null,
) {
  const data = validateOnly ? null : [],
    groups = [],
    sockets = {};
  const palette = look.materials;
  const variants = look.variants || {};
  let instances = 0,
    vertexCount = 0,
    invalid = false,
    nearDegenerate = false,
    minX = Infinity,
    minY = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;
  const unitSize = [1, 1, 1];
  function expand(p, parent, stack, path) {
    check(
      ++instances <= 4096 && stack.length < 28,
      "Model is too large or recursive: " + path,
    );
    if (p.at != null) check(triple(p.at), "Expected XYZ at at " + path);
    if (p.rot != null) check(triple(p.rot), "Expected XYZ rot at " + path);
    if (p.step != null) check(triple(p.step), "Expected XYZ step at " + path);
    if (p.scale != null)
      check(
        typeof p.scale === "number"
          ? p.scale > 0
          : triple(p.scale) &&
              p.scale[0] > 0 &&
              p.scale[1] > 0 &&
              p.scale[2] > 0,
        "Invalid scale " + path,
      );
    const count = p.repeat ?? 1;
    check(
      Number.isInteger(count) && count > 0 && count <= 128,
      "Invalid repeat",
    );
    if (count > 1) {
      check(p.step || p.orbit, "Specify step or orbit");
      for (let n = 0; n < count; n++) {
        const a = (p.orbit || 0) * n;
        const m = p.orbit ? compose(parent, basis({ rot: [0, a, 0] })) : parent;
        expand(
          {
            ...p,
            repeat: 1,
            at: V.add(p.at || [0, 0, 0], V.mul(p.step || [0, 0, 0], n)),
          },
          m,
          stack,
          path + "[" + n + "]",
        );
      }
      return;
    }
    const mat = compose(parent, basis(p));
    if (p.socket) {
      check(
        !Object.hasOwn(sockets, p.socket) && p.socket !== "__proto__",
        "Duplicate socket " + p.socket,
      );
      sockets[p.socket] = point(mat, [0, 0, 0]);
      return;
    }
    if (p.ref) {
      const key = get(variants, p.ref) ?? p.ref;
      check(!stack.includes(key), "Recursive model " + key);
      const parts = get(models, key);
      check(Array.isArray(parts) && parts.length, "Missing model " + key);
      parts.forEach((child, i) =>
        expand(
          child,
          mat,
          [...stack, key],
          path +
            "/" +
            (child.name || child.ref || child.shape || "piece") +
            "-" +
            i,
        ),
      );
      return;
    }
    const [sx, sy, sz] = p.size || unitSize;
    check(
      Number.isFinite(sx) &&
        Number.isFinite(sy) &&
        Number.isFinite(sz) &&
        Math.min(sx, sy, sz) > 0,
      "Invalid size " + path,
    );
    const style = material(palette, p.mat),
      start = vertexCount,
      s0 = style[0],
      s1 = style[1],
      s2 = style[2],
      s3 = style[3],
      s4 = style[4],
      s5 = style[5],
      s6 = style[6];
    if (collect) collect.push(p.mat);
    const tr3 = (x, y, z) => {
      const px = x * sx,
        py = y * sy,
        pz = z * sz;
      const out = [
        mat[0] * px + mat[4] * py + mat[8] * pz + mat[12],
        mat[1] * px + mat[5] * py + mat[9] * pz + mat[13],
        mat[2] * px + mat[6] * py + mat[10] * pz + mat[14],
      ];
      if (validateOnly) {
        if (out[0] < minX) minX = out[0];
        if (out[0] > maxX) maxX = out[0];
        if (out[1] < minY) minY = out[1];
        if (out[1] > maxY) maxY = out[1];
        if (out[2] < minZ) minZ = out[2];
        if (out[2] > maxZ) maxZ = out[2];
        if (
          !(
            Number.isFinite(Math.fround(out[0])) &&
            Number.isFinite(Math.fround(out[1])) &&
            Number.isFinite(Math.fround(out[2]))
          )
        )
          out.bad = true;
      }
      return out;
    };
    const tr = ([x, y, z]) => tr3(x, y, z);
    function tri(a, b, c) {
      const ux = b[0] - a[0],
        uy = b[1] - a[1],
        uz = b[2] - a[2],
        vx = c[0] - a[0],
        vy = c[1] - a[1],
        vz = c[2] - a[2];
      const nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      if (validateOnly) {
        const s = nx * nx + ny * ny + nz * nz;
        if (s < 1e-22) return;
        if (s < 1e-18 && Math.hypot(nx, ny, nz) < 1e-10) return;
        if (s < 1e-10) nearDegenerate = true;
        if (a.bad || b.bad || c.bad) invalid = true;
        vertexCount += 3;
        check(vertexCount <= 3 * 180000, "Model exceeds 180k triangles");
        return;
      }
      const len = Math.hypot(nx, ny, nz);
      if (len < 1e-10) return;
      vertexCount += 3;
      const inv = 1 / (len || 1),
        n0 = nx * inv,
        n1 = ny * inv,
        n2 = nz * inv;
      data.push(
        a[0], a[1], a[2], n0, n1, n2, s0, s1, s2, s3, s4, s5, s6,
        b[0], b[1], b[2], n0, n1, n2, s0, s1, s2, s3, s4, s5, s6,
        c[0], c[1], c[2], n0, n1, n2, s0, s1, s2, s3, s4, s5, s6,
      );
      check(data.length <= 13 * 3 * 180000, "Model exceeds 180k triangles");
    }
    function bridge(lo, hi) {
      for (let n = 0; n < lo.length; n++) {
        const k = (n + 1) % lo.length;
        tri(lo[n], hi[n], hi[k]);
        tri(lo[n], hi[k], lo[k]);
      }
    }
    const sides = p.sides ?? (look.facets || 12);
    check(
      Number.isInteger(sides) && sides >= 3 && sides <= 96,
      "Invalid sides",
    );
    const shape = p.shape || "box";
    if (shape === "ring") {
      const tube = p.tube ?? 0.09;
      check(tube > 0 && tube < 0.25, "Ring tube must be in (0, .25)");
      const cosA = [],
        sinA = [];
      for (let j = 0; j < sides; j++) {
        const a = (j * Math.PI * 2) / sides;
        cosA.push(Math.cos(a));
        sinA.push(Math.sin(a));
      }
      const hoop = (t) => {
        const r = 0.5 - tube + tube * Math.cos(t),
          y = tube * Math.sin(t),
          out = [];
        for (let j = 0; j < sides; j++) out.push(tr3(cosA[j] * r, y, sinA[j] * r));
        return out;
      };
      for (let k = 0; k < 8; k++)
        bridge(hoop((k * Math.PI) / 4), hoop(((k + 1) * Math.PI) / 4));
    } else {
      let loops;
      if (shape === "box") {
        const b = p.bevel ?? 0;
        check(
          Number.isFinite(b) && b >= 0 && b < 0.45,
          "Box bevel is a size fraction",
        );
        function box(y, s, r) {
          const l = s - r;
          return (
            r
              ? [
                  [s, -l],
                  [s, l],
                  [l, s],
                  [-l, s],
                  [-s, l],
                  [-s, -l],
                  [-l, -s],
                  [l, -s],
                ]
              : [
                  [s, -s],
                  [s, s],
                  [-s, s],
                  [-s, -s],
                ]
          ).map(([x, z]) => tr3(x, y, z));
        }
        loops = b
          ? [
              box(-0.5, 0.5 - b * 0.65, b * 0.35),
              box(b - 0.5, 0.5, b),
              box(0.5 - b, 0.5, b),
              box(0.5, 0.5 - b * 0.65, b * 0.35),
            ]
          : [box(-0.5, 0.5, 0), box(0.5, 0.5, 0)];
      } else if (shape === "prism") {
        // Convex outline, x,z pairs in normalized space
        let outline = p.outline;
        check(
          Array.isArray(outline) &&
            outline.length >= 3 &&
            outline.length <= 96 &&
            outline.every(
              (a) =>
                Array.isArray(a) && a.length === 2 && a.every(Number.isFinite),
            ),
          "Invalid outline",
        );
        const turns = outline.map(([x, y], i) => {
          const [a, b] = outline[(i + 1) % outline.length],
            [c, d] = outline[(i + 2) % outline.length];
          return (a - x) * (d - y) - (b - y) * (c - x);
        });
        if (turns.every((v) => v < 0)) outline = [...outline].reverse();
        else
          check(
            turns.every((v) => v > 0),
            "Use a convex ordered outline",
          );
        loops = [-0.5, 0.5].map((y) => outline.map(([x, z]) => tr3(x, y, z)));
      } else {
        let rows;
        if (shape === "ball") {
          const half = Math.max(4, Math.ceil(sides / 2));
          rows = Array.from({ length: half + 1 }, (_, i) => [
            -0.5 * Math.cos((i * Math.PI) / half),
            0.5 * Math.sin((i * Math.PI) / half),
          ]);
        } else if (shape === "lathe") rows = p.profile;
        else if (shape === "cylinder")
          rows = [
            [-0.5, 0.5],
            [0.5, (p.top ?? 1) / 2],
          ];
        else throw Error("Unknown shape " + shape);
        check(
          Array.isArray(rows) &&
            rows.length >= 2 &&
            rows.length <= 96 &&
            rows.every(
              (row, i) =>
                Array.isArray(row) &&
                row.length === 2 &&
                row.every(Number.isFinite) &&
                row[1] >= 0 &&
                (!i || row[0] >= rows[i - 1][0]),
            ),
          "Invalid lathe profile",
        );
        const cosA = [],
          sinA = [];
        for (let i = 0; i < sides; i++) {
          const a = (2 * Math.PI * i) / sides;
          cosA.push(Math.cos(a));
          sinA.push(Math.sin(a));
        }
        loops = rows.map(([y, r]) =>
          cosA.map((c, i) => tr3(c * r, y, sinA[i] * r)),
        );
      }
      for (let j = 1; j < loops.length; j++) bridge(loops[j - 1], loops[j]);
      const bottom = loops[0],
        top = loops.at(-1);
      for (let j = 1; j + 1 < bottom.length; j++) {
        tri(bottom[0], bottom[j], bottom[j + 1]);
        tri(top[0], top[j + 1], top[j]);
      }
    }
    check(vertexCount > start, "Empty part " + path);
    if (!validateOnly) {
      onPart?.(p, mat);
      groups.push({
        name: path,
        mat: p.mat,
        start,
        count: vertexCount - start,
      });
    }
  }
  expand({ ...transform, ref: name }, basis(), [], name);
  if (validateOnly) {
    check(vertexCount > 0 && !invalid, "Empty or invalid geometry " + name);
    return {
      vertices: null,
      groups,
      sockets,
      box: null,
      count: vertexCount,
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
      nearDegenerate,
    };
  }
  const vertices = new Float32Array(data);
  check(
    vertices.length > 0 && vertices.every(Number.isFinite),
    "Empty or invalid geometry " + name,
  );
  return { vertices, groups, sockets, box: bounds(vertices) };
}
// Validate a model without allocating its vertex buffer.
export function validateForm(models, name, look, transform = {}, collect = null) {
  return makeForm(models, name, look, transform, undefined, true, collect);
}
