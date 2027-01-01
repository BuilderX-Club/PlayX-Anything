// Produce games, evidence and gallery from the very same sealed archives.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { zipSync } from "fflate";
import { chromium } from "playwright-core";
import { catalog } from "./catalog.js";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { inspect, readInput } from "../src/core.js";
import { auditFile, seal } from "../src/offline.js";
import { promoKit } from "../src/promo.js";
import { bundlePromo } from "./study-promo.js";

const games = catalog.filter((g) => g.study);
const dir = "out/studies";
fs.mkdirSync(dir, { recursive: true });
const reports = [],
  files = {},
  cards = [];
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  chromiumSandbox: true,
  timeout: 20000,
});
try {
  const ctx = await browser.newContext({
    offline: true,
    viewport: { width: 1120, height: 660 },
  });
  try {
    const page = await ctx.newPage(),
      errors = [];
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.message));
    for (const { id, source, plan, entry, study } of games) {
      const folder = path.join(dir, id);
      fs.mkdirSync(folder + "/promo", { recursive: true });
      const html = Buffer.from(canvasGame(fs.readFileSync(source, "utf8"),"default",false,false,source));
      const result = seal(inspect(readInput(entry, html)));
      assert(result.archive, JSON.stringify(result.report.issues));
      const packed = readInput("game.zip", result.archive);
      assert.equal(packed.length, 1);
      const [[name, game]] = packed;
      assert.equal(name, "index.html");
      const file = path.resolve(folder, name);
      fs.writeFileSync(file, game);
      fs.writeFileSync(folder + "/game.zip", result.archive);
      const route = JSON.parse(fs.readFileSync(plan));
      route.promo.trailer = false;
      const proof = await auditFile(browser, file, [file], route, {
        collect: true,
      });
      fs.mkdirSync(folder + "/captures", { recursive: true });
      for (const [name, data] of Object.entries(proof.screenshots))
        fs.writeFileSync(folder + "/captures/" + name, data);
      const sha256 = createHash("sha256").update(result.archive).digest("hex");
      const promo = await promoKit(browser, proof, route, sha256);
      for (const [key, data] of Object.entries(promo))
        fs.writeFileSync(folder + "/promo/" + key, data);
      const card = {
        id,
        ...study,
        game: Buffer.from(game).toString("base64"),
        covers: {},
      };
      for (const lang of ["zh", "en"]) {
        await page.goto("about:blank");
        await page.goto(pathToFileURL(file).href + "#" + lang);
        await page.waitForFunction(
          (l) =>
            document.documentElement.lang.startsWith(l) &&
            document.querySelector("canvas")?.width > 100,
          lang,
        );
        await page.waitForTimeout(250);
        card.covers[lang] = await page.locator("canvas").evaluate((el) => {
          const thumb = document.createElement("canvas");
          thumb.width = 640;
          thumb.height = Math.round((el.height * 640) / el.width);
          thumb.getContext("2d").drawImage(el, 0, 0, thumb.width, thumb.height);
          return thumb.toDataURL("image/webp", 0.86).split(",")[1];
        });
        fs.writeFileSync(
          folder + "/" + lang + ".webp",
          Buffer.from(card.covers[lang], "base64"),
        );
      }
      assert.deepEqual(errors, []);
      cards.push(card);
      files[id + ".html"] = game;
      const record = {
        id,
        title: study.zh[0],
        steps: proof.steps,
        mobile: !!route.mobile,
        viewport: route.size,
        captures: Object.keys(proof.screenshots),
        networkAttempts: 0,
        offline: "passed-for-tested-path",
        sha256,
        browser: browser.version(),
      };
      reports.push(record);
      fs.writeFileSync(
        folder + "/report.json",
        JSON.stringify(record, null, 2),
      );
      console.log(id, proof.steps, Object.keys(promo).join(" "));
    }
    const basename = "out/PlayX-" + cards.length;
    const report = JSON.stringify(reports, null, 2);
    fs.writeFileSync(dir + "/report.json", report);
    const { shelf, testShelf } = await import("./study-shelf.js");
    fs.writeFileSync(basename + ".html", shelf(cards));
    await testShelf(
      page,
      pathToFileURL(path.resolve(basename + ".html")).href,
      cards,
    );
    assert.deepEqual(errors, []);
    files["report.json"] = Buffer.from(report);
    files["PlayX.html"] = fs.readFileSync(basename + ".html");
    fs.writeFileSync(basename + ".zip", zipSync(files, { level: 6 }));
    bundlePromo(dir, basename);
    console.log(
      games.length,
      "games,",
      reports.reduce((a, b) => a + b.steps, 0),
      "offline steps. Gallery passed.",
    );
  } finally {
    await ctx.close();
  }
} finally {
  await browser.close();
}
