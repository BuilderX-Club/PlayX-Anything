// Author-side evidence. Only digests and replay settings travel in report.json.
// A checksum detects drift, it is not a signature or a human endorsement.
import fs from "node:fs";
import path from "node:path";
import { digest, fileHash } from "./project.mjs";
export const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
export const hash = (value) => digest(JSON.stringify(value));
export const planDigest = (plan) =>
  digest(
    JSON.stringify(plan, (_, x) =>
      x && typeof x === "object" && !Array.isArray(x)
        ? Object.fromEntries(
            Object.keys(x)
              .sort()
              .map((k) => [k, x[k]]),
          )
        : x,
    ),
  );
export const ensure = (test, reason) => {
  if (!test) throw Error(reason);
};
export const label = (name) =>
  typeof name === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(name);
// Pictures a step leaves behind, and the frames it plays by itself.
export const pictures = (step) =>
  step?.capture
    ? [step.capture]
    : step?.view
      ? [step.view.name]
      : step?.film
        ? Array.from(
            { length: step.film.shots ?? 5 },
            (_, i) => step.film.name + "-" + (i + 1),
          )
        : [];
export const played = (step) => step?.tick ?? step?.film?.ticks ?? 0;
export function releaseEvidence(project, plan, proof) {
  const { report, source, screenshots } = proof;
  const lang = report.playerLanguage ?? plan.promo?.lang ?? null;
  const settings = {
    size: plan.size ?? [896, 540],
    mobile: !!plan.mobile,
    lang,
    clock: report.mode,
    browser: report.browser,
    reducedMotion: report.reducedMotion,
  };
  const captures = {};
  const prefix = [];
  let tick = 0;
  for (const [i, row] of plan.steps.entries()) {
    const names = pictures(row);
    // A walk takes as long as it takes. The replay counted.
    if (row.walk) tick += report.scene?.walks?.[i + 1]?.ticks ?? 0;
    if (!names.length) tick += played(row);
    for (const id of names) {
      tick += played(row) / names.length;
      const name = id + ".png";
      ensure(!Object.hasOwn(captures, name), "Duplicate capture: " + name);
      captures[name] = {
        sha256: digest(screenshots[name]),
        tick,
        inputs: hash(prefix),
      };
    }
    if (row.film || !(names.length || row.expect)) prefix.push(row);
  }
  if (project.id && plan.quality?.id)
    ensure(project.id === plan.quality.id, "Plan game id mismatch");
  if (project.variant && plan.quality?.variant)
    ensure(project.variant === plan.quality.variant, "Plan variant mismatch");
  const id = project.id || plan.quality?.id || "local";
  const variant = project.variant || plan.quality?.variant || "main";
  ensure(label(id) && label(variant), "Use a portable game id and variant");
  const assets = Object.fromEntries(
    Object.entries(proof.promo ?? {}).map(([name, bytes]) => [
      name,
      digest(bytes),
    ]),
  );
  const expected = plan.quality?.expected;
  if (expected !== undefined)
    ensure(
      Array.isArray(expected) &&
        expected.length > 0 &&
        expected.every(label) &&
        new Set(expected).size === expected.length,
      "Declare unique coverage checkpoint ids",
    );
  const binding = {
    ...(expected ? { expected } : {}),
    id,
    variant,
    archive: report.sha256,
    plan: planDigest(plan),
    source: source ? digest(source) : null,
    settings,
    captures,
    assets,
  };
  return { schema: "playx/release-quality/1", ...binding, key: hash(binding) };
}
function checkFile(root, name, expected) {
  ensure(/^[a-z0-9_-]+\.[a-z0-9]+$/i.test(name), "Invalid evidence filename");
  const file = path.join(root, name);
  ensure(
    fs.lstatSync(file, { throwIfNoEntry: false })?.isFile() &&
      fileHash(file) === expected,
    "Missing or stale evidence: " + name,
  );
}
export function readRelease(dir) {
  const report = json(path.join(dir, "report.json"));
  const evidence = report.quality;
  ensure(
    evidence?.schema === "playx/release-quality/1",
    "No versioned quality evidence. Re-run release with current tools.",
  );
  const { schema, key, ...binding } = evidence;
  ensure(
    hash(binding) === key &&
      report.sha256 === binding.archive &&
      report.offline === "passed-for-tested-path" &&
      report.networkAttempts === 0,
    "Release identity mismatch",
  );
  ensure(
    report.mode === binding.settings.clock &&
      report.browser === binding.settings.browser &&
      (!report.playerLanguage ||
        report.playerLanguage === binding.settings.lang),
    "Replay settings mismatch",
  );
  checkFile(dir, "game.zip", binding.archive);
  if (binding.source) checkFile(dir, "source.zip", binding.source);
  for (const [name, v] of Object.entries(binding.captures))
    checkFile(dir, name, v.sha256);
  for (const [name, sha] of Object.entries(binding.assets))
    checkFile(path.join(dir, "promo"), name, sha);
  if (binding.assets["manifest.json"])
    ensure(
      json(path.join(dir, "promo/manifest.json")).sha256 === report.sha256,
      "Promo version mismatch",
    );
  return evidence;
}
export function writeProof(dest, release, kind, input, result, files = {}) {
  const stage = fs.mkdtempSync(
    path.join(path.dirname(path.resolve(dest)), ".playx-check-"),
  );
  try {
    const artifacts = {};
    for (const [name, bytes] of Object.entries(files)) {
      ensure(/^[a-z0-9_-]+\.(png|html)$/i.test(name), "Invalid proof name");
      fs.writeFileSync(path.join(stage, name), bytes, { flag: "wx" });
      artifacts[name] = digest(bytes);
    }
    const data = {
      schema: "playx/proof/1",
      key: release.key,
      kind,
      input: hash(input),
      result,
      artifacts,
    };
    const evidence = { ...data, checksum: hash(data) };
    fs.writeFileSync(
      path.join(stage, "evidence.json"),
      JSON.stringify(evidence, null, 2),
      { flag: "wx" },
    );
    ensure(!fs.existsSync(dest), "Choose a new proof directory");
    fs.renameSync(stage, dest);
    return evidence;
  } catch (e) {
    fs.rmSync(stage, { recursive: true, force: true });
    throw e;
  }
}
export function summary(dir, proofs = [], plan) {
  const release = readRelease(dir);
  if (plan)
    ensure(
      planDigest(json(plan)) === release.plan,
      "Plan changed since release",
    );
  const checks = {
    engineering: { status: "tested-path", settings: release.settings },
    promo: { status: release.assets["manifest.json"] ? "bound" : "unmeasured" },
    gameplay: { status: "unmeasured" },
    journey: { status: "unmeasured" },
    art: { status: "unmeasured" },
    design: { status: "unmeasured" },
    visual: { status: "unmeasured" },
    motion: { status: "unmeasured" },
    players: { status: "unmeasured" },
    creator: { status: "unmeasured" },
  };
  const receipts = [],
    groups = new Map();
  for (const folder of proofs) {
    const { checksum, ...data } = json(path.join(folder, "evidence.json"));
    ensure(
      data.schema === "playx/proof/1" &&
        data.key === release.key &&
        checksum === hash(data),
      "Stale or mismatched proof",
    );
    ensure(
      [
        "gameplay",
        "journey",
        "art",
        "design",
        "visual",
        "motion",
        "players",
      ].includes(data.kind) && !receipts.some((r) => r.checksum === checksum),
      "Duplicate or unsupported proof",
    );
    for (const [name, sha] of Object.entries(data.artifacts))
      checkFile(folder, name, sha);
    receipts.push({ kind: data.kind, checksum, input: data.input });
    if (!groups.has(data.kind)) groups.set(data.kind, []);
    groups.get(data.kind).push(data.result);
  }
  for (const [kind, runs] of groups) {
    if (runs.length === 1) checks[kind] = runs[0];
    else {
      // A later success must not erase a counterexample. Never pool human counts.
      const status =
        ["counterexample", "incomplete", "unmeasured", "review-required"].find(
          (s) => runs.some((r) => r.status === s),
        ) ?? runs[0].status;
      checks[kind] = { status, runs };
    }
  }
  return {
    schema: "playx/summary/1",
    expected: release.expected ?? [],
    coverage: coverage(release.expected ?? [], groups.get("journey") ?? []),
    id: release.id,
    variant: release.variant,
    key: release.key,
    sha256: release.archive,
    plan: release.plan,
    checks,
    receipts,
  };
}

export function coverage(expected, runs) {
  const covered = new Set(),
    failed = new Set();
  for (const run of runs)
    for (const c of run.results ?? [])
      for (const step of c.checkpoints ?? [])
        if (step.id) (c.status === "supported" ? covered : failed).add(step.id);
  const passed = expected.filter((k) => covered.has(k) && !failed.has(k));
  return {
    status: !expected.length
      ? "unmeasured"
      : passed.length === expected.length
        ? "complete"
        : "incomplete",
    passed,
    missing: expected.filter((k) => !passed.includes(k)),
    total: expected.length,
  };
}
