import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { inspect, readInput, bytes, text } from "./core.js";
import { profile } from "./profile.js";

// The shipping build has its own policy. The browser guard below belongs only to the test harness.
export const policy =
  "default-src 'none'; base-uri 'none'; connect-src 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; media-src 'self' data:";
export function seal(result) {
  if (!result.archive) throw Error("Fix static errors before export");
  const meta =
    '<meta http-equiv="Content-Security-Policy" content="' + policy + '">';
  const entries = Array.from(result.files, ([id, raw]) => {
    if (!/\.html?$/i.test(id)) return [id, raw];
    const html = text(raw);
    if (html.startsWith(meta) || html.substring(0, 300).includes(meta))
      return [id, raw];
    const prologue = html.match(
      /^\s*(?:<!doctype\s+html\s*>\s*)?(?:<html(?:\s+[^>]*)?>\s*)?(?:<head(?:\s+[^>]*)?>\s*)?/i,
    )[0];
    return [id, bytes(prologue + meta + html.slice(prologue.length))];
  });
  return inspect(entries);
}
export function reviewPlan(plan) {
  const steps = plan?.steps;
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 160)
    throw Error("Provide 2–160 offline test steps");
  const actions = [
    "click",
    "tap",
    "key",
    "down",
    "up",
    "drag",
    "touch",
    "swipe",
    "tick",
    "wait",
    "expect",
    "capture",
  ];
  let interaction = false,
    asserted = false;
  for (const s of steps) {
    const keys = Object.keys(s);
    if (keys.length !== 1 || !actions.includes(keys[0]))
      throw Error("Unknown test step " + keys);
    const [op] = keys,
      v = s[op];
    if (
      ["wait", "tick"].includes(op) &&
      (!Number.isInteger(v) || v < 1 || v > (op === "tick" ? 900 : 4000))
    )
      throw Error("Out of range " + op);
    if (op === "tick" && !plan.fixedClock)
      throw Error("tick requires fixedClock");
    if (op === "expect") {
      if (
        typeof v?.selector !== "string" ||
        typeof v.text !== "string" ||
        !v.text
      )
        throw Error("Expect needs a selector and visible text");
      if (interaction) asserted = true;
    }
    if (
      ["drag", "touch", "swipe"].includes(op) &&
      (!Array.isArray(v) ||
        !v.every(Number.isFinite) ||
        v.length !== (op === "touch" ? 2 : 4))
    )
      throw Error("Invalid pointer coordinates");
    if (["tap", "touch", "swipe"].includes(op) && !plan.mobile)
      throw Error("Set mobile:true for touch actions");
    if (actions.slice(0, 8).includes(op)) interaction = true;
  }
  if (!asserted)
    throw Error(
      "Exercise gameplay and assert an observable result after input",
    );
  if (
    plan.size &&
    (!Array.isArray(plan.size) ||
      plan.size.length !== 2 ||
      !plan.size.every((x) => Number.isInteger(x) && x >= 240 && x <= 2560))
  )
    throw Error("Invalid viewport");
}
export async function auditFile(browser, entry, files, plan) {
  reviewPlan(plan);
  const events = [];
  const admit = new Set(files.map((file) => path.resolve(file)));
  const [width, height] = plan.size || [896, 540];
  const ctx = await browser.newContext({
    viewport: { width, height },
    hasTouch: !!plan.mobile,
    offline: true,
    acceptDownloads: false,
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  let step = 0;
  try {
    const p = await ctx.newPage();
    p.setDefaultTimeout(6500);
    ctx.on("page", (page) => {
      events.push("New page");
      page.close().catch(() => {});
    });
    p.on("pageerror", (e) =>
      events.push("Page error: " + e.message.slice(0, 240)),
    );
    p.on("dialog", (d) => {
      events.push("Dialog");
      d.dismiss().catch(() => {});
    });
    p.on("websocket", () => events.push("WebSocket attempt"));
    p.on("download", () => events.push("Download attempted"));
    p.on("requestfailed", (r) => events.push("Failed " + r.resourceType()));
    p.on("console", (msg) => {
      if (msg.type() === "error") events.push(msg.text().slice(0, 200));
    });
    await ctx.route("**/*", (r) => {
      const url = new URL(r.request().url());
      if (
        url.protocol === "file:" &&
        admit.has(path.resolve(fileURLToPath(url)))
      )
        return r.continue();
      events.push("Out-of-package request to " + url.protocol);
      return r.abort();
    });
    await p.addInitScript((fixed) => {
      const log = [];
      Object.defineProperty(window, "__playxOfflineLog", {
        get: () => log.slice(),
      });
      const stop = (key) =>
        function () {
          log.push(key);
          throw Error(key + " unavailable during offline test");
        };
      for (const key of [
        "fetch",
        "WebSocket",
        "XMLHttpRequest",
        "WebTransport",
        "EventSource",
        "RTCPeerConnection",
        "Worker",
        "SharedWorker",
        "open",
      ]) {
        Object.defineProperty(window, key, {
          value: stop(key),
          writable: false,
          configurable: false,
        });
      }
      Object.defineProperty(navigator, "sendBeacon", { value: stop("beacon") });
      document.addEventListener("securitypolicyviolation", (e) =>
        log.push("CSP " + e.violatedDirective),
      );
      if (fixed) {
        // Deterministic frames, including long transitions. Other clocks retain normal semantics.
        let now = performance.now(),
          id = 0;
        const q = new Map();
        window.requestAnimationFrame = (fn) => {
          q.set(++id, fn);
          return id;
        };
        window.cancelAnimationFrame = (n) => q.delete(n);
        Object.defineProperty(window, "__playxTick", {
          value: (n) => {
            for (let i = 0; i < n; i++) {
              const fns = Array.from(q.values());
              q.clear();
              now = Math.max(now, 0) + 1000 / 60;
              for (const fn of fns) fn(now);
            }
          },
        });
      }
    }, !!plan.fixedClock);
    await p.goto(pathToFileURL(path.resolve(entry)).href, {
      waitUntil: "load",
      timeout: 16000,
    });
    const screenshots = {};
    const assertion = async () => {
      if (events.length) throw Error(events[0]);
      const attempts = await p.evaluate(() => window.__playxOfflineLog);
      if (!attempts || attempts.length)
        throw Error("Blocked network or navigation: " + attempts);
      if (!admit.has(path.resolve(fileURLToPath(p.url()))))
        throw Error("Unexpected navigation");
    };
    const frames = (n) => p.evaluate((k) => window.__playxTick(k), n);
    if (plan.fixedClock) await frames(2);
    for (const spec of plan.steps) {
      step++;
      const [op] = Object.keys(spec),
        v = spec[op];
      if (op === "wait") await p.waitForTimeout(v);
      else if (op === "tick") await frames(v);
      else if (op === "expect") {
        const target = p.locator(v.selector).first();
        await target.waitFor({ state: "visible" });
        const actual = await target.innerText();
        if (!actual.includes(v.text))
          throw Error(
            "Expected “" +
              v.text +
              "” at " +
              v.selector +
              ", got “" +
              actual.slice(0, 140) +
              "”",
          );
      } else if (op === "capture") {
        if (!/^[a-z0-9_-]{1,36}$/i.test(v)) throw Error("Invalid capture name");
        screenshots[v + ".png"] = await p.screenshot();
      } else if (op === "key") await p.keyboard.press(v);
      else if (op === "down" || op === "up") await p.keyboard[op](v);
      else if (op === "swipe") {
        const client = await ctx.newCDPSession(p);
        const send = (type, x, y) =>
          client.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x == null ? [] : [{ x, y, id: 1 }],
          });
        try {
          await send("touchStart", v[0], v[1]);
          for (let i = 1; i <= 6; i++)
            await send(
              "touchMove",
              v[0] + ((v[2] - v[0]) * i) / 6,
              v[1] + ((v[3] - v[1]) * i) / 6,
            );
          await send("touchEnd");
        } finally {
          await client.detach();
        }
      } else if (op === "drag") {
        await p.mouse.move(v[0], v[1]);
        await p.mouse.down();
        await p.mouse.move(v[2], v[3], { steps: 6 });
        await p.mouse.up();
      } else if (op === "touch") await p.touchscreen.tap(...v);
      else await p.locator(v)[op]();
      await assertion();
    }
    await p.waitForTimeout(160);
    await assertion();
    if (!(await p.locator("canvas:visible").count()))
      throw Error("No visible canvas at handoff");
    return { screenshots, steps: step };
  } catch (e) {
    throw Error("Offline step " + step + " failed: " + e.message);
  } finally {
    await ctx.close();
  }
}
export async function verify(result, plan, parent) {
  if (!result.archive) throw Error("Static preflight failed");
  reviewPlan(plan);
  // Extract the actual new archive, not the author's development tree.
  const work = fs.mkdtempSync(path.join(parent, ".playx-check-"));
  let browser;
  try {
    const entries = readInput("game.zip", result.archive);
    const files = entries.map(([name, data]) => {
      const file = path.join(work, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, data, { flag: "wx" });
      return file;
    });
    const { chromium } = await import("playwright-core");
    browser = await chromium.launch({
      channel: "chrome",
      headless: true,
      chromiumSandbox: true,
      timeout: 17000,
    });
    const outcome = await auditFile(
      browser,
      path.join(work, profile.entry),
      files,
      plan,
    );
    return {
      report: {
        offline: "passed-for-tested-path",
        steps: outcome.steps,
        networkAttempts: 0,
        browser: browser.version(),
        mode: plan.fixedClock ? "controlled-raf" : "real-time",
        sha256: createHash("sha256").update(result.archive).digest("hex"),
      },
      screenshots: outcome.screenshots,
    };
  } finally {
    try {
      await browser?.close();
    } finally {
      fs.rmSync(work, { recursive: true, force: true });
    }
  }
}
