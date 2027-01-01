// One clean headless session per run, each in a new directory outside the repository.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { type Group, type Need, prompt } from "./prompts.js";

export type Row = { id: string; need: Need; rep: number; group: Group };
export type Run = Row & {
  session: string;
  start: string;
  stop: string;
  code: number | null;
  timedOut: boolean;
  stderr: string;
  result: {
    subtype?: string;
    total_cost_usd?: number;
    num_turns?: number;
    duration_ms?: number;
    permission_denials?: { tool_name: string; tool_use_id: string }[];
    raw?: string;
  };
};
export type Setup = {
  work: string;
  runs: string;
  model: string;
  effort: string;
  // Most one session may spend, in US dollars.
  budget: string;
  // Installed workspaces that group B and C start from.
  tools: Partial<Record<Group, string>>;
};

export function schedule(
  work: string,
  groups: readonly Group[] = ["A", "B", "C"],
  needs: readonly Need[] = ["tiles", "lighthouse"],
): Row[] {
  const file = path.join(work, "map.json");
  if (!fs.existsSync(file)) {
    const map: Row[] = [];
    for (const rep of [1, 2, 3])
      for (const need of needs)
        for (const group of groups)
          map.push({
            id: "w" + randomBytes(4).toString("hex"),
            need,
            rep,
            group,
          });
    fs.mkdirSync(work, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(map, null, 1));
  }
  return JSON.parse(fs.readFileSync(file, "utf8")) as Row[];
}

// Only what a fresh terminal would have. No inherited agent or session variables.
function environment(): NodeJS.ProcessEnv {
  const keep = ["HOME", "USER", "LOGNAME", "TMPDIR", "PATH", "LANG"];
  return {
    ...Object.fromEntries(
      keep.filter((k) => process.env[k]).map((k) => [k, process.env[k]]),
    ),
    SHELL: "/bin/zsh",
    CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "1",
    CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1",
    CLAUDE_CODE_DISABLE_BUNDLED_SKILLS: "1",
    CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: "1",
  };
}

function session(setup: Setup, row: Row): Promise<void> {
  const out = path.join(setup.work, "results", row.id + ".json");
  if (fs.existsSync(out)) return Promise.resolve();
  const ws = path.join(setup.runs, row.id);
  fs.rmSync(ws, { recursive: true, force: true });
  if (row.group === "A") fs.mkdirSync(ws, { recursive: true });
  else {
    const template = setup.tools[row.group];
    if (!template) throw Error("Missing --tool " + row.group + "=<workspace>");
    fs.mkdirSync(setup.runs, { recursive: true });
    execFileSync("cp", ["-R", template, ws]);
  }
  const id = randomUUID(),
    start = new Date().toISOString();
  const child = spawn(
    process.env.PLAYX_EVAL_CLAUDE ??
      path.join(os.homedir(), ".local/bin/claude"),
    [
      "-p",
      prompt(row.need, row.group),
      "--model",
      setup.model,
      "--effort",
      setup.effort,
      "--setting-sources",
      "project,local",
      "--strict-mcp-config",
      "--tools",
      "Bash,Read,Write,Edit,Glob,Grep,Skill",
      "--allowedTools",
      "Bash Read Write Edit Glob Grep Skill",
      "--output-format",
      "json",
      "--max-budget-usd",
      setup.budget,
      "--session-id",
      id,
    ],
    {
      cwd: ws,
      env: environment(),
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let stdout = "",
    stderr = "",
    timedOut = false;
  child.stdout!.on("data", (d) => (stdout += d));
  child.stderr!.on("data", (d) => (stderr += d));
  const stopGroup = () => {
    try {
      process.kill(-child.pid!, "SIGKILL");
    } catch {}
  };
  const timer = setTimeout(() => {
    timedOut = true;
    stopGroup();
  }, 60 * 60_000);
  return new Promise((done) =>
    child.on("close", (code) => {
      clearTimeout(timer);
      stopGroup();
      let result: Run["result"];
      try {
        result = JSON.parse(stdout) as Run["result"];
      } catch {
        result = { raw: stdout.slice(-3000) };
      }
      const record: Run = {
        ...row,
        session: id,
        start,
        stop: new Date().toISOString(),
        code,
        timedOut,
        stderr: stderr.slice(-2000),
        result,
      };
      fs.writeFileSync(out, JSON.stringify(record, null, 1));
      console.log(row.id, row.need, row.rep, row.group, "exit", code);
      done();
    }),
  );
}

// Each batch is need:rep, such as tiles:1. Its groups run together. The first call
// for a work folder fixes which groups and needs it holds.
export async function run(
  setup: Setup,
  batches: string[],
  groups?: readonly Group[],
  needs?: readonly Need[],
) {
  const map = schedule(setup.work, groups, needs);
  fs.mkdirSync(path.join(setup.work, "results"), { recursive: true });
  await Promise.all(
    batches.map(async (batch) => {
      const [need, rep] = batch.split(":");
      const rows = map.filter((r) => r.need === need && r.rep === Number(rep));
      if (!rows.length) throw Error("Unknown batch " + batch);
      await Promise.all(rows.map((row) => session(setup, row)));
    }),
  );
}
