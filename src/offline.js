import { recorder } from "./trailer.js";
import { moments, promoKit } from "./promo.js";
import { createHash } from "node:crypto";
import { translator } from "./locale.js";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { inspect, readInput, bytes, text } from "./core.js";
import { profile } from "./profile.js";

// The shipping build has its own policy. The browser guard below belongs only to the test harness.
export const policy =
  "default-src 'none'; base-uri 'none'; connect-src 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; object-src 'none'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; media-src 'self' data:";
export function seal(result, lang = "en") {
  const t = translator(lang);
  if (!result.archive)
    throw Error(
      t("Fix static errors before export", "请先修复静态检查错误，再导出"),
    );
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
  return inspect(entries, lang);
}
export function reviewPlan(plan, lang = "en") {
  const t = translator(lang);
  const steps = plan?.steps;
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > 160)
    throw Error(
      t("Provide 2–160 offline test steps", "请提供 2 至 160 步离线测试操作"),
    );
  if (plan.promo !== undefined) {
    const m = plan.promo;
    if (
      !m ||
      typeof m !== "object" ||
      Array.isArray(m) ||
      Object.keys(m).some(
        (k) =>
          !["lang", "title", "hook", "controls", "shots", "trailer"].includes(
            k,
          ),
      ) ||
      ["title", "hook", "controls"].some(
        (k) =>
          k in m &&
          (typeof m[k] !== "string" || !m[k].trim() || m[k].length > 200),
      ) ||
      ("trailer" in m && typeof m.trailer !== "boolean") ||
      ("lang" in m && !["zh", "en"].includes(m.lang)) ||
      ("shots" in m &&
        (!Array.isArray(m.shots) ||
          !m.shots.length ||
          m.shots.length > 6 ||
          new Set(m.shots).size !== m.shots.length ||
          m.shots.some(
            (k) =>
              typeof k !== "string" ||
              !/^[a-z0-9_-]{1,36}$/i.test(k) ||
              !steps.some((s) => s.capture === k),
          )))
    )
      throw Error(
        t(
          "Invalid promo metadata or missing capture",
          "宣发信息无效或缺少指定截图",
        ),
      );
  }
  const actions = [
    "click",
    "tap",
    "key",
    "down",
    "up",
    "drag",
    "touch",
    "swipe",
    "trail",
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
      throw Error(t("Unknown test step ", "未知测试操作 ") + keys);
    const [op] = keys,
      v = s[op];
    if (
      ["wait", "tick"].includes(op) &&
      (!Number.isInteger(v) || v < 1 || v > (op === "tick" ? 900 : 4000))
    )
      throw Error(t("Out of range ", "参数超出范围 ") + op);
    if (op === "tick" && !plan.fixedClock)
      throw Error(
        t("tick requires fixedClock", "使用 tick 时请启用 fixedClock"),
      );
    if (op === "expect") {
      if (
        typeof v?.selector !== "string" ||
        typeof v.text !== "string" ||
        !v.text
      )
        throw Error(
          t(
            "Expect needs a selector and visible text",
            "expect 需要选择器和可见文本",
          ),
        );
      if (interaction) asserted = true;
    }
    if (
      ["drag", "touch", "swipe"].includes(op) &&
      (!Array.isArray(v) ||
        !v.every(Number.isFinite) ||
        v.length !== (op === "touch" ? 2 : 4))
    )
      throw Error(t("Invalid pointer coordinates", "指针坐标无效"));
    if (
      op === "trail" &&
      (!Array.isArray(v) ||
        v.length < 2 ||
        v.length > 36 ||
        v.some(
          (q) =>
            !Array.isArray(q) || q.length !== 2 || !q.every(Number.isFinite),
        ))
    )
      throw Error(
        t("Trail requires 2–36 coordinate pairs", "连续触摸需要 2–36 组坐标"),
      );
    if (["tap", "touch", "swipe", "trail"].includes(op) && !plan.mobile)
      throw Error(
        t("Set mobile:true for touch actions", "触屏操作需要设置 mobile:true"),
      );
    if (actions.slice(0, 9).includes(op)) interaction = true;
  }
  if (!asserted)
    throw Error(
      t(
        "Exercise gameplay and assert an observable result after input",
        "请操作游戏，并在输入后使用 expect 验证可见结果",
      ),
    );
  if (
    plan.size &&
    (!Array.isArray(plan.size) ||
      plan.size.length !== 2 ||
      !plan.size.every((x) => Number.isInteger(x) && x >= 240 && x <= 2560))
  )
    throw Error(t("Invalid viewport", "视口尺寸无效"));
}
export async function auditFile(
  browser,
  entry,
  files,
  plan,
  lang = "en",
  collect = false,
) {
  const t = translator(lang);
  reviewPlan(plan, lang);
  const events = [];
  const admit = new Set(files.map((file) => path.resolve(file)));
  const [width, height] = plan.size || [896, 540];
  const ctx = await browser.newContext({
    viewport: { width, height },
    locale: plan.promo?.lang === "zh" ? "zh-CN" : plan.promo?.lang,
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
      events.push(t("New page", "打开了新页面"));
      page.close().catch(() => {});
    });
    p.on("pageerror", (e) =>
      events.push(t("Page error: ", "页面错误：") + e.message.slice(0, 240)),
    );
    p.on("dialog", (d) => {
      events.push(t("Dialog", "弹出对话框"));
      d.dismiss().catch(() => {});
    });
    p.on("websocket", () =>
      events.push(t("WebSocket attempt", "尝试连接 WebSocket")),
    );
    p.on("download", () =>
      events.push(t("Download attempted", "尝试下载文件")),
    );
    p.on("requestfailed", (r) =>
      events.push(t("Failed ", "加载失败 ") + r.resourceType()),
    );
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
      events.push(
        t("Out-of-package request to ", "尝试请求包外资源 ") + url.protocol,
      );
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
    const screenshots = {},
      still = Object.create(null);
    const picks =
      collect && !plan.promo?.shots?.length ? moments(plan.steps) : new Set();
    const metadata = collect
      ? await p.evaluate(() => ({
          title: document.title,
          language: document.documentElement.lang,
          description: document.querySelector('meta[name="description"]')
            ?.content,
        }))
      : {};
    const assertion = async () => {
      if (events.length) throw Error(events[0]);
      const attempts = await p.evaluate(() => window.__playxOfflineLog);
      if (!attempts || attempts.length)
        throw Error(
          t("Blocked network or navigation: ", "已阻止网络请求或跳转：") +
            attempts,
        );
      if (!admit.has(path.resolve(fileURLToPath(p.url()))))
        throw Error(t("Unexpected navigation", "出现意外页面跳转"));
    };
    const reel = collect ? recorder(plan) : null;
    const frames = (n) => p.evaluate((k) => window.__playxTick(k), n);
    if (plan.fixedClock) await frames(2);
    for (const spec of plan.steps) {
      step++;
      const [op] = Object.keys(spec),
        v = spec[op];
      if (op === "wait") await p.waitForTimeout(v);
      else if (op === "tick") {
        if (reel) await reel.advance(v, frames, p);
        else await frames(v);
      } else if (op === "expect") {
        const target = p.locator(v.selector).first();
        await target.waitFor({ state: "visible" });
        const actual = await target.innerText();
        if (!actual.includes(v.text))
          throw Error(
            t(
              `Expected “${v.text}” at ${v.selector}, got “${actual.slice(0, 140)}”`,
              `期望在 ${v.selector} 看到“${v.text}”，实际为“${actual.slice(0, 140)}”`,
            ),
          );
      } else if (op === "capture") {
        if (!/^[a-z0-9_-]{1,36}$/i.test(v))
          throw Error(t("Invalid capture name", "截图名称无效"));
        screenshots[v + ".png"] = await p.screenshot();
      } else if (op === "key") await p.keyboard.press(v);
      else if (op === "down" || op === "up") await p.keyboard[op](v);
      else if (op === "swipe" || op === "trail") {
        const client = await ctx.newCDPSession(p);
        const send = (type, x, y) =>
          client.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x == null ? [] : [{ x, y, id: 1 }],
          });
        try {
          const points = op === "trail" ? v : [v.slice(0, 2), v.slice(2)];
          await send("touchStart", ...points[0]);
          for (let j = 1; j < points.length; j++) {
            const [x, y] = points[j - 1],
              [endX, endY] = points[j];
            for (let i = 1; i <= 6; i++)
              await send(
                "touchMove",
                x + ((endX - x) * i) / 6,
                y + ((endY - y) * i) / 6,
              );
          }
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
      if (picks.has(step)) still["step-" + step] = await p.screenshot();
      await assertion();
    }
    await p.waitForTimeout(160);
    await assertion();
    if (!(await p.locator("canvas:visible").count()))
      throw Error(
        t("No visible canvas at handoff", "交付页面上没有可见的 Canvas"),
      );
    if (collect && plan.promo?.shots?.length)
      for (const k of plan.promo.shots) still[k] = screenshots[k + ".png"];
    return { screenshots, steps: step, frames: still, reel, ...metadata };
  } catch (e) {
    throw Error(
      t(
        `Offline step ${step} failed: ${e.message}`,
        `离线测试第 ${step} 步失败：${e.message}`,
      ),
    );
  } finally {
    await ctx.close();
  }
}
export async function verify(result, plan, parent, lang = "en") {
  const t = translator(lang);
  if (!result.archive)
    throw Error(t("Static preflight failed", "静态检查未通过"));
  reviewPlan(plan, lang);
  // Extract the actual new archive, not the author's development tree.
  const work = fs.mkdtempSync(path.join(parent, ".playx-check-"));
  let browser;
  try {
    const entries = readInput("game.zip", result.archive, lang);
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
      lang,
      true,
    );
    const sha256 = createHash("sha256").update(result.archive).digest("hex");
    const promo = await promoKit(browser, outcome, plan, sha256);
    return {
      promo,
      report: {
        offline: "passed-for-tested-path",
        steps: outcome.steps,
        networkAttempts: 0,
        browser: browser.version(),
        mode: plan.fixedClock ? "controlled-raf" : "real-time",
        sha256,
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
