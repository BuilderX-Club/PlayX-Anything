// Check aspect changes with actual layout and real-time animation in the sealed player.
import { chromium } from "playwright-core";
import { readInput, inspect } from "../src/core.js";
import { seal } from "../src/offline.js";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const dir = path.resolve("out/pond-check");
fs.mkdirSync(dir, { recursive: true });
const html = path.join(dir, "index.html");
const sealed = seal(
  inspect(readInput("index.html", fs.readFileSync("out/pond-lights.html"))),
);
assert(sealed.archive);
fs.writeFileSync(html, readInput("game.zip", sealed.archive)[0][1]);
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  chromiumSandbox: true,
  timeout: 18000,
});
const timer = setTimeout(() => b.close().catch(() => {}), 90000);
try {
  for (const reducedMotion of ["reduce", "no-preference"]) {
    const ctx = await b.newContext({
      offline: true,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      reducedMotion,
    });
    try {
      const page = await ctx.newPage();
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => {
        if (
          !r.url().startsWith("data:") &&
          r.url() !== pathToFileURL(html).href
        )
          errors.push(r.url().slice(0, 60));
      });
      await page.goto(pathToFileURL(html).href);
      const state = (text) =>
        page.waitForFunction(
          (s) => document.getElementById("state").textContent.includes(s),
          text,
        );
      const tap = (id) => page.locator("#" + id).tap();
      const layout = async (width, height, expect) => {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => {
          const frame = document
            .querySelector("canvas")
            .getBoundingClientRect();
          const grid = document.querySelector("#board").getBoundingClientRect();
          const buttons = [...document.querySelectorAll("button")]
            .map((el) => el.getBoundingClientRect())
            .filter((box) => box.width);
          return (
            Math.abs(frame.width - grid.width) < 2 &&
            Math.abs(frame.height - grid.height) < 2 &&
            Math.abs(frame.x - grid.x) < 2 &&
            Math.abs(frame.y - grid.y) < 2 &&
            buttons.every(
              (box) =>
                box.x >= -1 &&
                box.right <= innerWidth + 1 &&
                box.y >= -1 &&
                box.bottom <= innerHeight + 1,
            )
          );
        });
        await state(expect);
        if (reducedMotion === "no-preference")
          await page.screenshot({
            path: path.join(dir, width + "x" + height + ".png"),
          });
      };
      await state("1 play 0");
      await tap("sound");
      assert.equal(
        await page.locator("#sound").getAttribute("aria-pressed"),
        "true",
      );
      await tap("pad4");
      await state("1 play 4");
      await layout(844, 390, "1 play 4");
      await page.keyboard.press("ArrowDown");
      await state("1 play 8");
      await layout(1280, 720, "1 play 8");
      await page.keyboard.press("ArrowRight");
      await state("1 play 9 1");
      await layout(390, 844, "1 play 9 1");
      await layout(360, 640, "1 play 9 1");
      await layout(320, 568, "1 play 9 1");
      await page.keyboard.press("z");
      await state("1 play 8 0");
      await tap("pad9");
      await tap("again");
      await state("1 play 0 0");
      await tap("hint");
      await state("hint=4");
      await tap("pad4");
      await state("1 play 4 0");
      await page.keyboard.press("r");
      await state("1 play 0 0 0");
      assert.deepEqual(errors, []);
      console.log(
        "Pond",
        reducedMotion,
        "rotation, layout, mute, controls and retry passed",
      );
    } finally {
      await ctx.close();
    }
  }
} finally {
  clearTimeout(timer);
  await b.close();
  assert(!b.isConnected());
}
