// What a caller reads by default. The complete report stays on disk or behind --full.
import fs from "node:fs";
import path from "node:path";

type Issue = { code: string; file: string; detail: string };
export type Report = {
  status: string;
  issues: Issue[];
  notes: string[];
  assets: unknown[];
  count: number;
  quality?: { key: string };
  [key: string]: unknown;
};
export type Failure = {
  check?: string;
  step: number;
  lastInput?: object;
  at: unknown;
  expected?: string;
  actual: string;
  log?: string;
  events: string[];
};
const shown = 5;

// A subset with the same field names, so scripts can read either form.
export function summary(report: Report, saved?: string) {
  const {
    status,
    offline,
    steps,
    networkAttempts,
    size,
    packed,
    count,
    sha256,
    promo,
    quality,
  } = report;
  // One mistake repeated in a bundle is one line with a count.
  const groups = new Map<string, Issue & { times: number }>();
  for (const issue of report.issues) {
    const key = JSON.stringify([issue.code, issue.file, issue.detail]);
    const same = groups.get(key);
    if (same) same.times++;
    else groups.set(key, { ...issue, times: 1 });
  }
  const issues = [...groups.values()]
    .slice(0, shown)
    .map(({ times, ...issue }) => (times > 1 ? { ...issue, times } : issue));
  return {
    status,
    offline,
    steps,
    networkAttempts,
    size,
    packed,
    count,
    sha256,
    promo,
    quality: quality && { key: quality.key },
    issues,
    moreIssues: groups.size - issues.length || undefined,
    full: saved ?? "rerun with --full",
  };
}

// One private record per entry of its latest browser run, beside the decision
// journal. Checking a copy or another game leaves the others alone.
export function record(
  run: {
    status: "passed" | "failed" | "incomplete";
    input: string;
    plan: string;
  } & Record<string, unknown>,
  screenshot?: Uint8Array | null,
  dir = ".playx",
  screens: Record<string, Uint8Array> = {},
) {
  const name = path
    .relative(".", run.input)
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .slice(-80);
  dir = path.join(dir, "runs");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, name + ".json"),
    image = path.join(dir, name + ".png"),
    folder = path.join(dir, name);
  fs.rmSync(folder, { recursive: true, force: true });
  if (Object.keys(screens).length) fs.mkdirSync(folder, { mode: 0o700 });
  for (const [id, data] of Object.entries(screens))
    fs.writeFileSync(path.join(folder, id), data, { mode: 0o600 });
  if (screenshot) fs.writeFileSync(image, screenshot, { mode: 0o600 });
  else fs.rmSync(image, { force: true });
  fs.writeFileSync(file, JSON.stringify(run, null, 2) + "\n", { mode: 0o600 });
  return {
    file,
    screenshot: screenshot ? image : undefined,
    folder: Object.keys(screens).length ? folder : undefined,
  };
}
export function failureLine(
  f: Failure,
  saved: { file: string; screenshot?: string },
) {
  return JSON.stringify({
    check: f.check,
    step: f.step,
    lastInput: f.lastInput,
    at: f.at,
    expected: f.expected,
    actual: f.actual.slice(0, 200),
    full: saved.file,
    screenshot: saved.screenshot,
  });
}
