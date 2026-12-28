import { chromium } from "playwright-core";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { catalog, template } from "../studio/build.js";
import { workspace } from "../studio/project.js";
fs.mkdirSync("out", { recursive: true });
const b = await chromium.launch({
  headless: true,
  channel: "chrome",
  timeout: 16000,
});
try {
  const ctx = await b.newContext({
    acceptDownloads: true,
    offline: true,
    viewport: { width: 1390, height: 865 },
  });
  try {
    const p = await ctx.newPage(),
      errors = [];
    p.setDefaultTimeout(11000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    const status = () => p.frameLocator("iframe").locator("#state");
    const expect = async (re) => {
      await status().filter({ hasText: re }).waitFor({ state: "attached" });
    };
    const download = async (id) => {
      const promise = p.waitForEvent("download");
      await p.click("#" + id);
      const d = await promise;
      return fs.readFileSync(await d.path(), "utf8");
    };
    await p.addInitScript(() => {
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.sampleLength = this.buffer.length;
        return start.apply(this, args);
      };
      const draw = CanvasRenderingContext2D.prototype.transform;
      CanvasRenderingContext2D.prototype.transform = function (...args) {
        if (this.strokeStyle === "#152238") {
          window.poses ??= new Set();
          window.poses.add(args.join(","));
        }
        return draw.apply(this, args);
      };
    });
    await p.goto(pathToFileURL("studio/index.html").href);
    await expect(/ready 0 3/);
    await p.selectOption("#clip", "soar");
    await p.selectOption("#sound", "wing");
    await p.click("#audition");
    await p.waitForFunction(
      () => window.sampleLength > 1000 && window.poses?.size > 8,
    );
    await p.screenshot({ path: "out/studio.png", fullPage: true });
    await p.locator("#rigfile").setInputFiles("studio/kite.json");
    await p.selectOption("#clip", "input1");
    await p.locator("#wavfile").setInputFiles("studio/pop.wav");
    await p.waitForFunction(
      () => document.querySelector("#sound").value === "pop",
    );
    await p.locator("#volume").press("ArrowRight");
    await p.selectOption("#event", "success");
    await p.selectOption("#clip", "soar");
    await p.selectOption("#event", "action");
    assert.equal(await p.inputValue("#clip"), "spin");
    await p.fill("#title", "Night session");
    await p.fill("#brief", "private briefing");
    await p.click("[data-id=dusk]");
    const lives = p.locator("[data-field=lives]");
    await lives.press("ArrowLeft");
    await expect(/ready 0 2/);
    await p.click("#commit");
    await p.click("#original");
    await expect(/ready 0 3/);
    await p.click("#draft");
    await expect(/ready 0 2/);
    await p.click("#ratio");
    await p.frameLocator("iframe").locator("canvas").click();
    await expect(/ride/);
    await p.click("#restart");
    await expect(/ready 0 2/);
    await lives.press("ArrowLeft");
    await expect(/ready 0 1/);
    await p.click("#restore");
    await expect(/ready 0 2/);
    await p.reload();
    await expect(/ready 0 2/);
    const raw = await download("save"),
      project = JSON.parse(raw);
    assert.equal(project.media.action.rig.clip, "spin");
    assert.equal(project.media.action.volume, 46);
    assert.equal(project.media.success.rig.clip, "soar");
    assert.equal(project.title, "Night session");
    assert.equal(project.look, "dusk");
    const note = await download("handoff");
    assert(note.includes("private briefing"));
    assert(!note.includes(project.media.action.sound));
    const html = await download("export");
    assert(!html.includes("private briefing"));
    assert.equal(html, workspace(catalog).render(project, template("grind")));
    fs.writeFileSync("out/studio-export.html", html);
    await p.click("[data-id=diner]");
    await expect(/^1 serve/);
    await p.locator("[data-field=start]").press("ArrowRight");
    await expect(/^2 serve/);
    await p.click("[data-id=rush]");
    await expect(/1 0 play/);
    await p.selectOption("#language", "en");
    await p.click("[data-id=after]");
    const upload = (buffer) =>
      p.locator("#file").setInputFiles({
        name: "import.playx.json",
        mimeType: "application/json",
        buffer: Buffer.from(buffer),
      });
    await upload('{"format":"incompatible"}');
    await p.locator("#status").filter({ hasText: "未导入" }).waitFor();
    await expect(/1 0 play/);
    await upload(raw);
    await expect(/ready 0 2/);
    await p.setViewportSize({ width: 375, height: 760 });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.goto(pathToFileURL("out/studio-export.html").href);
    await p
      .locator("#state")
      .filter({ hasText: "ready 0 2" })
      .waitFor({ state: "attached" });
    assert.equal(await p.title(), project.title);
    await p.locator("canvas").click();
    await p.waitForFunction(
      () => window.poses?.size > 8 && window.sampleLength > 1000,
    );
    assert.equal(
      await p.evaluate(() => window.sampleLength),
      Buffer.from(project.media.action.sound, "base64").length / 2,
    );
    assert.deepEqual(errors, []);
    console.log(
      "Studio: three templates, original/draft, real interaction, versions, reload, import, export, privacy and mobile passed",
    );
  } finally {
    await ctx.close();
  }
} finally {
  await b.close();
  assert(!b.isConnected());
}
