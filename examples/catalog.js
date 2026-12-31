import { groups } from "./study-groups.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
export function validateCatalog(rows) {
  const ids = new Set(),
    entries = new Set();
  for (const {
    id,
    kind,
    entry,
    source,
    card,
    plan,
    canvas,
    study,
    starter,
  } of rows) {
    if (
      typeof id !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
      ids.has(id) ||
      entries.has(entry)
    )
      throw Error("Invalid or duplicate game: " + id);
    ids.add(id);
    entries.add(entry);
    if (
      !["game", "tool"].includes(kind) ||
      !/^(?:examples\/[\w-]+\/index|out\/[\w-]+)\.html$/.test(entry) ||
      (starter !== undefined &&
        (starter !== true ||
          kind !== "game" ||
          source !== "examples/" + id + "/game.ts")) ||
      (canvas &&
        (entry !== "out/" + id + ".html" ||
          source !== "examples/" + id + ".js")) ||
      (kind === "game"
        ? typeof plan !== "string" || !plan.endsWith(".json")
        : !!plan)
    )
      throw Error("Invalid build or plan: " + id);
    for (const file of [source, ...(plan ? [plan] : [])]) {
      if (
        !/^examples\/(?:[\w-]+\/)*[\w-]+\.(js|mjs|ts|html|json)$/.test(file) ||
        !fs.existsSync(path.join(root, file))
      )
        throw Error("Missing source or plan: " + file);
    }
    if (
      study &&
      (!canvas ||
        kind !== "game" ||
        !Object.hasOwn(groups, study.group) ||
        (study.tip !== undefined &&
          !["zh", "en"].every(
            (k) => typeof study.tip?.[k] === "string" && study.tip[k].trim(),
          )) ||
        !["zh", "en"].every(
          (lang) =>
            Array.isArray(study[lang]) &&
            study[lang].length === 2 &&
            study[lang].every((v) => typeof v === "string" && v.trim()),
        ))
    )
      throw Error("Incomplete study: " + id);
    if (
      card &&
      (typeof card.cover !== "string" ||
        !/^[\w-]+$/.test(card.cover) ||
        !["zh", "en"].every(
          (lang) =>
            Array.isArray(card[lang]) &&
            card[lang].length === 3 &&
            card[lang].every((s) => typeof s === "string" && s.trim()),
        ))
    )
      throw Error("Incomplete gallery card: " + id);
  }
  return rows;
}
export const catalog = validateCatalog(
  JSON.parse(fs.readFileSync(new URL("./catalog.json", import.meta.url))),
);
