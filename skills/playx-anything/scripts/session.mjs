#!/usr/bin/env node
import { realpathSync } from "node:fs";
// Local journal for a creator and an agent. Never executes input projects.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
const stages = ["idea", "rules", "prototype", "art", "final"];
const required = {
  idea: "title verb signal choice consequence risk",
  rules: "loop input feedback end retry counterexample test",
  prototype: "build observation uncertainty",
  art: "title preview direction readability",
  final: "build observation limits",
};
function need(ok, why) {
  if (!ok) throw Error(why);
}
function line(v) {
  return typeof v === "string" && v.trim().length > 0;
}
function fields(row, keys) {
  for (const k of keys.split(" ")) need(line(row?.[k]), "Missing " + k);
}
function distinct(rows, key) {
  const values = rows.map((x) =>
    x[key]
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\p{P}\s]/gu, ""),
  );
  need(
    values.every(Boolean) && new Set(values).size === values.length,
    "Different " + key + " required",
  );
}
function validate(s, p) {
  const stage = s.stage;
  need(p.stage === stage, "Expected " + stage);
  const rows = p.options;
  need(Array.isArray(rows) && rows.length, "Provide options");
  if (stage === "idea" && ["source", "meme"].includes(s.mode)) {
    fields(p.mapping, "anchor tension payoff");
    for (const row of rows) fields(row, "binding");
    distinct(rows, "binding");
  }
  if (s.mode === "meme") {
    if (stage === "idea") {
      fields(p.mapping, "context expectation reversal");
      for (const row of rows) fields(row, "withoutCaption");
    }
    if (stage === "rules")
      for (const row of rows) fields(row, "temptation counterplay");
  }
  if (stage === "idea" && s.mode === "project") {
    fields(p.mapping, "source rule boundary keep simulate omit");
    for (const row of rows) fields(row, "binding");
  }
  if (stage === "idea" || stage === "art") {
    need(
      rows.length >= (p.fixed ? 1 : stage === "idea" ? 3 : 2),
      "Need distinct alternatives",
    );
    if (p.fixed) fields(p, "fixed");
  } else need(rows.length === 1, "Test one version at a time");
  for (const row of rows) fields(row, "id " + required[stage]);
  distinct(rows, "id");
  if (stage === "art" && rows.length > 1) {
    distinct(rows, "direction");
    const hashes = new Set(rows.map((row) => digest(row.preview)));
    need(
      hashes.size === rows.length || rows.every((row) => row.board === true),
      "Supply distinct proofs or set board:true for a real multi-option board",
    );
  }
  if (stage === "idea") {
    distinct(rows, "verb");
    distinct(rows, "choice");
  }
}
function digest(f) {
  return createHash("sha256").update(fs.readFileSync(f)).digest("hex");
}
function snapshot(p) {
  const files = {};
  for (const row of p.options) {
    const f = ["prototype", "final"].includes(p.stage)
      ? row.build
      : p.stage === "art"
        ? row.preview
        : null;
    if (f) {
      need(
        !path.isAbsolute(f) &&
          !f.split(/[\\/]/).includes("..") &&
          f !== "__proto__",
        "Use a relative artifact path",
      );
      need(
        fs.statSync(f).isFile() && fs.statSync(f).size > 0,
        "Empty artifact",
      );
      files[f] = digest(f);
    }
  }
  return files;
}
export function transition(previous, [op, a, b, c], proposal) {
  if (op === "init") {
    need(!previous, "Journal already exists");
    need(
      ["idea", "project", "remix", "source", "meme"].includes(a) && line(b),
      'init idea|project|remix|source|meme "brief"',
    );
    return {
      version: 1,
      mode: a,
      brief: b,
      stage: "idea",
      revision: 0,
      decisions: [],
      history: [],
    };
  }
  need(previous?.version === 1, "Initialize first");
  const s = structuredClone(previous);
  if (op === "status") return s;
  if (op === "rewind") {
    const i = stages.indexOf(a);
    need(
      i >= 0 && i <= s.decisions.length && line(b),
      'rewind <earlier stage> "feedback"',
    );
    s.history.push({
      from: s.stage,
      to: a,
      feedback: b,
      invalidated: s.decisions.splice(i),
      pending: s.pending,
    });
    delete s.pending;
    s.stage = a;
    s.feedback = b;
  } else if (op === "offer") {
    need(
      s.stage !== "done" && !s.pending,
      "Rewind before replacing a proposal",
    );
    validate(s, proposal);
    s.pending = { proposal, files: snapshot(proposal), revision: ++s.revision };
  } else if (op === "choose") {
    const pending = s.pending;
    need(
      pending && String(pending.revision) === a,
      "Missing or stale proposal",
    );
    need(
      pending.proposal.options.some((x) => x.id === b) && line(c),
      'choose <revision> <id> "creator words"',
    );
    for (const [file, hash] of Object.entries(pending.files))
      need(digest(file) === hash, "Artifact changed, present again");
    s.decisions.push({ ...pending, id: b, reply: c });
    delete s.pending;
    delete s.feedback;
    s.stage = stages[s.decisions.length] ?? "done";
  } else throw Error("Commands: init, status, offer, choose, rewind");
  return s;
}
function main(args) {
  const journal = ".playx/session.json";
  const source = fs.existsSync(journal) ? journal : ".duo/session.json";
  const prev = fs.existsSync(source)
    ? JSON.parse(fs.readFileSync(source, "utf8"))
    : null;
  const payload =
    args[0] === "offer" ? JSON.parse(fs.readFileSync(args[1], "utf8")) : null;
  const s = transition(prev, args, payload);
  if (args[0] !== "status") {
    fs.mkdirSync(".playx", { recursive: true });
    const temp = journal + "." + process.pid;
    fs.writeFileSync(temp, JSON.stringify(s, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
    fs.renameSync(temp, journal);
  }
  console.log(
    JSON.stringify(
      {
        brief: s.brief,
        mode: s.mode,
        stage: s.stage,
        feedback: s.feedback,
        mapping: s.decisions[0]?.proposal?.mapping,
        decisions: s.decisions.map((d) => ({
          stage: d.proposal.stage,
          selection: d.proposal.options.find((x) => x.id === d.id),
          reply: d.reply,
        })),
        pending: s.pending,
      },
      null,
      2,
    ),
  );
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
