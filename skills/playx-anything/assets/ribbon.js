// Sample a polyline in either direction at the same spatial resolution.
// Width is the full cross section. All units are in the caller's local space.
function ribbonKit(ctx) {
  function sample(points, spacing = 3, limit = 512) {
    if (
      !Number.isFinite(spacing) ||
      spacing <= 0 ||
      !Number.isInteger(limit) ||
      limit < 2 ||
      limit > 4096
    )
      throw RangeError("Invalid ribbon density");
    let distance = 0;
    const line = [];
    for (const [x, y] of points) {
      if (!Number.isFinite(x) || !Number.isFinite(y))
        throw RangeError("Invalid ribbon vertex");
      const prev = line.at(-1),
        d = prev ? Math.hypot(x - prev.x, y - prev.y) : 0;
      if (prev && d < 1e-6) continue;
      distance += d;
      line.push({ x, y, distance });
    }
    if (!distance) return [];
    const count = Math.min(
      limit - 1,
      Math.max(1, Math.ceil(distance / spacing)),
    );
    let j = 1;
    const path = Array.from({ length: count + 1 }, (_, k) => {
      const u = k / count,
        d = distance * u;
      while (j < line.length - 1 && line[j].distance < d) j++;
      const a = line[j - 1],
        b = line[j],
        t = (d - a.distance) / (b.distance - a.distance);
      return { u, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    });
    return path.map((p, k) => {
      const a = path[Math.max(0, k - 1)],
        b = path[Math.min(count, k + 1)];
      const angle =
        Math.hypot(b.y - a.y, b.x - a.x) < 1e-7
          ? Math.atan2(p.y - a.y, p.x - a.x)
          : Math.atan2(b.y - a.y, b.x - a.x);
      return { ...p, nx: -Math.sin(angle), ny: Math.cos(angle) };
    });
  }
  function paint(path, color, width, offset = 0) {
    if (path.length < 2) return;
    const edge = [];
    ctx.beginPath();
    for (const p of path) {
      const w = (typeof width === "function" ? width(p.u) : width) / 2;
      const bias = typeof offset === "function" ? offset(p.u) : offset;
      if (!(w >= 0 && Number.isFinite(w) && Number.isFinite(bias)))
        throw RangeError("Invalid ribbon section");
      ctx.lineTo(p.x + p.nx * (bias + w), p.y + p.ny * (bias + w));
      edge.push([p.x + p.nx * (bias - w), p.y + p.ny * (bias - w)]);
    }
    for (let i = edge.length - 1; i >= 0; i--) ctx.lineTo(...edge[i]);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }
  return { sample, paint };
}
