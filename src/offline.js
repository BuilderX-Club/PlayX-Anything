import {
  inputOps,
  gestureOps,
  gesture,
  sceneOps,
  validateGestures,
  validatePromo,
  validateScene,
  selectPromoLanguage,
} from "./plan.js";
import { recorder } from "./trailer.js";
import { differences, moments, promoKit } from "./promo.js";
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
// What one expectation stands for in the creator's game: the intended outcome,
// a different one, or getting back through undo or restart.
export const proofs = ["success", "contrast", "reset"];
export function reviewPlan(plan, lang = "en", observing = false) {
  const t = translator(lang);
  const steps = plan?.steps;
  if (
    !Array.isArray(steps) ||
    steps.length < (observing ? 1 : 2) ||
    steps.length > (observing ? 640 : 160)
  )
    throw Error(
      observing
        ? "Provide 1–640 observation steps"
        : t(
            "Provide 2–160 offline test steps",
            "请提供 2 至 160 步离线测试操作",
          ),
    );
  if (plan.promo !== undefined && !validatePromo(plan))
    throw Error(
      t(
        "Invalid promo metadata or missing capture",
        "宣发信息无效或缺少指定截图",
      ),
    );
  if (
    plan.reducedMotion !== undefined &&
    typeof plan.reducedMotion !== "boolean"
  )
    throw Error("reducedMotion must be boolean");
  validateGestures(steps, plan.mobile);
  validateScene(steps, plan.fixedClock);
  const actions = [
    ...inputOps,
    "tick",
    "wait",
    "expect",
    "capture",
    "resize",
    "layout",
    "view",
    "film",
  ];
  let interaction = false,
    asserted = false;
  for (const s of steps) {
    const keys = Object.keys(s ?? {});
    if (keys.length !== 1 || !actions.includes(keys[0]))
      throw Error(
        t("Unknown test step ", "未知测试操作 ") +
          keys +
          (keys.includes("proves")
            ? t('. Put "proves" inside expect', "。请把 proves 写进 expect")
            : ""),
      );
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
    if (
      op === "resize" &&
      (!Array.isArray(v) ||
        v.length !== 2 ||
        !v.every((n) => Number.isInteger(n) && n >= 240 && n <= 2560))
    )
      throw Error("Invalid resize");
    if (
      op === "layout" &&
      v !== true &&
      (!Array.isArray(v) ||
        !v.length ||
        v.length > 32 ||
        v.some((x) => typeof x !== "string" || !x.trim()))
    )
      throw Error("Specify visible controls for layout");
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
      if (v.proves !== undefined && !proofs.includes(v.proves))
        throw Error(
          t("proves is one of ", "proves 可选值为 ") + proofs.join(", "),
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
    if (inputOps.includes(op)) interaction = true;
  }
  if (!asserted && !observing)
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
const pointed = (op, v) =>
  Array.isArray(v) &&
  ["touch", "swipe", "trail", "drag", "touchDown", "touchMove"].includes(op);
// Runs in the page. Remember which element a point hit and where inside it.
function placeOf(v) {
  const flat = v.flat();
  const el =
    document.elementFromPoint(flat[0], flat[1]) ?? document.documentElement;
  const path = [];
  for (let n = el; n.parentElement; n = n.parentElement)
    path.unshift([...n.parentElement.children].indexOf(n));
  const b = el.getBoundingClientRect();
  return {
    path,
    pairs: Array.isArray(v[0]),
    at: flat.map((n, i) =>
      i % 2 ? (n - b.top) / b.height : (n - b.left) / b.width,
    ),
  };
}
function placeAt({ path, pairs, at }) {
  let el = document.documentElement;
  for (const i of path) el = el?.children[i];
  if (!el) throw Error("The control is missing at this size");
  const b = el.getBoundingClientRect();
  const flat = at.map((n, i) =>
    i % 2 ? b.top + n * b.height : b.left + n * b.width,
  );
  return pairs
    ? flat.flatMap((n, i) => (i % 2 ? [[flat[i - 1], n]] : []))
    : flat;
}
export async function auditFile(
  browser,
  entry,
  files,
  plan,
  lang = "en",
  collect = false,
  observation = /** @type {{selector:string,locale?:string,hash?:string}|null} */ (
    null
  ),
  // watch requires the first input to change its state text. aim replays pointer
  // steps at the same place inside the same element at another size. explore
  // replaces the plan with a caller that drives the guarded page. reel records with its
  // own cuts, at scale pixels for each page pixel.
  probe = /** @type {{watch?:boolean,record?:Map<number,object>,aim?:Map<number,object>,explore?:Function,reel?:ReturnType<typeof recorder>,scale?:number}} */ ({}),
) {
  const t = translator(lang);
  if (!probe.explore) reviewPlan(plan, lang, !!observation && !collect);
  const events = [];
  const admit = new Set(files.map((file) => path.resolve(file)));
  const [width, height] = plan.size || [896, 540];
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: probe.scale ?? 1,
    locale:
      observation?.locale ??
      (plan.promo?.lang === "zh" ? "zh-CN" : plan.promo?.lang),
    hasTouch: !!plan.mobile,
    offline: true,
    acceptDownloads: false,
    serviceWorkers: "block",
    reducedMotion: plan.reducedMotion === false ? "no-preference" : "reduce",
  });
  let step = 0,
    p;
  const differs = (expected, actual, message) =>
    Object.assign(Error(message), { expected, actual });
  try {
    p = await ctx.newPage();
    p.setDefaultTimeout(6500);
    ctx.on("page", (page) => {
      events.push(t("New page", "打开了新页面"));
      page.close().catch(() => {});
    });
    p.on("pageerror", (e) => {
      // Name the first frame without the local directory.
      const frame = e.stack?.match(/^\s*at .*$/m)?.[0].trim() ?? "";
      events.push(
        t("Page error: ", "页面错误：") +
          e.message.slice(0, 240) +
          (frame && " · " + frame.replace(/file:\/\/\S*\//, "").slice(0, 160)),
      );
    });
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
    const start = pathToFileURL(path.resolve(entry));
    if (observation?.hash) start.hash = observation.hash;
    if (plan.promo?.translations) start.hash = plan.promo.lang;
    // Headless Linux runners can be busy compiling the first WebGL scene
    // after load. Bound startup separately from the per-action timeout.
    const startupTimeout = process.env.GITHUB_ACTIONS === "true" ? 45000 : 0;
    await p.goto(start.href, {
      waitUntil: "load",
      timeout: startupTimeout || 16000,
    });
    // Asset decoding is asynchronous even for data URLs. Keep the replay clock
    // at zero until the scene has had a chance to bind the first input.
    await p.waitForFunction(
      () => document.documentElement.dataset.playxArt !== "loading",
      undefined,
      { polling: 15, timeout: startupTimeout || 8000 },
    );
    if (plan.promo?.translations) {
      const pageLanguage = await p.evaluate(
        () => document.documentElement.lang,
      );
      if (pageLanguage.split(/[-_]/)[0].toLowerCase() !== plan.promo.lang)
        throw Error(
          t(
            "Player language differs from approved promo copy",
            "游戏界面与宣发文案语言不一致",
          ),
        );
    }
    const captureFrame = () =>
      p.screenshot({ timeout: startupTimeout || 6500 });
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
    const reel = probe.reel ?? (collect ? recorder(plan) : null);
    // A long walk needs no pictures. playx/vista then moves everything but skips drawing.
    const frames = (n, draw = true) =>
      p.evaluate(
        ([k, paint]) => {
          document.documentElement.dataset.playxPaint = paint;
          window.__playxTick(k);
        },
        [n, draw ? "on" : "hold"],
      );
    const seen = {
      views: /** @type {Record<string,object>} */ ({}),
      walks: /** @type {Record<string,object>} */ ({}),
      films: /** @type {Record<string,object>} */ ({}),
    };
    if (plan.fixedClock) await frames(2);
    if (
      await p.evaluate(
        () =>
          document.documentElement.dataset.playxArt === "decoded" &&
          document.querySelector("#state")?.textContent?.trim() === "loading",
      )
    ) {
      await p.waitForFunction(
        () =>
          document.querySelector("#state")?.textContent?.trim() !== "loading",
        undefined,
        { polling: 15, timeout: 6500 },
      );
      if (plan.fixedClock) await frames(2);
    }
    if (probe.explore) {
      const found = await probe.explore({ page: p, frames, assertion });
      await assertion();
      return found;
    }
    const layouts = [];
    let finger, first;
    const opening = collect ? await captureFrame() : undefined;
    for (const spec of plan.steps) {
      step++;
      const [op] = Object.keys(spec);
      let v = spec[op];
      if (pointed(op, v)) {
        const at = probe.aim?.get(step);
        if (at) v = await p.evaluate(placeAt, at);
        else probe.record?.set(step, await p.evaluate(placeOf, v));
      }
      if (probe.watch && !first && inputOps.includes(op)) {
        const next = plan.steps.slice(step).find((s) => s.expect)?.expect;
        if (next)
          first = {
            step,
            input: spec,
            selector: next.selector,
            before: await p.locator(next.selector).first().innerText(),
          };
      }
      if (op === "resize") {
        // Viewport emulation can return before Chrome dispatches resize. Do not
        // allow an old orientation's cancellation to consume the next gesture.
        const prior = p.viewportSize();
        if (prior.width !== v[0] || prior.height !== v[1]) {
          const settled = await p.evaluateHandle(() => {
            const seen = { resize: false };
            window.addEventListener(
              "resize",
              () => {
                seen.resize = true;
              },
              { once: true },
            );
            return seen;
          });
          try {
            await p.setViewportSize({ width: v[0], height: v[1] });
            await p.waitForFunction((seen) => seen.resize, settled, {
              polling: 15,
              timeout: 4000,
            });
          } finally {
            await settled.dispose();
          }
        }
      } else if (op === "layout") {
        const faults = await p.evaluate((selectors) => {
          const bad = [];
          // true means everything a player can currently see and use.
          const auto = selectors === true;
          const outside = (b) =>
            Object.entries({
              left: -b.left,
              top: -b.top,
              right: b.right - innerWidth,
              bottom: b.bottom - innerHeight,
            })
              .filter(([, n]) => n > 0.5)
              .map(([side, n]) => ` ${side} +${Math.round(n)}px`)
              .join("");
          if (auto)
            selectors = [
              "canvas,button,a[href],input,select,textarea,[role=button]",
            ];
          for (const selector of selectors) {
            const nodes = [...document.querySelectorAll(selector)].filter(
              (el) =>
                !auto ||
                el.checkVisibility({
                  opacityProperty: true,
                  visibilityProperty: true,
                }),
            );
            if (!nodes.length)
              bad.push((auto ? "Visible controls" : selector) + " missing");
            for (const el of nodes) {
              const b = el.getBoundingClientRect();
              const id = el.id
                ? "#" + el.id
                : auto
                  ? el.localName +
                    (el.textContent.trim()
                      ? ` “${el.textContent.trim().slice(0, 24)}”`
                      : "")
                  : selector;
              // A visually hidden native control keeps its label as the target.
              if (auto && b.width <= 1 && b.height <= 1) continue;
              if (
                !b.width ||
                !b.height ||
                b.left < -0.5 ||
                b.top < -0.5 ||
                b.right > innerWidth + 0.5 ||
                b.bottom > innerHeight + 0.5
              )
                bad.push(id + " outside viewport" + outside(b));
              else if (auto) continue;
              else if (
                !el.checkVisibility({
                  opacityProperty: true,
                  visibilityProperty: true,
                })
              )
                bad.push(id + " hidden");
              else if (
                !el.contains(
                  document.elementFromPoint(
                    b.x + b.width / 2,
                    b.y + b.height / 2,
                  ),
                )
              )
                bad.push(id + " covered at centre");
            }
          }
          return bad;
        }, v);
        layouts.push({
          step,
          size: p.viewportSize(),
          selectors: v,
          faults,
          scene: await p.evaluate(
            () =>
              document.querySelector("canvas")?.getBoundingClientRect().width,
          ),
        });
        if (faults.length && !observation) {
          const { width, height } = p.viewportSize();
          throw differs(
            `Controls inside ${width}×${height}`,
            faults.slice(0, 6).join("; "),
            t(
              `At ${width}×${height}: ${faults[0]}`,
              `${width}×${height} 下控件不可用：${faults[0]}`,
            ),
          );
        }
        if (faults.length)
          screenshots["layout-" + step + ".png"] = await captureFrame();
      } else if (Object.hasOwn(sceneOps, op)) {
        const scene = await import("../dist/scene.js");
        if (op === "view") {
          // The picture comes first, so a fault has something to look at.
          screenshots[v.name + ".png"] = await captureFrame();
          seen.views[v.name] = await scene.view(p, v);
        } else if (op === "walk") {
          if (plan.mobile) finger ??= await ctx.newCDPSession(p);
          seen.walks[step] = {
            to: v.to,
            ...(await scene.walk(p, finger, frames, v)),
          };
        } else {
          const shots = v.shots ?? 5,
            reelOf = [await captureFrame()];
          for (let i = 1; i <= shots; i++) {
            if (reel) await reel.advance(v.ticks / shots, frames, p);
            else await frames(v.ticks / shots);
            const png = await captureFrame();
            reelOf.push(png);
            screenshots[`${v.name}-${i}.png`] = png;
          }
          // How far each picture has come from the one before the change.
          const moved = (await differences(p, reelOf))
            .slice(1)
            .map((d) => Number(d.change.toFixed(3)));
          if (Math.max(...moved) < 0.002)
            throw differs(
              "a visible change during film " + v.name,
              "all pictures look alike",
              t(
                `Nothing visible changes in film ${v.name}`,
                `取帧 ${v.name} 期间画面没有变化`,
              ),
            );
          seen.films[v.name] = moved;
        }
      } else if (gestureOps.includes(op)) {
        finger ??= await ctx.newCDPSession(p);
        await gesture(p, finger, op, v);
      } else if (op === "wait") await p.waitForTimeout(v);
      else if (op === "tick") {
        if (reel) await reel.advance(v, frames, p);
        else await frames(v);
      } else if (op === "expect") {
        const target = p.locator(v.selector).first();
        await target.waitFor({ state: "visible" }).catch(() => {
          throw differs(
            v.selector + " visible",
            "missing or hidden",
            t(
              `${v.selector} is missing or hidden`,
              `找不到可见的 ${v.selector}`,
            ),
          );
        });
        const actual = await target.innerText();
        if (first && first.after === undefined && v.selector === first.selector)
          first.after = actual;
        if (first?.after === first?.before && first)
          throw differs(
            `${v.selector} changes after ${JSON.stringify(first.input)}`,
            actual.slice(0, 400),
            t(
              `The first input changed nothing in ${v.selector}`,
              `首次操作后 ${v.selector} 没有变化`,
            ),
          );
        if (!actual.includes(v.text))
          throw differs(
            v.text,
            actual.slice(0, 400),
            t(
              `Expected “${v.text}” at ${v.selector}, got “${actual.slice(0, 140)}”`,
              `期望在 ${v.selector} 看到“${v.text}”，实际为“${actual.slice(0, 140)}”`,
            ),
          );
      } else if (op === "capture") {
        if (!/^[a-z0-9_-]{1,36}$/i.test(v))
          throw Error(t("Invalid capture name", "截图名称无效"));
        screenshots[v + ".png"] = await captureFrame();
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
      if (picks.has(step)) still["step-" + step] = await captureFrame();
      await assertion();
    }
    if (finger) await finger.detach();
    await p.waitForTimeout(160);
    await assertion();
    if (!(await p.locator("canvas:visible").count()))
      throw Error(
        t("No visible canvas at handoff", "交付页面上没有可见的 Canvas"),
      );
    if (collect && plan.promo?.shots?.length)
      for (const k of plan.promo.shots) still[k] = screenshots[k + ".png"];
    if (collect && plan.promo?.hero)
      still[plan.promo.hero] = screenshots[plan.promo.hero + ".png"];
    if (observation) {
      const node = p.locator(observation.selector);
      await node.waitFor({ state: "visible" });
      const observed = (await node.innerText()).trim();
      if (!observed || observed.length > 1024)
        throw Error("Choose a concise state observation");
      const image = await captureFrame();
      await assertion();
      return {
        screenshots,
        steps: step,
        frames: still,
        reel,
        ...metadata,
        observed,
        layouts,
        image,
      };
    }
    const artwork = plan.promo?.theme?.artwork
      ? await p.evaluate(() =>
          document.querySelector("img[data-playx-cover]")?.getAttribute("src"),
        )
      : null;
    return {
      screenshots,
      steps: step,
      frames: still,
      reel,
      artwork,
      opening,
      first,
      layouts,
      scene: seen,
      ...metadata,
    };
  } catch (e) {
    const [first] = e.message.split("\n");
    const failure = {
      step,
      // The plan replays up to here. This is the action to look at first.
      lastInput: plan.steps
        .slice(0, step)
        .findLast((s) => inputOps.includes(Object.keys(s)[0])),
      at: step ? { [`steps[${step - 1}]`]: plan.steps[step - 1] } : "load",
      expected: e.expected,
      actual: e.actual ?? first,
      log: e.message === first ? undefined : e.message,
      events,
    };
    throw Object.assign(
      Error(
        t(
          `Offline step ${step} failed: ${first}`,
          `离线测试第 ${step} 步失败：${first}`,
        ),
      ),
      {
        failure,
        screenshot: await p?.screenshot({ timeout: 3000 }).catch(() => null),
      },
    );
  } finally {
    await ctx.close();
  }
}
export async function verify(result, plan, parent, lang = "en", probe = {}) {
  const t = translator(lang);
  if (!result.archive)
    throw Error(t("Static preflight failed", "静态检查未通过"));
  reviewPlan(plan, lang);
  plan = selectPromoLanguage(plan, process.env.PLAYX_PLAYER_LANG);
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
      null,
      probe,
    );

    const sha256 = createHash("sha256").update(result.archive).digest("hex");
    let promo, promoStatus;
    try {
      promo = await promoKit(browser, outcome, plan, sha256);
      const m = JSON.parse(promo["manifest.json"]);
      promoStatus = {
        cards: "ready",
        ...(plan.promo?.translations ? { lang: m.lang } : {}),
        hero: m.hero,
        preview: m.preview,
      };
    } catch (error) {
      console.warn("Promo incomplete:", error.message);
      promoStatus = { cards: "failed", preview: "skipped" };
    }
    return {
      promo,
      report: {
        promo: promoStatus,
        offline: "passed-for-tested-path",
        steps: outcome.steps,
        ...(plan.steps.some((s) => Object.keys(sceneOps).some((k) => k in s))
          ? { scene: outcome.scene }
          : {}),
        playerLanguage: plan.promo?.translations ? outcome.language : undefined,
        reducedMotion: plan.reducedMotion !== false,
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
