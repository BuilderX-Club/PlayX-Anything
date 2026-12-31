// The creator can register multiple editions without changing the source or the player.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";
import {
  digest,
  fileHash,
  locate,
} from "../skills/playx-anything/scripts/project.mjs";
import {
  readRelease,
  writeProof,
  planDigest,
  json,
  label,
} from "../skills/playx-anything/scripts/evidence.mjs";
import { kits } from "../src/phaser.js";
const root = fileURLToPath(new URL("../", import.meta.url));
const index = ".playx/versions.json";
const read = (f: string) => (fs.existsSync(f) ? json(f) : null);
function inside(file: string) {
  const rel = path
    .relative(process.cwd(), fs.realpathSync(file))
    .split(path.sep)
    .join("/");
  if (!rel || rel.startsWith("../") || path.isAbsolute(rel))
    throw Error("Use a project-relative file inside this workspace");
  return rel;
}
type Edition = {
  gameId: string;
  variantId: string;
  revision: number;
  parent?: string;
  entry: string;
  key: string;
  archive: string;
  release: string;
  files: Record<string, string>;
  journal?: boolean;
};
export function workspace([
  op,
  input,
  folder,
  variant,
  parent,
  ...extra
]: string[]) {
  const versions: Edition[] = read(index)?.editions ?? [];
  if (op === "art" && folder && variant && !parent) {
    const release = readRelease(input),
      spec = json(folder);
    if (
      !release.source ||
      spec.key !== release.key ||
      !spec.direction ||
      !spec.keep?.length ||
      !spec.palette?.length ||
      !Array.isArray(spec.assets) ||
      !spec.assets.length ||
      new Set(spec.assets.map((a: { output: string }) => a.output)).size !==
        spec.assets.length
    )
      throw Error(
        "Describe the release, art direction, palette and invariants",
      );
    const files = unzipSync(fs.readFileSync(path.join(input, "source.zip")));
    const assets = spec.assets.map(
      (a: {
        master: string;
        output: string;
        rights: string;
        recipe: string;
        reference?: string;
      }) => {
        if (
          !a.rights ||
          !a.recipe ||
          !Object.hasOwn(files, a.output) ||
          !a.master
        )
          throw Error("Unbound master, output, rights or recipe");
        const masterHash = fileHash(
          inside(path.resolve(path.dirname(folder), a.master)),
        );
        const outputHash = digest(files[a.output]);
        return {
          output: a.output,
          masterHash,
          outputHash,
          recipeHash: digest(a.recipe),
          reference: a.reference ?? null,
        };
      },
    );
    return writeProof(variant, release, "art", spec, {
      status: "review-required",
      source: "author-supplied-lineage",
      assets,
    });
  }
  if (op === "env") {
    const cli = json(path.join(root, "package.json")).version;
    const installed = read(
      ".agents/skills/playx-anything/package.json",
    )?.version;
    const skill = json(
      path.join(root, "skills/playx-anything/package.json"),
    ).version;
    const entry = input ? inside(input) : null;
    const tools = fs.existsSync(".playx/tools")
      ? fs.readdirSync(".playx/tools").filter((n) => n.startsWith("cli-"))
      : [];
    const paths = entry ? kits(path.dirname(entry)) : {};
    return {
      cli,
      skill,
      installed: installed ?? null,
      tools,
      matching: cli === skill && (!installed || installed === cli),
      rules: entry
        ? Object.keys(
            versions.filter((v) => v.entry === entry).at(-1)?.files ?? {},
          ).filter((k) => k.endsWith("/rules.ts") || k === "rules.ts")
        : [],
      node: process.version,
      entry,
      plan: entry ? locate(entry) : null,
      edition: versions.filter((v) => v.entry === entry).at(-1) ?? null,
      runtime: Object.fromEntries(
        Object.entries(paths).map(([k, v]) => [
          k,
          { from: path.isAbsolute(v) ? "cli" : "project", sha256: fileHash(v) },
        ]),
      ),
    };
  }
  if (op !== "bind" || !folder || !input || !label(variant) || extra.length)
    throw Error(
      "project bind <entry.ts> <release> <variant> [parent] | project env [entry.ts]",
    );
  const entry = inside(input),
    release = inside(folder),
    info = readRelease(release);
  if (!info.source || !entry.endsWith(".ts"))
    throw Error("Bind a typed release with source.zip");
  const plan = locate(entry).plan;
  if (!plan || planDigest(json(plan)) !== info.plan)
    throw Error("Replay plan differs from release");
  const main = path.dirname(entry);
  const sources = unzipSync(fs.readFileSync(path.join(release, "source.zip")));
  const player = unzipSync(fs.readFileSync(path.join(release, "game.zip")))[
    "index.html"
  ];
  const html = inside(path.join(release, "index.html"));
  if (!player || digest(player) !== fileHash(html))
    throw Error("Standalone player changed");
  const files: Record<string, string> = {
    [html]: fileHash(html),
    [plan]: fileHash(plan),
  };
  for (const [k, bytes] of Object.entries(sources)) {
    if (k === "BUILD.txt" || k === "offline.json") continue;
    const file = path.join(main, k);
    if (
      !fs.existsSync(file) &&
      /^(vendor\/|types\/|assets\.d\.ts$|tsconfig\.json$)/.test(k)
    )
      continue;
    const rel = inside(file);
    if (fileHash(rel) !== digest(bytes))
      throw Error("Source differs from snapshot: " + rel);
    files[rel] = digest(bytes);
  }
  if (!files[entry]) throw Error("Entry missing from snapshot");
  const gameId = info.id;
  if (gameId === "local")
    throw Error("Set quality.id to a stable game name before binding");
  const old = versions
    .filter((v) => v.gameId === gameId && v.variantId === variant)
    .at(-1);
  const previous = versions.filter((v) => v.entry === entry).at(-1);
  if ((previous && previous !== old) || (old && old.entry !== entry))
    throw Error("Use a unique entry for each edition");
  if (old?.key === info.key) return old;
  if (
    (parent &&
      (parent === variant ||
        !versions.some(
          (v) => v.gameId === gameId && v.variantId === parent,
        ))) ||
    (old && old.parent !== parent)
  )
    throw Error("Missing or changed parent");
  const notes = read(".playx/session.json");
  const journal = notes?.pending?.files?.[html] === files[html];
  const item: Edition = {
    gameId,
    variantId: variant,
    revision: (old?.revision ?? 0) + 1,
    parent,
    entry,
    key: info.key,
    archive: info.archive,
    release,
    files,
    journal,
  };
  fs.mkdirSync(".playx", { recursive: true });
  const tmp = index + "." + process.pid;
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      { schema: "playx/editions/1", editions: [...versions, item] },
      null,
      2,
    ),
    { flag: "wx", mode: 0o600 },
  );
  fs.renameSync(tmp, index);
  return item;
}
