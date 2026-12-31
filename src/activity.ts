// A local record of actual CLI invocations. Never persist argv, user text,
// source paths or exception messages. A log does not establish host invocation.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";

const tracked = new Set([
  "create",
  "atlas",
  "build",
  "pack",
  "release",
  "compare",
  "motion",
  "art",
  "model",
  "canvas",
  "session.init",
  "session.choose",
  "session.offer",
  "session.rewind",
  "quality.directions",
  "quality.probe",
  "quality.journey",
  "quality.visual",
  "quality.design",
  "project.art",
  "project.bind",
  "quality.motion",
  "quality.report",
]);
const digest = (data: Buffer | string) =>
  createHash("sha256").update(data).digest("hex");
const read = (file: string) =>
  fs.readFileSync(new URL("../" + file, import.meta.url));
function readStage(file: string) {
  try {
    const s = JSON.parse(fs.readFileSync(file, "utf8"));
    if (
      ["idea", "rules", "prototype", "art", "final", "done"].includes(s.stage)
    )
      return s.stage as string;
  } catch {
    /* Unreadable creative notes do not block the history. */
  }
}
export function startActivity([cmd, a, b, c, d]: string[]) {
  const op =
    cmd === "session" || cmd === "project" || cmd === "quality"
      ? cmd + "." + a
      : cmd;
  if (!tracked.has(op) || process.env.PLAYX_ACTIVITY === "off") return;
  const t = Date.now();
  const output =
    cmd === "quality" || op === "project.art"
      ? a === "report" || a === "directions"
        ? c
        : d && path.join(d, "evidence.json")
      : cmd === "build"
        ? b
        : cmd === "pack" || cmd === "release"
          ? b && path.join(b, "game.zip")
          : undefined;
  const subject = cmd === "quality" ? b : a;
  return (ok: boolean) => {
    try {
      const dir = ".playx",
        file = dir + "/activity.jsonl";
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { mode: 0o700 });
      const stat = fs.lstatSync(file, { throwIfNoEntry: false });
      if (!fs.lstatSync(dir).isDirectory() || (stat && !stat.isFile()))
        throw Error();
      // Completion and finding differ: a valid experiment can disprove a claim.
      const record =
        ok &&
        output &&
        fs.lstatSync(output, { throwIfNoEntry: false })?.isFile()
          ? fs.readFileSync(output)
          : null;
      const outcome =
        record && cmd === "quality" && output?.endsWith("evidence.json")
          ? JSON.parse(record.toString()).result?.status
          : undefined;
      const journal = ".playx/session.json";
      const stage = fs.lstatSync(journal, { throwIfNoEntry: false })?.isFile()
        ? readStage(journal)
        : undefined;
      const event = {
        schema: "playx/activity/1",
        started: new Date(t).toISOString(),
        ms: Date.now() - t,
        cli: JSON.parse(read("package.json").toString()).version,
        skill: JSON.parse(read("skills/playx-anything/package.json").toString())
          .version,
        skillDigest: digest(read("skills/playx-anything/SKILL.md")),
        op,
        ok,
        workspace: digest(path.resolve(".")),
        subject:
          subject && cmd !== "session"
            ? digest(path.relative(".", subject))
            : undefined,
        stage,
        outcome,
        artifact: record ? digest(record) : undefined,
      };
      fs.appendFileSync(file, JSON.stringify(event) + "\n", { mode: 0o600 });
    } catch {
      console.error("Could not append local PlayX activity record");
    }
  };
}
