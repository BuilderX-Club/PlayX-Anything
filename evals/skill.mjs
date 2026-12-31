// This measures the deterministic router and evaluates supplied observations.
// No host/model invocation is inferred from a script import or an installation.
import fs from "node:fs";
import {
  route,
  assessTrace,
} from "../skills/playx-anything/scripts/routing.mjs";
import { fileHash } from "../skills/playx-anything/scripts/project.mjs";
import { json } from "../skills/playx-anything/scripts/evidence.mjs";
const cases = json("evals/skill-cases.json");
const skill = "skills/playx-anything/";
const instructions = fs.readFileSync(skill + "SKILL.md", "utf8");
const failures = [];
const results = cases.map(([text, expected], index) => {
  const answer = route(text);
  const broken = answer.references.filter(
    (r) => !fs.existsSync(skill + r) || !instructions.includes(r),
  );
  if (answer.scope !== expected || broken.length)
    failures.push({ index, expected, actual: answer.scope, broken });
  return { index, expected, actual: answer.scope };
});
const observations = process.argv.slice(2).map((file) => {
  const observed = json(file);
  if (observed.skillDigest !== fileHash(skill + "SKILL.md"))
    throw Error("Stale observed Skill revision");
  const checked = assessTrace(observed);
  if (checked.violations.length || checked.invocation === "not-invoked")
    failures.push(checked);
  return checked;
});
const result = {
  schema: "playx/skill-check/1",
  skillDigest: fileHash(skill + "SKILL.md"),
  router: { cases: results.length, results },
  host: observations.length ? observations : "unmeasured",
  human: "unmeasured",
  failures,
};
fs.mkdirSync("out/skill-check", { recursive: true });
fs.writeFileSync(
  "out/skill-check/report.json",
  JSON.stringify(result, null, 2),
);
console.log(
  "Route fixtures",
  results.length,
  "supplied traces",
  observations.length,
  "failures",
  failures,
);
if (failures.length) process.exitCode = 1;
