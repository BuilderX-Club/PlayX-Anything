// A presentation clock in seconds. It never changes the game clock or interprets player input.
function feedbackKit({
  reduced = false,
  capacity = 100,
  random = Math.random,
} = {}) {
  const pulses = new Map(),
    particles = [];
  const limit = Math.max(0, Math.min(512, Math.floor(capacity)));
  function pulse(id, duration = 0.2, strength = 1) {
    if (!(
      duration > 0 &&
      Number.isFinite(duration) &&
      Number.isFinite(strength)
    ))
      return;
    pulses.set(id, { time: 0, duration, strength });
  }
  function sample(id, shape = "impact", essential = false) {
    const e = pulses.get(id);
    if (!e || (reduced && !essential)) return 0;
    const x = e.time / e.duration;
    // An immediate strike and a short, bounded return. A late reaction can use a separate pulse.
    return (
      e.strength *
      (shape === "spring"
        ? Math.cos(x * 8.4) * (1 - x) ** 3
        : shape === "swell"
          ? Math.sin(x * Math.PI)
          : (1 - x) ** 2)
    );
  }
  function emit(
    x,
    y,
    {
      count = 8,
      cone = Math.PI * 2,
      angle = -Math.PI / 2,
      speed = 135,
      life = 0.38,
      gravity = 290,
      kind = "spark",
      palette = ["white"],
      size = 9,
    } = {},
  ) {
    if (reduced || !limit || !(life > 0)) return;
    for (let i = 0; i < Math.min(count, limit); i++) {
      const a = angle + (random() - 0.5) * cone,
        v = speed * (0.45 + random() * 0.65),
        ttl = life * (0.72 + random() * 0.45);
      if (particles.length >= limit) particles.shift();
      particles.push({
        x,
        y,
        kind,
        gravity,
        dx: Math.cos(a) * v,
        dy: Math.sin(a) * v,
        angle: a,
        spin: random() * 12 - 6,
        size: size * (0.4 + 0.67 * random()),
        color: palette[Math.floor(random() * palette.length)],
        ttl,
        time: 0,
      });
    }
  }
  function tick(dt) {
    if (!(dt > 0 && Number.isFinite(dt))) return;
    for (const [name, e] of pulses)
      if ((e.time += dt) >= e.duration) pulses.delete(name);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.time += dt;
      if (p.time >= p.ttl) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.dx * dt;
      p.y += p.dy * dt + 0.5 * p.gravity * dt * dt;
      p.dy += p.gravity * dt;
      p.angle += p.spin * dt;
    }
  }
  function clear() {
    particles.length = 0;
    pulses.clear();
  }
  return { pulse, sample, emit, tick, clear, particles };
}
