#!/usr/bin/env node
// The independent Skill must work from an empty workspace with Node alone.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  json,
  hash,
  ensure,
  label,
  readRelease,
  summary,
  writeProof,
} from "./evidence.mjs";
import { comparison } from "./compare.mjs";
import { fileHash } from "./project.mjs";
import { reportPage } from "./quality-report.mjs";
import { design } from "./design.mjs";
import { decide } from "./engine.mjs";
import { route, assessTrace } from "./routing.mjs";

export function contactReport(input) {
  const { tracks, unit } = input;
  ensure(
    ["m", "px", "mm"].includes(unit) &&
      Array.isArray(tracks) &&
      tracks.length > 0,
    "Expected m, mm or px and contact tracks",
  );
  const seen = new Set();
  const findings = tracks.map(({ name, samples, tolerance }) => {
    ensure(
      label(name) &&
        !seen.has(name) &&
        Array.isArray(samples) &&
        samples.length > 1,
      "Invalid contact track",
    );
    seen.add(name);
    ensure(
      tolerance === undefined || (Number.isFinite(tolerance) && tolerance >= 0),
      "Invalid tolerance",
    );
    let last,
      dt = 0,
      sum = 0,
      peak = 0,
      error = 0,
      edges = 0,
      contacts = 0;
    const n = samples[0].point?.length;
    ensure(n === 2 || n === 3, "Expected 2D or 3D samples");
    for (const { time, point, anchor, active } of samples) {
      ensure(
        Number.isFinite(time) &&
          time >= 0 &&
          (!last || time > last.time) &&
          typeof active === "boolean",
        "Bad timestamp or contact flag",
      );
      for (const p of [point, anchor])
        ensure(
          Array.isArray(p) && p.length === n && p.every(Number.isFinite),
          "Invalid contact coordinate",
        );
      const relative = point.map((v, i) => v - anchor[i]);
      if (active) {
        contacts++;
        error = Math.max(error, Math.hypot(...relative));
        if (last?.active) {
          const slip = Math.hypot(
            ...relative.map((v, i) => v - last.relative[i]),
          );
          sum += slip;
          peak = Math.max(peak, slip);
          dt += time - last.time;
          edges++;
        }
      }
      last = { active, time, relative };
    }
    const status = !edges
      ? "unmeasured"
      : tolerance === undefined
        ? "observed"
        : error > tolerance || peak > tolerance
          ? "counterexample"
          : "supported";
    return {
      name,
      status,
      contacts,
      edges,
      maxOffset: error,
      maxDrift: peak,
      driftPerSecond: dt ? sum / dt : null,
      tolerance: tolerance ?? null,
    };
  });
  const status = findings.some((t) => t.status === "counterexample")
    ? "counterexample"
    : findings.some((t) => t.status === "unmeasured")
      ? "incomplete"
      : "measured";
  const context = input.action;
  if (context)
    ensure(
      ["subject", "trigger", "phase", "anchor"].every(
        (k) => typeof context[k] === "string" && context[k].trim(),
      ),
      "Describe subject, trigger, phase and support anchor",
    );
  return {
    status,
    source: "provided-samples",
    unit,
    findings,
    action: context ?? null,
    scope: context ? "author-declared-contact" : "coordinates-only",
  };
}
export function visual(dir, file, dest) {
  const release = readRelease(dir),
    spec = json(file),
    root = path.dirname(file);
  ensure(
    label(spec.shot) &&
      typeof spec.camera === "string" &&
      spec.camera.trim() &&
      typeof spec.action === "string" &&
      spec.action.trim(),
    "Declare shot, camera and action",
  );
  const image = spec.shot + ".png",
    capture = release.captures[image];
  ensure(
    capture && release.settings.clock === "controlled-raf",
    "Choose a fixedClock capture",
  );
  const beforeDir = path.resolve(root, spec.before),
    previous = readRelease(beforeDir);
  const prev = previous.captures[image];
  ensure(
    previous.id === release.id &&
      previous.variant === release.variant &&
      prev &&
      hash(previous.settings) === hash(release.settings) &&
      capture.inputs === prev.inputs &&
      prev.tick === capture.tick,
    "Mismatched game, variant, inputs, tick or viewport",
  );
  const reference = path.resolve(root, spec.reference);
  const candidate = path.join(dir, image);
  const before = path.join(beforeDir, image);
  const referenceHash = fileHash(reference);
  const html = comparison(before, candidate, {
    title: spec.title,
    action: spec.action,
    controls: spec.camera,
    change: spec.change,
    risk: spec.risk,
    reference,
  });
  return writeProof(
    dest,
    release,
    "visual",
    spec,
    {
      status: "review-required",
      source: "matched-replay",
      camera: "author-declared",
      tick: capture.tick,
      shot: spec.shot,
      referenceHash,
      previous: previous.key,
      candidate: capture.sha256,
      identical: prev.sha256 === capture.sha256,
    },
    { "compare.html": html },
  );
}
// A cheap fork before a full scene exists. Axes describe intent, not a taste score.
export function directions(file, dest) {
  const spec = json(file);
  const [a, b] = spec.options ?? [];
  const text = (v) => typeof v === "string" && v.trim().length > 0;
  const axes = ["silhouette", "composition", "material", "motion", "camera"];
  ensure(
    spec.options?.length === 2 &&
      text(spec.action) &&
      text(spec.constant) &&
      text(spec.risk) &&
      dest.endsWith(".html"),
    "Describe two drafts, a player action, constants and risk",
  );
  for (const option of [a, b]) {
    ensure(
      text(option?.title) && text(option.preview) && text(option.readability),
      "Include preview, title and readability",
    );
  }
  const differences = axes.filter(
    (k) =>
      text(a[k]) &&
      text(b[k]) &&
      a[k].trim().toLowerCase() !== b[k].trim().toLowerCase(),
  );
  ensure(
    differences.length >= 2,
    "Explore two visual dimensions beyond palette",
  );
  const paths = [a, b].map((o) => path.resolve(path.dirname(file), o.preview));
  ensure(fileHash(paths[0]) !== fileHash(paths[1]), "Identical art proofs");
  const html = comparison(...paths, {
    a: a.title,
    b: b.title,
    action: spec.action,
    controls: spec.constant,
    risk: spec.risk,
    change: differences
      .map((k) => k + " · " + a[k] + " → " + b[k])
      .concat([a.readability, b.readability])
      .join(" / "),
  });
  fs.writeFileSync(dest, html, { flag: "wx" });
  return {
    status: "review-required",
    differences,
    source: "author-declared",
    sha256: fileHash(dest),
  };
}
export function run(args) {
  const [op, a, b, c, ...extra] = args;
  if (op === "directions" && a && b && !c) return directions(a, b);
  if (op === "design" && c && !extra.length) {
    const release = readRelease(a),
      input = json(b);
    ensure(
      input.key === release.key,
      "Design graph belongs to another release",
    );
    return writeProof(c, release, "design", input, design(input));
  }
  if (op === "lessons" && a) {
    const terms = args.slice(1).join(" ").toLowerCase().split(/\s+/);
    return json(new URL("../references/lessons.json", import.meta.url)).filter(
      (item) =>
        terms.some(
          (term) =>
            term.length &&
            item.tags.some((tag) => term.includes(tag) || tag.includes(term)),
        ),
    );
  }
  if (op === "engine" && a && !b) return decide(json(a));
  if (op === "route" && a) return route(args.slice(1).join(" "));
  if (op === "trace" && a && !b) return assessTrace(json(a));
  if ((op === "check" || op === "report") && a) {
    const paths = args.slice(op === "check" ? 2 : 3),
      i = paths.indexOf("--plan");
    let plan;
    if (i >= 0) {
      ensure(paths[i + 1], "Missing plan");
      plan = paths.splice(i, 2)[1];
    }
    const result = summary(a, paths, plan);
    if (op === "report") {
      ensure(
        b && b.endsWith(".html"),
        "report <release> <new.html> [proof-dirs...]",
      );
      fs.writeFileSync(b, reportPage([result], process.env.PLAYX_LANG), {
        flag: "wx",
      });
    }
    return result;
  }
  if (op === "players" && c && !extra.length) {
    const release = readRelease(a),
      input = json(b);
    ensure(
      input.key === release.key &&
        input.source === "independent-human" &&
        Array.isArray(input.observations) &&
        input.observations.length > 0,
      "Expected independent observations for this release",
    );
    let replay = 0,
      unknown = 0;
    for (const record of input.observations) {
      ensure(
        typeof record.firstChoice === "string" &&
          record.firstChoice.trim() &&
          [true, false, null].includes(record.voluntaryReplay),
        "Incomplete player observation",
      );
      if (record.voluntaryReplay === true) replay++;
      if (record.voluntaryReplay === null) unknown++;
    }
    // Never echo or save free text or identities in the evidence.
    return writeProof(c, release, "players", input, {
      status: "reported",
      source: "author-supplied-human-notes",
      observations: input.observations.length,
      voluntaryReplay: replay,
      unknown,
    });
  }
  if (op === "visual" && c && !extra.length) return visual(a, b, c);
  if (op === "motion" && c && !extra.length) {
    const release = readRelease(a),
      input = json(b);
    ensure(
      input.key === release.key,
      "Motion samples belong to another release",
    );
    return writeProof(c, release, "motion", input, contactReport(input));
  }
  throw Error(
    "quality route <brief> | engine <facts.json> | trace <trace.json> | check <release> [proof-dirs...] [--plan plan.json] | directions <spec.json> <new.html> | design|visual|motion|players <release> <spec.json> <new-dir>. Browser probe and journey require the full CLI.",
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href
) {
  try {
    const result = run(process.argv.slice(2));
    console.log(JSON.stringify(result, null, 2));
    if (result.violations?.length) process.exitCode = 1;
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
