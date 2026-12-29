import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { motionKit } from "../skills/playx-anything/assets/motion.js";
import { puppetKit } from "../skills/playx-anything/assets/puppet.js";
import { figureKit } from "../skills/playx-anything/assets/figure.js";

const skeletonKit = vm.runInNewContext(
  fs.readFileSync("skills/playx-anything/assets/skeleton.js", "utf8") +
    ";skeletonKit",
);

const CORE_JOINTS = [
  "root",
  "neck",
  "head",
  "leftShoulder",
  "rightShoulder",
  "leftElbow",
  "rightElbow",
  "leftWrist",
  "rightWrist",
  "leftHip",
  "rightHip",
  "leftKnee",
  "rightKnee",
  "leftAnkle",
  "rightAnkle",
];

const CORE_BONES = [
  ["root", "neck"],
  ["neck", "head"],
  ["neck", "leftShoulder"],
  ["leftShoulder", "leftElbow"],
  ["leftElbow", "leftWrist"],
  ["neck", "rightShoulder"],
  ["rightShoulder", "rightElbow"],
  ["rightElbow", "rightWrist"],
  ["root", "leftHip"],
  ["leftHip", "leftKnee"],
  ["leftKnee", "leftAnkle"],
  ["root", "rightHip"],
  ["rightHip", "rightKnee"],
  ["rightKnee", "rightAnkle"],
];

function buildSyntheticClip({
  width = 200,
  height = 400,
  fps = 10,
  loop = false,
  withGap = false,
} = {}) {
  // Construct a tall-human clip in isotropic pixel space, then store normalized [u, v, conf].
  function makeFrame(i, t, { lost = false } = {}) {
    if (lost) {
      return {
        t,
        valid: false,
        joints2d: Object.fromEntries(CORE_JOINTS.map((j) => [j, null])),
        kinematics: {
          facing: 1,
          torsoLean: 0,
          headTilt: 0,
          rootVelocity: [0, 0],
        },
        contacts: { leftFoot: false, rightFoot: false },
      };
    }
    const rx = 80 + i * 12,
      ry = 220;
    const armAng = 0.35 + i * 0.25;
    const foreAng = armAng - 0.5;
    const lThighAng = Math.PI / 2 + 0.2 - i * 0.12;
    const lShinAng = Math.PI / 2 + 0.05;
    const rThighAng = Math.PI / 2 - 0.25 + i * 0.15;
    const rShinAng = Math.PI / 2 + 0.2;

    const px = {
      root: [rx, ry],
      neck: [rx + 8, ry - 56],
      head: [rx + 12, ry - 76],
      leftShoulder: [rx + 8 - 18, ry - 54],
      rightShoulder: [rx + 8 + 18, ry - 54],
      leftHip: [rx - 10, ry],
      rightHip: [rx + 10, ry],
    };
    px.leftElbow = [
      px.leftShoulder[0] + 34 * Math.cos(Math.PI - armAng),
      px.leftShoulder[1] + 34 * Math.sin(Math.PI - armAng),
    ];
    px.leftWrist = [
      px.leftElbow[0] + 30 * Math.cos(Math.PI - foreAng),
      px.leftElbow[1] + 30 * Math.sin(Math.PI - foreAng),
    ];
    px.rightElbow = [
      px.rightShoulder[0] + 34 * Math.cos(armAng),
      px.rightShoulder[1] + 34 * Math.sin(armAng),
    ];
    px.rightWrist = [
      px.rightElbow[0] + 30 * Math.cos(foreAng),
      px.rightElbow[1] + 30 * Math.sin(foreAng),
    ];
    px.leftKnee = [
      px.leftHip[0] + 46 * Math.cos(lThighAng),
      px.leftHip[1] + 46 * Math.sin(lThighAng),
    ];
    px.leftAnkle = [
      px.leftKnee[0] + 46 * Math.cos(lShinAng),
      px.leftKnee[1] + 46 * Math.sin(lShinAng),
    ];
    px.rightKnee = [
      px.rightHip[0] + 46 * Math.cos(rThighAng),
      px.rightHip[1] + 46 * Math.sin(rThighAng),
    ];
    px.rightAnkle = [
      px.rightKnee[0] + 46 * Math.cos(rShinAng),
      px.rightKnee[1] + 46 * Math.sin(rShinAng),
    ];

    const joints2d = {};
    for (const [k, [x, y]] of Object.entries(px)) {
      joints2d[k] = [x / width, y / height, 0.95];
    }
    return {
      t,
      valid: true,
      joints2d,
      kinematics: {
        facing: 0.9,
        torsoLean: Math.atan2(8, 56),
        headTilt: 0.06,
        rootVelocity: [0.6, 0],
      },
      contacts: {
        leftFoot: i <= 2,
        rightFoot: i >= 3,
      },
    };
  }

  const frames = [0, 1, 2, 3, 4].map((i) =>
    makeFrame(i, i / fps, { lost: withGap && i === 2 }),
  );

  return {
    format: "playx/pose/1",
    fps,
    loop,
    width,
    height,
    joints: CORE_JOINTS,
    bones: CORE_BONES,
    proportions: {
      torso: 0.28,
      neck: 0.1,
      upperArm: 0.17,
      forearm: 0.15,
      thigh: 0.23,
      shin: 0.23,
      shoulderSpan: 0.18,
      hipSpan: 0.1,
      bodyHeightNorm: 0.5,
    },
    frames,
    gait: {
      periodic: true,
      periodSeconds: 0.5,
      contactIntervals: {
        leftFoot: [[0, 3, 0, 0.3]],
        rightFoot: [[3, 5, 0.3, 0.5]],
      },
      missingSpans: { frames: withGap ? [[2, 3]] : [], byJoint: {} },
      coverage: {
        validFrames: withGap ? 4 : 5,
        totalFrames: 5,
        frameCoverage: withGap ? 0.8 : 1,
      },
    },
  };
}

test("Sampling preserves aspect-corrected angles, discrete contacts, and out-of-range/looping semantics", () => {
  const clip = buildSyntheticClip({ width: 200, height: 400, loop: false });
  const skel = skeletonKit(clip);
  assert.equal(skel.duration, 0.4);

  // Outside non-looping clip returns null by default, or clamps when requested.
  assert.equal(skel.sample(-0.05), null);
  assert.equal(skel.sample(0.45), null);
  const clamped = skeletonKit(clip, { clamp: true });
  assert.equal(clamped.sample(-1).t, 0);
  assert.equal(clamped.sample(9).t, 0.4);

  // Mid-frame sample interpolates smoothly while keeping boolean contacts discrete.
  const mid = skel.sample(0.15);
  assert.equal(mid.valid, true);
  assert.equal(typeof mid.contacts.leftFoot, "boolean");
  assert.equal(typeof mid.contacts.rightFoot, "boolean");
  assert.equal(mid.joints.rightWrist.length, 2);

  // Aspect ratio (200x400): rightShoulder -> rightElbow at frame 0 was constructed at angle 0.35 rad.
  const f0 = skel.sample(0);
  assert.ok(Math.abs(f0.angles.rightUpperArm - 0.35) < 1e-6);

  // Looping clip wraps negative and multi-cycle timestamps seamlessly.
  const looped = skeletonKit(clip, { loop: true });
  assert.equal(looped.duration, 0.5);
  assert.ok(looped.sample(0.45).valid);
  assert.ok(looped.sample(-0.15).valid);
  assert.ok(looped.distance(15, 30).valid);

  assert.throws(() => skel.sample(NaN), { name: "RangeError" });
  assert.throws(() => skeletonKit({ format: "wrong" }), { name: "RangeError" });
});

test("Retargeting tall human onto chibi long-arm proportions preserves bone angles without stretching limbs", () => {
  const skel = skeletonKit(buildSyntheticClip());
  const chibiProps = {
    torso: 0.18,
    neck: 0.15,
    upperArm: 0.32,
    forearm: 0.29,
    thigh: 0.12,
    shin: 0.12,
    shoulderSpan: 0.22,
    hipSpan: 0.14,
  };
  const targetH = 80;

  for (const t of [0, 0.12, 0.27, 0.4]) {
    const src = skel.sample(t);
    const ret = skel.retarget(t, {
      origin: [300, 250],
      height: targetH,
      proportions: chibiProps,
    });
    assert.ok(ret.valid);
    const j = ret.joints;

    const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
    assert.ok(
      Math.abs(dist(j.root, j.neck) - chibiProps.torso * targetH) < 1e-6,
    );
    assert.ok(
      Math.abs(dist(j.neck, j.head) - chibiProps.neck * targetH) < 1e-6,
    );
    assert.ok(
      Math.abs(
        dist(j.leftShoulder, j.leftElbow) - chibiProps.upperArm * targetH,
      ) < 1e-6,
    );
    assert.ok(
      Math.abs(dist(j.leftElbow, j.leftWrist) - chibiProps.forearm * targetH) <
        1e-6,
    );
    assert.ok(
      Math.abs(
        dist(j.rightShoulder, j.rightElbow) - chibiProps.upperArm * targetH,
      ) < 1e-6,
    );
    assert.ok(
      Math.abs(
        dist(j.rightElbow, j.rightWrist) - chibiProps.forearm * targetH,
      ) < 1e-6,
    );
    assert.ok(
      Math.abs(dist(j.leftHip, j.leftKnee) - chibiProps.thigh * targetH) < 1e-6,
    );
    assert.ok(
      Math.abs(dist(j.leftKnee, j.leftAnkle) - chibiProps.shin * targetH) <
        1e-6,
    );
    assert.ok(
      Math.abs(dist(j.rightHip, j.rightKnee) - chibiProps.thigh * targetH) <
        1e-6,
    );
    assert.ok(
      Math.abs(dist(j.rightKnee, j.rightAnkle) - chibiProps.shin * targetH) <
        1e-6,
    );

    // Every bone angle matches the source capture angle!
    for (const seg of [
      "torso",
      "neck",
      "leftUpperArm",
      "leftForearm",
      "rightUpperArm",
      "rightForearm",
      "leftThigh",
      "leftShin",
      "rightThigh",
      "rightShin",
    ]) {
      const diff = Math.atan2(
        Math.sin(ret.angles[seg] - src.angles[seg]),
        Math.cos(ret.angles[seg] - src.angles[seg]),
      );
      assert.ok(Math.abs(diff) < 1e-6, `Angle mismatch on ${seg}: ${diff}`);
    }

    // Horizontal flip mirrors bone X directions cleanly while still preserving exact limb lengths.
    const flipped = skel.retarget(t, {
      origin: [300, 250],
      height: targetH,
      proportions: chibiProps,
      flip: true,
    });
    assert.equal(flipped.flip, true);
    assert.ok(Math.abs(flipped.facing + ret.facing) < 1e-6);
    assert.ok(
      Math.abs(
        dist(flipped.joints.rightShoulder, flipped.joints.rightElbow) -
          chibiProps.upperArm * targetH,
      ) < 1e-6,
    );
  }
});

test("Foot contact pinning locks world-space stance ankle on groundY without stretching thigh or shin", () => {
  const skel = skeletonKit(buildSyntheticClip());
  const groundY = 340;
  const height = 100;

  // Frames 0..2 have leftFoot=true, frames 3..4 have leftFoot=false and rightFoot=true.
  const r0 = skel.retarget(0.0, { origin: [200, 280], height, groundY });
  const r1 = skel.retarget(0.1, { origin: [208, 280], height, groundY });
  const r2 = skel.retarget(0.2, { origin: [216, 270], height, groundY }); // even with high origin, pelvis drops so leg never stretches!

  const pinnedX = r0.joints.leftAnkle[0];
  assert.ok(Math.abs(r0.joints.leftAnkle[1] - groundY) < 1e-5);
  assert.ok(Math.abs(r1.joints.leftAnkle[0] - pinnedX) < 1e-5);
  assert.ok(Math.abs(r1.joints.leftAnkle[1] - groundY) < 1e-5);
  assert.ok(Math.abs(r2.joints.leftAnkle[0] - pinnedX) < 1e-5);
  assert.ok(Math.abs(r2.joints.leftAnkle[1] - groundY) < 1e-5);

  // Verify thigh and shin lengths remain strictly exact on BOTH grounded and airborne legs under IK pinning + pelvis drop!
  for (const r of [r0, r1, r2]) {
    for (const [hip, knee, ankle] of [
      [r.joints.leftHip, r.joints.leftKnee, r.joints.leftAnkle],
      [r.joints.rightHip, r.joints.rightKnee, r.joints.rightAnkle],
    ]) {
      const thigh = Math.hypot(knee[0] - hip[0], knee[1] - hip[1]);
      const shin = Math.hypot(ankle[0] - knee[0], ankle[1] - knee[1]);
      assert.ok(Math.abs(thigh - r.lengths.thigh) < 1e-5);
      assert.ok(Math.abs(shin - r.lengths.shin) < 1e-5);
    }
  }

  // At t=0.35 leftFoot is released (swing) and rightFoot is planted on groundY.
  const r3 = skel.retarget(0.35, { origin: [228, 295], height, groundY });
  assert.equal(r3.contacts.leftFoot, false);
  assert.equal(r3.contacts.rightFoot, true);
  assert.ok(Math.abs(r3.joints.rightAnkle[1] - groundY) < 1e-5);
  assert.notEqual(r3.joints.leftAnkle[0], pinnedX);
});

test("Lost spans return null safely instead of interpolating across missing poses", () => {
  const skel = skeletonKit(buildSyntheticClip({ withGap: true }));
  // Frame 2 (t = 0.2) is lost; any sample touching frame 2 in (0.1, 0.3) must return null.
  assert.ok(skel.sample(0.05).valid);
  assert.equal(skel.sample(0.15), null);
  assert.equal(skel.sample(0.2), null);
  assert.equal(skel.sample(0.25), null);
  assert.equal(skel.retarget(0.2, { origin: [100, 100], height: 90 }), null);
  assert.ok(skel.sample(0.35).valid);
});

test("Reduced-motion mode holds a calm reference pose and runtime outputs integrate with motionKit, puppetKit and figureKit", () => {
  const skel = skeletonKit(buildSyntheticClip(), { reduced: true });
  const a = skel.retarget(0.0, { origin: [240, 260], height: 110 });
  const b = skel.retarget(0.35, { origin: [240, 260], height: 110 });
  assert.deepEqual(a.joints.rightWrist, b.joints.rightWrist);

  // Plug retargeted IK targets directly into motionKit().chain(), puppetKit(), and figureKit()
  const motion = motionKit();
  const chain = motion.chain(
    a.joints.rightShoulder,
    a.ik.rightHand,
    [a.lengths.upperArm, a.lengths.forearm],
    1,
  );
  assert.ok(
    Math.hypot(chain.tip[0] - a.aim[0], chain.tip[1] - a.aim[1]) < 1e-5,
  );

  const noopGradient = { addColorStop() {} };
  const mockCtx = {
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    ellipse() {},
    moveTo() {},
    lineTo() {},
    fill() {},
    stroke() {},
    clip() {},
    fillRect() {},
    createLinearGradient: () => noopGradient,
  };
  globalThis.Path2D ??= class {
    moveTo() {}
    lineTo() {}
    bezierCurveTo() {}
    quadraticCurveTo() {}
    closePath() {}
    ellipse() {}
    roundRect() {}
  };

  const puppet = puppetKit(mockCtx, motion);
  const posed = puppet.pose({ ...a.puppet });
  assert.ok(
    Math.hypot(posed.hand[0] - a.aim[0], posed.hand[1] - a.aim[1]) < 25,
  );

  const design = JSON.parse(
    fs.readFileSync("skills/playx-anything/assets/styles.json", "utf8"),
  ).find((r) => r.figure).figure;
  const fig = figureKit(mockCtx, motion);
  const painted = fig.paint({
    design,
    ...a.puppet,
    shadow: false,
    drawHead() {},
    drawSuit() {},
    drawLimb() {},
  });
  assert.ok(
    Number.isFinite(painted.hand[0]) && Number.isFinite(painted.hand[1]),
  );
});
