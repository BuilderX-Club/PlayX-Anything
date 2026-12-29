// PCHIP-like interpolation for numeric channels. Time in seconds, angles unwrapped
// by the author. Discrete poses, contacts and gameplay state never interpolate.
function tweenKit(rows) {
  if (
    !Array.isArray(rows) ||
    rows.length < 2 ||
    !Array.isArray(rows[0]) ||
    rows[0].length < 2
  )
    throw RangeError("Supply at least two timed keys");
  const keys = rows.map((r, i) => {
    if (
      !Array.isArray(r) ||
      r.length !== rows[0].length ||
      !r.every(Number.isFinite) ||
      r[0] < 0 ||
      (i && r[0] <= rows[i - 1][0])
    )
      throw RangeError("Invalid or unordered motion keys");
    return r.slice();
  });
  const last = keys.length - 1;
  const spans = keys.slice(1).map((r, i) => r[0] - keys[i][0]);
  const slopes = spans.map((h, i) =>
    keys[i].slice(1).map((v, j) => (keys[i + 1][j + 1] - v) / h),
  );
  const tangent = keys.map((r, i) =>
    r.slice(1).map((_, j) => {
      if (i === 0 || i === last) return slopes[i === 0 ? 0 : last - 1][j];
      const a = slopes[i - 1][j],
        b = slopes[i][j];
      if (a * b <= 0) return 0;
      const w1 = spans[i - 1] + 2 * spans[i],
        w2 = 2 * spans[i - 1] + spans[i];
      return (w1 + w2) / (w1 / a + w2 / b);
    }),
  );
  function sample(t) {
    if (!Number.isFinite(t)) throw RangeError("Invalid sample time");
    if (t <= keys[0][0]) return keys[0].slice(1);
    if (t >= keys[last][0]) return keys[last].slice(1);
    let i = 0,
      hi = last;
    while (hi - i > 1) {
      const m = (hi + i) >>> 1;
      if (keys[m][0] <= t) i = m;
      else hi = m;
    }
    const h = spans[i],
      u = (t - keys[i][0]) / h,
      v = 1 - u;
    return keys[i]
      .slice(1)
      .map(
        (x, j) =>
          x +
          (keys[hi][j + 1] - x) * u * u * (1 + 2 * v) +
          h * u * v * (v * tangent[i][j] - u * tangent[hi][j]),
      );
  }
  return { sample, duration: keys[last][0] - keys[0][0] };
}
