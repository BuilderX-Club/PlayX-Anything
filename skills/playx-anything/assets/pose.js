// Authored exposure sheets use integer simulation ticks, never display frame numbers.
// The owner supplies the time (or distance phase), chooses the pose and handles gameplay.
function poseKit(frames, { loop = true, hz = 60 } = {}) {
  if (
    !Array.isArray(frames) ||
    !frames.length ||
    typeof loop !== "boolean" ||
    !Number.isFinite(hz) ||
    hz <= 0
  )
    throw RangeError("Invalid exposure sheet");
  let total = 0;
  const cells = frames.map((frame) => {
    const ticks = frame?.ticks,
      start = total;
    if (
      !Number.isSafeInteger(ticks) ||
      ticks < 1 ||
      !Number.isSafeInteger((total += ticks))
    )
      throw RangeError("Expected positive whole pose ticks");
    return { frame, start, ticks };
  });
  function sample(seconds) {
    if (!Number.isFinite(seconds)) throw RangeError("Invalid pose time");
    const raw = Math.max(0, seconds) * hz;
    if (!Number.isFinite(raw)) throw RangeError("Pose time overflow");
    const t = Math.abs(raw - Math.round(raw)) < 1e-8 ? Math.round(raw) : raw;
    const done = !loop && t >= total;
    const local = loop ? t % total : Math.min(t, total);
    let low = 0,
      high = cells.length;
    while (high - low > 1) {
      const m = (low + high) >>> 1;
      if (cells[m].start <= local) low = m;
      else high = m;
    }
    const { frame, start, ticks } = cells[low];
    return { frame, index: low, u: (local - start) / ticks, done };
  }
  const duration = total / hz;
  function distance(travel, stride) {
    if (!(stride > 0 && Number.isFinite(stride)))
      throw RangeError("Invalid stride length");
    return sample((Math.abs(travel) / stride) * duration);
  }
  return { duration, sample, distance };
}
