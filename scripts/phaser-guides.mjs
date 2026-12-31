// Offline extraction from the pinned MIT distribution. Never discover more host skills.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { topics, version } from "../skills/playx-anything/scripts/phaser.mjs";
const pkg = path.dirname(
  createRequire(import.meta.url).resolve("phaser/package.json"),
);
const read = (f) => fs.readFileSync(f, "utf8").replaceAll("\r\n", "\n");
const manifest = JSON.parse(read("package.json"));
assert.equal(JSON.parse(read(pkg + "/package.json")).version, version);
assert.equal(manifest.devDependencies.phaser, version);
const dir = "skills/playx-anything/references/phaser";
const files = new Map();
const all = topics(),
  ids = all.map((t) => t.id);
const src = pkg + "/skills";
assert.equal(all.length, 33);
assert.deepEqual(
  [...ids].sort(),
  fs
    .readdirSync(src)
    .filter((x) => fs.existsSync(src + "/" + x + "/SKILL.md"))
    .sort(),
);
assert.equal(ids[0], "phaser4-core");
const profiles = ["core", "adapt", "webgl", "reference", "excluded"];
const index = { version, source: "phaser@" + version + "/skills", topics: [] };
const url = "https://github.com/phaserjs/phaser/blob/v" + version + "/skills/";
files.set("LICENSE.txt", read(pkg + "/LICENSE.md"));
const hash = (s) => createHash("sha256").update(s).digest("hex");
for (const t of all) {
  const file = t.id + "/SKILL.md",
    raw = read(src + "/" + file);
  assert(
    raw.startsWith("---\nname: " + t.id + "\n") &&
      raw.includes('phaser-version: "' + version + '"'),
    file,
  );
  assert(
    profiles.includes(t.profile) && t.advice && t.verify && t.tags.length > 0,
    t.id,
  );
  const body = raw
    .slice(raw.indexOf("\n---\n", 4) + 5)
    .replace(/\.\.\/([\w-]+)\/SKILL\.md/g, "$1.md")
    .replaceAll("references/REFERENCE.md", "rendering-tables.md");
  const guide =
    "# PlayX · " +
    t.label +
    " · " +
    t.profile +
    "\n\n" +
    t.advice +
    "\n\n**Verify.** " +
    t.verify +
    "\n\n[Core](phaser4-core.md) · [PlayX profile](../phaser.md) · [Upstream " +
    version +
    "](" +
    url +
    file +
    ") · [MIT](LICENSE.txt)\n\n> Offline API reference. PlayX excludes Matter and World3D. Embed assets instead of using external URLs. Upstream paths refer to the Phaser source tree.\n\n" +
    body;
  files.set(t.id + ".md", guide);
  index.topics.push({
    id: t.id,
    profile: t.profile,
    sourceHash: hash(raw),
    guideHash: hash(guide),
  });
}
const extra = read(src + "/custom-rendering/references/REFERENCE.md");
files.set(
  "rendering-tables.md",
  "[Phaser " +
    version +
    "](custom-rendering.md) · [MIT](LICENSE.txt)\n\n" +
    extra.replaceAll("../SKILL.md", "custom-rendering.md"),
);
files.set("index.json", JSON.stringify(index, null, 2) + "\n");
for (const [name, s] of files) {
  if (name.endsWith(".md")) {
    for (const [, target] of s.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (!target.startsWith("https://"))
        assert(
          files.has(target.split("#")[0]) || target === "../phaser.md",
          name + " → " + target,
        );
    }
  }
  const dest = dir + "/" + name;
  if (process.argv.includes("--write")) fs.writeFileSync(dest, s);
  else
    assert(
      fs.existsSync(dest) && read(dest) === s,
      "Outdated Phaser reference " +
        dest +
        ". Review the pinned package, then run npm run phaser:sync.",
    );
}
assert.deepEqual(
  fs
    .readdirSync(dir)
    .filter((n) => n.endsWith(".md"))
    .sort(),
  [...files.keys()].filter((n) => n.endsWith(".md")).sort(),
);
console.error(
  "Phaser",
  version,
  all.length,
  "topics",
  Object.fromEntries(
    profiles.map((k) => [k, all.filter((t) => t.profile === k).length]),
  ),
);
