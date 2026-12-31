import { unzipSync } from "fflate";
import fs from "node:fs";
import path from "node:path";

// Keep the final directory invisible until every artifact has been written.
export function writeRelease(dest, draft, report, proof) {
  const parent = path.dirname(path.resolve(dest));
  const stage = fs.mkdtempSync(path.join(parent, ".playx-check-"));
  try {
    if (proof.source) {
      fs.writeFileSync(path.join(stage, "source.zip"), proof.source, {
        flag: "wx",
      });
      fs.writeFileSync(
        path.join(stage, "index.html"),
        unzipSync(draft.archive)["index.html"],
        { flag: "wx" },
      );
    }
    if (proof.promo) {
      fs.mkdirSync(path.join(stage, "promo"));
      for (const [name, data] of Object.entries(proof.promo))
        fs.writeFileSync(path.join(stage, "promo", name), data, { flag: "wx" });
    }
    for (const [name, data] of Object.entries({
      "game.zip": draft.archive,
      "report.json": JSON.stringify(report, null, 2),
      "draft.json": JSON.stringify(draft.manifest, null, 2),
      ...proof.screenshots,
    }))
      fs.writeFileSync(path.join(stage, name), data, { flag: "wx" });
    if (fs.existsSync(dest))
      throw Object.assign(Error("Destination exists / 目录已存在"), {
        code: "EEXIST",
        path: dest,
      });
    fs.renameSync(stage, dest);
  } catch (error) {
    fs.rmSync(stage, { recursive: true, force: true });
    throw error;
  }
}
