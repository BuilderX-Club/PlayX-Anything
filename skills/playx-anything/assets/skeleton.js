// Generalized full-body skeleton sampling and proportion-independent retargeting.
// Compatible with playx/pose/1 captures, motionKit().chain(), puppetKit() and figureKit().
function skeletonKit(
  source = typeof playxPose !== "undefined" ? playxPose : null,
  { loop = Boolean(source?.loop), clamp = false, reduced = false } = {},
) {
  const { sin, cos, atan2, hypot, abs, min, max, sqrt, tan, PI } = Math;
  if (
    !source ||
    typeof source !== "object" ||
    source.format !== "playx/pose/1" ||
    !Number.isFinite(source.fps) ||
    source.fps <= 0 ||
    !Number.isFinite(source.width) ||
    source.width <= 0 ||
    !Number.isFinite(source.height) ||
    source.height <= 0 ||
    !Array.isArray(source.joints) ||
    !source.joints.length ||
    !Array.isArray(source.bones) ||
    !Array.isArray(source.frames) ||
    !source.frames.length ||
    typeof loop !== "boolean" ||
    typeof clamp !== "boolean" ||
    typeof reduced !== "boolean"
  )
    throw RangeError("Invalid playx/pose/1 skeleton source");

  const width = source.width,
    height = source.height,
    fps = source.fps,
    jointsList = source.joints.slice(),
    bonesList = source.bones.map((b) => [b[0], b[1]]);
  const pixelSpace = source.coordinateSpace === "pixels";
  const sx = pixelSpace ? 1 : width,
    sy = pixelSpace ? 1 : height;

  const defaultProps = {
    torso: 0.28,
    neck: 0.1,
    upperArm: 0.17,
    forearm: 0.15,
    thigh: 0.22,
    shin: 0.22,
    shoulderSpan: 0.19,
    hipSpan: 0.11,
    foot: 0.09,
    heel: 0.045,
    hand: 0.055,
    ear: 0.05,
  };
  const baseProps = { ...defaultProps, ...(source.proportions || {}) };

  const frames = source.frames.map((f, i) => {
    if (
      !f ||
      !Number.isFinite(f.t) ||
      (i && f.t <= source.frames[i - 1].t) ||
      !f.joints2d ||
      typeof f.joints2d !== "object"
    )
      throw RangeError("Invalid or unordered skeleton frames");
    const root = f.joints2d.root,
      neck = f.joints2d.neck;
    const valid =
      f.valid !== false &&
      Array.isArray(root) &&
      root[2] > 0 &&
      Array.isArray(neck) &&
      neck[2] > 0;
    return {
      t: f.t,
      valid,
      joints2d: f.joints2d,
      world3d: f.world3d || null,
      kinematics: f.kinematics || {
        facing: 1,
        torsoLean: 0,
        headTilt: 0,
        rootVelocity: [0, 0],
      },
      contacts: {
        leftFoot: Boolean(f.contacts?.leftFoot),
        rightFoot: Boolean(f.contacts?.rightFoot),
      },
    };
  });

  const count = frames.length,
    firstT = frames[0].t,
    lastT = frames[count - 1].t,
    stepDt = 1 / fps;
  const duration = loop ? max(stepDt, lastT - firstT + stepDt) : lastT - firstT;
  const firstValidFrame = frames.find((f) => f.valid) || null;

  const clip = (v, a = 0, b = 1) => max(a, min(b, v));
  const mix = (a, b, u) => a + (b - a) * u;
  const wrapAngle = (a) => atan2(sin(a), cos(a));
  const lerpAngle = (a, b, u) => wrapAngle(a + u * wrapAngle(b - a));

  // Precompute monotone Hermite (PCHIP) tangents for root trajectory within valid runs.
  const rootTangents = frames.map(() => [0, 0]);
  for (let i = 0; i < count; i++) {
    if (!frames[i].valid) continue;
    const prevOk = i > 0 && frames[i - 1].valid,
      nextOk = i + 1 < count && frames[i + 1].valid;
    for (let axis = 0; axis < 2; axis++) {
      if (prevOk && nextOk) {
        const h0 = frames[i].t - frames[i - 1].t,
          h1 = frames[i + 1].t - frames[i].t;
        const s0 =
            (frames[i].joints2d.root[axis] -
              frames[i - 1].joints2d.root[axis]) /
            h0,
          s1 =
            (frames[i + 1].joints2d.root[axis] -
              frames[i].joints2d.root[axis]) /
            h1;
        if (s0 * s1 > 0) {
          const w1 = h0 + 2 * h1,
            w2 = 2 * h0 + h1;
          rootTangents[i][axis] = (w1 + w2) / (w1 / s0 + w2 / s1);
        }
      } else if (nextOk) {
        rootTangents[i][axis] =
          (frames[i + 1].joints2d.root[axis] - frames[i].joints2d.root[axis]) /
          (frames[i + 1].t - frames[i].t);
      } else if (prevOk) {
        rootTangents[i][axis] =
          (frames[i].joints2d.root[axis] - frames[i - 1].joints2d.root[axis]) /
          (frames[i].t - frames[i - 1].t);
      }
    }
  }

  function hermite(x0, x1, m0, m1, h, u) {
    const v = 1 - u;
    return x0 + (x1 - x0) * u * u * (1 + 2 * v) + h * u * v * (v * m0 - u * m1);
  }

  const namedSegments = [
    ["torso", "root", "neck"],
    ["neck", "neck", "head"],
    ["leftUpperArm", "leftShoulder", "leftElbow"],
    ["leftForearm", "leftElbow", "leftWrist"],
    ["rightUpperArm", "rightShoulder", "rightElbow"],
    ["rightForearm", "rightElbow", "rightWrist"],
    ["leftThigh", "leftHip", "leftKnee"],
    ["leftShin", "leftKnee", "leftAnkle"],
    ["rightThigh", "rightHip", "rightKnee"],
    ["rightShin", "rightKnee", "rightAnkle"],
    ["leftFoot", "leftAnkle", "leftToe"],
    ["rightFoot", "rightAnkle", "rightToe"],
    ["leftHeel", "leftAnkle", "leftHeel"],
    ["rightHeel", "rightAnkle", "rightHeel"],
    ["leftHand", "leftWrist", "leftIndex"],
    ["rightHand", "rightWrist", "rightIndex"],
    ["leftEar", "head", "leftEar"],
    ["rightEar", "head", "rightEar"],
  ];

  function computeAngles(joints, scaleX = 1, scaleY = 1) {
    const angles = {};
    for (const [key, aName, bName] of namedSegments) {
      const a = joints[aName],
        b = joints[bName];
      if (a && b)
        angles[key] = atan2((b[1] - a[1]) * scaleY, (b[0] - a[0]) * scaleX);
    }
    return angles;
  }

  function resolvePair(seconds, useReduced) {
    if (!Number.isFinite(seconds)) throw RangeError("Invalid sample time");
    if (useReduced) {
      if (!firstValidFrame) return null;
      return {
        i0: frames.indexOf(firstValidFrame),
        i1: frames.indexOf(firstValidFrame),
        u: 0,
        h: stepDt,
        t: firstValidFrame.t,
      };
    }
    let t = seconds;
    if (loop) {
      if (count === 1) return { i0: 0, i1: 0, u: 0, h: stepDt, t: firstT };
      const rel = (((t - firstT) % duration) + duration) % duration;
      t = firstT + rel;
      if (t > lastT) {
        const seamH = max(1e-6, firstT + duration - lastT);
        return {
          i0: count - 1,
          i1: 0,
          u: clip((t - lastT) / seamH),
          h: seamH,
          t,
          seam: true,
        };
      }
    } else if (t < firstT || t > lastT) {
      if (!clamp) return null;
      t = clip(t, firstT, lastT);
    }
    if (count === 1 || t <= firstT)
      return { i0: 0, i1: 0, u: 0, h: stepDt, t: firstT };
    if (t >= lastT)
      return { i0: count - 1, i1: count - 1, u: 0, h: stepDt, t: lastT };

    let lo = 0,
      hi = count - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >>> 1;
      if (frames[mid].t <= t) lo = mid;
      else hi = mid;
    }
    const h = frames[hi].t - frames[lo].t;
    return { i0: lo, i1: hi, u: (t - frames[lo].t) / h, h, t };
  }

  function sample(seconds, { reduced: callReduced = reduced } = {}) {
    const pair = resolvePair(seconds, callReduced);
    if (!pair) return null;
    const { i0, i1, u, h, t, seam } = pair;
    const f0 = frames[i0],
      f1 = frames[i1];
    if (!f0.valid || (u > 0 && !f1.valid)) return null;

    const joints = {},
      confidence = {};
    // Monotone Hermite root interpolation (linear across loop wrap seam).
    if (u === 0 || i0 === i1) {
      for (const name of jointsList) {
        const p = f0.joints2d[name];
        if (Array.isArray(p) && p[2] > 0) {
          joints[name] = [p[0], p[1]];
          confidence[name] = p[2];
        } else {
          joints[name] = null;
          confidence[name] = 0;
        }
      }
    } else {
      const r0 = f0.joints2d.root,
        r1 = f1.joints2d.root;
      joints.root = seam
        ? [mix(r0[0], r1[0], u), mix(r0[1], r1[1], u)]
        : [
            hermite(
              r0[0],
              r1[0],
              rootTangents[i0][0],
              rootTangents[i1][0],
              h,
              u,
            ),
            hermite(
              r0[1],
              r1[1],
              rootTangents[i0][1],
              rootTangents[i1][1],
              h,
              u,
            ),
          ];
      confidence.root = mix(r0[2], r1[2], u);

      // Traverse bones in parent -> child order using polar bone interpolation in isotropic camera space
      // so bone lengths never collapse along chords during fast swings!
      for (const [parent, child] of bonesList) {
        const c0 = f0.joints2d[child],
          c1 = f1.joints2d[child],
          p0 = f0.joints2d[parent],
          p1 = f1.joints2d[parent];
        if (
          !Array.isArray(c0) ||
          c0[2] <= 0 ||
          !Array.isArray(c1) ||
          c1[2] <= 0
        ) {
          joints[child] = null;
          confidence[child] = 0;
          continue;
        }
        confidence[child] = mix(c0[2], c1[2], u);
        if (joints[parent] && Array.isArray(p0) && Array.isArray(p1)) {
          const dx0 = (c0[0] - p0[0]) * sx,
            dy0 = (c0[1] - p0[1]) * sy;
          const dx1 = (c1[0] - p1[0]) * sx,
            dy1 = (c1[1] - p1[1]) * sy;
          const len0 = hypot(dx0, dy0),
            len1 = hypot(dx1, dy1);
          if (len0 > 1e-6 && len1 > 1e-6) {
            const len = mix(len0, len1, u),
              ang = lerpAngle(atan2(dy0, dx0), atan2(dy1, dx1), u);
            joints[child] = [
              joints[parent][0] + (len * cos(ang)) / sx,
              joints[parent][1] + (len * sin(ang)) / sy,
            ];
            continue;
          }
        }
        joints[child] = [mix(c0[0], c1[0], u), mix(c0[1], c1[1], u)];
      }
      for (const name of jointsList) {
        if (!(name in joints)) {
          const c0 = f0.joints2d[name],
            c1 = f1.joints2d[name];
          if (
            Array.isArray(c0) &&
            c0[2] > 0 &&
            Array.isArray(c1) &&
            c1[2] > 0
          ) {
            joints[name] = [mix(c0[0], c1[0], u), mix(c0[1], c1[1], u)];
            confidence[name] = mix(c0[2], c1[2], u);
          } else {
            joints[name] = null;
            confidence[name] = 0;
          }
        }
      }
    }

    let world3d = null;
    if (f0.world3d && (u === 0 || f1.world3d)) {
      world3d = {};
      for (const name of jointsList) {
        const w0 = f0.world3d[name],
          w1 = u === 0 ? w0 : f1.world3d[name];
        world3d[name] =
          Array.isArray(w0) && w0[3] > 0 && Array.isArray(w1) && w1[3] > 0
            ? [mix(w0[0], w1[0], u), mix(w0[1], w1[1], u), mix(w0[2], w1[2], u)]
            : null;
      }
    }

    const k0 = f0.kinematics,
      k1 = f1.kinematics;
    const facing = clip(mix(k0.facing, k1.facing, u), -1, 1);
    const torsoLean = lerpAngle(k0.torsoLean, k1.torsoLean, u);
    const headTilt = lerpAngle(k0.headTilt, k1.headTilt, u);
    const rv0 = k0.rootVelocity || [0, 0],
      rv1 = k1.rootVelocity || [0, 0];
    const rootVelocity = [mix(rv0[0], rv1[0], u), mix(rv0[1], rv1[1], u)];
    // Contacts are discrete booleans and never interpolate.
    const activeContacts = u < 0.5 ? f0.contacts : f1.contacts;

    return {
      t,
      joints,
      confidence,
      world3d,
      angles: computeAngles(joints, sx, sy),
      facing,
      torsoLean,
      headTilt,
      rootVelocity,
      contacts: {
        leftFoot: activeContacts.leftFoot,
        rightFoot: activeContacts.rightFoot,
      },
      valid: true,
    };
  }

  // Analytical 2-bone solver (annulus-clamped, zero limb stretching, matching motionKit().chain()).
  function solveTwoBone(base, goal, lenA, lenB, sideSign = 1) {
    const dx = goal[0] - base[0],
      dy = goal[1] - base[1],
      r = hypot(dx, dy);
    const ux = r > 1e-8 ? dx / r : 0,
      uy = r > 1e-8 ? dy / r : 1;
    const d = clip(r, abs(lenA - lenB), lenA + lenB);
    const x = d > 1e-8 ? (d * d + lenA * lenA - lenB * lenB) / (2 * d) : 0;
    const h = (sideSign < 0 ? -1 : 1) * sqrt(max(0, lenA * lenA - x * x));
    return {
      base: [base[0], base[1]],
      joint: [base[0] + x * ux - h * uy, base[1] + x * uy + h * ux],
      tip: [base[0] + d * ux, base[1] + d * uy],
      lengths: [lenA, lenB],
      reachable: abs(d - r) < 1e-5,
    };
  }

  function bendSignOf(base, joint, tip) {
    const cross =
      (tip[0] - base[0]) * (joint[1] - base[1]) -
      (tip[1] - base[1]) * (joint[0] - base[0]);
    return cross < 0 ? -1 : 1;
  }

  const pinStates = new Map();
  const refRootIso = firstValidFrame
    ? [
        firstValidFrame.joints2d.root[0] * sx,
        firstValidFrame.joints2d.root[1] * sy,
      ]
    : [0, 0];
  const srcBodyPx = max(1e-3, (baseProps.bodyHeightNorm || 0.75) * height);

  function retarget(
    seconds,
    {
      origin = [0, 0],
      height: targetHeight = 100,
      proportions = {},
      flip = false,
      dir,
      groundY = null,
      pinFeet,
      rootMotion = false,
      actorId = "default",
      reduced: callReduced = reduced,
    } = {},
  ) {
    if (
      !Array.isArray(origin) ||
      origin.length < 2 ||
      !Number.isFinite(origin[0]) ||
      !Number.isFinite(origin[1]) ||
      !Number.isFinite(targetHeight) ||
      targetHeight <= 0 ||
      (groundY !== null && groundY !== undefined && !Number.isFinite(groundY))
    )
      throw RangeError("Invalid retarget geometry options");

    const sampled = sample(seconds, { reduced: callReduced });
    if (!sampled) return null;

    const mirrored = dir !== undefined ? dir < 0 : Boolean(flip);
    const mirrorX = mirrored ? -1 : 1;
    const props = { ...baseProps, ...(proportions || {}) };
    for (const k of [
      "torso",
      "neck",
      "upperArm",
      "forearm",
      "thigh",
      "shin",
      "shoulderSpan",
      "hipSpan",
    ]) {
      if (!Number.isFinite(props[k]) || props[k] <= 0)
        throw RangeError("Invalid proportion: " + k);
    }

    const lengths = {
      torso: props.torso * targetHeight,
      neck: props.neck * targetHeight,
      upperArm: props.upperArm * targetHeight,
      forearm: props.forearm * targetHeight,
      thigh: props.thigh * targetHeight,
      shin: props.shin * targetHeight,
      shoulderSpan: props.shoulderSpan * targetHeight,
      hipSpan: props.hipSpan * targetHeight,
      foot: (props.foot || defaultProps.foot) * targetHeight,
      heel: (props.heel || defaultProps.heel) * targetHeight,
      hand: (props.hand || defaultProps.hand) * targetHeight,
      ear: (props.ear || defaultProps.ear) * targetHeight,
    };

    const iso = (name) => {
      const p = sampled.joints[name];
      return p ? [p[0] * sx, p[1] * sy] : null;
    };
    const unitDir = (fromName, toName, fallbackDx, fallbackDy) => {
      const a = iso(fromName),
        b = iso(toName);
      if (a && b) {
        const dx = (b[0] - a[0]) * mirrorX,
          dy = b[1] - a[1],
          r = hypot(dx, dy);
        if (r > 1e-6) return [dx / r, dy / r];
      }
      const fr = hypot(fallbackDx, fallbackDy) || 1;
      return [(fallbackDx * mirrorX) / fr, fallbackDy / fr];
    };

    const curRootIso = iso("root");
    const motionScale = targetHeight / srcBodyPx;
    const rootDx =
      rootMotion && curRootIso
        ? (curRootIso[0] - refRootIso[0]) * motionScale * mirrorX
        : 0;
    const rootDy =
      rootMotion && curRootIso
        ? (curRootIso[1] - refRootIso[1]) * motionScale
        : 0;

    const world = {};
    world.root = [origin[0] + rootDx, origin[1] + rootDy];

    const dTorso = unitDir("root", "neck", 0, -1);
    world.neck = [
      world.root[0] + lengths.torso * dTorso[0],
      world.root[1] + lengths.torso * dTorso[1],
    ];

    const dHead = unitDir("neck", "head", dTorso[0], dTorso[1]);
    world.head = [
      world.neck[0] + lengths.neck * dHead[0],
      world.neck[1] + lengths.neck * dHead[1],
    ];

    // Foreshortening-aware girdle placement (shoulders from neck, hips from root):
    // preserves full target span in frontal views while keeping side-profile foreshortening smooth.
    function placeGirdle(
      anchorName,
      leftName,
      rightName,
      targetSpan,
      baseSpanRatio,
    ) {
      const anchorWorld = world[anchorName],
        aIso = iso(anchorName),
        lIso = iso(leftName),
        rIso = iso(rightName);
      const refSpanPx = max(4, baseSpanRatio * srcBodyPx);
      const halfSpan = 0.5 * targetSpan;
      for (const [sideName, sIso, fallbackSign] of [
        [leftName, lIso, 1],
        [rightName, rIso, -1],
      ]) {
        if (aIso && sIso) {
          const vx = (sIso[0] - aIso[0]) * mirrorX,
            vy = sIso[1] - aIso[1],
            dist = hypot(vx, vy);
          const ratio = min(1, dist / (0.5 * refSpanPx));
          const ux = dist > 1e-6 ? vx / dist : fallbackSign * mirrorX,
            uy = dist > 1e-6 ? vy / dist : 0;
          world[sideName] = [
            anchorWorld[0] + halfSpan * ratio * ux,
            anchorWorld[1] + halfSpan * ratio * uy,
          ];
        } else {
          world[sideName] = [
            anchorWorld[0] + halfSpan * 0.25 * fallbackSign * mirrorX,
            anchorWorld[1],
          ];
        }
      }
    }

    placeGirdle(
      "neck",
      "leftShoulder",
      "rightShoulder",
      lengths.shoulderSpan,
      baseProps.shoulderSpan,
    );
    placeGirdle(
      "root",
      "leftHip",
      "rightHip",
      lengths.hipSpan,
      baseProps.hipSpan,
    );

    function placeChainFK(baseName, midName, tipName, len1, len2, fb1, fb2) {
      const d1 = unitDir(baseName, midName, fb1[0], fb1[1]);
      world[midName] = [
        world[baseName][0] + len1 * d1[0],
        world[baseName][1] + len1 * d1[1],
      ];
      const d2 = unitDir(midName, tipName, d1[0] || fb2[0], d1[1] || fb2[1]);
      world[tipName] = [
        world[midName][0] + len2 * d2[0],
        world[midName][1] + len2 * d2[1],
      ];
    }

    placeChainFK(
      "leftShoulder",
      "leftElbow",
      "leftWrist",
      lengths.upperArm,
      lengths.forearm,
      [0.2, 1],
      [0.3, 1],
    );
    placeChainFK(
      "rightShoulder",
      "rightElbow",
      "rightWrist",
      lengths.upperArm,
      lengths.forearm,
      [-0.2, 1],
      [-0.3, 1],
    );
    placeChainFK(
      "leftHip",
      "leftKnee",
      "leftAnkle",
      lengths.thigh,
      lengths.shin,
      [0.1, 1],
      [0, 1],
    );
    placeChainFK(
      "rightHip",
      "rightKnee",
      "rightAnkle",
      lengths.thigh,
      lengths.shin,
      [-0.1, 1],
      [0, 1],
    );

    const extremityOffsets = {};
    for (const [parent, child, lenKey] of [
      ["head", "leftEar", "ear"],
      ["head", "rightEar", "ear"],
      ["leftWrist", "leftIndex", "hand"],
      ["rightWrist", "rightIndex", "hand"],
      ["leftAnkle", "leftHeel", "heel"],
      ["rightAnkle", "rightHeel", "heel"],
      ["leftAnkle", "leftToe", "foot"],
      ["rightAnkle", "rightToe", "foot"],
    ]) {
      if (sampled.joints[child]) {
        const d = unitDir(parent, child, 0.5, 0.5);
        extremityOffsets[child] = [
          lengths[lenKey] * d[0],
          lengths[lenKey] * d[1],
        ];
        world[child] = [
          world[parent][0] + extremityOffsets[child][0],
          world[parent][1] + extremityOffsets[child][1],
        ];
      } else if (jointsList.includes(child)) {
        world[child] = null;
      }
    }

    // Optional groundY clamping and world-space foot-contact pinning without stretching limbs.
    const hasGround = groundY !== null && groundY !== undefined;
    const usePin = pinFeet !== undefined ? Boolean(pinFeet) : hasGround;
    const legSpan = lengths.thigh + lengths.shin;
    const kneeSignL = bendSignOf(
      world.leftHip,
      world.leftKnee,
      world.leftAnkle,
    );
    const kneeSignR = bendSignOf(
      world.rightHip,
      world.rightKnee,
      world.rightAnkle,
    );

    let leftReachable = true,
      rightReachable = true;

    if (hasGround || usePin) {
      let state = pinStates.get(actorId);
      if (
        !state ||
        !Number.isFinite(seconds) ||
        seconds < state.lastSeconds ||
        seconds - state.lastSeconds > 0.5
      ) {
        state = { lastSeconds: seconds, pins: {} };
        pinStates.set(actorId, state);
      }
      state.lastSeconds = seconds;

      const goals = {
        left: [world.leftAnkle[0], world.leftAnkle[1]],
        right: [world.rightAnkle[0], world.rightAnkle[1]],
      };
      const activeSolve = { left: false, right: false };

      for (const [side, contactKey] of [
        ["left", "leftFoot"],
        ["right", "rightFoot"],
      ]) {
        const grounded = sampled.contacts[contactKey];
        if (usePin && !callReduced) {
          let pin = state.pins[side];
          if (grounded) {
            if (
              !pin ||
              !pin.active ||
              abs(pin.x - goals[side][0]) > legSpan * 1.35
            ) {
              pin = {
                x: goals[side][0],
                y: hasGround ? groundY : goals[side][1],
                active: true,
              };
              state.pins[side] = pin;
            }
            goals[side][0] = pin.x;
            goals[side][1] = hasGround ? groundY : pin.y;
            activeSolve[side] = true;
          } else if (pin) {
            pin.active = false;
          }
        }
        if (hasGround) {
          if (grounded) {
            goals[side][1] = groundY;
            activeSolve[side] = true;
          } else if (goals[side][1] > groundY) {
            goals[side][1] = groundY;
            activeSolve[side] = true;
          }
        }
      }

      // If a grounded leg cannot reach groundY without stretching, lower the upper body cleanly.
      if (hasGround) {
        let dropY = 0;
        for (const [side, hipName, contactKey] of [
          ["left", "leftHip", "leftFoot"],
          ["right", "rightHip", "rightFoot"],
        ]) {
          if (!sampled.contacts[contactKey]) continue;
          const hip = world[hipName],
            goal = goals[side],
            dx = goal[0] - hip[0];
          const maxReach = legSpan * 0.995;
          if (abs(dx) < maxReach) {
            const maxDy = sqrt(maxReach * maxReach - dx * dx);
            const needed = goal[1] - (hip[1] + maxDy);
            if (needed > dropY) dropY = needed;
          } else {
            const needed = goal[1] - hip[1];
            if (needed > dropY) dropY = needed;
          }
        }
        if (dropY > 0) {
          for (const pt of Object.values(world)) {
            if (pt) pt[1] += dropY;
          }
          for (const [side, ankleName] of [
            ["left", "leftAnkle"],
            ["right", "rightAnkle"],
          ]) {
            if (!activeSolve[side] && world[ankleName][1] > groundY) {
              goals[side] = [world[ankleName][0], groundY];
              activeSolve[side] = true;
            }
          }
        }
      }

      if (activeSolve.left) {
        const solved = solveTwoBone(
          world.leftHip,
          goals.left,
          lengths.thigh,
          lengths.shin,
          kneeSignL,
        );
        world.leftKnee = solved.joint;
        world.leftAnkle = solved.tip;
        leftReachable = solved.reachable;
        for (const ext of ["leftHeel", "leftToe"]) {
          if (world[ext] && extremityOffsets[ext]) {
            world[ext] = [
              world.leftAnkle[0] + extremityOffsets[ext][0],
              hasGround
                ? min(groundY, world.leftAnkle[1] + extremityOffsets[ext][1])
                : world.leftAnkle[1] + extremityOffsets[ext][1],
            ];
          }
        }
      }
      if (activeSolve.right) {
        const solved = solveTwoBone(
          world.rightHip,
          goals.right,
          lengths.thigh,
          lengths.shin,
          kneeSignR,
        );
        world.rightKnee = solved.joint;
        world.rightAnkle = solved.tip;
        rightReachable = solved.reachable;
        for (const ext of ["rightHeel", "rightToe"]) {
          if (world[ext] && extremityOffsets[ext]) {
            world[ext] = [
              world.rightAnkle[0] + extremityOffsets[ext][0],
              hasGround
                ? min(groundY, world.rightAnkle[1] + extremityOffsets[ext][1])
                : world.rightAnkle[1] + extremityOffsets[ext][1],
            ];
          }
        }
      }
    }

    const facing = sampled.facing * mirrorX;
    const facingDir = facing < -0.05 ? -1 : facing > 0.05 ? 1 : mirrorX;
    const torsoLean = sampled.torsoLean * mirrorX;
    const headTilt = sampled.headTilt * mirrorX;

    const chains = {
      leftArm: {
        base: world.leftShoulder,
        joint: world.leftElbow,
        tip: world.leftWrist,
        lengths: [lengths.upperArm, lengths.forearm],
        reachable: true,
      },
      rightArm: {
        base: world.rightShoulder,
        joint: world.rightElbow,
        tip: world.rightWrist,
        lengths: [lengths.upperArm, lengths.forearm],
        reachable: true,
      },
      leftLeg: {
        base: world.leftHip,
        joint: world.leftKnee,
        tip: world.leftAnkle,
        lengths: [lengths.thigh, lengths.shin],
        reachable: leftReachable,
      },
      rightLeg: {
        base: world.rightHip,
        joint: world.rightKnee,
        tip: world.rightAnkle,
        lengths: [lengths.thigh, lengths.shin],
        reachable: rightReachable,
      },
    };

    const leadHand = facingDir >= 0 ? world.rightWrist : world.leftWrist;
    const gazeAngle = -PI / 2 + torsoLean + headTilt + facingDir * (PI / 2);
    const lookAt = [
      world.head[0] + cos(gazeAngle) * targetHeight * 0.6,
      world.head[1] + sin(gazeAngle) * targetHeight * 0.35,
    ];
    const footBottomY = hasGround
      ? groundY
      : max(world.leftAnkle[1], world.rightAnkle[1]);

    return {
      t: sampled.t,
      valid: true,
      origin: [origin[0], origin[1]],
      height: targetHeight,
      flip: mirrored,
      dir: facingDir,
      facing,
      torsoLean,
      headTilt,
      contacts: sampled.contacts,
      lengths,
      joints: world,
      angles: computeAngles(world, 1, 1),
      chains,
      ik: {
        leftHand: world.leftWrist,
        rightHand: world.rightWrist,
        leftFoot: world.leftAnkle,
        rightFoot: world.rightAnkle,
        head: world.head,
        leadHand,
      },
      aim: leadHand,
      lookAt,
      puppet: {
        x: world.root[0],
        y: footBottomY,
        height: targetHeight,
        dir: facingDir,
        aim: leadHand,
        reach: 1,
        lookAt,
        lean: tan(clip(torsoLean, -1.1, 1.1)) * 25 * facingDir,
        tilt: headTilt * facingDir,
      },
    };
  }

  function distance(travel, stride) {
    if (!(stride > 0 && Number.isFinite(stride) && Number.isFinite(travel)))
      throw RangeError("Invalid stride length or travel distance");
    const period = source.gait?.periodSeconds || duration || 1;
    const phaseTime = firstT + ((abs(travel) / stride) % 1) * period;
    return sample(phaseTime);
  }

  return {
    duration,
    fps,
    width,
    height,
    loop,
    reduced,
    joints: jointsList,
    bones: bonesList,
    proportions: { ...baseProps },
    gait: source.gait || null,
    sample,
    retarget,
    distance,
    resetPins(actorId) {
      if (actorId === undefined) pinStates.clear();
      else pinStates.delete(actorId);
    },
  };
}
