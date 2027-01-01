import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { catalog } from "../examples/catalog.js";
import { inspect, readInput, text } from "../src/core.js";
import { seal } from "../src/offline.js";
import { privateReference } from "../src/privacy.js";

function size(folder) {
  return fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .reduce((s, f) => s + fs.statSync(path.join(f.parentPath, f.name)).size, 0);
}
const three = fs
  .readFileSync("examples/jialing/THREE-LICENSE.txt", "utf8")
  .trim();
const license = fs.readFileSync("LICENSE", "utf8").trim();
const notice = fs.readFileSync("NOTICE", "utf8").trim();
function verify(html, id) {
  assert(!privateReference(html), "Private reference in " + id);
  assert(
    html.includes(license) &&
      html.includes(notice) &&
      html.includes("SPDX-License-Identifier: Apache-2.0"),
    "Missing PlayX runtime terms: " + id,
  );
  if (["canopy-lock", "jialing"].includes(id))
    assert(html.includes(three), "Missing Three.js MIT license: " + id);
  if (id === "blank")
    assert(
      html.includes(fs.readFileSync("dist/phaser/LICENSE.md", "utf8").trim()),
      "Missing Phaser license: " + id,
    );
  if (["blank-3d", "moonbloom", "meadow"].includes(id)) {
    assert(html.includes(three), "Missing Three.js MIT license: " + id);
    assert(!html.includes("Phaser Studio"), "Unused engine in " + id);
  }
  if (["cloud-post", "pond-lights"].includes(id)) {
    for (const file of [
      "dist/phaser/LICENSE.md",
      "runtime/LICENSE-Forge.txt",
      "runtime/NOTICE-GameFactory-3A.md",
    ])
      assert(
        html.includes(fs.readFileSync(file, "utf8").trim()),
        "Missing " + file,
      );
  }
  if (id === "canopy-lock")
    assert(html.includes("CC-BY-4.0"), "Missing asset terms");
}
const rows = [];
for (const g of catalog.filter((g) => g.kind === "game")) {
  const raw = fs.readFileSync(g.entry);
  verify(text(raw), g.id);
  const result = seal(inspect(readInput(g.entry, raw)));
  assert(result.archive, JSON.stringify([g.id, result.report.issues]));
  for (const [name, buf] of readInput("game.zip", result.archive)) {
    if (name === "index.html") verify(text(buf), g.id);
  }
  const spatial = [
    "jialing",
    "canopy-lock",
    "flight",
    "harbor",
    "drift-violet",
    "drift-sol",
    "album-reed",
    "blank-3d",
    "moonbloom",
    "meadow",
  ].includes(g.id);
  rows.push({
    id: g.id,
    group: spatial ? "3D" : "2D",
    raw: result.report.size,
    zip: result.archive.length,
  });
}
for (const f of [
  "examples",
  "src",
  "studio",
  "runtime",
  "skills/playx-anything",
  "platforms",
  "scripts",
]) {
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const key = path.join(dir, entry.name);
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      if (entry.isDirectory()) walk(key);
      else if (/\.(ts|js|mjs|py|glb|html|css)$/.test(key))
        assert(
          !privateReference(fs.readFileSync(key, "utf8"), false),
          "Private reference in " + key,
        );
    }
  };
  walk(f);
}
verify(fs.readFileSync("examples/arcade.html", "utf8"), "arcade");
const [pack] = JSON.parse(
  execFileSync("npm", ["pack", "--ignore-scripts", "--dry-run", "--json"], {
    encoding: "utf8",
    maxBuffer: 4e6,
  }),
);
const paths = pack.files.map((f) => f.path);
assert(
  !paths.some((p) => p.includes("__pycache__/") || p.endsWith(".pyc")),
  "Unexpected build cache in CLI",
);
for (const p of [
  "dist/author.js",
  "dist/quality.js",
  "skills/playx-anything/scripts/quality.mjs",
  "skills/playx-anything/references/quality.md",
  "dist/phaser/engine.js",
  "dist/report.js",
  "dist/verify.js",
  "dist/draft.js",
  "dist/scene.js",
  "dist/assets.js",
  "dist/breakdown.js",
  "dist/breakdown/build.js",
  "dist/breakdown/shots.js",
  "src/breakdown/page.ts",
  "src/breakdown/parts.ts",
  "src/breakdown/three.ts",
  "runtime/feel.ts",
  "dist/phaser/starters/blank/game.ts",
  "dist/phaser/starters/blank-3d/game.ts",
  "dist/phaser/starters/moonbloom/dunes.ts",
  "dist/phaser/starters/cloud-post/game.ts",
  "dist/phaser/starters/pond-lights/scene.ts",
  "runtime/effects.ts",
  "runtime/language.ts",
  "runtime/walk.ts",
  "runtime/vista.ts",
  "runtime/forge-runtime.mjs",
  "dist/phaser/phaser.d.ts",
  "dist/phaser/LICENSE.md",
  "dist/three/engine.js",
  "dist/three/addons/loaders/GLTFLoader.js",
  "dist/three/three.d.ts",
  "dist/three/LICENSE.md",
  "platforms/cloudflare/package-lock.json",
  "skills/playx-anything/starter/game.ts",
  "NOTICE",
  "LICENSE",
])
  assert(paths.includes(p), "missing " + p);
assert(
  !paths.some(
    (p) =>
      p.includes("node_modules/") ||
      p === "examples/stylebook.html" ||
      p.startsWith("out/"),
  ),
);
const baseline = {
  games: rows,
  arcade: fs.statSync("examples/arcade.html").size,
  skill: size("skills/playx-anything"),
  cli: { raw: pack.unpackedSize, packed: pack.size },
};
fs.mkdirSync("out", { recursive: true });
fs.writeFileSync("out/budget.json", JSON.stringify(baseline, null, 2));
for (const group of ["2D", "3D"]) {
  const games = rows.filter((g) => g.group === group);
  console.log(
    group,
    games.length,
    "largest sealed HTML",
    Math.max(...games.map((g) => g.raw)),
    "largest ZIP",
    Math.max(...games.map((g) => g.zip)),
  );
}
console.log(
  "Arcade",
  baseline.arcade,
  "Skill",
  baseline.skill,
  "CLI",
  baseline.cli,
);
