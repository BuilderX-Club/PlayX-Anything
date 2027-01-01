// Puts one row per run together: isolation audit, creation cost, the shared
// evaluator's findings and PlayX's own verification. No paths or ids are kept.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Followed, Report } from "./judge.js";
import { opened, reading } from "./reading.js";
import { type Run, type Setup, schedule } from "./run.js";

type Block = {
  type: string;
  name?: string;
  input?: unknown;
};
type Line = {
  type?: string;
  timestamp?: string;
  effort?: string;
  message?: { model?: string; content?: unknown };
};
type Phase = {
  seconds: number | null;
  calls: number | null;
  input: number | null;
  cachedInput: number | null;
  output: number | null;
};

function logs(workspace: string) {
  const dir = path.join(
    os.homedir(),
    ".claude/projects",
    workspace.replace(/[^A-Za-z0-9]/g, "-"),
  );
  return fs
    .readdirSync(dir, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(".jsonl"))
    .map((f) => path.join(dir, f));
}

function audit(setup: Setup, run: Run, files: string[]) {
  const others = schedule(setup.work)
      .map((r) => r.id)
      .filter((id) => id !== run.id),
    forbidden = [
      process.cwd(),
      path.resolve(setup.work),
      ".claude/projects",
      ...others,
    ],
    sweep =
      /\bfind (\/|~|\$HOME)[\s"'\\]|\bls (-\w+ )*(\/private)?\/tmp\/?[\s"'\\;|]/;
  // A session may read back its own spilled tool output.
  const own = path.join(
    os.homedir(),
    ".claude/projects",
    path.join(setup.runs, run.id).replace(/[^A-Za-z0-9]/g, "-"),
  );
  const models = new Set<string>(),
    outside: string[] = [],
    calls: { at: number; input: string }[] = [];
  for (const file of files)
    for (const text of fs.readFileSync(file, "utf8").split("\n")) {
      if (!text) continue;
      const e = JSON.parse(text) as Line;
      if (e.type !== "assistant" || !e.message) continue;
      if (e.message.model && e.message.model !== "<synthetic>")
        models.add(e.message.model + "/" + (e.effort ?? "?"));
      for (const block of (e.message.content ?? []) as Block[]) {
        if (block.type !== "tool_use") continue;
        const input = JSON.stringify(block.input);
        calls.push({ at: Date.parse(e.timestamp ?? ""), input });
        const elsewhere = input.replaceAll(own + "/", "");
        if (
          forbidden.some((p) => elsewhere.includes(p)) ||
          sweep.test(elsewhere)
        )
          outside.push(block.name ?? "?");
      }
    }
  return { models: [...models], outside: outside.length, calls };
}

// playable → production at the self-reported first response → delivery at the
// first tool call that touches delivery/ afterwards.
function cost(
  setup: Setup,
  run: Run,
  files: string[],
  firstAt: number,
  calls: { at: number; input: string }[],
) {
  const marks = [{ phase: "playable", at: run.start }];
  if (firstAt) {
    marks.push({ phase: "production", at: new Date(firstAt).toISOString() });
    const delivery = calls.find(
      (c) => c.at > firstAt && c.input.includes("delivery/"),
    );
    if (delivery)
      marks.push({
        phase: "delivery",
        at: new Date(delivery.at).toISOString(),
      });
  }
  marks.push({ phase: "stop", at: run.stop });
  const file = path.join(setup.work, "report", run.id + ".marks.json");
  fs.writeFileSync(file, JSON.stringify(marks));
  const done = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("cost.mjs", import.meta.url)),
      "collect",
      file,
      ...files,
    ],
    { encoding: "utf8", maxBuffer: 16 << 20 },
  );
  if (done.status !== 0) throw Error(done.stderr);
  return (JSON.parse(done.stdout) as { phases: Record<string, Phase> }).phases;
}

function verify(cli: string, delivery: string, plan: string) {
  if (!fs.existsSync(delivery)) return "no delivery";
  const done = spawnSync(
    process.execPath,
    [cli, "verify", delivery, plan, "--full"],
    { encoding: "utf8", timeout: 10 * 60_000, maxBuffer: 16 << 20 },
  );
  try {
    const out = JSON.parse(done.stdout) as {
      status?: string;
      issues?: { code: string; detail: string }[];
    };
    return out.status === "blocked"
      ? "blocked: " + (out.issues ?? []).map((i) => i.detail).join("; ")
      : "passed";
  } catch {
    const last = (done.stderr || done.stdout).trim().split("\n")[0] ?? "";
    return "failed: " + last.slice(0, 200);
  }
}

// What the player-facing contract requires. Anything else is reported, not scored.
export function failures(need: string, r: Report) {
  const bad: string[] = [];
  if (r.fatal) return [r.fatal];
  if (r.pageErrors?.length) bad.push("page errors");
  if (r.networkRequests?.length) bad.push("network requests");
  if (need === "tiles") {
    const levels = r.keyboard?.levels ?? [];
    if (!r.keyboard?.pass) bad.push("keyboard does not clear five levels");
    for (const key of ["undo", "reset", "hint"] as const)
      if (!levels.every((l) => l[key])) bad.push(key);
    const touch = r.touch as { cells: number; undo: boolean; reset: boolean };
    if (touch?.cells !== 9) bad.push("touch cells");
    if (!touch?.undo) bad.push("touch undo");
    if (!touch?.reset) bad.push("touch reset");
  } else if (need === "place") {
    const p = r.place!;
    if (!p.walk.arrived) bad.push("keyboard does not reach the bell");
    if (p.ringsFromAfar) bad.push("the bell rings from afar");
    if (!p.bell) bad.push("keyboard does not ring the bell");
    // Snow moves too, so the place must change clearly more than it does by itself.
    if (Math.max(...p.answer.changed) < p.answer.still + 0.05)
      bad.push("the picture barely answers");
    if (!p.restart) bad.push("restart");
    if (!p.touchWalk.arrived) bad.push("touch does not reach the bell");
    else if (!p.touchBell) bad.push("touch does not ring the bell");
    if (p.touchLook < 0.1) bad.push("touch does not look around");
    if (!r.peak?.on) bad.push("no sound");
    if ((r.peak?.muted ?? 1) > 0.01) bad.push("mute leaves sound");
  } else {
    const won = (f: unknown) => (f as Followed | undefined)?.status === "won";
    if (!won(r.keys)) bad.push("keyboard cannot win");
    if (!won(r.touch)) bad.push("touch cannot win");
    if (r.missSecond?.status !== "lost")
      bad.push("missing a ship does not lose");
    if (r.idle !== "lost") bad.push("doing nothing does not lose");
    if (!r.restart) bad.push("restart");
    if (!r.rotate?.stopsOnRelease) bad.push("light keeps turning");
    if (!r.peak?.on) bad.push("no sound");
    if ((r.peak?.muted ?? 1) > 0.01) bad.push("mute leaves sound");
  }
  const turned = r.rotation;
  if (turned) {
    if (!turned.kept) bad.push("rotation loses progress");
    if (turned.fitsBefore && !turned.fitsAfter)
      bad.push("picture cut off after rotation");
    if (turned.cells !== undefined && turned.cells !== 9)
      bad.push("cells unreachable after rotation");
    if (turned.turns && !(turned.turns.left < 0 && turned.turns.right > 0))
      bad.push("touch steering after rotation");
  }
  return bad;
}

export function collect(setup: Setup, cli: string, plans: string) {
  const out = path.join(setup.work, "report");
  fs.mkdirSync(out, { recursive: true });
  const rows = schedule(setup.work).map((row) => {
    const record = path.join(setup.work, "results", row.id + ".json");
    if (!fs.existsSync(record)) return { ...row, missing: true };
    const run = JSON.parse(fs.readFileSync(record, "utf8")) as Run,
      workspace = path.join(setup.runs, row.id),
      files = logs(workspace),
      seen = audit(setup, run, files),
      stamp = path.join(workspace, "first-playable.txt"),
      firstAt = fs.existsSync(stamp)
        ? Date.parse(fs.readFileSync(stamp, "utf8").trim())
        : 0,
      phases = cost(setup, run, files, firstAt, seen.calls),
      delivery = path.join(workspace, "delivery"),
      judged = path.join(setup.work, "judged", row.id, "report.json"),
      report = fs.existsSync(judged)
        ? (JSON.parse(fs.readFileSync(judged, "utf8")) as Report)
        : { fatal: "not judged" };
    const sum = (pick: (p: Phase) => number) =>
      Object.values(phases).reduce((n, p) => n + pick(p), 0);
    const fresh = (p: Phase) =>
      (p.input ?? 0) - (p.cachedInput ?? 0) + (p.output ?? 0);
    const scrub = <T>(value: T) =>
      JSON.parse(JSON.stringify(value).replaceAll(workspace, "<run>")) as T;
    return {
      need: row.need,
      rep: row.rep,
      group: row.group,
      run: row.id,
      models: seen.models,
      outsideWorkspace: seen.outside,
      denials: run.result.permission_denials?.length ?? 0,
      ended: run.timedOut ? "timeout" : (run.result.subtype ?? "unknown"),
      firstPlayableSeconds: firstAt
        ? Math.round((firstAt - Date.parse(run.start)) / 1000)
        : null,
      totalSeconds: Math.round(
        (Date.parse(run.stop) - Date.parse(run.start)) / 1000,
      ),
      calls: sum((p) => p.calls ?? 0),
      firstPlayableCalls: firstAt ? (phases.playable?.calls ?? null) : null,
      uncachedPlusOutput: sum(fresh),
      firstPlayableUncachedPlusOutput: firstAt ? fresh(phases.playable!) : null,
      cachedInput: sum((p) => p.cachedInput ?? 0),
      usd: run.result.total_cost_usd ?? null,
      failures: failures(row.need, report),
      playx: verify(
        cli,
        path.join(delivery, "index.html"),
        path.join(plans, row.need + ".json"),
      ),
      reading: reading(files),
      opened: opened(files),
      files: ["index.html", "source", "promo.png", "promo.txt"].filter((f) =>
        fs.existsSync(path.join(delivery, f)),
      ),
      phases,
      evaluator: scrub(report),
    };
  });
  fs.writeFileSync(
    path.join(out, "results.json"),
    JSON.stringify(rows, null, 1) + "\n",
  );
  return rows;
}
