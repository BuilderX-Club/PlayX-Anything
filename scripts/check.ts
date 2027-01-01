// The one list of checks, for this machine and for CI.
//   npm run check                what this branch changed, drawn with the local graphics card
//   npm run check -- push        the same on a clean commit, then push it and mark it
//   npm run check -- all         everything, whatever changed (also: all push)
//   npm run check -- "games 1"   one group, the way CI runs it
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

export type Check = { run: string[]; games?: string[] };
export type Row = Record<string, unknown> & { id: string; source: string };
export type Scope = "all" | string[];

/** CI looks for this mark on the last commit of a pull request. */
export const mark = "local rendering";
const out = "out/checks";
const release = (folder: string, id: string) =>
  `mkdir -p ${out}/${folder} && npm run release:example -- ${id} ${out}/${folder}/${id}`;

/**
 * CI gives every group its own machine and this command runs them side by side, so groups
 * must not write the same files. The commands in a check depend on each other. "games" are
 * the works a check is about: a change to one of them runs it, a change to shared code runs
 * everything. Put a new check in the shortest group.
 */
export const groups: Record<string, Check[]> = {
  // Every pull request runs this on CI, without a graphics card and without FFmpeg.
  quick: [
    { run: ["node --test tests/*.test.js"], games: ["*"] },
    { run: ["npm run budget:check"], games: ["*"] },
    { run: ["npm run eval:quality"], games: ["*"] },
    { run: ["npm run eval:skill"] },
    { run: ["npm run verify -- cloud-post"] },
    { run: [`node cli.js pack examples/harbor/index.html ${out}/harbor`] },
    {
      run: [
        "npm ci --prefix platforms/cloudflare --ignore-scripts",
        `npm run release:example -- cable ${out}/city`,
        `test -s ${out}/city/promo/share.png`,
        `test -s ${out}/city/promo/story.png`,
        `node cli.js cloudflare ${out}/city playx-cable --dry-run`,
      ],
    },
    {
      run: [
        `npm pack --dry-run --json --ignore-scripts > ${out}/package.json`,
        `node -e 'const files = JSON.parse(fs.readFileSync("${out}/package.json"))[0].files.map(f => f.path)
if (files.some(p => p.includes("node_modules/")) || !files.includes("platforms/cloudflare/package-lock.json")) process.exit(1)'`,
      ],
    },
  ],
  "games 1": [{ run: ["npm run verify -- 1/2"], games: ["*"] }],
  "games 2": [{ run: ["npm run verify -- 2/2"] }],
  pages: [
    { run: ["npm run verify:canopy"], games: ["canopy-lock"] },
    {
      run: ["npm run verify:languages"],
      games: ["canopy-lock", "cloud-post", "pond-lights"],
    },
    { run: ["node tests/cloud-post.js"], games: ["cloud-post"] },
    { run: ["npm run verify:pond"], games: ["pond-lights"] },
    { run: ["npm run studio:test"] },
    { run: ["npm run dispatch:test"], games: ["dispatch"] },
    { run: ["npm run smoke"], games: ["arcade", "flight"] },
  ],
  releases: [
    {
      run: [
        ...["cloud-post", "pond-lights", "nap"].map((id) =>
          release("play", id),
        ),
        `npm run eval:probes -- ${out}/play cloud-post pond-lights nap`,
        `npm run eval:journeys -- ${out}/play ${out}/journeys`,
        `npm run eval:report -- ${out}/play cloud-post pond-lights nap`,
      ],
      games: ["cloud-post", "pond-lights", "nap"],
    },
    {
      run: ["npm run verify:installed"],
      games: ["blank", "blank-3d", "moonbloom", "cloud-post", "pond-lights"],
    },
    { run: ["npm run verify:production"] },
  ],
  workflow: [{ run: ["npm run verify:workflow"] }],
  films: [
    { run: ["npm run verify:breakdown"], games: ["pond-lights"] },
    {
      run: [
        release("land", "canopy-lock"),
        `npm run eval:probes -- ${out}/land canopy-lock`,
        `npm run eval:contacts -- ${out}/land/canopy-lock ${out}/land/contact`,
        `npm run eval:report -- ${out}/land canopy-lock`,
      ],
      games: ["canopy-lock"],
    },
  ],
};

const unseen =
  /\.md$|^docs\/|^labs\/|^\.github\/|^(LICENSE|NOTICE)$|\.test\.js$|_test\.py$|^\.gitignore$/;

/** What a change can alter on screen: nothing, some works, or anything. */
export function scope(files: string[], now: Row[], before: Row[]): Scope {
  const ids = new Set<string>();
  for (const file of files) {
    if (unseen.test(file)) continue;
    if (file === "examples/arcade.html") ids.add("arcade");
    else if (file === "examples/catalog.json") {
      ids.add("arcade");
      const old = new Map(before.map((row) => [row.id, JSON.stringify(row)]));
      for (const row of now)
        if (old.get(row.id) !== JSON.stringify(row)) ids.add(row.id);
    } else {
      const owners = now.filter((row) => owns(row, file));
      // Code that several works are built from is shared code.
      if (owners.length !== 1) return "all";
      ids.add(owners[0]!.id);
    }
  }
  return [...ids];
}
function owns({ id, source, plan, ruleSource }: Row, file: string) {
  const folder = path.posix.dirname(source) + "/";
  return (
    [source, plan, ruleSource].includes(file) ||
    file.startsWith("examples/" + id + "/") ||
    (folder !== "examples/" && file.startsWith(folder))
  );
}

/** The groups left to run for a scope. A game check then plays only the works it changed. */
export function select(what: Scope): Record<string, Check[]> {
  if (what === "all") return groups;
  const works = what.filter((id) => id !== "arcade");
  const left = Object.entries(groups).map(([name, checks]) => [
    name,
    checks
      .filter(({ games = [] }) =>
        games.some((id) => (id === "*" ? works.length : what.includes(id))),
      )
      .map((check) =>
        // One machine is enough for a few works.
        name === "games 1"
          ? { ...check, run: ["npm run verify -- " + works.join(" ")] }
          : check,
      ),
  ]);
  return Object.fromEntries(left.filter(([, checks]) => checks!.length));
}

const since = (from: number) => Math.round((Date.now() - from) / 1000) + "s";
const read = (cmd: string, ...args: string[]) =>
  execFileSync(cmd, args, { encoding: "utf8", stdio: "pipe" }).trim();

/** Run a group in order. A failed check does not hide the result of the next. */
async function play(name: string, checks: Check[], quiet: boolean) {
  const failed: string[] = [];
  for (const [i, { run }] of checks.entries())
    for (const command of run) {
      const from = Date.now();
      const title = `${name}: ${command.split("\n")[0]}`.slice(0, 100);
      const log = `${out}/${name} ${i + 1}.log`;
      if (!quiet) console.log("\n> " + command);
      const to = quiet ? fs.openSync(log, "a") : "inherit";
      const code = await new Promise((done) =>
        spawn(command, {
          shell: true,
          stdio: ["ignore", to, to],
          env: { PLAYX_TEST_PARENT: os.tmpdir(), ...process.env },
        }).on("close", done),
      );
      if (typeof to === "number") fs.closeSync(to);
      console.log(code ? "FAIL" : "ok  ", since(from).padStart(5), title);
      if (code === 0) continue;
      failed.push(quiet ? `${title}\n${tail(log)}\n  ${log}` : title);
      break;
    }
  return failed;
}
const tail = (file: string) =>
  fs.readFileSync(file, "utf8").trimEnd().split("\n").slice(-25).join("\n");

/** What changed since main, or since the last commit here that was drawn and marked. */
function changes() {
  read("git", "fetch", "--quiet", "origin", "main");
  const fork = read("git", "merge-base", "FETCH_HEAD", "HEAD");
  const mine = read("git", "rev-list", "--first-parent", fork + "..HEAD");
  const base =
    mine.split("\n").filter(Boolean).slice(0, 20).find(marked) ?? fork;
  const list = (...args: string[]) => read("git", ...args).split("\n");
  return {
    files: [
      ...list("diff", "--name-only", "--no-renames", base),
      ...list("ls-files", "--others", "--exclude-standard"),
    ].filter(Boolean),
    before: JSON.parse(read("git", "show", base + ":examples/catalog.json")),
  };
}

function marked(commit: string) {
  const query = `.statuses[] | select(.context == "${mark}" and .state == "success") | .context`;
  const api = `repos/{owner}/{repo}/commits/${commit}/status`;
  try {
    return read("gh", "api", api, "--jq", query) === mark;
  } catch {
    return false; // Not on GitHub yet.
  }
}

/** A problem only a slow machine shows is found on main, after the merge. Say so here. */
function lastOnMain() {
  try {
    const query = "runs?branch=main&event=push&status=completed&per_page=1";
    const api = "repos/{owner}/{repo}/actions/workflows/verify.yml/" + query;
    const failed = `.workflow_runs[] | select(.conclusion == "failure") | .html_url`;
    const url = read("gh", "api", api, "--jq", failed);
    if (url)
      console.log("main failed its last full run, fix that first: " + url);
  } catch {
    // Without gh or a network the checks still run.
  }
}

async function main(words: string[]) {
  const push = words.includes("push");
  const [name] = words.filter((word) => word !== "push");
  if (name && name !== "all" && (push || !groups[name]))
    throw Error(
      `npm run check -- [all] [push], or one group: ${Object.keys(groups).join(", ")}`,
    );
  const commit = read("git", "rev-parse", "HEAD");
  const clean = (why: string) => {
    const left = read("git", "status", "--porcelain");
    if (push && (left || read("git", "rev-parse", "HEAD") !== commit))
      throw Error(why + "\n" + left);
  };
  clean("Commit first. The mark belongs to a commit.");
  if (push && read("git", "branch", "--show-current") === "main")
    throw Error("Make a branch first. This would push to main.");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  if (name && name !== "all") return play(name, groups[name], false);

  lastOnMain();
  const from = Date.now();
  const { files, before } = changes();
  const now = JSON.parse(fs.readFileSync("examples/catalog.json", "utf8"));
  const what = name ? "all" : scope(files, now, before);
  const todo = Object.entries(select(what));
  const label =
    what === "all" ? "everything" : what.join(", ") || "nothing to draw";
  console.log(`${files.length} changed files: ${label}`);
  if (todo.length) {
    if (spawnSync("ffmpeg", ["-version"]).error)
      throw Error("The films need FFmpeg. On a Mac: brew install ffmpeg");
    const build = { run: ["npm run build"] };
    const failed = await play("build", [build], true);
    if (!failed.length)
      for (const list of await Promise.all(
        todo.map(([group, checks]) => play(group, checks, true)),
      ))
        failed.push(...list);
    if (failed.length) return failed;
  }
  clean("The build changed files of this commit. Commit them and run again.");
  const count = todo.reduce((sum, [, checks]) => sum + checks.length, 0);
  const result = `${label}: ${count} checks in ${since(from)}`;
  console.log(result);
  if (!push) return [];
  const sent = spawnSync("git", ["push", "-u", "origin", "HEAD"], {
    stdio: "inherit",
  });
  if (sent.status !== 0) return ["git push"];
  const api = "repos/{owner}/{repo}/statuses/" + commit;
  const fields = { state: "success", context: mark, description: result };
  try {
    read(
      "gh",
      "api",
      api,
      ...Object.entries(fields).flatMap(([k, v]) => [
        "-f",
        k + "=" + v.slice(0, 140),
      ]),
    );
    console.log("Marked " + commit.slice(0, 7) + ". CI skips the drawing.");
  } catch (error) {
    console.log("Not marked, so CI draws everything itself.", String(error));
  }
  return [];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const failed = await main(process.argv.slice(2)).catch((e) => [e.message]);
  for (const text of failed) console.error("\nFAIL " + text);
  process.exitCode = failed.length ? 1 : 0;
}
