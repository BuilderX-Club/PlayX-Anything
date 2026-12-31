import { chromium } from "playwright-core";
import { auditFile, seal } from "../src/offline.js";
import { readInput, inspect } from "../src/core.js";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const file = "out/canopy-classic.html";
const html = fs.readFileSync(file);
assert(!html.includes("__canopyLockDebug"));
const sealed = seal(inspect(readInput(file, html)));
assert(sealed.archive, JSON.stringify(sealed.report.issues));
const play = JSON.parse(fs.readFileSync("examples/canopy-lock/classic-offline.json"));
const expect = (text) => ({ expect: { selector: "#state", text } });
const button = { Space: "#btn-strike", KeyD: "#btn-fwd", KeyC: "#btn-camo" };
function touch(step) {
  if (step.down) return { touchDown: button[step.down] };
  if (step.up) return { touchUp: true };
  if (step.key)
    return { tap: step.key === "Space" ? "#btn-primary" : button[step.key] };
  return step;
}
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  timeout: 20000,
  chromiumSandbox: true,
});
const timeout = setTimeout(() => browser.close().catch(() => {}), 210000);
try {
  const dest = path.resolve("out/canopy-input");
  fs.mkdirSync(dest, { recursive: true });
  const url = path.join(dest, "index.html");
  fs.writeFileSync(url, readInput("game.zip", sealed.archive)[0][1]);
  for (const mobile of [true, false]) {
    const mode = mobile ? "touch" : "desktop";
    const start = mobile ? { tap: "#btn-primary" } : { key: "Space" };
    const reset = mobile ? { tap: "#btn-restart-top" } : { key: "r" };
    const pause = mobile ? { tap: "#btn-pause" } : { key: "p" };
    const steps = [
      {
        expect: {
          selector: 'body:has(canvas[data-model="ready"]) #state',
          text: "ready",
        },
      },
      start,
      { tick: 2 },
      expect("play 0/6"),
      ...(mobile
        ? [
            { touchDown: "#btn-strike" },
            { tick: 25 },
            expect("charging"),
            { touchCancel: true },
            { tick: 3 },
            expect("idle shots=0"),
            { touchDown: "#btn-fwd" },
            { touchMove: [190, 410] },
            { tick: 30 },
            { touchCancel: true },
            { tick: 10 },
            expect("1.5m"),
          ]
        : [{ key: "v" }, { key: "v" }, { key: "v" }]),
      pause,
      expect("pause"),
      pause,
      expect("play"),
      reset,
      { tick: 2 },
      expect("play 0/6"),
      mobile ? { touchDown: "#btn-fwd" } : { down: "KeyD" },
      { tick: 720 },
      { tick: 720 },
      mobile ? { touchUp: true } : { up: "KeyD" },
      expect("fail"),
      { capture: "failed" },
      reset,
      { tick: 1 },
      expect("play 0/6"),
      expect("idle shots=0"),
      ...play.steps.slice(3).map((s) => (mobile ? touch(s) : s)),
      reset,
      { tick: 1 },
      expect("play 0/6"),
    ];
    const result = await auditFile(browser, url, [url], {
      mobile,
      fixedClock: true,
      size: mobile ? [390, 844] : [1280, 720],
      steps,
    });
    for (const [key, b] of Object.entries(result.screenshots))
      fs.writeFileSync(path.join(dest, mode + "-" + key), b);
    console.log(mode, result.steps, "steps passed");
  }
} finally {
  clearTimeout(timeout);
  await browser.close();
  assert(!browser.isConnected());
}
