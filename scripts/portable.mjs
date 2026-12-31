// Private, platform-specific cold-install artifact. Uses the locked production tree.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const system = process.platform + "-" + process.arch;
const out = path.resolve("out/portable", system);
fs.mkdirSync(out, { recursive: true });
const scratch = fs.mkdtempSync(path.resolve("out/portable-build-"));
const pkg = JSON.parse(fs.readFileSync("package.json"));
const npm = (cwd, ...args) =>
  execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 180000,
    maxBuffer: 8e6,
  });
try {
  const [listing] = JSON.parse(
    npm(process.cwd(), "pack", "--json", "--ignore-scripts", "--dry-run"),
  );
  for (const { path: file } of listing.files) {
    const dest = path.join(scratch, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(file, dest);
  }
  fs.copyFileSync("package-lock.json", path.join(scratch, "package-lock.json"));
  npm(
    scratch,
    "ci",
    "--ignore-scripts",
    "--omit=dev",
    "--no-fund",
    "--no-audit",
  );
  const manifest = {
    ...pkg,
    os: [process.platform],
    cpu: [process.arch],
    bundleDependencies: Object.keys(pkg.dependencies),
  };
  fs.writeFileSync(
    path.join(scratch, "package.json"),
    JSON.stringify(manifest, null, 2),
  );
  const [archive] = JSON.parse(
    npm(
      scratch,
      "pack",
      "--json",
      "--ignore-scripts",
      "--pack-destination",
      out,
    ),
  );
  for (const key of manifest.bundleDependencies)
    assert(
      archive.bundled.includes(key),
      "Missing production dependency: " + key,
    );
  const tgz = path.join(out, archive.filename);
  const hash = createHash("sha256").update(fs.readFileSync(tgz)).digest("hex");
  fs.writeFileSync(tgz + ".sha256", hash + "  " + archive.filename + "\n");
  // Fresh npm cache and no registry. Use the installed tools, never development modules.
  const check = fs.mkdtempSync(path.join(scratch, "verify-"));
  const launcher = path.resolve("skills/playx-anything/scripts/tools.mjs");
  const call = (...args) =>
    execFileSync(process.execPath, [launcher, ...args], {
      cwd: check,
      env: { ...process.env, npm_config_offline: "true" },
      timeout: 90000,
    });
  call("setup", tgz, hash, "--offline");
  call("create", "blank");
  call("build", "blank/game.ts", "blank.html");
  call("create", "demo", "--template", "cloud-post");
  call("build", "demo/game.ts", "demo.html");
  const reference = (id) => path.resolve("out", id + ".html");
  call("create", "pond", "--template", "pond-lights");
  call("build", "pond/game.ts", "pond.html");
  call("create", "place", "--template", "blank-3d");
  call("build", "place/game.ts", "place.html");
  for (const [id, file] of [
    ["blank", "blank.html"],
    ["blank-3d", "place.html"],
    ["cloud-post", "demo.html"],
    ["pond-lights", "pond.html"],
  ]) {
    const ref = reference(id);
    assert(
      fs.readFileSync(path.join(check, file)).equals(fs.readFileSync(ref)),
      id + " offline import changed player bytes",
    );
  }
  console.log(
    "Verified cold offline CLI install and TS build:",
    system,
    archive.size,
    hash,
  );
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
