import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { choices, openBrowser } from "../src/browser.js";
import { compileGame } from "../dist/author.js";
import { canvasGame } from "../skills/playx-anything/scripts/stage.mjs";

test("Checks use Chrome, then Edge, then a downloaded Chromium, or the one named", async (t) => {
  const names = (wish) => choices(wish).map((c) => c.name);
  assert.deepEqual(names(""), ["Chrome", "Edge", "Chromium"]);
  assert.deepEqual(names("msedge"), ["Edge"]);
  assert.deepEqual(choices("/opt/brave"), [
    { name: "/opt/brave", executablePath: "/opt/brave" },
  ]);
  const before = process.env.PLAYX_BROWSER;
  t.after(() => {
    if (before === undefined) delete process.env.PLAYX_BROWSER;
    else process.env.PLAYX_BROWSER = before;
  });
  process.env.PLAYX_BROWSER = "/no/such/browser";
  await assert.rejects(
    openBrowser(),
    /Chrome or Microsoft Edge, or run: npx playwright-core@[\d.]+ install/,
  );
  await assert.rejects(openBrowser({}, "zh"), /没有可用来检查的浏览器/);
});

test("A game that needs the graphics card says so when the browser has none", async () => {
  const code = fs.readFileSync(
    "skills/playx-anything/assets/no-webgl.js",
    "utf8",
  );
  const run = (language, event) => {
    const shown = [],
      heard = {};
    vm.runInNewContext(code, {
      addEventListener: (kind, f) => (heard[kind] = f),
      navigator: { language },
      document: {
        createElement: () => ({ setAttribute() {} }),
        body: { append: (note) => shown.push(note.textContent) },
      },
    });
    heard[event.reason ? "unhandledrejection" : "error"](event);
    return shown;
  };
  const lost = "Error creating WebGL context.";
  assert.match(run("zh-CN", { message: lost })[0], /图形加速/);
  assert.match(run("en", { reason: Error(lost) })[0], /acceleration/);
  assert.deepEqual(run("en", { message: "x is not defined" }), []);
  assert.deepEqual(run("en", { reason: "stopped" }), []);

  const html = async (file) => (await compileGame(file)).html;
  assert((await html("examples/blank-3d/game.ts")).includes(code));
  assert(!(await html("examples/blank/game.ts")).includes(code));
  const canvas = (id) =>
    canvasGame(fs.readFileSync(`examples/${id}.js`, "utf8"));
  assert(canvas("diner").includes(code));
  assert(!canvas("grind").includes(code));
});
