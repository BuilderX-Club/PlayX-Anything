// Fit a still environment without moving the actor simulation or stretching pixels.
function backdropKit(name) {
  const source = backdropAssets[name];
  if (!source) throw Error("Unbundled backdrop: " + name);
  const img = new Image();
  img.src = source;
  const ready = img.decode();
  function paint(c, x, y, w, h, focusX = 0.5, focusY = 0.5) {
    if (!img.naturalWidth) return;
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const sw = w / scale,
      sh = h / scale;
    c.drawImage(
      img,
      (img.naturalWidth - sw) * focusX,
      (img.naturalHeight - sh) * focusY,
      sw,
      sh,
      x,
      y,
      w,
      h,
    );
  }
  // One local attachment, one uniformly scaled rigid part. A second point can
  // be sampled in caller coordinates, e.g. to put a prop against a moving lip.
  function part(
    c,
    box,
    at,
    width,
    { pivot = [0.5, 0.5], angle = 0, flip = false } = {},
  ) {
    const [sx, sy, sw, sh] = box,
      [x, y] = at;
    if (
      ![sx, sy, sw, sh, x, y, width, angle, ...pivot].every(Number.isFinite) ||
      !(sw > 0 && sh > 0 && width > 0 && sx >= 0 && sy >= 0) ||
      pivot.length !== 2
    )
      throw RangeError("Invalid part geometry");
    const height = (width * sh) / sw,
      sign = flip ? -1 : 1;
    if (img.naturalWidth) {
      if (sx + sw > img.naturalWidth || sy + sh > img.naturalHeight)
        throw RangeError("Part outside atlas");
      c.save();
      try {
        c.translate(x, y);
        c.rotate(angle);
        c.scale(sign, 1);
        c.drawImage(
          img,
          sx,
          sy,
          sw,
          sh,
          -pivot[0] * width,
          -pivot[1] * height,
          width,
          height,
        );
      } finally {
        c.restore();
      }
    }
    return (u, v) => {
      const a = (u - pivot[0]) * width * sign,
        b = (v - pivot[1]) * height;
      return [
        x + a * Math.cos(angle) - b * Math.sin(angle),
        y + a * Math.sin(angle) + b * Math.cos(angle),
      ];
    };
  }
  return { ready, paint, part };
}
