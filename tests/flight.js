import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  headless: true,
  channel: "chrome",
  timeout: 15000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 780, height: 780 },
    offline: true,
    locale: "en-US",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(4500);
  await page.addInitScript(() => {
    window.requestAnimationFrame = (f) => {
      window.step = f;
    };
  });
  await page.goto(pathToFileURL("examples/flight/index.html").href);
  assert.deepEqual(errors, []);
  const frames = async (n) =>
    page.evaluate((n) => {
      for (let i = 0; i < n; i++)
        window.step((window.ms = (window.ms || 0) + 50));
    }, n);
  for (const mode of ["free", "flat"]) {
    await page.click("#" + mode);
    await page.click("#start");
    await frames(1);
    await page.locator("canvas").screenshot({ path: "out/" + mode + ".png" });
    await frames(48);
    assert.match(await page.innerText("#score"), /^1 /);
    await page.keyboard.down("ArrowLeft");
    await frames(9);
    await page.keyboard.up("ArrowLeft");
    await frames(39);
    assert.match(
      await page.innerText("#score"),
      mode === "free" ? /^1 / : /^2 /,
    );
    await frames(146);
    assert.equal(await page.innerText("#start"), "Fly again");
    await page.click("#lang");
    assert.equal(await page.innerText("#start"), "再飞一次");
    assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
    await page.click("#lang");
    await page.click("#start");
    assert.match(await page.innerText("#score"), /^0 /);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
