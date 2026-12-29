// A per-performer dynamics controller. All targets use world coordinates,
// seconds and a continuous facing from -1 (left) through 0 (front) to +1.
export function actingKit(motion) {
  const states = new Map();
  const { clip, smooth, random } = motion;
  function follow(pair, goal, omega, damping, dt) {
    // Bounded substeps keep the response stable through dropped frames.
    pair.v +=
      (omega * omega * (goal - pair.x) - 2 * damping * omega * pair.v) * dt;
    pair.x += pair.v * dt;
  }
  const joint = (x = 0) => ({ x, v: 0 });
  function sample(key, o) {
    const {
      time = 0,
      x = 0,
      y = 0,
      height = 100,
      dir = 1,
      seed = 0,
      reach = 0,
      mood = 0,
      talk = 0,
      lookAt,
      wind = 0,
      step = false,
      design: d = {},
    } = o;
    const {
      turn = 0.44,
      weight = 0.6,
      swing = 0.5,
      stiffness = 13,
      damping = 0.76,
      expression = 0.78,
      rate = 1,
    } = d.acting || {};
    if (!(
      turn > 0 &&
      rate > 0 &&
      rate <= 3 &&
      height > 0 &&
      Number.isFinite(time)
    ))
      throw new RangeError(
        "Positive turn, height and blink rate (up to 3) required",
      );
    const sign = dir < 0 ? -1 : 1;
    const unit = Math.max(height * 0.01, 0.01);
    const focus = o.attention || lookAt;
    const attention = focus ? clip((focus[0] - x) / (unit * 44), -1, 1) : sign;
    const glance = o.attention ? attention : sign;
    const looking =
      o.attention && Math.abs(glance) > 0.38 ? Math.sign(glance) : sign;
    const body = clip(
      o.bodyFacing ?? (step || reach > 0.12 ? sign : looking),
      -1,
      1,
    );
    // If hands or stride lock the body, acknowledge a target behind the
    // actor with a front view instead of turning the neck through 180 degrees.
    const facing = clip(
      o.headFacing ?? (body * glance < -0.36 ? 0 : glance),
      -1,
      1,
    );
    const instant = motion.reduced;
    let s = states.get(key);
    const reset =
      !s ||
      time < s.time ||
      time - s.time > 0.4 ||
      Math.hypot(x - s.x, y - s.y) > height * 1.6;
    if (reset) {
      s = {
        time,
        x,
        y,
        seed,
        vx: 0,
        vy: 0,
        lean: reach,
        eyes: joint(attention),
        head: joint(sign),
        chest: joint(sign),
        hips: joint(sign),
        smile: joint(mood),
        jaw: joint(talk),
        hem: joint(),
        tassel: joint(),
        sleeve: joint(),
        bag: joint(),
        tip: joint(),
      };
      states.set(key, s);
    }
    const elapsed = time - s.time;
    if (!elapsed && !reset && !instant) return s.frame;
    if (instant) {
      s.eyes = joint(attention);
      s.head = joint(facing);
      s.chest = joint(body);
      s.hips = joint(body);
      s.smile = joint(mood);
      s.jaw = joint(talk);
    } else if (elapsed > 0) {
      const count = Math.ceil(elapsed * 120),
        delta = elapsed / count;
      const vx = clip((x - s.x) / unit / elapsed, -320, 320),
        vy = clip((y - s.y) / unit / elapsed, -270, 270);
      const leanRate = clip((reach - s.lean) / elapsed, -7, 7);
      const pace = clip(4.7 / turn, 5, 22);
      for (let k = 0; k < count; k++) {
        const ax = vx - s.vx,
          ay = vy - s.vy;
        s.vx += ax * (1 - Math.exp(-delta * 13));
        s.vy += ay * (1 - Math.exp(-delta * 14));
        follow(s.eyes, attention, 42, 1, delta);
        follow(s.head, facing, pace * 1.45, 0.86, delta);
        follow(s.chest, body, pace * (1 + reach), 0.96, delta);
        follow(s.hips, s.chest.x, pace * 0.95, 1, delta);
        follow(s.smile, mood, 20 * rate, 0.84, delta);
        follow(s.jaw, clip(talk), 31 * rate, 1, delta);
        // Local fabric attachment points travel in world space. A turn, a gust,
        // accelerating from rest and a sudden stop each have a different drive.
        const breeze =
          wind +
          0.15 * Math.sin(time * 3.1 + s.seed * 5) +
          0.055 * Math.sin(time * 6.7);
        const drag = clip(
          breeze -
            s.vx / 255 -
            ax / 163 -
            s.chest.v * 0.045 -
            leanRate * sign * 0.045,
          -1.5,
          1.5,
        );
        const w = clip(stiffness, 4, 36),
          z = clip(damping, 0.45, 1.45);
        follow(s.hem, drag * swing, w, z, delta);
        follow(
          s.bag,
          (-ax / 152 - 0.04 * s.hips.v) * swing,
          w * 0.78,
          z + 0.08,
          delta,
        );
        follow(
          s.sleeve,
          (ay / 185 + leanRate * 0.15) * swing,
          w * 1.48,
          z,
          delta,
        );
        follow(s.tassel, (drag - s.chest.x * 0.5) * swing, w * 1.12, z, delta);
        follow(s.tip, s.tassel.x, w * 0.81, z, delta);
      }
    }
    Object.assign(s, { time, x, y, lean: reach });
    const yaw = clip(s.head.x, -1, 1),
      torso = clip(s.chest.x, -1, 1),
      hip = clip(s.hips.x, -1, 1);
    const pivot = instant ? 0 : clip(Math.abs(s.hips.v) * turn * 0.16);
    const emotion = clip(s.smile.x, -1, 1);
    const period = 3.38 / rate,
      idx = Math.floor(time / period);
    const offset =
      time -
      period * (idx + 0.26 + 0.48 * random(idx + Math.round(s.seed * 103)));
    const blink = instant
      ? 0
      : smooth((offset + 0.08) * 15) * (1 - smooth((offset - 0.03) * 9));
    const close = instant
      ? 0
      : clip(
          Math.max(
            blink,
            pivot * 0.77,
            Math.max(0, emotion) * expression * 0.64,
          ),
        );
    return (s.frame = {
      eyes: clip(s.eyes.x, -1, 1),
      yaw,
      torso,
      hip,
      pivot,
      front: Math.abs(yaw) < 0.54,
      headDir: yaw < 0 ? -1 : 1,
      bodyDir: torso < 0 ? -1 : 1,
      nod:
        (instant ? 0 : clip(s.head.v, -10, 10) * 0.009) +
        emotion * 0.086 * expression,
      excitement: emotion * expression,
      blink: close,
      jaw: clip((0.95 * s.jaw.x + Math.abs(emotion) * 0.2) * expression),
      hem: s.hem.x,
      bag: s.bag.x,
      sleeve: s.sleeve.x,
      tail: s.tassel.x,
      tip: s.tip.x,
      dip: instant
        ? 0
        : weight * (pivot * 2.6 + clip(Math.abs(s.vx) * 0.005) * 0.85),
    });
  }
  return {
    sample,
    reset: (key) => (key === undefined ? states.clear() : states.delete(key)),
  };
}
