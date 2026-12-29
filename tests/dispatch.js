import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { dispatchKit } from "../skills/playx-anything/scripts/dispatch.mjs";
const kit = dispatchKit(),
  refresh = process.argv.includes("--refresh");
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  timeout: 17000,
});
const errors = [];
try {
  const ctx = await b.newContext({
    offline: true,
    hasTouch: true,
    locale: "zh-CN",
    viewport: { width: 960, height: 540 },
  });
  try {
    const p = await ctx.newPage();
    p.setDefaultTimeout(5500);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (req) => {
      if (req.url().startsWith("http")) errors.push(req.url());
    });
    await p.addInitScript(() => {
      const queue = [];
      window.requestAnimationFrame = (fn) => queue.push(fn);
      let t = 0;
      window.step = (n) => {
        for (let i = 0; i < n; i++) {
          t += 1000 / 60;
          for (const fn of queue.splice(0)) fn(t);
        }
      };
    });
    await p.goto(pathToFileURL("out/dispatch.html").href);
    await p.evaluate(() =>
      Promise.all(
        [
          ...dispatchData.images,
          ...Object.values(dispatchData.portraits),
          ...Object.values(dispatchData.fronts),
        ].map((src) => {
          const im = new Image();
          im.src = src;
          return im.decode();
        }),
      ),
    );
    for (const [w, h] of [
      [960, 540],
      [390, 844],
    ]) {
      await p.setViewportSize({ width: w, height: h });
      for (const lang of ["zh", "en"]) {
        if ((await p.innerText("#lang")) !== (lang === "zh" ? "EN" : "中"))
          await p.tap("#lang");
        for (const [j, card] of kit.cards.entries()) {
          await p.tap("#list");
          await p.tap("#station" + j);
          await p.evaluate(() => window.step(16));
          const el = p.locator("#frame");
          assert.equal(
            await p.getAttribute("#app", "data-medium"),
            card.medium,
          );
          const fit = await el.evaluate((el) =>
            Array.from(
              el.querySelectorAll(
                "button:not(#grid button),#task,#note,#label,#top,#actions",
              ),
            )
              .filter(
                (n) =>
                  n.offsetWidth &&
                  (n.scrollWidth > n.clientWidth + 2 ||
                    n.getBoundingClientRect().right > innerWidth + 1),
              )
              .map((n) => n.textContent),
          );
          assert.deepEqual(fit, [], card.id + ": " + fit);
          if (w === 960 && refresh) {
            const pic = await p.screenshot();
            fs.writeFileSync(
              "out/dispatch-" +
                w +
                "-" +
                String(j).padStart(2, "0") +
                "-" +
                lang +
                ".png",
              pic,
            );
            const webp = await p.evaluate(async (src) => {
              const im = new Image();
              im.src = "data:image/png;base64," + src;
              await im.decode();
              const c = document.createElement("canvas");
              c.width = 640;
              c.height = 360;
              c.getContext("2d").drawImage(im, 0, 0, 640, 360);
              return c.toDataURL("image/webp", 0.86).split(",")[1];
            }, pic.toString("base64"));
            fs.mkdirSync("docs/images/dispatch", { recursive: true });
            fs.writeFileSync(
              path.join(
                "docs/images/dispatch",
                card.id + (lang === "en" ? "-en" : "") + ".webp",
              ),
              Buffer.from(webp, "base64"),
            );
          }
          if (w === 390 && j === 7)
            await p.screenshot({ path: "out/dispatch-phone-" + lang + ".png" });
          await p.tap("#choice0");
          const result = await p.getAttribute("#state", "data-result");
          if (result === "play")
            assert.match(await p.innerText("#state"), /MOVE 1|操作 1/);
          else assert.equal(result, "miss");
        }
      }
    }
    assert.deepEqual(errors, []);
    console.log("16 stations × 2 languages × 2 viewports offline passed");
  } finally {
    await ctx.close();
  }
} finally {
  await b.close();
  assert(!b.isConnected());
}
