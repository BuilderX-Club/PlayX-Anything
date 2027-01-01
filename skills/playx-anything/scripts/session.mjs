#!/usr/bin/env node
import { readRelease } from "./evidence.mjs";
import { locate } from "./project.mjs";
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
const clip = (value, max) => {
  const s = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
};
// What was settled, without the alternatives, test notes or artifact paths.
const settled = ({ proposal, id }) => {
  // Older journals can hold a decision without its options. The id still travels.
  const pick = proposal.options?.find((x) => x.id === id);
  if (!pick) return;
  return required[proposal.stage]
    .split(" ")
    .filter(
      (k) => !"risk test preview build observation".split(" ").includes(k),
    )
    .map((k) => k + ": " + clip(pick[k], 120))
    .join(". ");
};
// The latest browser run of this entry. Written by release, never inferred.
function lastRun(entry, base) {
  const files = [...new Set([".", base])].flatMap((dir) => {
    const runs = path.join(dir, ".playx/runs");
    return fs.existsSync(runs)
      ? fs
          .readdirSync(runs)
          .filter((name) => name.endsWith(".json"))
          .map((name) => [dir, path.join(runs, name)])
      : [];
  });
  for (const [dir, file] of files) {
    const run = JSON.parse(fs.readFileSync(file, "utf8"));
    if (path.resolve(dir, run.input) !== path.resolve(entry)) continue;
    const { status, step, lastInput, expected, actual } = run;
    return {
      status,
      step,
      lastInput,
      expected: expected && clip(expected, 200),
      actual: actual && clip(actual, 200),
      details: status === "failed" ? file : undefined,
    };
  }
  return { status: "not recorded" };
}
function sceneAPI(entry) {
  // A game that does not exist yet starts from the default Phaser scene. The entry or a
  // file it imports names the engine.
  const read = (file) =>
    fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const code = read(entry);
  const near = [...code.matchAll(/from\s*["'](\.\/[\w./-]+)["']/g)].map((m) =>
    read(path.join(path.dirname(entry), m[1].replace(/(\.ts)?$/, ".ts"))),
  );
  const engine = [code, ...near]
    .join("\n")
    .match(/from\s*["'](phaser|three)["']/)?.[1];
  if (code && !engine) return "See the matching route in references/build.md";
  const name = engine === "three" ? "three" : "start";
  const guide = fs.readFileSync(
    new URL(`../references/${name}.md`, import.meta.url),
    "utf8",
  );
  return guide.match(/^\*\*Scene API\.\*\* (.+)$/m)[1];
}
// Paste into a fresh task. Nothing here comes from rejected options or chat history.
export function brief(info) {
  const { entry, goal, decisions = [], feedback, plan, run, stage } = info;
  need(
    line(goal),
    'No journal for this game. Add --goal "what the player does"',
  );
  const failed = run.status === "failed";
  return [
    "Goal: " + clip(goal, 600),
    ...(decisions.length
      ? [
          "Decided, do not reopen:",
          ...decisions.map(
            (d) =>
              `- ${d.stage}: ${d.choice ?? d.id}. Creator said: ${clip(d.reply, 160)}`,
          ),
        ]
      : []),
    ...(stage && stage !== "done" ? ["Open stage: " + stage] : []),
    ...(feedback ? ["Latest feedback: " + clip(feedback, 240)] : []),
    info.entryHash
      ? `Entry: ${entry}. Replay: ${plan ?? "none yet"}`
      : `Entry: none yet. Run playx create ${path.dirname(entry)}`,
    failed
      ? `Current failure: ${JSON.stringify({ ...run, status: undefined })}`
      : "Current failure: none known. Last offline run: " + run.status,
    "API: " + info.api,
    `Verify: playx verify ${entry}${plan ? " " + plan : ""} --quick while editing, --full once, then playx release ${entry} <new-folder>${plan ? " " + plan : ""}. Prove success, a contrasting outcome and reset.`,
  ].join("\n");
}
// Restrict implicit lookup to the game workspace. Keep plan discovery separate.
function journalRoot(entry, root) {
  const dir = path.dirname(path.resolve(entry));
  const contains = (a, b) => {
    const rel = path.relative(a, b);
    return (
      !path.isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + path.sep)
    );
  };
  if (root) {
    const base = realpathSync(root);
    need(contains(base, realpathSync(dir)), "Entry outside --root");
    return base;
  }
  const cwd = process.cwd();
  const boundary = contains(cwd, dir) ? cwd : dir;
  const candidates = [];
  for (let p = dir; ; p = path.dirname(p)) {
    if (fs.existsSync(path.join(p, ".playx/versions.json"))) return p;
    if (
      [".playx", ".duo"].some((folder) =>
        fs.existsSync(path.join(p, folder, "session.json")),
      )
    )
      candidates.push(p);
    if (p === boundary) break;
  }
  need(
    candidates.length <= 1,
    "Multiple creative journals. Choose --root <game-folder>",
  );
  return candidates[0] ?? dir;
}
function main(args) {
  const entry = args[1] || "game.ts";
  const options = {};
  const short = args[0] === "handoff" && args.includes("--brief");
  if (short) args = args.filter((a) => a !== "--brief");
  if (args[0] === "handoff")
    for (let i = 2; i < args.length; i += 2) {
      const key = args[i];
      if (
        !["--plan", "--id", "--root", "--goal"].includes(key) ||
        !args[i + 1] ||
        options[key.slice(2)]
      )
        throw Error(
          'handoff <entry> [--id game] [--plan file] [--root folder] [--goal "text"] [--brief]',
        );
      options[key.slice(2)] = args[i + 1];
    }
  const project = args[0] === "handoff" ? locate(entry, options) : null;
  const base = project ? journalRoot(entry, options.root) : ".";
  const journal = path.join(base, ".playx/session.json");
  const source = fs.existsSync(journal)
    ? journal
    : path.join(base, ".duo/session.json");
  const registry = path.join(base, ".playx/versions.json");
  const indexed = project && fs.existsSync(registry);
  const rel = path
    .relative(base, path.resolve(entry))
    .split(path.sep)
    .join("/");
  const edition = indexed
    ? JSON.parse(fs.readFileSync(registry, "utf8"))
        .editions.filter((x) => x.entry === rel)
        .at(-1)
    : null;
  let drift = [];
  if (edition) {
    for (const [f, h] of Object.entries(edition.files)) {
      if (
        path.isAbsolute(f) ||
        f.split("/").includes("..") ||
        !fs.existsSync(path.join(base, f)) ||
        digest(path.join(base, f)) !== h
      )
        drift.push(f);
    }
    try {
      if (readRelease(path.join(base, edition.release)).key !== edition.key)
        drift.push("release");
    } catch {
      drift.push("release");
    }
  }
  const prev =
    (!indexed || edition?.journal) && fs.existsSync(source)
      ? JSON.parse(fs.readFileSync(source, "utf8"))
      : null;
  const payload =
    args[0] === "offer" ? JSON.parse(fs.readFileSync(args[1], "utf8")) : null;
  if (args[0] === "handoff") {
    const files =
      [
        ...(prev?.decisions ?? []),
        ...(prev?.pending ? [prev.pending] : []),
      ].flatMap((d) =>
        Object.entries(d.files ?? {}).map(([file, hash]) => ({
          file,
          expected: hash,
          pending: d === prev?.pending,
          current:
            !path.isAbsolute(file) &&
            !file.split(/[\\/]/).includes("..") &&
            fs.existsSync(path.join(base, file)) &&
            digest(path.join(base, file)) === hash,
        })),
      ) ?? [];
    const info = {
      entry,
      identity: indexed
        ? edition
          ? { ...edition, files: undefined, current: !drift.length, drift }
          : { status: "unbound" }
        : undefined,
      entryHash: fs.existsSync(entry) ? digest(entry) : null,
      ...project,
      journal: prev
        ? { status: "found", root: path.relative(process.cwd(), base) || "." }
        : { status: "missing" },
      goal: options.goal ?? prev?.brief,
      stage: prev?.stage,
      feedback: prev?.feedback,
      decisions: prev?.decisions.map((d) => ({
        stage: d.proposal.stage,
        id: d.id,
        choice: settled(d),
        reply: d.reply,
      })),
      run: lastRun(entry, base),
      pending: prev?.pending?.proposal?.stage,
      pendingRevision: prev?.pending?.revision,
      delivery: indexed
        ? edition && !drift.length
          ? [
              {
                id: edition.variantId,
                build: edition.release + "/index.html",
                sha256: edition.archive,
              },
            ]
          : undefined
        : prev?.pending?.proposal?.stage === "final"
          ? prev.pending.proposal.options.map(
              ({ id, build, observation, limits }) => ({
                id,
                build,
                observation,
                limits,
              }),
            )
          : undefined,
      files,
    };
    console.log(
      short
        ? brief({ ...info, api: sceneAPI(entry) })
        : JSON.stringify(info, null, 2),
    );
    return;
  }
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
