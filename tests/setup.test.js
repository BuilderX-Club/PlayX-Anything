import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const { version } = JSON.parse(fs.readFileSync("package.json"));
const name = `playx-anything-${version}.tgz`;
const url = `https://github.com/BuilderX-Club/PlayX-Anything/releases/download/v${version}/${name}`;

// No network. A preloaded fetch answers from a folder and writes down what was asked.
function shop(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playx-setup-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of ["shelf", "work", "pack/dist", "skill/scripts"])
    fs.mkdirSync(path.join(dir, d), { recursive: true });
  // Away from the checkout, where the launcher would use the tools beside it.
  for (const file of ["package.json", "scripts/tools.mjs"])
    fs.copyFileSync(
      path.join("skills/playx-anything", file),
      path.join(dir, "skill", file),
    );
  const launcher = path.join(dir, "skill/scripts/tools.mjs");
  const stub = path.join(dir, "fetch.mjs");
  fs.writeFileSync(
    stub,
    `import fs from "node:fs";
globalThis.fetch = async (url) => {
  fs.appendFileSync(${JSON.stringify(path.join(dir, "asked"))}, url + "\\n");
  const file = ${JSON.stringify(path.join(dir, "shelf/"))} + url.split("/").at(-1);
  return fs.existsSync(file) ? new Response(fs.readFileSync(file)) : new Response("", { status: 404 });
};`,
  );
  const asked = () => {
    const file = path.join(dir, "asked");
    if (!fs.existsSync(file)) return [];
    const rows = fs.readFileSync(file, "utf8").trim().split("\n");
    fs.rmSync(file);
    return rows;
  };
  const run = (...args) =>
    spawnSync(
      process.execPath,
      ["--import", pathToFileURL(stub).href, launcher, ...args],
      { cwd: path.join(dir, "work"), encoding: "utf8", timeout: 60000 },
    );
  return { dir, asked, run, tools: path.join(dir, "work/.playx/tools") };
}

test("Setup without arguments installs the published archive of its own version", (t) => {
  const { dir, asked, run, tools } = shop(t);
  assert.match(
    run("create", "story").stderr,
    /not installed\. Run tools\.mjs setup in/,
  );

  const early = run("setup");
  assert.equal(early.status, 1);
  assert(early.stderr.includes(url + ".sha256 (HTTP 404)"), early.stderr);
  assert.deepEqual(asked(), [url + ".sha256"]);

  const pack = path.join(dir, "pack");
  fs.writeFileSync(
    path.join(pack, "package.json"),
    JSON.stringify({ name: "playx-anything", version, type: "module" }),
  );
  fs.writeFileSync(
    path.join(pack, "cli.js"),
    'console.log("ran " + process.argv[2])',
  );
  fs.writeFileSync(path.join(pack, "dist/author.js"), "");
  const shelf = path.join(dir, "shelf");
  execFileSync("npm", ["pack", "--pack-destination", shelf], {
    cwd: pack,
    stdio: "ignore",
    shell: process.platform === "win32",
  });
  const list = path.join(shelf, name + ".sha256");

  fs.writeFileSync(list, "0".repeat(64) + "  " + name + "\n");
  assert.match(run("setup").stderr, /digest mismatch/);
  assert(!fs.existsSync(tools), "a wrong archive leaves nothing behind");
  assert.deepEqual(asked(), [url + ".sha256", url]);

  const sha = createHash("sha256")
    .update(fs.readFileSync(path.join(shelf, name)))
    .digest("hex");
  fs.writeFileSync(list, sha + "  " + name + "\n");
  const done = run("setup");
  assert.equal(done.status, 0, done.stderr);
  assert.match(run("hello").stdout, /ran hello/);
  asked();
  assert.equal(run("setup").status, 0);
  assert.deepEqual(asked(), [], "an installed version needs no download");
});

test("The install page and both packages name the released version", () => {
  const skill = JSON.parse(
    fs.readFileSync("skills/playx-anything/package.json"),
  );
  assert.equal(skill.version, version);
  assert(fs.readFileSync("docs/install.md", "utf8").includes(url));
  assert(fs.readFileSync("CHANGELOG.md", "utf8").includes(`## ${version}`));
});
