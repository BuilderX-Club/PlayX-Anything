// Build from the two production style cards and six approved, locally synthesized WAVs.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import { author } from "../../studio/author.js";

const dir = fileURLToPath(new URL(".", import.meta.url));
const out = path.resolve(dir, "../../out");
const styles = JSON.parse(
  fs.readFileSync(
    path.resolve(dir, "../../skills/playx-anything/assets/styles.json"),
    "utf8",
  ),
);
const mistStyles = ["garden-pixel", "moon-pixel"].map((id) => {
  const card = styles.find((s) => s.id === id);
  if (!card?.grid || card.palette.length < 6)
    throw Error("Missing terrain art direction " + id);
  return { grid: card.grid, palette: card.palette };
});
const audio = { cast: 18, hit: 14, hurt: 35, book: 38, win: 25, storm: 9 };
fs.mkdirSync(out, { recursive: true });
const work = fs.mkdtempSync(path.join(out, "mistweaver-"));
try {
  const js = path.join(work, "game.js");
  fs.writeFileSync(
    js,
    "const mistStyles=" +
      JSON.stringify(mistStyles) +
      ";\n" +
      fs.readFileSync(path.join(dir, "game.js"), "utf8"),
  );
  new Script(fs.readFileSync(js, "utf8"), { filename: "mistweaver/game.js" });
  let bank = path.join(work, "empty.json");
  fs.writeFileSync(
    bank,
    JSON.stringify({ format: "playx/media/1", media: {} }),
  );
  for (const [name, volume] of Object.entries(audio)) {
    const next = path.join(work, name + ".json");
    author("bind", [
      bank,
      next,
      name,
      "--wav",
      path.join(dir, name + ".wav"),
      "--volume",
      String(volume),
    ]);
    bank = next;
  }
  const player = path.join(work, "player.html");
  author("perform", [bank, js, player]);
  fs.copyFileSync(player, path.join(out, "mistweaver.html"));
  fs.copyFileSync(player, path.join(dir, "index.html"));
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
