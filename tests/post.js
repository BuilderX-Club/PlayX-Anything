import { strict as assert } from "node:assert";
import { pathToFileURL } from "node:url";
import fs from "node:fs";

// The general offline plan checks play. Also read back the actual saved pictures.
export async function testPostcards(browser, file) {
  const ctx = await browser.newContext({
    offline: true,
    locale: "zh-CN",
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    const p = await ctx.newPage();
    p.setDefaultTimeout(6500);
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
    await p.goto(pathToFileURL(file).href);
    const advance = (n) => p.evaluate((n) => window.step(n), n);
    const state = () => p.locator("#state").getAttribute("data-mode");
    await advance(2);
    await p.tap("#lang");
    assert.equal(await p.locator("html").getAttribute("lang"), "en");
    await p.tap("#lang");
    await p.tap("#audio");
    await p.tap("#audio");
    // Arrive late, rewind by dragging left and retake a different instant.
    await advance(210);
    await p.tap("#snap");
    assert.equal(await state(), "miss");
    await p.mouse.move(249, 347);
    await p.mouse.down();
    await p.mouse.move(182, 347, { steps: 6 });
    await p.mouse.up();
    assert.equal(await state(), "live");
    await p.tap("#snap");
    assert.equal(await state(), "photo");
    const first = await p.locator("#prints img").getAttribute("src");
    await p.tap("#back");
    assert.equal(await state(), "live");
    for (const [i, ticks] of [150, 126, 168].entries()) {
      await advance(ticks);
      await p.tap("#snap");
      assert.equal(await state(), "photo");
      const img = p.locator("#prints img");
      await img.evaluate((el) => el.decode());
      const data = await img.getAttribute("src");
      assert.notEqual(data, first);
      assert.match(data, /^data:image\/png;base64,/);
      const bytes = Buffer.from(data.split(",")[1], "base64");
      assert.deepEqual(
        [bytes.readUInt32BE(16), bytes.readUInt32BE(20)],
        [1360, 938],
      );
      fs.writeFileSync("out/postcard-" + (i + 1) + ".png", bytes);
      await p.tap("#next");
    }
    assert.equal(await state(), "album");
    assert.equal(await p.locator("#prints img").count(), 3);
    await p.locator("#prints img").first().tap();
    assert.equal(await state(), "photo");
    await p.tap("#back");
    assert.equal(await state(), "album");
    await p.tap("#next");
    assert.equal(await state(), "live");
    console.log(
      "Postcards: rewind, retake, portrait album and three PNG prints passed",
    );
  } finally {
    await ctx.close();
  }
}
