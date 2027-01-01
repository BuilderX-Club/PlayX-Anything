// Offline paired evidence ledger. It never calls a model, evaluates fun or uploads results.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
export const briefs = JSON.parse(
  fs.readFileSync(new URL("./briefs.json", import.meta.url)),
);
export function template(protocol = 1) {
  return {
    protocol,
    host: "",
    skillCommit: "",
    budget: "",
    device: "",
    model: "",
    runs: briefs.flatMap(({ id }) =>
      [1, 2, 3].map((trial) => ({
        id,
        trial,
        mode: "guided",
        offline: null,
        plays: null,
        creatorControl: null,
        sourceRule: null,
        visualRead: null,
        ...(protocol === 2
          ? {
              artDirection: null,
              inputFeedback: null,
              replayChoice: null,
              observations: { art: "", action: "", replay: "" },
            }
          : {}),
        minutes: null,
        evidence: "",
      })),
    ),
  };
}
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b),
    mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
const legacy = [
  "offline",
  "plays",
  "creatorControl",
  "sourceRule",
  "visualRead",
];
function checks(protocol) {
  valid(protocol === 1 || protocol === 2, "Unexpected protocol");
  return protocol === 1
    ? legacy
    : [...legacy, "artDirection", "inputFeedback", "replayChoice"];
}
function valid(ok, msg) {
  if (!ok) throw Error(msg);
}
function index(set) {
  const rows = new Map();
  valid(set && typeof set === "object", "Unexpected protocol");
  const fields = checks(set.protocol);
  for (const key of ["host", "skillCommit", "budget", "device", "model"])
    valid(typeof set[key] === "string" && set[key].trim(), "Missing " + key);
  valid(Array.isArray(set.runs), "Missing runs");
  for (const row of set.runs) {
    valid(row && typeof row === "object", "Invalid run");
    const id = row.id + "#" + row.trial;
    valid(
      !rows.has(id) &&
        briefs.some((x) => x.id === row.id) &&
        [1, 2, 3].includes(row.trial),
      "Unknown or duplicate " + id,
    );
    valid(
      ["guided", "free", "minimal"].includes(row.mode),
      "Unsupported mode " + id,
    );
    for (const k of fields)
      valid(typeof row[k] === "boolean", "Missing " + k + " " + id);
    valid(
      Number.isFinite(row.minutes) &&
        row.minutes >= 0 &&
        typeof row.evidence === "string" &&
        row.evidence.trim(),
      "Missing time or evidence " + id,
    );
    if (set.protocol === 2) {
      for (const k of ["art", "action", "replay"]) {
        const note = row.observations?.[k];
        valid(
          typeof note === "string" && note.trim(),
          "Missing observation " + k + " " + id,
        );
      }
      valid(
        row.plays || (!row.inputFeedback && !row.replayChoice),
        "Unplayable run claims interaction " + id,
      );
    }
    rows.set(id, row);
  }
  valid(
    rows.size === briefs.length * 3,
    "Include every run, including failures",
  );
  return rows;
}
export function compare(a, b) {
  valid(a.protocol === b.protocol, "Unmatched protocol");
  const left = index(a),
    right = index(b);
  for (const key of ["host", "budget", "device"])
    valid(a[key] === b[key], "Unmatched " + key);
  const changed = ["skillCommit", "model"].filter((k) => a[k] !== b[k]);
  const modes = (s) => [...new Set(s.runs.map((r) => r.mode))];
  valid(
    modes(a).length === 1 && modes(b).length === 1,
    "One creation mode per ledger",
  );
  if (modes(a)[0] !== modes(b)[0]) changed.push("mode");
  valid(
    changed.length === 1,
    "Change exactly one of model, mode or skillCommit",
  );
  const metrics = {},
    regressions = [],
    blockers = [];
  for (const k of checks(a.protocol)) {
    const wins = [],
      losses = [];
    for (const [id, row] of left) {
      const next = right.get(id);
      if (row[k] && !next[k]) losses.push(id);
      if (!row[k] && next[k]) wins.push(id);
      if (["offline", "creatorControl"].includes(k) && !next[k])
        blockers.push(k + ":" + id);
    }
    metrics[k] = {
      baseline: a.runs.filter((r) => r[k]).length,
      candidate: b.runs.filter((r) => r[k]).length,
      wins,
      losses,
    };
    regressions.push(...losses.map((id) => k + ":" + id));
  }
  const minutes = (s) => s.runs.map((r) => r.minutes);
  return {
    protocol: a.protocol,
    ...(a.protocol === 2
      ? {
          review: [...left]
            .filter(([id, row]) =>
              checks(2).some((k) => row[k] !== right.get(id)[k]),
            )
            .map(([id, row]) => ({
              id,
              baseline: { notes: row.observations, evidence: row.evidence },
              candidate: {
                notes: right.get(id).observations,
                evidence: right.get(id).evidence,
              },
            })),
        }
      : {}),
    pairs: left.size,
    changed: changed[0],
    metrics,
    medianMinutes: [median(minutes(a)), median(minutes(b))],
    regressions,
    blockers,
    decision: blockers.length
      ? "block"
      : regressions.length
        ? "investigate"
        : "review blinded play before promotion",
  };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [, , first, second] = process.argv;
  if (first === "template") console.log(JSON.stringify(template(2), null, 2));
  else if (first && second) {
    try {
      const report = compare(
        ...[first, second].map((p) => JSON.parse(fs.readFileSync(p, "utf8"))),
      );
      console.log(JSON.stringify(report, null, 2));
      if (report.blockers.length) process.exitCode = 1;
    } catch (e) {
      console.error(e.message);
      process.exitCode = 2;
    }
  } else {
    console.error(
      "node evals/compare.mjs template | baseline.json candidate.json",
    );
    process.exitCode = 2;
  }
}
