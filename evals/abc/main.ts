import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { collect } from "./collect.js";
import { judge } from "./judge.js";
import type { Group, Need } from "./prompts.js";
import { type Run, type Setup, run, schedule } from "./run.js";

const usage =
  "npm run eval:abc -- run <need:rep ...> --work <dir> --tool B=<workspace> --tool C=<workspace>\n" +
  "  | judge --work <dir> | report --work <dir> --cli <group C cli.js>\n" +
  "Options: --runs <dir outside the repository> --model <id> --effort <level> --groups A,B,C\n" +
  "  --needs tiles,lighthouse,place --budget <US dollars per session>";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    work: { type: "string" },
    runs: { type: "string" },
    tool: { type: "string", multiple: true },
    model: { type: "string", default: "claude-sonnet-5-6" },
    effort: { type: "string", default: "xhigh" },
    groups: { type: "string", default: "A,B,C" },
    needs: { type: "string", default: "tiles,lighthouse" },
    budget: { type: "string", default: "20" },
    cli: { type: "string" },
  },
});
const [op, ...rest] = positionals;
const setup = (): Setup => {
  if (!values.work) throw Error(usage);
  return {
    work: path.resolve(values.work),
    runs: values.runs
      ? path.resolve(values.runs)
      : path.join(fs.realpathSync(os.tmpdir()), "playx-abc"),
    model: values.model,
    effort: values.effort,
    budget: values.budget,
    tools: Object.fromEntries(
      (values.tool ?? []).map((t) => t.split("=", 2)),
    ) as Setup["tools"],
  };
};

// Judge every finished session once, three at a time, until none is left.
async function queue(s: Setup) {
  const busy = new Set<string>(),
    into = (id: string) => path.join(s.work, "judged", id),
    judged = (id: string) => fs.existsSync(path.join(into(id), "report.json"));
  const total = schedule(s.work).length;
  for (;;) {
    const done = fs
      .readdirSync(path.join(s.work, "results"))
      .map((f) => f.slice(0, -5));
    for (const id of done
      .filter((id) => !judged(id) && !busy.has(id))
      .slice(0, Math.max(0, 3 - busy.size))) {
      const row = JSON.parse(
        fs.readFileSync(path.join(s.work, "results", id + ".json"), "utf8"),
      ) as Run;
      const delivery = path.join(s.runs, id, "delivery");
      const give = (fatal: string) => {
        fs.mkdirSync(into(id), { recursive: true });
        fs.writeFileSync(
          path.join(into(id), "report.json"),
          JSON.stringify({ fatal }),
        );
      };
      if (!fs.existsSync(path.join(delivery, "index.html"))) {
        give("no delivery/index.html");
        continue;
      }
      busy.add(id);
      const child = spawn(
        process.execPath,
        [
          fileURLToPath(import.meta.url),
          "judge-one",
          row.need,
          delivery,
          into(id),
        ],
        { stdio: "ignore" },
      );
      const timer = setTimeout(() => child.kill("SIGKILL"), 25 * 60_000);
      child.on("close", (code) => {
        clearTimeout(timer);
        busy.delete(id);
        if (!judged(id)) give("evaluator did not finish, exit " + code);
        console.log("judged", id, row.need, row.rep, row.group);
      });
    }
    if (done.length === total && !busy.size && done.every(judged)) break;
    await new Promise((r) => setTimeout(r, 10_000));
  }
}

if (op === "run" && rest.length)
  await run(
    setup(),
    rest,
    values.groups.split(",") as Group[],
    values.needs.split(",") as Need[],
  );
else if (op === "judge") await queue(setup());
else if (op === "judge-one" && rest.length === 3)
  await judge(rest[0] as Need, rest[1]!, rest[2]!);
else if (op === "report" && values.cli) {
  const rows = collect(
    setup(),
    path.resolve(values.cli),
    path.resolve("evals/abc/plans"),
  );
  console.table(
    rows.map((r) =>
      "missing" in r
        ? r
        : {
            need: r.need,
            rep: r.rep,
            group: r.group,
            first: r.firstPlayableSeconds,
            total: r.totalSeconds,
            tokens: r.uncachedPlusOutput,
            usd: r.usd?.toFixed(2),
            failures: r.failures.join(", "),
          },
    ),
  );
} else {
  console.error(usage);
  process.exitCode = 2;
}
