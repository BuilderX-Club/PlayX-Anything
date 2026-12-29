// Pure motion sampling. A scene supplies its clock and world-space geometry.
// No renderer, frame rate, game IDs, asset paths or input bindings are assumed.
export function motionKit({ reduced = false, seed = 1 } = {}) {
  const { sin, cos, PI, hypot, min, max, sqrt } = Math;
  const clip = (v, a = 0, b = 1) => max(a, min(b, v));
  const smooth = (u) => ((u = clip(u)), u * u * (3 - 2 * u));
  const mix = (a, b, u) => a + (b - a) * u;
  const cycle = (u) => u - Math.floor(u);
  function point(a, b, u) {
    return [mix(a[0], b[0], u), mix(a[1], b[1], u)];
  }
  // The tip reaches the nearest feasible position, including inside the
  // annulus. No stretching, even at a coincident target.
  function chain(base, goal, lengths, side = 1) {
    const [a, b] = lengths;
    if (
      ![...base, ...goal, a, b, side].every(Number.isFinite) ||
      a <= 0 ||
      b <= 0
    )
      throw RangeError("Invalid joint geometry");
    const dx = goal[0] - base[0],
      dy = goal[1] - base[1],
      r = hypot(dx, dy);
    const ux = r ? dx / r : 1,
      uy = r ? dy / r : 0,
      d = clip(r, Math.abs(a - b), a + b);
    const x = d ? (d * d + a * a - b * b) / (2 * d) : 0;
    const h = (side < 0 ? -1 : 1) * sqrt(max(0, a * a - x * x));
    return {
      base,
      joint: [base[0] + x * ux - h * uy, base[1] + x * uy + h * ux],
      tip: [base[0] + d * ux, base[1] + d * uy],
      reachable: Math.abs(d - r) < 1e-6,
    };
  }
  // Distance, not time, drives the foot cycle. During stance, compensating
  // for root displacement keeps the contacted point fixed in world space.
  function plant(distance, { stride, lift, offset = 0, stance = 0.55 }) {
    if (!(stride > 0 && stance > 0 && stance < 1))
      throw RangeError("Invalid gait");
    const phase = cycle(distance / stride + offset),
      u = clip((phase - stance) / (1 - stance));
    return {
      x: stride * (stance / 2 - phase + smooth(u)),
      y: -lift * sin(PI * u),
      grounded: phase <= stance,
      cycleIndex: Math.floor(distance / stride + offset),
      swing: u,
    };
  }
  // Keep horizontal support anchors in world space. Transfer back to the
  // authored path during swing. Allocate one tracker per independent actor.
  function support() {
    const pins = new Map();
    function resolve(id, { x, grounded, cycleIndex, swing, limit }) {
      let pin = pins.get(id);
      if (!pin || pin.cycle !== cycleIndex || Math.abs(pin.x - x) > limit) {
        pin = { x, cycle: cycleIndex, offset: 0 };
        pins.set(id, pin);
      }
      if (grounded) {
        pin.offset = pin.x - x;
        return pin.x;
      }
      return x + pin.offset * (1 - smooth(swing));
    }
    return { resolve, clear: () => pins.clear() };
  }
  // A single event clock synchronizes a joint, an attached item, release
  // and the consequence. A missed target can use the same timing.
  function beat(age, { contact = 0.26, hold = 0.08, end = 0.81 } = {}) {
    if (!(contact > 0 && hold >= 0 && end > contact + hold))
      throw RangeError("Invalid cue timing");
    const release = contact + hold;
    const reach =
      age < 0
        ? 0
        : age < contact
          ? smooth(age / contact)
          : 1 - smooth((age - release) / (end - release));
    return {
      reach,
      holding: age >= contact && age < release,
      arrived: age >= contact,
      anticipation:
        !reduced && age > 0 && age < contact ? sin((PI * age) / contact) : 0,
      impact:
        age < contact || age >= end
          ? 0
          : 1 - smooth((age - contact) / (end - contact)),
      settle:
        reduced || age < release
          ? 0
          : sin(PI * clip((age - release) / (end - release))),
    };
  }
  function flight(from, to, u, height = 0) {
    u = clip(u);
    const p = point(from, to, u);
    p[1] -= reduced ? 0 : height * 4 * u * (1 - u);
    return p;
  }
  function random(index) {
    let n = Math.imul((seed | 0) ^ index, 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  // Analytic paths are reproducible on seek, replay and pause.
  function drift(
    index,
    time,
    { bounds: [x, y, w, h], velocity: [vx, vy], spread = 0.3, sway = 0 },
  ) {
    const t = reduced ? 0 : time * (1 + (random(index * 3) - 0.5) * spread);
    return [
      x +
        w * cycle(random(index * 3 + 1) + (t * vx) / w) +
        sway * sin(t + index),
      y + h * cycle(random(index * 3 + 2) + (t * vy) / h),
    ];
  }
  function socket([x, y], [dx, dy], angle = 0, scale = 1) {
    return [
      x + scale * (dx * cos(angle) - dy * sin(angle)),
      y + scale * (dy * cos(angle) + dx * sin(angle)),
    ];
  }
  // The prop owns a local grip point. The hand owns the world position.
  function attach(hand, grip = [0, 0], angle = 0, scale = 1) {
    const offset = socket([0, 0], grip, angle, scale);
    const origin = [hand[0] - offset[0], hand[1] - offset[1]];
    return {
      origin,
      at: (local) => socket(origin, local, angle, scale),
      draw: (ctx, paint) => place(ctx, origin, angle, paint, scale),
    };
  }
  // Sample a continuous loop. The phase is in turns; the tangent gives the
  // direction of travel without a position jump at the lap boundary.
  function ovalTrack(center, radii, phase) {
    const a = phase * 2 * PI;
    return {
      x: center[0] - radii[0] * cos(a),
      y: center[1] + radii[1] * sin(a),
      dir: sin(a) >= 0 ? 1 : -1,
      depth: (1 + sin(a)) / 2,
    };
  }
  // Keep only the release position, never a live reference to the thrower.
  function transfer({ ease = false } = {}) {
    let start, when, duration, height;
    function release(position, now, seconds, arc = 0) {
      if (!(seconds > 0 && Number.isFinite(seconds)))
        throw RangeError("Invalid flight time");
      start = position.slice();
      when = now;
      duration = seconds;
      height = arc;
    }
    function sample(destination, now) {
      if (!start || now >= when + duration) return destination.slice();
      const progress = (now - when) / duration;
      return flight(
        start,
        destination,
        ease ? smooth(progress) : progress,
        height,
      );
    }
    return {
      release,
      sample,
      reset() {
        start = null;
      },
    };
  }
  function place(ctx, [x, y], angle, paint, scale = 1) {
    ctx.save();
    try {
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      paint(ctx);
    } finally {
      ctx.restore();
    }
  }
  function layers(list) {
    for (const item of [...list].sort((a, b) => a.depth - b.depth)) item.draw();
  }
  // Scene-defined clips, actors and channels. Replacing a clip only interrupts
  // its own channel. Sampling has no callbacks or frame-dependent side effects.
  function clipProgress(age, { contact = 0.26, hold = 0.08, end }) {
    return clip((age - contact - hold) / (end - contact - hold));
  }
  function timeline(clips) {
    const events = new Map();
    for (const [id, clip] of Object.entries(clips)) {
      if (!Number.isFinite(clip.end) || !(clip.end > 0))
        throw RangeError("Missing duration: " + id);
      beat(0, clip);
    }
    function start(channel, name, when, data = {}) {
      if (!Object.hasOwn(clips, name) || !Number.isFinite(when))
        throw Error("Unknown clip or invalid start");
      events.set(channel, { name, when, data });
    }
    function sample(channel, now) {
      const item = events.get(channel);
      if (!item) return null;
      const { when, name, data } = item,
        age = now - when,
        clip = clips[name];
      if (age < 0 || age >= clip.end) return null;
      return {
        name,
        data,
        age,
        phase: age / clip.end,
        afterRelease: clipProgress(age, clip),
        ...beat(age, clip),
      };
    }
    return {
      start,
      sample,
      stop: (channel) => events.delete(channel),
      clear: () => events.clear(),
    };
  }
  return {
    timeline,
    clip,
    cycle,
    smooth,
    mix,
    point,
    plant,
    support,
    chain,
    beat,
    flight,
    random,
    drift,
    socket,
    attach,
    transfer,
    ovalTrack,
    place,
    layers,
    reduced,
  };
}
