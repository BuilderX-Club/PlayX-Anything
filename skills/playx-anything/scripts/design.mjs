// Analyze finite author-supplied transitions. No game code is executed.
// Paths count shortest action sequences, including parallel choices to the same state.
import { ensure, label } from "./evidence.mjs";
const word = (x) => typeof x === "string" && x.trim() && x.length <= 160;
export function analyzeLevel({
  id,
  start,
  goals,
  edges,
  lesson,
  shortcut = [],
  required = [],
  recovery = [],
}) {
  ensure(
    label(id) &&
      word(start) &&
      Array.isArray(goals) &&
      goals.length &&
      goals.every(word) &&
      Array.isArray(edges) &&
      edges.length <= 100000 &&
      Array.isArray(recovery) &&
      recovery.length <= 100000 &&
      Array.isArray(shortcut) &&
      shortcut.every(word) &&
      Array.isArray(required) &&
      required.every(word),
    "Invalid level graph",
  );
  if (lesson)
    ensure(
      ["learn", "signal", "mistake", "recovery"].every((k) => word(lesson[k])),
      "Describe learning, cue, mistake and recovery",
    );
  const wins = new Set(goals),
    next = new Map(),
    parents = new Map(),
    actions = new Set();
  for (const edge of edges) {
    ensure(
      Array.isArray(edge) && edge.length === 3 && edge.every(word),
      "Expected [state, action, next]",
    );
    const [a, k, b] = edge;
    ensure(!wins.has(a), "Use terminal goal states");
    if (!next.has(a)) next.set(a, new Map());
    ensure(!next.get(a).has(k), "Each action needs one outcome per state");
    next.get(a).set(k, b);
    actions.add(k);
    if (!parents.has(b)) parents.set(b, new Set());
    parents.get(b).add(a);
  }
  ensure(
    required.length <= 16 && required.every((a) => actions.has(a)),
    "Unknown required action",
  );
  // Forward BFS for distances, witness and multiplicity.
  function walk(omit) {
    const q = [start],
      dist = new Map([[start, 0]]),
      ways = new Map([[start, 1n]]),
      via = new Map();
    for (let i = 0; i < q.length; i++) {
      const s = q[i];
      if (omit && wins.has(s)) return true;
      for (const [k, t] of next.get(s) ?? []) {
        if (k === omit) continue;
        const d = dist.get(s) + 1;
        if (!dist.has(t)) {
          dist.set(t, d);
          q.push(t);
          via.set(t, [s, k]);
          ways.set(t, 0n);
        }
        if (!omit && dist.get(t) === d) ways.set(t, ways.get(t) + ways.get(s));
      }
    }
    if (omit) return false;
    const first = q.find((s) => wins.has(s)),
      distance = dist.get(first) ?? null;
    let paths = 0n;
    if (first)
      for (const s of wins) if (dist.get(s) === distance) paths += ways.get(s);
    const witness = [];
    for (let s = first; via.has(s);) {
      const [p, k] = via.get(s);
      witness.push(k);
      s = p;
    }
    return { q, distance, paths: paths.toString(), witness: witness.reverse() };
  }
  const { q, distance, paths, witness } = walk();
  const safe = new Set(wins);
  for (const s of safe) for (const p of parents.get(s) ?? []) safe.add(p);
  const trapped = q.filter((s) => !safe.has(s)),
    bypass = required.filter((k) => walk(k));
  // Keep undo/retry out of shortest-path counts. Measure the minimum number
  // of explicit recovery actions to return to a state with a winning future.
  const reachable = new Set(q),
    undo = new Map();
  for (const edge of recovery) {
    ensure(
      Array.isArray(edge) &&
        edge.length === 2 &&
        edge.every((s) => reachable.has(s)),
      "Recovery must link reachable states",
    );
    const [from, to] = edge;
    if (!undo.has(to)) undo.set(to, []);
    undo.get(to).push(from);
  }
  const costs = new Map(q.filter((s) => safe.has(s)).map((s) => [s, 0]));
  for (const [s, n] of costs)
    for (const earlier of undo.get(s) ?? [])
      if (!costs.has(earlier)) costs.set(earlier, n + 1);
  const rescue = trapped.filter((s) => costs.has(s));
  let at = start;
  for (const k of shortcut) {
    if (wins.has(at)) break;
    if (!next.get(at)?.has(k)) {
      at = null;
      break;
    }
    at = next.get(at).get(k);
  }
  const shortcutResult = !shortcut.length
    ? null
    : at === null
      ? "blocked"
      : wins.has(at)
        ? "won"
        : "not-won";
  return {
    id,
    lesson,
    states: q.length,
    distance,
    paths,
    witness,
    trapped: trapped.length,
    recovery: recovery.length
      ? {
          recoverable: rescue.length,
          unresolved: trapped.length - rescue.length,
          worst: rescue.reduce((max, s) => Math.max(max, costs.get(s)), 0),
        }
      : null,
    examples: trapped.slice(0, 5),
    bypass,
    shortcut: shortcutResult,
    status:
      distance === null || bypass.length || shortcutResult === "won"
        ? "counterexample"
        : "observed",
  };
}
export function design(input) {
  ensure(
    word(input.claim) &&
      Array.isArray(input.levels) &&
      input.levels.length &&
      input.levels.length <= 64,
    "Describe the design question and levels",
  );
  const levels = input.levels.map(analyzeLevel);
  ensure(
    new Set(levels.map((l) => l.id)).size === levels.length,
    "Duplicate level",
  );
  return {
    claim: input.claim,
    source: "author-supplied-graph",
    levels,
    status: levels.some((l) => l.status === "counterexample")
      ? "counterexample"
      : "observed",
  };
}
