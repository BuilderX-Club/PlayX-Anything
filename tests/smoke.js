import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
mkdirSync("out", { recursive: true });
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
      await p.goto(pathToFileURL("examples/harbor/index.html").href);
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
