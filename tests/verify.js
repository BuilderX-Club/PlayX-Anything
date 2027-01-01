import { testPostcards } from "./post.js";
import { catalog } from "../examples/catalog.js";
import { comparison } from "../skills/playx-anything/scripts/compare.mjs";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";
import { author } from "../studio/author.js";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { auditFile, seal } from "../src/offline.js";
import { bytes, text, inspect, readInput } from "../src/core.js";
// 1/2 plays every second game and the viewers, 2/2 the other games. CI runs them apart.
// Names play only those games. The viewers belong to the skater in the comparison.
const ids = process.argv.slice(2).filter((word) => !word.includes("/"));
const [part, parts] = (process.argv[2]?.includes("/") ? process.argv[2] : "1/1")
  .split("/")
  .map(Number);
const games = catalog.filter((item) => item.kind === "game");
assert(
  part >= 1 &&
    part <= parts &&
    ids.every((id) => games.some((g) => g.id === id)),
  "node tests/verify.js [part/parts | game-ids...]",
);
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  chromiumSandbox: true,
  timeout: 20000,
});
const dir = fs.mkdtempSync("out/playx-test-");
const save = (name, file) => {
  const p = path.join(dir, name);
  fs.writeFileSync(p, file);
  return p;
};
try {
  const empty = save("empty.json", '{"format":"playx/media/1","media":{}}');
  const [launch, score, kite] = ["launch.json", "score.json", "kite.html"].map(
    (name) => path.join(dir, name),
  );
  author("bind", [
    empty,
    launch,
    "action",
    "--rig",
    "studio/kite.json",
    "--clip",
    "soar",
    "--wav",
    "studio/wing.wav",
  ]);
  author("bind", [launch, score, "success", "--wav", "studio/pop.wav"]);
  author("perform", [score, "examples/kite.js", kite]);
  for (const { id, entry: file, plan: testPlan } of [
    { entry: kite, plan: "examples/kite-offline.json" },
    ...games,
  ].filter(({ id }, i) =>
    ids.length ? ids.includes(id) : i % parts === part - 1,
  )) {
    const result = seal(inspect(readInput(file, fs.readFileSync(file))));
    assert(result.archive, JSON.stringify(result.report.issues));
    const [[, buf]] = readInput("game.zip", result.archive);
    assert.match(text(buf), /connect-src 'none'/);
    const p = save("index.html", buf);
    const plan = JSON.parse(fs.readFileSync(testPlan));
    const { steps } = await auditFile(b, p, [p], plan);
    if (id === "post") await testPostcards(b, p);
    console.log(file, steps, "offline steps");
  }
  if (ids.length ? ids.includes("grind") : part === 1) {
    // Exercise the same comparator used by the 3D demo with an unrelated 2D decision.
    const proofs = [];
    for (const look of ["lemon", "dusk"]) {
      const f = save(
        look + ".html",
        canvasGame(fs.readFileSync("examples/grind.js", "utf8"), look),
      );
      const r = await auditFile(b, f, [f], {
        fixedClock: true,
        size: [960, 600],
        steps: [
          { key: "Space" },
          { tick: 55 },
          { key: "ArrowUp" },
          { tick: 29 },
          { expect: { selector: "#state", text: "1 ride 1 3" } },
          { capture: "landing" },
        ],
      });
      proofs.push(save(look + ".png", r.screenshots["landing.png"]));
    }
    const comparisonFile = "out/skater-comparison.html";
    fs.writeFileSync(
      comparisonFile,
      comparison(...proofs, {
        title: "Solar Grind · First jump",
        a: "Lemon",
        b: "Dusk",
        action: "Check clearance against the obstacle and the crowd.",
        controls: "Same obstacle, 84 ticks, same input and viewport.",
      }),
    );
    const local = save(
      "bad.html",
      '<canvas></canvas><button>Test</button><script>document.querySelector("button").onclick=()=>{const img=new Image(); img.src="https://example.invalid/probe"}</script>',
    );
    await assert.rejects(
      auditFile(b, local, [local], {
        steps: [
          { click: "button" },
          { expect: { selector: "button", text: "Test" } },
        ],
      }),
      /Out-of-package|Failed/,
    );
    const ctx = await b.newContext({
      viewport: { width: 1280, height: 828 },
      offline: true,
      acceptDownloads: true,
    });
    try {
      const p = await ctx.newPage(),
        errors = [];
      p.setDefaultTimeout(9000);
      p.on("pageerror", (err) => errors.push(err.message));
      await p.goto(pathToFileURL(comparisonFile).href);
      assert(
        await p.evaluate(() =>
          [...document.images].every(
            (i) => i.complete && i.naturalWidth === 960,
          ),
        ),
      );
      await p.click("#gray");
      await p.click("#small");
      await p.click("#a");
      assert.equal(await p.inputValue("#range"), "100");
      assert.equal(
        await p.locator("#frame").evaluate((el) => el.offsetWidth),
        320,
      );
      assert.equal(
        await p.locator("#gray").getAttribute("aria-pressed"),
        "true",
      );
      await p.click("#b");
      assert.equal(await p.inputValue("#range"), "0");
      await p.goto(pathToFileURL("examples/tide-lantern.html").href + "#en");
      const download = async (id, name) => {
        const promise = p.waitForEvent("download");
        await p.click("#" + id);
        const d = await promise;
        const file = path.join(dir, name);
        await d.saveAs(file);
        return fs.readFileSync(file);
      };
      const lamp = p.locator("#grid canvas").first();
      assert.equal(await p.inputValue("#model"), "lantern");
      assert.equal(await p.innerText("h1"), "Mistport · Tide Lantern");
      const assembled = await lamp.screenshot();
      await p.click("#split");
      assert(!assembled.equals(await lamp.screenshot()));
      await p.click("#uiLang");
      assert.equal(await p.innerText("#split"), "合起部件");
      await p.click("#split");
      assert.equal(await p.innerText("#split"), "拆开部件");
      await p.getByText("背面", { exact: true }).click();
      assert(!assembled.equals(await lamp.screenshot()));
      assert.equal(
        (await download("export", "lantern.glb")).readUInt32LE(0),
        0x46546c67,
      );
      await p.goto(pathToFileURL("out/board.html").href + "#zh");
      assert.equal(await p.locator("article").count(), 3);
      await p.locator("article button").nth(1).click();
      await p.selectOption("#model", "pulse");
      await p.click("#split");
      await p.getByText("侧面", { exact: true }).click();
      await p
        .locator("#palette input")
        .first()
        .evaluate((input) => {
          input.value = "#275FAA";
          input.dispatchEvent(new Event("change"));
        });
      await p.locator("#parts input").first().fill("0.125");
      await p.locator("#parts input").first().blur();
      const spec = JSON.parse(await download("save", "test.json"));
      assert.equal(spec.selected, "violet");
      assert.equal(spec.models.prism[0].at[0], 0.125);
      assert(JSON.stringify(spec.looks[1].materials).includes("#275faa"));
      assert.equal(
        (await download("export", "test.glb")).readUInt32LE(0),
        0x46546c67,
      );
      const exportGame = await download("game", "export.html");
      assert(exportGame.includes(fs.readFileSync("LICENSE")));
      assert(exportGame.includes(fs.readFileSync("NOTICE")));
      assert(inspect([["index.html", exportGame]]).archive);
      await p.click("#undo");
      await p.locator("#recipeFile").setInputFiles(path.join(dir, "test.json"));
      await p.waitForFunction(() =>
        document.getElementById("note").textContent.includes("已读回"),
      );
      assert.equal(
        await p.locator("#parts input").first().inputValue(),
        "0.125",
      );
      await p.goto(pathToFileURL(path.join(dir, "export.html")).href);
      await p.waitForFunction(() => window.playxStats?.().mode === "title");
      await p.goto(pathToFileURL("out/album-reed.html").href + "#en");
      assert.equal(await p.locator("h1").innerText(), "Wind Journal");
      assert.equal(await p.locator("#audio").innerText(), "Sound · On");
      await p.click("#play");
      await p.keyboard.down("Enter");
      await p.waitForFunction(() =>
        window.playxStats().objectives.some((n) => n === 1),
      );
      await p.keyboard.up("Enter");
      assert.equal(await p.evaluate(() => window.playxStats().shots), 0);
      await p.keyboard.press("KeyP");
      assert.equal(await p.evaluate(() => window.playxStats().mode), "pause");
      await p.click("#restart");
      await p.waitForFunction(() => window.playxStats().mode === "play");
      assert.deepEqual(
        await p.evaluate(() => window.playxStats().objectives),
        [0, 0, 0],
      );
      assert.deepEqual(errors, []);
    } finally {
      await ctx.close();
    }
    const mob = await b.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      offline: true,
    });
    try {
      const p = await mob.newPage();
      p.setDefaultTimeout(8000);
      await p.goto(pathToFileURL("out/drift-violet.html").href + "#zh");
      assert.equal(await p.locator("h1").innerText(), "日蚀之前");
      await p.tap("#play");
      const fire = p.locator("button[data-act=fire]");
      await fire.tap();
      await p.waitForFunction(() => window.playxStats().shots > 0);
      await p.tap("#pause");
      assert.equal(await p.evaluate(() => window.playxStats().mode), "pause");
      await p.screenshot({ path: "out/touch-menu.png" });
      await p.click("#restart");
      await p.waitForTimeout(250);
      await p.screenshot({ path: "out/touch-game.png" });
      assert.equal(await p.evaluate(() => window.playxStats().ammo), 18);
    } finally {
      await mob.close();
    }
    console.log(
      "Live model edits, GLB, observation, touch fire, pause, restart and offline failure checks passed",
    );
  }
} finally {
  await b.close();
  assert(!b.isConnected());
  fs.rmSync(dir, { recursive: true, force: true });
}
