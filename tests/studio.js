import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { auditFile, seal } from "../src/offline.js";
import { inspect, bytes, readInput } from "../src/core.js";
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
    locale: "en-US",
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
    assert.equal(await p.textContent("#load"), "Open project");
    assert.equal(await p.inputValue("#language"), "en");
    await p.selectOption("#clip", "soar");
    await p.selectOption("#sound", "wing");
    await p.click("#audition");
    await p.waitForFunction(
      () => window.sampleLength > 1000 && window.poses?.size > 8,
    );
    await p.screenshot({ path: "out/studio.png", fullPage: true });
    await p.click("#directions summary");
    await p.fill("#searchStyles", "水彩");
    await p.selectOption("#style", "pressed-petals");
    await p.click("#playStyle");
    await p.click("#stylePreview #choice0");
    await p.click("#stylePreview #list");
    await p.click("#stylePreview #station15");
    await p.click("#chooseStyle");
    assert.equal(await p.inputValue("#style"), "plush-carriage");
    assert.match(await p.innerText("#styleNote"), /bear’s stocky torso/);
    const artBrief = await download("handoff");
    assert(
      artBrief.includes("Plush carriage") &&
        artBrief.includes("velvet cushions") &&
        artBrief.includes('"station":16'),
    );
    await p.fill("#searchStyles", "林地");
    await p.selectOption("#style", "garden-pixel");
    assert.match(await p.textContent("#styleNote"), /grass diamonds/);
    await p.fill("#brief", "private briefing");
    await p.click("#uiLang");
    assert.equal(await p.textContent("#load"), "打开项目");
    assert.equal(await p.inputValue("#language"), "en");
    assert.equal(await p.inputValue("#clip"), "soar");
    assert.equal(await p.inputValue("#style"), "garden-pixel");
    assert.match(await p.textContent("#styleNote"), /菱形/);
    const cnNote = await download("handoff");
    assert(cnNote.includes("private briefing") && cnNote.includes("海岛林地"));
    assert(!cnNote.includes("Island garden"));
    await p.click("#uiLang");
    assert.equal(await p.textContent("#load"), "Open project");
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
    await p.frameLocator("iframe").locator("canvas").press("Space");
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
    assert(note.includes("Island garden") && !note.includes("海岛林地"));
    assert(!note.includes(project.media.action.sound));
    const html = await download("export");
    assert(!html.includes("private briefing"));
    assert(!html.includes("garden-pixel"));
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
    await p.locator("#status").filter({ hasText: "Import failed" }).waitFor();
    await p.click("#uiLang");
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
    await p.goto(pathToFileURL("examples/stylebook.html").href + "#en");
    assert.equal(await p.textContent("#name"), "Island garden");
    await p.click("#browse");
    await p.click("#stylePreview #station2");
    await p.click("#chooseStyle");
    assert.equal(await p.textContent("#name"), "Cinnabar scroll");
    const starter = await download("starter");
    const packed = seal(inspect([["index.html", bytes(canvasGame(starter))]]));
    const starterFile = "out/dispatch-reuse.html";
    fs.writeFileSync(starterFile, readInput("game.zip", packed.archive)[0][1]);
    await auditFile(b, starterFile, [starterFile], {
      mobile: true,
      size: [960, 540],
      steps: [
        { touch: [287, 302] },
        { expect: { selector: "#state", text: "seek 1" } },
        { touch: [590, 190] },
        { touch: [287, 302] },
        { touch: [724, 356] },
        { expect: { selector: "#state", text: "complete" } },
        { touch: [135, 160] },
        { expect: { selector: "#state", text: "seek 1" } },
      ],
    });
    await p.click("#playStyle");
    await p.click("#stylePreview #choice0");
    await p.click("#closeStyle");
    await p.click("#reset");
    await p.selectOption("#medium", "pixel");
    await p.fill("#q", "night");
    assert.equal(await p.textContent("#name"), "Moonlit harbor");
    await p.click("#uiLang");
    assert.equal(await p.inputValue("#medium"), "pixel");
    assert.equal(await p.inputValue("#q"), "night");
    assert.equal(await p.textContent("#name"), "月港星台");
    assert.equal(JSON.parse(await download("save")).label, "月港星台");
    await p.reload();
    assert.equal(await p.getAttribute("html", "lang"), "zh-CN");
    await p.fill("#q", "夜景");
    await p.click("#uiLang");
    assert.equal(JSON.parse(await download("save")).label, "Moonlit harbor");
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.click("#reset");
    assert.equal(
      await p.locator("#strip button").count(),
      JSON.parse(fs.readFileSync("skills/playx-anything/assets/styles.json"))
        .length,
    );
    await p.setViewportSize({ width: 390, height: 844 });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
    await p.fill("#q", "萌系");
    assert.equal(await p.textContent("#name"), "Mascot cartoon");
    await p.click("#uiLang");
    assert.equal(await p.textContent("#name"), "萌系卡通插画");
    await p.click("#uiLang");
    await p.click("#reset");
    await p.setViewportSize({ width: 1350, height: 846 });
    await p.evaluate(() =>
      Promise.all([...document.images].map((im) => im.decode())),
    );
    await p.screenshot({ path: "out/stylebook-en.png", fullPage: true });
    assert.deepEqual(errors, []);
    console.log(
      "Studio: three templates, original/draft, real interaction, versions, reload, import, export, privacy, mobile, bilingual Studio and style cards passed",
    );
  } finally {
    await ctx.close();
  }
} finally {
  await b.close();
  assert(!b.isConnected());
}
