const catalogStyles = JSON.parse(
  readFileSync("skills/playx-anything/assets/styles.json"),
);
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { catalog } from "../examples/catalog.js";
mkdirSync("out", { recursive: true });
const shelf = readFileSync("examples/arcade.html", "utf8");
for (const { id, entry, card } of catalog) {
  if (card) assert(shelf.includes(readFileSync(entry).toString("base64")), id);
}
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  timeout: 15000,
});
try {
  for (const width of [375, 1200]) {
    const mobile = width < 600;
    const ctx = await browser.newContext({
      viewport: { width, height: mobile ? 760 : 880 },
      hasTouch: mobile,
      locale: "zh-CN",
      offline: true,
      reducedMotion: "reduce",
    });
    try {
      const p = await ctx.newPage(),
        errors = [];
      p.setDefaultTimeout(4000);
      p.on("pageerror", (e) => errors.push(String(e)));
      p.on("request", (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url());
      });
      await p.goto(pathToFileURL("examples/arcade.html").href);
      assert.equal(await p.locator("html").getAttribute("lang"), "zh-CN");
      const race = p.locator('article[data-id="jialing"]');
      assert.equal(await race.locator("h2").innerText(), "嘉陵夜驰");
      const arcade = p.locator('article[data-id="mistweaver"]');
      assert.equal(await arcade.locator("h2").innerText(), "雾海织星");
      await p.click("#lang");
      assert.equal(await arcade.locator("h2").innerText(), "Mistweaver");
      assert.equal(
        await p.locator("footer a").filter({ hasText: "Play ↗" }).count(),
        13,
      );
      assert.equal(
        await p.locator("footer a").filter({ hasText: "Open ↗" }).count(),
        2,
      );
      assert.equal(await race.locator("h2").innerText(), "Jialing Rush");
      const racingFile = p.waitForEvent("download", { timeout: 9000 });
      await race.locator("a[download]").click();
      const d = await racingFile;
      assert.equal(d.suggestedFilename(), "jialing.html");
      assert(
        readFileSync(await d.path()).equals(
          readFileSync("examples/jialing/index.html"),
        ),
      );
      if (!mobile) {
        const starting = ctx.waitForEvent("page", { timeout: 12000 });
        await race.locator("footer a").first().click();
        const raceTab = await starting;
        try {
          raceTab.setDefaultTimeout(25000);
          raceTab.on("pageerror", (e) => errors.push(String(e)));
          await raceTab.locator("#loading").waitFor({ state: "hidden" });
          assert.equal(await raceTab.title(), "Jialing Rush");
          await raceTab.click("#lang");
          assert.equal(await raceTab.title(), "嘉陵夜驰");
          await raceTab.click("#start");
          await raceTab.locator("#hud").waitFor({ state: "visible" });
        } finally {
          await raceTab.close();
        }
      }
      const next = ctx.waitForEvent("page", { timeout: 9000 });
      await arcade.locator("footer a").first().click();
      const tab = await next;
      tab.setDefaultTimeout(7000);
      tab.on("pageerror", (e) => errors.push(String(e)));
      try {
        const waitForState = async (mode) =>
          tab
            .locator("#state")
            .filter({ hasText: mode })
            .waitFor({ state: "attached" });
        await waitForState("home");
        assert.equal(await tab.title(), "Mistweaver");
        assert.equal(await tab.locator("html").getAttribute("lang"), "en");
        const player = tab.locator("canvas");
        if (mobile) {
          const rect = await player.boundingBox();
          await tab.touchscreen.tap(
            rect.x + rect.width / 2,
            rect.y + rect.height * 0.703,
          );
        } else await tab.keyboard.press("Enter");
        await waitForState("fight");
        await tab.keyboard.press("e");
        await waitForState("forge");
        await tab.keyboard.press("l");
        await waitForState("forge");
        assert.equal(await tab.title(), "雾海织星");
        await tab.keyboard.press("Escape");
        await waitForState("fight");
      } finally {
        await tab.close();
      }
      const download = p.waitForEvent("download", { timeout: 7000 });
      await arcade.locator("a[download]").click();
      const file = await download;
      assert.equal(file.suggestedFilename(), "mistweaver.html");
      assert(
        readFileSync(await file.path()).equals(
          readFileSync("examples/mistweaver/index.html"),
        ),
      );
      await p.goto(pathToFileURL("examples/stylebook.html").href);
      await p.selectOption("#medium", "pixel");
      assert.equal(
        await p.locator("#strip button").count(),
        catalogStyles.filter((s) => s.medium === "pixel").length,
      );
      await p.waitForFunction(
        () => document.querySelector("#proof").naturalWidth > 0,
      );
      await p.goto(pathToFileURL("examples/harbor/index.html").href);
      assert.match(await p.locator("h2").innerText(), /玻璃湾/);
      await p.click("#language");
      assert.match(await p.locator("h2").innerText(), /Glass Bay/);
      await p.waitForFunction(
        () => ship.naturalWidth > 0 && spark.naturalWidth > 0,
      );
      const click = async (text) =>
        p
          .getByRole("button", { name: new RegExp(text) })
          [mobile ? "tap" : "click"]();
      assert(
        await p.evaluate(
          () =>
            document.body.scrollWidth <= innerWidth &&
            document.querySelector("#actions").getBoundingClientRect().bottom <=
              innerHeight,
        ),
      );
      assert.deepEqual(errors, []);
      for (const style of ["ink", "iso", "3d", "pixel"]) {
        const btn = p.locator('[data-style="' + style + '"]');
        assert(await btn.isEnabled(), style + " not available");
        await btn[mobile ? "tap" : "click"]();
        await p.waitForFunction((v) => previousMode === v, style);
        const active = p.locator("canvas:visible");
        const snapshot = () => active.evaluate((c) => c.toDataURL());
        const before = await snapshot();
        if (style === "3d") {
          await active.screenshot({ path: "out/start3d-" + width + ".png" });
          const pos = await active.boundingBox();
          await p.mouse.move(pos.x + 70, pos.y + 125);
          await p.mouse.down();
          await p.mouse.move(pos.x + 195, pos.y + 140, { steps: 5 });
          await p.mouse.up();
          await p.waitForTimeout(150);
          assert.notEqual(await snapshot(), before);
        }
        await active.screenshot({
          path: "out/" + style + "-" + width + ".png",
        });
        await click("Scenic");
        await p.waitForFunction(() => stage === 1);
        assert.notEqual(await snapshot(), before);
        await p.locator('[data-style="ink"]').click();
        assert.equal(await p.locator("#clock").innerText(), "18:08 / 18:30");
        await click("Restart");
      }
      await p.locator('[data-style="pixel"]').click();
      await p.waitForFunction(() => previousMode === "pixel" && stage === 0);
      await p
        .locator("main")
        .screenshot({ path: "out/play-" + width + ".png" });
      const frame = () =>
        p.locator("canvas:visible").evaluate((c) => c.toDataURL());
      const initial = await frame();
      for (const [moves, end] of [
        ["DSSD", "Perfect crossing"],
        ["SSDS", "Missed"],
        ["DDDD", "You made"],
        ["SSSS", "Missed"],
      ]) {
        for (const move of moves)
          await click(move === "D" ? "Direct" : "Scenic");
        await p.waitForFunction(() => stage === 4);
        assert.match(await p.locator("h2").innerText(), new RegExp(end));
        assert.notEqual(await frame(), initial);
        if (moves === "SSDS")
          assert.equal(await p.locator("#clock").innerText(), "18:31 / 18:30");
        if (moves === "DSSD")
          await p
            .locator("main")
            .screenshot({ path: "out/win-" + width + ".png" });
        await click("Play again");
        assert.equal(await p.locator("#clock").innerText(), "18:00 / 18:30");
      }
      await click("Scenic");
      await click("Restart");
      assert.equal(await p.locator("#score").innerText(), "★ 0 sights");
      await p.addInitScript(() => {
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (name, ...args) {
          return name === "webgl2" ? null : get.call(this, name, ...args);
        };
      });
      await p.reload();
      await p.click("#language");
      assert(await p.locator('[data-style="3d"]').isDisabled());
      assert(await p.locator("#ink").isVisible());
      await click("Direct");
      assert.equal(await p.locator("#clock").innerText(), "18:04 / 18:30");
      await p.goto(pathToFileURL("out/boat.html").href);
      await p.waitForFunction(
        () => document.querySelector("output").value.length,
      );
      await p.locator("input").fill("4");
      assert.match(await p.locator("output").innerText(), /5 \/ 16/);
      assert.deepEqual(errors, []);
      console.log(width, "offline play, restart and asset viewer passed");
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
  assert(!browser.isConnected());
}
