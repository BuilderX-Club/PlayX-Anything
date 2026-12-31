// Read-only probe against this checkout. Run from the PlayX root; do not launch a browser.
import { catalog } from "../../examples/catalog.js";
import { measure, fingerprint } from "../../evals/quality.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import * as fc from "fast-check";
import { buildSync, transformSync } from "esbuild";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Vector3 } from "three";
import { createHash } from "node:crypto";
const games = catalog.filter((g) => g.kind === "game");
const rows = games.map((g) => {
  const p = JSON.parse(fs.readFileSync(g.plan));
  const r = JSON.parse(
    execFileSync(process.execPath, [
      "skills/playx-anything/scripts/session.mjs",
      "handoff",
      g.source,
    ]),
  );
  return {
    id: g.id,
    plan: g.plan,
    foundPlan: r.plan,
    matched: r.plan === g.plan,
    source: g.source,
    fixed: !!p.fixedClock,
    mobile: !!p.mobile,
    touch: p.steps.some((s) =>
      /^(tap|touch.*|swipe|trail)$/.test(Object.keys(s)[0]),
    ),
    expect: p.steps.some((s) => s.expect),
    capture: p.steps.some((s) => s.capture),
    promo: !!p.promo,
    translations: !!p.promo?.translations,
  };
});
const counts = Object.fromEntries(
  [
    "matched",
    "fixed",
    "mobile",
    "touch",
    "expect",
    "capture",
    "promo",
    "translations",
  ].map((k) => [k, rows.filter((x) => x[k]).length]),
);
const m = measure();
const quality = {
  fingerprint,
  failures: m.failures,
  shared: m.shared,
  cloud: m.cloud.map((c) => [c.winTicks[0], c.winTicks.at(-1)]),
  pond: m.pond.map((p) => [p.deadEnds, p.recovered, p.badHints]),
  journey: m.journey.orders.length,
};
const code = buildSync({
  entryPoints: ["examples/canopy-lock/valley/land.ts"],
  bundle: true,
  format: "esm",
  write: false,
}).outputFiles[0].text;
const { Explore, sites } = await import(
  "data:text/javascript;base64," + Buffer.from(code).toString("base64")
);
// Test a design hypothesis, not a requirement: could remaining still prevent collection?
const seed = 12301;
const once = (seq) => {
  const g = new Explore();
  for (const i of seq) {
    g.jump(i);
    g.dye();
    for (let k = 0; k < 90; k++) g.tick(0, 0, false, []);
  }
  return { colors: g.found.size, travel: g.travel };
};
let result;
await fc.assert(
  fc.property(
    fc.array(fc.integer({ min: 0, max: sites.length - 1 }), {
      minLength: 0,
      maxLength: 26,
    }),
    (route) => once(route).colors < sites.length,
  ),
  {
    seed,
    numRuns: 600,
    noDefaultPlugins: true,
    plugins: [
      () => ({
        onAllRunsComplete: (r) => {
          result = r;
        },
      }),
    ],
  },
);
if (!result || (result.failed && !result.counterexample))
  throw Error("Missing fast-check route result");
const counterexample = {
  failed: result.failed,
  seed: result.seed,
  runs: result.numRuns,
  shrinks: result.numShrinks,
  path: result.counterexamplePath,
  route: result.counterexample?.[0],
  outcome: result.failed ? once(result.counterexample[0]) : null,
};
const moduleCode = transformSync(
  fs.readFileSync("examples/canopy-lock/pose.ts", "utf8"),
  { format: "esm", loader: "ts" },
).code.replace('"three"', JSON.stringify(import.meta.resolve("three")));
const { createPose } = await import(
  "data:text/javascript;base64," + Buffer.from(moduleCode).toString("base64")
);
const original = fs.readFileSync("examples/canopy-lock/loop/Ruby.glb");
const buf = Buffer.from(original),
  n = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + n));
json.materials = json.materials.map(() => ({}));
buf.fill(32, 20, 20 + n);
Buffer.from(JSON.stringify(json)).copy(buf, 20);
const { scene, animations } = await new GLTFLoader().parseAsync(
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length),
  "",
);
const samples = [];
scene.traverse((mesh) => {
  if (!mesh.isSkinnedMesh) return;
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) > 0.002) continue;
    for (let k = 0; k < 4; k++) {
      let name = mesh.skeleton.bones[skinIndex.getComponent(i, k)].name;
      if (name.startsWith("digit_") && skinWeight.getComponent(i, k) > 0.5) {
        samples.push({ mesh, i, name });
        break;
      }
    }
  }
});
// Match valley/world.ts scale & gait conversion. No terrain obstacles. Move on flat pavement along +Z.
const slips = [];
for (const mode of ["idle", "walk", "run", "distance-control"]) {
  const g = new Explore();
  g.x = 0.8;
  g.z = -8;
  g.yaw = Math.PI;
  g.facing = 0;
  const animate = createPose(scene, animations);
  const perFoot = {};
  let count = 0,
    ds = 0,
    db = 0;
  scene.scale.setScalar(1.62);
  for (let f = 0; f < 240; f++) {
    const z = g.z;
    g.tick(0, mode === "idle" ? 0 : 1, mode === "run", []);
    scene.position.set(g.x, g.y, g.z);
    scene.rotation.y = g.facing;
    animate(
      f / 60,
      (mode === "distance-control" ? g.travel : g.motion) /
        ((0.061 / 0.62) * 1.62),
      g.striding,
      0,
    );
    scene.updateMatrixWorld(true);
    for (const q of samples) {
      const v = q.mesh
        .getVertexPosition(q.i, new Vector3())
        .applyMatrix4(q.mesh.matrixWorld);
      if (
        f >= 60 &&
        q.prev &&
        Math.abs(v.y - g.y) < 0.0001 &&
        Math.abs(q.prev.y - g.y) < 0.0001
      ) {
        count++;
        ds += Math.hypot(v.x - q.prev.x, v.z - q.prev.z);
        db += Math.abs(g.z - z);
        const key = q.name.slice(6, 8);
        const row = (perFoot[key] ??= { n: 0, ds: 0, db: 0 });
        row.n++;
        row.ds += Math.abs(v.z - q.prev.z);
        row.db += Math.abs(g.z - z);
      }
      q.prev = v;
    }
  }
  slips.push({
    mode,
    count,
    meanSlipMM: (ds * 1000) / count,
    meanAdvanceMM: (db * 1000) / count,
    ratio: db ? ds / db : null,
    perFoot: Object.fromEntries(
      Object.entries(perFoot).map(([k, v]) => [k, v.db ? v.ds / v.db : null]),
    ),
  });
}
// An in-memory control changes only the clock fed into the mixer, not the shipped code.
const napModule =
  fs.readFileSync("examples/nap.js", "utf8") + "\nexport {createGame}";
const { createGame } = await import(
  "data:text/javascript;base64," + Buffer.from(napModule).toString("base64")
);
const napRun = (n) => {
  const game = createGame({ cue: () => {}, input: {}, look: "morning" });
  game.action("key", "Space");
  for (let i = 0; i < n; i++) game.tick(1 / 60);
  game.action("release", "Space");
  for (let i = 0; i < 11; i++) game.tick(1 / 60);
  const before = game.status();
  if (before.startsWith("ride")) game.action("key", "Enter");
  const after = game.status();
  game.reset();
  return [n, before, after, game.status()];
};
const nap = { examples: [15, 100, 260, 330, 355, 485].map(napRun), win: [] };
for (let n = 1; n < 600; n++)
  if (napRun(n)[2].includes("rested")) nap.win.push(n);
const glbChecks = [];
const digests = Object.fromEntries(
  [
    "examples/catalog.json",
    "examples/canopy-lock/valley/land.ts",
    "examples/canopy-lock/valley/world.ts",
    "examples/canopy-lock/loop/Ruby.glb",
    "examples/canopy-lock/pose.ts",
    "examples/nap.js",
    "skills/playx-anything/SKILL.md",
    "skills/playx-anything/scripts/session.mjs",
    "evals/journey.ts",
  ].map((p) => [
    p,
    createHash("sha256").update(fs.readFileSync(p)).digest("hex"),
  ]),
);
if (process.argv.includes("--with-validator")) {
  const { default: validator } =
    await import("../../out/skill-study/package/index.js");
  for (const path of [
    "out/ruby-v2/previous.glb",
    "out/ruby-v2/delivery/Ruby/Ruby.glb",
    "examples/canopy-lock/loop/Ruby.glb",
    "examples/canopy-lock/chameleon-game.glb",
  ]) {
    if (!fs.existsSync(path)) continue;
    const bytes = fs.readFileSync(path);
    const check = await validator.validateBytes(new Uint8Array(bytes), {
      uri: "local.glb",
      writeTimestamp: false,
    });
    const q = check.issues;
    glbChecks.push({
      path,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      version: check.validatorVersion,
      errors: q.numErrors,
      warnings: q.numWarnings,
      info: q.numInfos,
      examples: [...new Set(q.messages.map((v) => v.code))],
    });
  }
}
console.log(
  JSON.stringify(
    {
      node: process.version,
      fastCheck: fc.__version,
      digests,
      games: games.length,
      counts,
      quality,
      counterexample,
      slips,
      nap,
      glbChecks,
      rows,
    },
    null,
    2,
  ),
);
