// Read-only project lookup shared by the standalone Skill and CLI. A catalog is
// data, never executable code. Only resolve registered paths inside its root.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const file = (f) => fs.lstatSync(f, { throwIfNoEntry: false })?.isFile();
export const digest = (bytes) =>
  createHash("sha256").update(bytes).digest("hex");
export const fileHash = (name) => digest(fs.readFileSync(name));
const display = (name, absolute) =>
  absolute ? name : path.relative(process.cwd(), name);
const inside = (root, name) => {
  const d = path.relative(root, name);
  return !path.isAbsolute(d) && d !== ".." && !d.startsWith(".." + path.sep);
};
function registered(input, explicit) {
  let dir = path.dirname(input);
  // Search for a nearby explicit catalog, never for arbitrary ancestor plans.
  for (let i = 0; i < 8; i++) {
    const name = path.join(dir, "examples", "catalog.json");
    if (file(name)) {
      const rows = JSON.parse(fs.readFileSync(name, "utf8"));
      if (!Array.isArray(rows)) return [];
      const matches = [];
      let otherPlan = false;
      const resolve = (rel) => {
        if (typeof rel !== "string" || !rel || path.isAbsolute(rel))
          throw Error("Invalid catalog path");
        const full = path.resolve(dir, rel);
        if (!inside(dir, full)) throw Error("Invalid catalog path");
        return full;
      };
      for (const row of rows) {
        if (row.kind !== "game") continue;
        for (const g of [row, ...(row.alternates ?? [])]) {
          if (explicit && g.plan && resolve(g.plan) === explicit)
            otherPlan = true;
          if (
            ![g.source, g.entry, ...(g.aliases ?? [])].some(
              (s) => s && resolve(s) === input,
            )
          )
            continue;
          const plan = resolve(g.plan);
          if (
            file(plan) &&
            !inside(fs.realpathSync(dir), fs.realpathSync(plan))
          )
            throw Error("Plan outside catalog");
          matches.push({ id: row.id, variant: g.variant || "main", plan });
        }
      }
      if (
        matches.length &&
        otherPlan &&
        !matches.some((c) => c.plan === explicit)
      )
        throw Error("Plan belongs to a different game or variant");
      if (matches.length) return matches;
    }
    const parent = path.dirname(dir);
    if (
      parent === dir ||
      file(path.join(dir, ".git")) ||
      fs.existsSync(path.join(dir, ".git/HEAD"))
    )
      break;
    dir = parent;
  }
  return [];
}
export function locate(entry, { id, plan } = {}) {
  const abs = path.isAbsolute(entry),
    input = path.resolve(entry);
  const explicit = plan && path.resolve(plan);
  if (explicit && !file(explicit))
    throw Error("Missing explicit plan: " + plan);
  let choices = registered(input, explicit);
  const known = choices.length > 0;
  if (id) choices = choices.filter((c) => c.id === id);
  if (id && !choices.length) throw Error("Unknown game for this entry: " + id);
  if (explicit && known) {
    const match = choices.filter((c) => c.plan === explicit);
    if (match.length) choices = match;
    else {
      // Custom plans are allowed, but cannot substitute another variant's plan.
      const sibling = registered(input, explicit).find(
        (c) => c.plan === explicit,
      );
      if (sibling) throw Error("Plan belongs to a different game");
      choices = choices.map((c) => ({ ...c, plan: explicit }));
    }
  }
  if (!known) {
    const { dir, name } = path.parse(input);
    const options = explicit
      ? [explicit]
      : [
          path.join(dir, name + "-offline.json"),
          path.join(dir, "offline.json"),
        ].filter(file);
    choices = options.map((plan) => ({ plan }));
  }
  const candidates = choices.map((c) => ({ ...c, plan: display(c.plan, abs) }));
  if (choices.length !== 1)
    return {
      status: choices.length ? "ambiguous" : "missing",
      plan: null,
      candidates,
    };
  const match = choices[0];
  if (!file(match.plan)) return { status: "missing", plan: null, candidates };
  return {
    ...candidates[0],
    status: "resolved",
    via: explicit ? "explicit" : known ? "catalog" : "sibling",
    planHash: fileHash(match.plan),
  };
}
