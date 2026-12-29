// Optional Canvas skin over motionKit. World units, seconds, ground anchors.
// Pass an independent face renderer or accessory renderer for another cast.
export function puppetKit(c, m) {
  const { sin, cos, PI } = Math;
  const ink = "#2c1b2c",
    cream = "#ffefc9";
  const ellipse = (x, y, w, h, fill, edge = null, angle = 0) => {
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.lineWidth = 1.2;
      c.strokeStyle = edge;
      c.stroke();
    }
  };
  function path(fill, d, edge = ink, w = 1.3) {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (edge) {
      c.lineWidth = w;
      c.strokeStyle = edge;
      c.stroke(p);
    }
  }
  function stroke(a, b, width, color) {
    c.lineCap = "round";
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  }
  function volume(color, r) {
    let g = c.createLinearGradient(-r * 0.7, -r, r * 0.72, r * 0.55);
    g.addColorStop(0, cream);
    g.addColorStop(0.33, color);
    g.addColorStop(0.63, color);
    g.addColorStop(1, ink);
    return g;
  }
  function limb(chain, color, width, tip) {
    const { base, joint, tip: end } = chain;
    for (const [add, col] of [
      [2, ink],
      [0, color],
    ]) {
      stroke(base, joint, width + add, col);
      stroke(joint, end, width - 1 + add, col);
    }
    stroke(
      m.point(base, joint, 0.1),
      m.point(base, joint, 0.77),
      width * 0.23,
      "#fff9cd55",
    );
    stroke(
      m.point(joint, end, 0.67),
      m.point(joint, end, 0.78),
      width + 0.3,
      cream,
    );
    ellipse(...end, 4.8, 4.4, tip, ink);
  }
  function head(o) {
    const { kind, hat, hair, skin, coat, trim, blink, look, mood, talk, time } =
      o;
    const furry = kind === "bear" || kind === "rabbit" || kind === "fox";
    const face = furry ? hair : skin;
    if (kind === "rabbit" || kind === "bear" || kind === "fox") {
      for (let s of [-1, 1]) {
        const k = kind === "rabbit" ? 19 : 8;
        const a = s * 0.23 + 0.11 * sin(time * 3 + s);
        ellipse(s * 13, -16 - k * 0.5, 7.3, k, face, ink, a);
        ellipse(s * 13, -16 - k * 0.5, 4, k * 0.7, "#da8b74", null, a);
      }
    }
    if (kind === "human") {
      ellipse(-3, -2, 21, 22, hair, ink);
      if (hat === "goggles" || hat === "phones" || hat === "bun") {
        for (let j = 0; j < 8; j++)
          ellipse(
            -18 + cos((j * PI) / 4) * 8,
            -15 + sin((j * PI) / 4) * 9,
            9,
            10,
            hair,
            ink,
          );
        path(
          null,
          "M-27 -20Q-28 -28 -20 -28M-18 -29Q-11 -33 -9 -26",
          "#fff1cd50",
          1.4,
        );
      }
    }
    if (kind === "helmet") {
      ellipse(0, 0, 26, 26, "#8dd1d6d0", ink);
      ellipse(0, 1, 22, 22, "#25455f", cream);
    }
    ellipse(2, 0, 19, 18.7, volume(face, 23), ink);
    if (kind === "human") path(null, "M7 4L8.2 6 6 6.4", "#942f3670", 0.68);
    if (kind === "human" || kind === "helmet") {
      path(
        hair,
        "M-18 5Q-26 -18 -4 -21Q15 -24 21 -6Q11 -7 7 -13Q7 -8 -5 -6L-2 -11Q-8 -7 -11 5L-15 9Z",
      );
      path(null, "M-14 -7Q-10 -17 4 -17M-6 -8L2 -15", "#fff6ca54", 1.4);
      ellipse(-14, 4, 4, 5, skin, ink);
      ellipse(-14, 7, 1.5, 2, trim);
    }
    for (let s of [-1, 1]) {
      let x = 6 + 8 * s;
      ellipse(x, 8, 4.4, 2.5, "#ef706663");
      if (blink || mood > 0.55)
        path(null, "M" + (x - 2.6) + " 3q2.7 -4 5.4 0", ink, 1.6);
      else {
        ellipse(x + look * 1.4, 1.5, 2.65, 3.9, ink);
        ellipse(x + look * 1.4, 3, 1.8, 1.4, "#69362f");
        ellipse(x + look * 1.4 + 0.65, 0.15, 0.86, 1.13, "#fff");
      }
      stroke(
        [x - 2.4, -5 + s * mood * 2],
        [x + 2.7, -5 - s * mood * 2],
        1.25,
        ink,
      );
    }
    if (furry) {
      ellipse(6, 9, 8, 6, cream);
      ellipse(6, 7, 3.4, 2.2, ink);
    }
    if (hat === "scholar") {
      path(hair, "M6 8Q2 7 -3 11L1 11L6 9L14 11L12 9Z", null);
      path(hair, "M0 16Q5 21 11 16Q10 24 4 27Q6 23 0 16Z", null);
    }
    if (kind === "bird") {
      path("#f9b23f", "M7 5Q21 1 40 8Q22 12 18 15L7 11Z");
      path("#ffe27e", "M7 5Q18 -1 39 7L7 7Z");
    } else if (talk > 0.33) ellipse(6, 11, 2.6, 1 + talk * 2, ink);
    else
      path(
        null,
        mood < -0.35 ? "M3 13Q6 9 10 13" : "M3 10Q6 14 10 10",
        ink,
        1.35,
      );
    if (hat === "bun" || hat === "scholar") {
      for (let s of [-1, 1]) ellipse(6 + 8 * s, 2, 6.5, 5.8, "#faffff2b", ink);
      stroke([4, 1], [8, 1], 1.4, ink);
      stroke([-9, 2], [-14, -1], 1.2, ink);
    }
    if (hat === "mushroom") {
      path(
        volume(trim, 28),
        "M-27 -5C-30 -16 -17 -31 0 -31S31 -16 27 -5Q26 0 16 -3Q0 -8 -17 -3Q-26 0 -27 -5Z",
      );
      for (let [x, y, r] of [
        [-17, -12, 4],
        [-7, -24, 5],
        [6, -15, 4],
        [15, -21, 3],
        [21, -10, 2.8],
      ])
        ellipse(x, y, r, r * 0.74, cream);
    } else if (hat === "cap" || hat === "hardhat") {
      path(volume(coat, 28), "M-20 -7Q-25 -26 -5 -26Q16 -28 19 -9L2 -10Z");
      path(trim, "M-19 -8Q7 -14 27 -9Q24 -4 5 -6L-18 -3Z");
      ellipse(2, -16, 4, 4, "#ffcf67", ink);
    } else if (hat === "scholar") {
      path(coat, "M-21 -12L-28 -29Q-17 -39 -2 -36L14 -16L-8 -9Z");
      path(trim, "M-21 -11Q0 -24 17 -13L16 -7Q-2 -13 -18 -3Z");
      path(cream, "M-9 -22l3 -5 4 4 -3 5Z");
    } else if (hat === "phones") {
      path(null, "M-21 3Q-24 -33 9 -21", ink, 6);
      path(null, "M-21 3Q-24 -33 9 -21", trim, 3);
      ellipse(-15, 1, 9, 11, trim, ink);
      ellipse(-15, 1, 5, 7, coat, ink);
    } else if (hat === "goggles") {
      for (let s of [-1, 1]) {
        ellipse(s * 9, -17, 9, 7, trim, ink);
        ellipse(s * 9, -17, 6, 5, "#294456", ink);
        stroke([s * 9 - 2, -18], [s * 9 + 1, -20], 2, cream);
      }
    }
    if (kind === "helmet") {
      path(null, "M-20 -9Q-15 -21 -5 -21", "#edfffcaa", 3);
      ellipse(17, 11, 3, 6, "#fff6", null, 0.7);
    }
    if (furry) {
      for (let j = 0; j < 55; j++) {
        let a = j * 2.4,
          r = 12 + m.random(j) * 6,
          x = 2 + cos(a) * r,
          y = sin(a) * r;
        stroke([x, y], [x + 1.3, y - 1.5], 0.52, "#fff7ce88");
      }
    }
  }
  function pose(o) {
    const {
      x,
      y,
      height = 100,
      dir = 1,
      time = 0,
      travel = 0,
      step = false,
      seed = 0,
      reach = 0,
      aim,
      lookAt,
      mood = 0,
      body = 1,
      legs = [18, 17],
      arms = [16, 16],
      stride = 32,
      shoulderSpan = 9,
      hipSpan = 5,
      lift = 8,
      breath = 1,
    } = o;
    const u = height / 100,
      clock = m.reduced ? 0 : time,
      phi = clock * 3.1 + seed;
    const local = (p) => [((p[0] - x) / u) * dir, (p[1] - y) / u],
      world = (p) => [x + p[0] * u * dir, y + p[1] * u];
    const dist = travel / u;
    const strideAngle = (dist * 2 * PI) / stride;
    const breathing = sin(phi) * breath,
      walk = step ? sin(strideAngle) : 0;
    const turn = o.turn;
    const screen = turn ? turn.torso * dir : 1;
    const pelvis = turn ? turn.hip * dir : 1;
    const broad = 1 - Math.abs(screen);
    const gait = o.gait || {};
    const walking = step && !o.roller && gait.enabled !== false;
    const hip = [
      1.8 * breathing * pelvis,
      -4 -
        (legs[0] + legs[1]) * (walking ? 0.95 : 0.88) +
        (step ? 1.15 * cos(strideAngle * 2) : 0) -
        mood * 1.6 +
        (turn?.dip || 0),
    ];
    const feet = [-1, 1].map((s, j) => {
      let foot = step
        ? m.plant(dist, { stride, lift, offset: j / 2 })
        : { x: s * 10, y: 0 };
      if (turn) {
        const front = 1 - Math.abs(pelvis);
        foot.x = step
          ? foot.x * pelvis + s * dir * 11 * front
          : s * dir * (10 + front);
        if (!step) foot.y -= turn.pivot * (s * pelvis > 0 ? 3 : 1.2);
      }
      const rootX =
        hip[0] +
        s *
          (turn && !step ? dir : 1) *
          hipSpan *
          (1 + 0.34 * (1 - Math.abs(pelvis)));
      if (walking && o.support) {
        const pinned = o.support.resolve(j, {
          ...foot,
          x: x + foot.x * u * dir,
          limit: stride * u * 0.86,
        });
        foot.x = ((pinned - x) * dir) / u;
        // Lower the pelvis only when necessary to keep the support leg reachable.
        const span = legs[0] + legs[1],
          dx = foot.x - rootX;
        if (Math.abs(dx) < span * 0.78) {
          const drop = -4 + foot.y - Math.sqrt(span * span - dx * dx);
          hip[1] = Math.max(hip[1], Math.min(drop, -4 - span * 0.76));
        }
      }
      return { rootX, foot };
    });
    const lean = (o.lean || 0) + (step ? 4 : 0) + reach * 7 + 1.3 * breathing;
    const neck = [
      hip[0] + lean * m.mix(screen, 1, reach),
      hip[1] - 25 * body + breathing * 1.35,
    ];
    const focus = local(lookAt || aim || world([62, -65]));
    const headAt = [neck[0] + lean * 0.26, neck[1] - 16];
    const eyes = m.clip((focus[0] - headAt[0]) / 26, -1, 1),
      nod = 0.19 * m.clip((focus[1] - headAt[1]) / 42, -1, 1);
    const bones = [-1, 1].map((s, j) => {
      const { rootX, foot } = feet[j];
      const leg = m.chain([rootX, hip[1]], [foot.x, -4 + foot.y], legs, -1);
      let shoulder = [
        neck[0] +
          s *
            shoulderSpan *
            (o.profileView ? m.mix(-0.77 * screen, 1, reach) : 1),
        neck[1] + 6,
      ];
      const rest = o.rest?.[j];
      const idle = rest
        ? [
            shoulder[0] + rest[0] + walk * s * 11,
            shoulder[1] +
              rest[1] +
              sin(phi + s) * breath * 1.65 -
              walk * walk * 3,
          ]
        : [
            shoulder[0] +
              (o.profileView ? (s === 1 ? 16 : 8) : s * 5) +
              walk * s * 17,
            shoulder[1] + 23 + 1.6 * sin(phi + s) - walk * walk * 5,
          ];
      if (turn) {
        idle[0] = m.mix(idle[0], s * dir * (shoulderSpan + 6), broad);
        idle[1] += broad * 1.7;
      }
      // Free arms rotate about the shoulder. A hand target blends the
      // working side back to IK without changing the other arm's gait.
      const free = walking && !gait.locked?.[j] && !(s === 1 && o.carry);
      if (free) {
        const phase = strideAngle + j * PI;
        const swing =
          (m.reduced ? 0.12 : (gait.swing ?? 0.39)) * Math.abs(screen);
        const upper = -0.14 - swing * cos(phase);
        const lower =
          upper + (gait.flex ?? 0.36) - swing * 0.26 * cos(phase - 0.38);
        idle[0] = shoulder[0] + arms[0] * sin(upper) + arms[1] * sin(lower);
        idle[1] = shoulder[1] + arms[0] * cos(upper) + arms[1] * cos(lower);
      }
      const hand =
        aim && s === 1
          ? m.point(idle, local(aim), reach)
          : free
            ? idle
            : m.point(
                idle,
                [shoulder[0] + s * 20, shoulder[1] - 17],
                m.clip(mood),
              );
      const arm = m.chain(shoulder, hand, arms, free ? 1 : s);
      if (turn) {
        // Projection foreshortens the elbow as the arm swings through depth.
        // Keep the original solved chain available for contacts and constraints.
        arm.projected = m.point(
          m.point(shoulder, arm.tip, 0.5),
          arm.joint,
          m.smooth(Math.abs(screen)),
        );
        leg.projected = m.point(
          m.point(leg.base, leg.tip, 0.5),
          leg.joint,
          m.smooth(Math.abs(pelvis)),
        );
      }
      return { leg, arm, grip: world(arm.tip) };
    });
    return {
      hip,
      neck,
      headAt,
      bones,
      eyes,
      nod,
      breathing,
      clock,
      hand: bones[1].grip,
      shoulder: world(bones[1].arm.base),
      scale: u,
    };
  }
  function paint(o) {
    const model = pose(o),
      { hip, neck, headAt, bones, eyes, breathing, clock, scale } = model;
    const {
      x,
      y,
      dir = 1,
      seed = 0,
      coat = "#236977",
      trim = "#ef5a38",
      skin = "#febc83",
      hair = "#452339",
      kind = "human",
      hat = "cap",
      mood = 0,
      shadow = true,
      headScale = 1,
      roller = false,
    } = o;
    c.save();
    try {
      c.translate(x, y);
      c.scale(scale * dir, scale);
      c.lineJoin = "round";
      if (shadow) ellipse(0, -1, 23, 4, "#110d2480");
      for (const { leg } of bones) {
        limb(leg, ink, 10, ink);
        ellipse(leg.tip[0] + 2, leg.tip[1], 8, 4, trim, ink);
        if (roller)
          for (let j of [-2, 6])
            ellipse(leg.tip[0] + j, leg.tip[1] + 5, 2.4, 2.4, "#feae54", ink);
      }
      limb(bones[0].arm, coat, 12, skin);
      const [hx, hy] = hip,
        [nx, ny] = neck;
      const cloth = c.createLinearGradient(hx - 17, hy, hx + 15, hy);
      cloth.addColorStop(0, ink);
      cloth.addColorStop(0.36, coat);
      cloth.addColorStop(0.83, coat);
      cloth.addColorStop(1, cream);
      path(
        cloth,
        "M" +
          (hx - 14) +
          " " +
          hy +
          " L" +
          (nx - 12) +
          " " +
          (ny + 4) +
          " Q" +
          nx +
          " " +
          (ny - 7) +
          " " +
          (nx + 12) +
          " " +
          (ny + 4) +
          " L" +
          (hx + 15) +
          " " +
          hy +
          " Q" +
          hx +
          " " +
          (hy + 7) +
          " " +
          (hx - 14) +
          " " +
          hy +
          "Z",
      );
      stroke([hx - 12, hy - 1], [hx + 13, hy - 1], 2.4, trim);
      stroke([nx + 9, ny + 5], [hx - 10, hy], 3.7, "#8a422f");
      for (let k = 1; k <= 3; k++)
        ellipse(hx + 6, hy - k * 6, 1.15, 1.15, "#ffda72");
      if (hat === "mushroom" || hat === "goggles") {
        path(cream, "M" + (nx - 6) + " " + (ny + 5) + "l14 1 5 19 -21 1Z");
        stroke([nx - 6, ny + 6], [nx - 8, ny - 3], 2, cream);
        stroke([nx + 8, ny + 7], [nx + 10, ny - 2], 2, cream);
        ellipse(nx + 3, ny + 15, 3, 3, trim);
      }
      const flap = 5 * sin(clock * 5 + seed);
      path(
        trim,
        "M" +
          (nx - 6) +
          " " +
          ny +
          "q-12 " +
          (8 + flap) +
          " -29 " +
          (8 + flap) +
          "l5 4 -4 5q16 -2 28 -13Z",
      );
      stroke([nx - 10, ny + 1], [nx + 10, ny + 3], 6, trim);
      c.save();
      c.translate(...headAt);
      c.rotate(0.059 * breathing + 0.14 * mood + (o.tilt || 0) + model.nod);
      c.scale(headScale, headScale);
      const params = {
        kind,
        hat,
        hair,
        skin,
        coat,
        trim,
        blink: !m.reduced && m.cycle(clock * 0.36 + seed * 0.43) < 0.048,
        look: eyes,
        mood,
        talk: o.talk || 0,
        time: clock,
      };
      (o.head || head)(params, c);
      c.restore();
      limb(bones[1].arm, coat, 12, skin);
    } finally {
      c.restore();
    }
    if (o.carry) m.place(c, model.hand, o.angle || 0, o.carry, scale);
    return model;
  }
  return { pose, paint };
}
