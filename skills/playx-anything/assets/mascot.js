// Local coordinates, explicit draw order. A part's children inherit its transform and clipping.
function mascotKit(c, { ink = "#142549", line = 7 } = {}) {
  const cache = new Map();
  const path = (d) => {
    if (typeof d !== "string") return d;
    if (!cache.has(d)) {
      if (cache.size >= 384) cache.clear();
      cache.set(d, new Path2D(d));
    }
    return cache.get(d);
  };
  function part(x, y, angle, sx, sy, draw) {
    c.save();
    try {
      c.translate(x, y);
      c.rotate(angle);
      c.scale(sx, sy);
      return draw();
    } finally {
      c.restore();
    }
  }
  function clip(d, draw) {
    c.save();
    try {
      c.clip(path(d));
      return draw();
    } finally {
      c.restore();
    }
  }
  function shade(y0, y1, ...stops) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    stops.forEach((col, i) =>
      Array.isArray(col)
        ? g.addColorStop(...col)
        : g.addColorStop(i / Math.max(1, stops.length - 1), col),
    );
    return g;
  }
  function paint(d, fill, stroke = ink, w = line) {
    d = path(d);
    c.lineJoin = "round";
    c.lineCap = "round";
    if (fill) {
      c.fillStyle = fill;
      c.fill(d);
    }
    if (stroke && w > 0) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke(d);
    }
    return d;
  }
  function oval(x, y, w, h, fill, stroke = null, l = line, rot = 0) {
    const d = new Path2D();
    d.ellipse(x, y, w, h, rot, 0, Math.PI * 2);
    return paint(d, fill, stroke, l);
  }
  function star(
    x,
    y,
    outer,
    fill,
    stroke = null,
    l = line,
    points = 5,
    ratio = 0.52,
    angle = -Math.PI / 2,
  ) {
    const d = new Path2D();
    for (let j = 0; j < 2 * points; j++) {
      const a = angle + (j * Math.PI) / points,
        r = j % 2 ? outer * ratio : outer;
      if (j) d.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
      else d.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    d.closePath();
    paint(d, fill, stroke, l);
  }
  // Radius is half of nominal eye height. Keep the catchlight on the light-source side.
  function eye(
    x,
    y,
    r,
    {
      open = 1,
      ratio = 0.77,
      lookX = 0,
      lookY = 0,
      tilt = 0,
      iris = ["#1e2956", "#1f80bf", "#76fbe6"],
      lashes = 0,
      squint = 1,
      side = 1,
    } = {},
  ) {
    const k = Math.max(0, Math.min(1, open));
    part(x, y, tilt, r / 40, r / 40, () => {
      if (k < 0.15) {
        c.save();
        c.scale(1, squint);
        paint("M-25 5Q-3 -18 25 5", null, ink, 8);
        c.restore();
        return;
      }
      const mask = oval(0, 0, 40 * ratio, 40 * k, "#fffdf7", ink, 5);
      clip(mask, () => {
        const a = Math.max(-1, Math.min(1, lookX)) * 12,
          b = Math.max(-1, Math.min(1, lookY)) * 9;
        oval(a, b, 34 * ratio, 39, shade(-29, 39, ...iris), ink, 3);
        oval(a, b - 8, 22 * ratio, 24, ink);
        oval(a - 8, b - 18, 9.6, 11.7, "white");
        oval(a + 12, b - 5, 4, 4, "white");
        star(a + 4, b + 22, 9, "#fffdeb", null, 0, 4, 0.36);
        oval(a - 12, b + 17, 2.6, 3, "#fffce8");
        oval(0, -51, 56, 32, "#37328018");
        oval(a - 9, b - 16, 10, 10.5, "#fff");
        oval(a + 12, b + 1, 3.4, 3.4, "#fff");
      });
      paint(mask, null, ink, 4.5);
      if (lashes)
        part(0, 0, 0, side * ratio, k, () => {
          paint(
            "M-38 -9C-35 -42 14 -56 37 -19Q43 -15 49 -26Q50 -9 34 -8Q13 -47 -18 -28Q-31 -21 -38 -9Z",
            ink,
            ink,
            3,
          );
          if (lashes > 1)
            paint("M20 -31Q35 -31 38 -44Q42 -27 31 -25", ink, ink, 3);
        });
    });
  }
  return { part, clip, shade, paint, oval, star, eye };
}
