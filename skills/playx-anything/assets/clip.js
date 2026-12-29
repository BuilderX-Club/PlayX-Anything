// Only the packed art and its display timeline ship. No in-game decoding tools or URLs.
function clipKit() {
  const { frames, pivot, loop, hz, webp } = playxBakedClip;
  const image = new Image();
  image.src = "data:image/webp;base64," + webp;
  const ready = image.decode();
  const strip = poseKit(frames, { loop, hz });
  function draw(ctx, t, x, y, width, flip = false) {
    const sampled = strip.sample(t);
    if (image.naturalWidth) {
      const [sx, sy, w, h] = sampled.frame.box;
      const height = (width * h) / w;
      ctx.save();
      try {
        ctx.translate(x, y);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(
          image,
          sx,
          sy,
          w,
          h,
          -width * pivot[0],
          -height * pivot[1],
          width,
          height,
        );
      } finally {
        ctx.restore();
      }
    }
    return sampled;
  }
  return { ...strip, ready, draw };
}
