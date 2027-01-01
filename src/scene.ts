// Checks a place a player walks through. The game answers one question about itself,
// canvas.sights(): where is each landmark in the picture, and how far is it. Everything
// else is real input and real pictures. Nothing here can move the player.
import type { Browser, CDPSession, Page } from "playwright-core";

export type Sight = {
  // Left, top, right and bottom as shares of the canvas. Missing when it is behind.
  box?: [number, number, number, number];
  // Degrees to turn right to face it. Negative turns left.
  turn: number;
  // To its nearest side, along the ground.
  metres: number;
  // Share of it that the ground does not hide.
  clear?: number;
};
export type View = { name: string; shows: string[]; least?: number };
export type Walk = { to: string; within?: number };
type Frames = (n: number, draw?: boolean) => Promise<unknown>;

export const upright: [number, number] = [390, 844];
export const views: [number, number][] = [upright, [844, 390]];

const differs = (expected: string, actual: string, message: string) =>
  Object.assign(Error(message), { expected, actual });
async function sights(page: Page, names: string[]) {
  const all = await page.evaluate(() => {
    for (const c of document.querySelectorAll("canvas")) {
      const { sights } = c as { sights?: () => Record<string, Sight> };
      if (typeof sights === "function") return sights.call(c);
    }
  });
  if (!all)
    throw Error(
      "view and walk need canvas.sights(). Call showSights from playx/vista, see playx plan --help",
    );
  for (const name of names)
    if (!Object.hasOwn(all, name))
      throw Error(
        `No landmark called ${name}. The game shows ${Object.keys(all).join(", ") || "none"}`,
      );
  return all;
}

// What is wrong with one landmark in a picture of this size.
export function framing(
  name: string,
  { box, clear = 1 }: Sight,
  [width, height]: [number, number],
  covered: number,
  least = 0.08,
) {
  if (!box) return { faults: [`${name} is behind the camera`] };
  const [left, top, right, bottom] = box;
  // A subject larger than the screen counts as whole when it fills the screen.
  const share = (a: number, b: number) =>
    Math.max(0, Math.min(1, b) - Math.max(0, a)) / Math.min(1, b - a || 1);
  const inside = share(left, right) * share(top, bottom);
  const w = Math.round((right - left) * width),
    h = Math.round((bottom - top) * height);
  const faults: string[] = [];
  if (inside < 0.6) {
    const side = [
      [-left * width, "left"],
      [-top * height, "top"],
      [(right - 1) * width, "right"],
      [(bottom - 1) * height, "bottom"],
    ] as [number, string][];
    const [far, where] = side.sort((a, b) => b[0] - a[0])[0];
    // Next to the lens the numbers run to infinity.
    const past = far > 9999 ? "far" : Math.round(far) + "px";
    faults.push(
      `only ${Math.round(inside * 100)}% of ${name} is in the picture, ${past} past the ${where}`,
    );
  } else if (Math.max(w, h) < least * Math.min(width, height))
    faults.push(`${name} is ${w}×${h}px, too small to notice`);
  if (clear < 0.5)
    faults.push(
      `the ground hides ${Math.round((1 - clear) * 100)}% of ${name}`,
    );
  if (covered > 0.5)
    faults.push(
      `text or buttons cover ${Math.round(covered * 100)}% of ${name}`,
    );
  const size =
    Math.max(w / width, h / height) > 3
      ? "larger than the picture"
      : `${w}×${h}px`;
  return { faults, seen: `${size}, ${Math.round(inside * 100)}% inside` };
}
// Share of each landmark's visible box under solid page elements.
const covers = (page: Page, boxes: (Sight["box"] | undefined)[]) =>
  page.evaluate((boxes) => {
    const canvas = [...document.querySelectorAll("canvas")].find(
      (c) => "sights" in c,
    )!;
    const plane = canvas.getBoundingClientRect();
    const rects = [...document.body.querySelectorAll("*")]
      .filter((el) => {
        if (el.contains(canvas) || el instanceof HTMLCanvasElement) return;
        if (
          !el.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          })
        )
          return;
        const look = getComputedStyle(el);
        const alpha = look.backgroundColor.match(
          /^rgba\(.*,\s*([\d.]+)\)$|\/\s*([\d.]+)\)$/,
        );
        return (
          Number(alpha?.[1] ?? alpha?.[2] ?? 1) > 0.3 ||
          look.backgroundImage !== "none" ||
          /^(img|svg|video)$/i.test(el.localName)
        );
      })
      .map((el) => el.getBoundingClientRect());
    return boxes.map((box) => {
      if (!box) return 0;
      const [l, t, r, b] = box.map((n) => Math.max(0, Math.min(1, n)));
      let under = 0;
      for (let i = 0; i < 81; i++) {
        const x =
            plane.left + plane.width * (l + ((r - l) * ((i % 9) + 0.5)) / 9),
          y =
            plane.top +
            plane.height * (t + ((b - t) * (Math.floor(i / 9) + 0.5)) / 9);
        if (
          rects.some(
            (q) => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom,
          )
        )
          under++;
      }
      return under / 81;
    });
  }, boxes);

// The camera position a plan names. Its subjects must be in the picture, large enough
// and clear of the ground and the page's own controls.
export async function view(page: Page, { name, shows, least }: View) {
  const all = await sights(page, shows);
  const { width, height } = page.viewportSize()!;
  const covered = await covers(
    page,
    shows.map((k) => all[k].box),
  );
  const parts = shows.map((k, i) =>
    framing(k, all[k], [width, height], covered[i], least),
  );
  const faults = parts.flatMap((p) => p.faults);
  if (faults.length)
    throw differs(
      `${shows.join(", ")} in view ${name} at ${width}×${height}`,
      faults.join("; "),
      `View ${name} at ${width}×${height}: ${faults.join("; ")}`,
    );
  return Object.fromEntries(shows.map((k, i) => [k, parts[i].seen!]));
}

// Turns with a drag and walks with the thumb stick, or the mouse and arrow keys, looking
// where it is going five times a second. Somebody who does not know the way would do
// the same: step aside when something is in front, and give up after a few tries.
export async function walk(
  page: Page,
  client: CDPSession | undefined,
  frames: Frames,
  { to, within = 1.5 }: Walk,
) {
  const { width, height } = page.viewportSize()!;
  const read = async () => (await sights(page, [to]))[to];
  let ticks = 0,
    // Degrees the view turns for one pixel. Learned from the first drag.
    gain = 0.3,
    down = false,
    keys: string[] = [];
  const run = async (n: number) => {
    ticks += n;
    await frames(n, false);
  };
  const touch = (type: string, x?: number, y?: number) =>
    client!.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: x === undefined ? [] : [{ x, y: y!, id: 1 }],
    });
  const release = async () => {
    if (down) await touch("touchEnd");
    down = false;
    for (const key of keys) await page.keyboard.up(key);
    keys = [];
  };
  const push = async (aside: number, ahead: number) => {
    if (client) {
      const x = width * 0.21,
        y = height * 0.74;
      if (!down) await touch("touchStart", x, y);
      down = true;
      await touch("touchMove", x + aside * 70, y - ahead * 70);
      // Chrome hands a move to the page with its next frame, which is not ours.
      await page.waitForTimeout(40);
      return;
    }
    const next = [
      ...(ahead ? ["ArrowUp"] : []),
      ...(aside ? [aside > 0 ? "ArrowRight" : "ArrowLeft"] : []),
    ];
    for (const key of keys)
      if (!next.includes(key)) await page.keyboard.up(key);
    for (const key of next)
      if (!keys.includes(key)) await page.keyboard.down(key);
    keys = next;
  };
  const drag = async (px: number) => {
    const from = width / 2 - px / 2,
      y = height * 0.3;
    if (client) {
      await touch("touchStart", from, y);
      for (let i = 1; i <= 4; i++)
        await touch("touchMove", from + (px * i) / 4, y);
      await touch("touchEnd");
    } else {
      await page.mouse.move(from, y);
      await page.mouse.down();
      await page.mouse.move(from + px, y, { steps: 4 });
      await page.mouse.up();
    }
    await run(2);
  };
  const face = async () => {
    let still = 0;
    for (let i = 0; i < 12; i++) {
      const before = (await read()).turn;
      const wish = -before / gain;
      if (Math.abs(before) < 4 || Math.abs(wish) < 10) return;
      const px = Math.sign(wish) * Math.min(Math.abs(wish), width * 0.6);
      await drag(px);
      const turned = (((await read()).turn - before + 540) % 360) - 180;
      if (Math.abs(turned) > 0.5) gain = turned / px;
      else if (++still === 2)
        throw differs(
          "a drag across the upper half turns the view",
          "the view did not turn",
          `Cannot face ${to}: dragging does not turn the view`,
        );
    }
  };
  const lost = (at: Sight, why: string) => {
    const s = (ticks / 60).toFixed(1);
    return differs(
      `within ${within} m of ${to}`,
      `${at.metres.toFixed(1)} m away after ${s} s, ${why}`,
      `Cannot walk to ${to}: ${at.metres.toFixed(1)} m away after ${s} s, ${why}`,
    );
  };
  let at = await read(),
    best = at.metres,
    idle = 0,
    detours = 0;
  const start = at.metres;
  try {
    while (at.metres > within) {
      if (ticks > 60 * 120) throw lost(at, "out of time");
      if (Math.abs(at.turn) > 6) {
        await release();
        await face();
      }
      await push(0, 1);
      await run(12);
      at = await read();
      if (at.metres < best - 0.12) {
        best = at.metres;
        idle = 0;
      } else if (++idle >= 4) {
        if (detours === 6)
          throw lost(
            at,
            start - at.metres < 0.3
              ? "no closer than at the start"
              : "something solid is in the way",
          );
        // Left and right in turn, further each time.
        await push(detours % 2 ? -1 : 1, 0);
        await run(40 + 40 * detours++);
        at = await read();
        best = at.metres;
        idle = 0;
      }
    }
  } finally {
    await release();
  }
  await run(16);
  await frames(2);
  return {
    seconds: Number((ticks / 60).toFixed(1)),
    ...(detours ? { detours } : {}),
    ticks: ticks + 2,
  };
}

// How long one frame of the opening screen takes on this computer. The game draws as usual,
// and Chrome's own timer covers everything the page sends to the graphics card. What the
// player finds later can cost several times more, so the report says which screen this is.
export async function pace(browser: Browser, url: string, touch: boolean) {
  const report: Record<string, unknown> = { of: "opening screen" };
  for (const [width, height] of views) {
    // A phone packs three pixels into one. A desktop window does not.
    const scale = touch ? 3 : 1;
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: scale,
      hasTouch: touch,
      offline: true,
      serviceWorkers: "block",
      reducedMotion: "no-preference",
    });
    try {
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        const next = window.requestAnimationFrame.bind(window);
        const log = { gpu: [] as number[], every: [] as number[], name: "" };
        const asked: WebGLQuery[] = [];
        let gl: WebGL2RenderingContext | null | undefined,
          timer: any,
          last = 0,
          busy = -1;
        Object.defineProperty(window, "__playxPace", { value: log });
        window.requestAnimationFrame = (draw) =>
          next((now) => {
            // A game may ask for several callbacks in one frame.
            if (busy === now) return draw(now);
            busy = now;
            if (!gl) {
              const c = [...document.querySelectorAll("canvas")].find(
                (c) => c.offsetWidth,
              );
              gl = c?.getContext("webgl2");
              timer = gl?.getExtension("EXT_disjoint_timer_query_webgl2");
              const about = gl?.getExtension("WEBGL_debug_renderer_info");
              if (gl)
                log.name = gl.getParameter(
                  about?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER,
                );
            }
            if (last) log.every.push(now - last);
            last = now;
            while (
              asked.length &&
              gl!.getQueryParameter(asked[0], gl!.QUERY_RESULT_AVAILABLE)
            ) {
              const q = asked.shift()!;
              if (!gl!.getParameter(timer.GPU_DISJOINT_EXT))
                log.gpu.push(gl!.getQueryParameter(q, gl!.QUERY_RESULT) / 1e6);
              gl!.deleteQuery(q);
            }
            const q = timer && gl!.createQuery();
            if (q) gl!.beginQuery(timer.TIME_ELAPSED_EXT, q);
            draw(now);
            // After the game's own microtasks, which may hold its draw calls.
            queueMicrotask(() => {
              if (!q) return;
              gl!.endQuery(timer.TIME_ELAPSED_EXT);
              asked.push(q);
            });
          });
      });
      await page.goto(url, { waitUntil: "load", timeout: 45000 });
      await page.waitForFunction(
        () => document.documentElement.dataset.playxArt !== "loading",
        undefined,
        { polling: 50, timeout: 45000 },
      );
      type Log = { gpu: number[]; every: number[]; name: string };
      const seen = () =>
        page.evaluate(
          () => (window as unknown as { __playxPace: Log }).__playxPace,
        );
      // The first frames compile shaders. A software renderer gets a time limit instead.
      await page.waitForTimeout(700);
      const skip = await seen();
      for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(150);
        if ((await seen()).every.length - skip.every.length > 90) break;
      }
      const log = await seen();
      const stats = (all: number[]) => {
        const list = all.sort((a, b) => a - b);
        if (list.length < 3) return;
        const mean = list.reduce((a, b) => a + b, 0) / list.length;
        return [mean, list[Math.floor(list.length * 0.9)]].map((n) =>
          Number(n.toFixed(1)),
        );
      };
      const gpu = stats(log.gpu.slice(skip.gpu.length)),
        every = stats(log.every.slice(skip.every.length));
      const software = /swiftshader|llvmpipe|softpipe|software/i.test(log.name);
      report.on = software
        ? "a software renderer"
        : (log.name.match(/Renderer: ([^,)]+)/)?.[1] ??
          (log.name.split(", ")[1] || log.name || "Canvas 2D"));
      if (software) report.software = true;
      report[`${width}×${height}@${scale}`] = {
        // One frame's reading means little on a software renderer.
        ...(gpu && !software ? { gpuMs: gpu[0], slowest10: gpu[1] } : {}),
        ...(every ? { everyMs: every[0] } : {}),
      };
    } finally {
      await ctx.close();
    }
  }
  return report;
}

// All views and transitions of one check on one picture, a row for each screen.
export async function sheet(
  browser: Browser,
  rows: { size: string; pictures: [string, Uint8Array][] }[],
  { most = 320, type = "png" } = {},
) {
  const ctx = await browser.newContext({ offline: true });
  try {
    const page = await ctx.newPage();
    const html = rows
      .map(
        ({ size, pictures }) =>
          `<h2>${size}</h2><div>` +
          pictures
            .map(
              ([name, png]) =>
                `<figure><img src="data:image/${type};base64,${Buffer.from(png).toString("base64")}"><figcaption>${name}</figcaption></figure>`,
            )
            .join("") +
          "</div>",
      )
      .join("");
    await page.setContent(
      `<!doctype html><style>body{margin:0;padding:12px;width:max-content;background:#17181c;color:#eee;font:14px system-ui}
      h2{font-size:15px;margin:6px 0}div{display:flex;gap:10px;align-items:end}figure{margin:0}img{max-width:${most}px;max-height:${most}px;display:block}figcaption{padding:4px 0 8px}</style>${html}`,
      { waitUntil: "load" },
    );
    return await page.locator("body").screenshot();
  } finally {
    await ctx.close();
  }
}
