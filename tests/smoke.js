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
      await p
        .locator("main")
        .screenshot({ path: "out/play-" + width + ".png" });
      const frame = () => p.locator("canvas").evaluate((c) => c.toDataURL());
      const initial = await frame();
      for (const [moves, end] of [
        ["DSSD", "Perfect crossing"],
        ["SSDS", "Missed"],
        ["DDDD", "You made"],
        ["SSSS", "Missed"],
      ]) {
        for (const move of moves)
          await click(move === "D" ? "Direct" : "Scenic");
        await p.waitForFunction(() => route.length === 4);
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
