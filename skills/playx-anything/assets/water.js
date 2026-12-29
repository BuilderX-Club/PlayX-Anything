// Composite a reflection of the already drawn shore. Draw foreground props afterwards.
// Coordinates use backing pixels. Reuse the same scratch surface across frames.
function reflectionBand(
  canvas,
  { horizon, depth, tint, opacity = 0.8, ripple = 1, stride = 2 },
) {
  const width = canvas.width,
    height = canvas.height - horizon;
  if (
    !Number.isInteger(horizon) ||
    horizon <= 0 ||
    height <= 0 ||
    !(depth > 0 && depth <= horizon) ||
    !Number.isInteger(stride) ||
    stride < 1
  )
    throw RangeError("Invalid water band");
  const scratch = document.createElement("canvas");
  scratch.width = width;
  scratch.height = height;
  const buffer = scratch.getContext("2d");
  const ctx = canvas.getContext("2d");
  return (seconds) => {
    buffer.setTransform(1, 0, 0, -1, 0, height);
    buffer.clearRect(0, 0, width, height);
    buffer.drawImage(
      canvas,
      0,
      horizon - depth,
      width,
      depth,
      0,
      0,
      width,
      height,
    );
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = tint;
    ctx.fillRect(0, horizon, width, height);
    ctx.globalAlpha = opacity;
    for (let y = 0; y < height; y += stride) {
      const scale = 1 + (8 * y) / height;
      const wave =
        Math.sin(y * 42 + seconds * 2) +
        Math.sin(y * 0.43 + seconds * 1.9) +
        Math.cos(y * 0.7 - seconds * 2.7);
      const shift = wave * scale * ripple;
      const h = Math.min(stride, height - y);
      ctx.drawImage(scratch, 0, y, width, h, shift, horizon + y, width, h);
    }
    ctx.restore();
  };
}
