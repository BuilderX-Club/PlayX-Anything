// Independent Node reader. Upstream examples are API reference data, not host instructions.
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const dir = new URL("../references/phaser/", import.meta.url);
export const version = "4.3.0";
const read = (file) => fs.readFileSync(new URL(file, dir), "utf8");
export function topics() {
  return read("topics.tsv")
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [id, label, profile, tags, advice, verify] = line.split("\t");
      return {
        id,
        label,
        profile,
        tags: tags.split("|"),
        advice,
        verify,
        reference: "references/phaser/" + id + ".md",
      };
    });
}
function matches(text, word) {
  if (text === word) return true;
  if (/[^\x00-\x7F]/.test(word)) return text.includes(word);
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    "(?:^|[^a-z0-9])" + escaped + "(?:s|es)?(?=$|[^a-z0-9])",
    "i",
  ).test(text);
}
const normalize = (s) =>
  s
    .normalize("NFKC")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase();
export function suggest(query) {
  const raw = query.toLowerCase(),
    text = normalize(query),
    all = topics();
  const ranked = all
    .map((t) => {
      const tokens = [t.id, t.label, ...t.tags].filter(
        (k) => matches(text, normalize(k)) || matches(raw, k.toLowerCase()),
      );
      const priority =
        Number(t.profile === "excluded" && tokens.length > 0) * 100 +
        Number(
          t.profile === "webgl" &&
            tokens.length > 0 &&
            /webgl|canvas|降级|fallback/.test(raw),
        ) *
          16;
      return {
        t,
        score:
          priority +
          (raw === t.id ? 200 : 0) +
          tokens.reduce((s, k) => s + Math.min(12, k.length), 0),
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const chosen = [
    all[0],
    ...ranked.map((x) => x.t).filter((x) => x !== all[0]),
  ];
  return {
    version,
    profile: "playx-offline-arcade",
    topics: chosen.slice(0, 6).map(({ tags, ...t }) => t),
    also: chosen.slice(6).map((t) => t.id),
  };
}
export function query([op, ...args]) {
  const all = topics();
  if (!op || op === "list")
    return {
      version,
      topics: all.map(({ id, label, profile, reference }) => ({
        id,
        label,
        profile,
        reference,
      })),
    };
  if (op === "route" && args.length) return suggest(args.join(" "));
  if (op === "read" && args.length) {
    const [id, ...rest] = args;
    const t = all.find((x) => x.id === id);
    if (!t) throw Error("Choose a topic from phaser list");
    const s = read(t.id + ".md");
    if (!rest.length) return s;
    const sections = s.split(/(?=^## )/m);
    const found = sections
      .slice(1)
      .filter((p) =>
        p.split("\n")[0].toLowerCase().includes(rest.join(" ").toLowerCase()),
      );
    if (!found.length)
      throw Error(
        "Available sections: " +
          sections
            .slice(1)
            .map((p) => p.split("\n")[0].slice(3))
            .join(", "),
      );
    return sections[0] + found.join("\n");
  }
  throw Error("phaser list | route <task> | read <topic> [section]");
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href
) {
  try {
    const v = query(process.argv.slice(2));
    console.log(typeof v === "string" ? v : JSON.stringify(v, null, 2));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
