import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { readInput, inspect } from "../src/core.js";
import { seal } from "../src/offline.js";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  chromiumSandbox: true,
  timeout: 18000,
});
const timer = setTimeout(() => browser.close().catch(() => {}), 180000);
try {
  const dir = "out/languages";
  fs.mkdirSync(dir, { recursive: true });
  for (const [file, title, zh, checkpoint] of [
    ["out/cloud-post.html", "Cloud Post", "云层邮差", "1 miss"],
    ["out/pond-lights.html", "Pond Lights", "苔灯夜渡", "1 play 4"],
    [
      "examples/canopy-lock/index.html",
      "Apricot Vale",
      "杏霞漫游",
      "0 0 portrait land idle",
    ],
  ]) {
    const archive = seal(
      inspect(readInput("index.html", fs.readFileSync(file))),
    ).archive;
    const path = dir + "/" + title + ".html";
    fs.writeFileSync(path, readInput("game.zip", archive)[0][1]);
    const ctx = await browser.newContext({
      locale: "zh-CN",
      isMobile: true,
      offline: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    try {
      const p = await ctx.newPage(),
        errors = [];
      const spatial = title === "Apricot Vale";
      p.setDefaultTimeout(spatial ? 30000 : 8000);
      if (spatial) {
        // Exercise real touch and resize events without saturating a software
        // GPU with continuous redraws while waiting on the automation host.
        const epoch = new Date("2026-01-01T00:00:00Z");
        await p.clock.install({ time: epoch });
        await p.clock.pauseAt(new Date(epoch.getTime() + 1000));
      }
      p.on("pageerror", (e) => errors.push(e.message));
      const el = (id) => p.locator("#" + id);
      const tap = async (id) => {
        await el(id).tap();
        if (spatial) await p.clock.runFor(34);
      };
      const state = (value) =>
        p.waitForFunction(
          (text) =>
            document.querySelector("#state")?.textContent.includes(text),
          value,
        );
      const name = (value) =>
        p.waitForFunction(
          (text) => document.querySelector("#name")?.textContent === text,
          value,
        );
      await p.goto(pathToFileURL(path).href + "#en");
      if (spatial) {
        await p.locator("body[data-loaded=yes]").waitFor();
        await p.clock.runFor(34);
      }
      await name(title);
      await tap("sound");
      if (title === "Pond Lights") await tap("pad4");
      else if (title === "Cloud Post") {
        await state("1 ready");
        await tap("hold");
      } else await tap("view");
      await state(checkpoint);
      for (const [width, height, expected, language] of [
        [320, 568, zh, "zh-CN"],
        [844, 390, title, "en"],
      ]) {
        await p.setViewportSize({ width, height });
        await tap("lang");
        await name(expected);
        assert.equal(await p.locator("html").getAttribute("lang"), language);
        assert.equal(await el("sound").getAttribute("aria-pressed"), "true");
        await state(checkpoint);
        assert(
          await p.evaluate(() =>
            ["lang", "sound"].every((id) => {
              const r = document.getElementById(id).getBoundingClientRect();
              return (
                r.x >= 0 &&
                r.right <= innerWidth + 1 &&
                r.y >= 0 &&
                r.bottom <= innerHeight + 1
              );
            }),
          ),
          title + " controls " + width,
        );
        await p.screenshot({ path: dir + "/" + title + "-" + width + ".png" });
      }
      if (title === "Pond Lights") {
        await tap("again");
        await state("1 play 0");
        for (const i of [1, 2, 6, 7, 11, 10, 9, 8, 4]) await tap("pad" + i);
        await state("1 stuck 4");
        await tap("fork");
        await state("1 play 0 0 0 dark");
        assert.match(await el("msg").textContent(), /Back 9 moves/);
        await tap("lang");
        assert.match(await el("msg").textContent(), /已退回 9 步/);
      }
      assert.deepEqual(errors, []);
      console.log(title, "offline switching and progress passed");
    } finally {
      await ctx.close();
    }
  }
} finally {
  clearTimeout(timer);
  await browser.close();
}
