// Black-box evaluator, the same for every group. Real keys and touches, state read
// from #state, offline. It knows nothing about how a delivery was built.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  chromium,
  type Browser,
  type CDPSession,
  type Page,
} from "playwright-core";
import type { Need } from "./prompts.js";

declare global {
  interface Window {
    __heard: number;
    __max: number;
  }
  interface AudioDestinationNode {
    __tap?: AnalyserNode;
  }
}

type Size = [number, number];
type State = Record<string, string | number>;
type Opened = Awaited<ReturnType<typeof open>>;
export type Level = {
  level: number;
  begins: boolean;
  undo: boolean;
  reset: boolean;
  hint: boolean;
  solved: boolean;
  next?: boolean;
};
export type Followed = {
  status: string | number | undefined;
  ships: (string | number)[];
  seconds: number;
  litShare: number;
};
export type Walked = {
  arrived: boolean;
  seconds: number;
  metres: number;
};
export type Report = {
  fatal?: string;
  stateText?: string | null;
  start?: string | null;
  sound?: number;
  keyboard?: { levels: Level[]; pass?: boolean };
  touch?:
    { cells: number; undo: boolean; reset: boolean; points: object } | Followed;
  rotate?: { right: number; stopsOnRelease: boolean; left: number };
  idle?: string | number | undefined;
  restart?: boolean;
  keys?: Followed;
  missSecond?: Followed;
  peak?: { on: number; muted?: number };
  soundsStartedWhileMuted?: number;
  sizes?: Record<string, { overflow: boolean; cells?: number }>;
  place?: {
    walk: Walked;
    ringsFromAfar: boolean;
    bell: boolean;
    // Share of the picture that changed after the bell, against standing still before it.
    answer: { still: number; seconds: number[]; changed: number[] };
    restart: boolean;
    touchWalk: Walked;
    touchLook: number;
    touchBell: number | null;
  };
  rotation?: {
    kept: boolean;
    fitsBefore: boolean;
    fitsAfter: boolean;
    cells?: number;
    turns?: { left: number; right: number };
  };
  pageErrors?: string[];
  networkRequests?: string[];
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let browser: Browser, url: string, out: string;
const errors = new Set<string>(),
  requests = new Set<string>();

async function open(size: Size = [390, 844]) {
  const ctx = await browser.newContext({
    viewport: { width: size[0], height: size[1] },
    hasTouch: true,
    offline: true,
  });
  await ctx.addInitScript(() => {
    window.__heard = 0;
    for (const T of [window.OscillatorNode, window.AudioBufferSourceNode]) {
      const start = T.prototype.start;
      T.prototype.start = function (this: OscillatorNode, ...a: []) {
        window.__heard++;
        return start.apply(this, a);
      };
    }
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      window.__heard++;
      return play.apply(this);
    };
  });
  // Listen to what reaches the speakers: a muted game may still start sources.
  await ctx.addInitScript(() => {
    if (!window.AudioNode) return;
    type Loose = (this: AudioNode, ...a: unknown[]) => unknown;
    const connect = AudioNode.prototype.connect as unknown as Loose,
      disconnect = AudioNode.prototype.disconnect as unknown as Loose,
      taps: AnalyserNode[] = [];
    const tapOf = (end: AudioDestinationNode) => {
      if (!end.__tap) {
        end.__tap = end.context.createAnalyser();
        end.__tap.fftSize = 2048;
        connect.call(end.__tap, end);
        taps.push(end.__tap);
      }
      return end.__tap;
    };
    const proto = AudioNode.prototype as unknown as {
      connect: Loose;
      disconnect: Loose;
    };
    proto.connect = function (to, ...rest) {
      if (!(to instanceof AudioDestinationNode))
        return connect.call(this, to, ...rest);
      connect.call(this, tapOf(to), ...rest);
      return to;
    };
    proto.disconnect = function (to, ...rest) {
      return to === undefined
        ? disconnect.call(this)
        : disconnect.call(
            this,
            to instanceof AudioDestinationNode ? tapOf(to) : to,
            ...rest,
          );
    };
    window.__max = 0;
    const data = new Float32Array(2048);
    setInterval(() => {
      for (const tap of taps) {
        // A closed context keeps its last samples, such as after a game restarts its sound.
        if (tap.context.state !== "running") continue;
        tap.getFloatTimeDomainData(data);
        for (const v of data)
          window.__max = Math.max(window.__max, Math.abs(v));
      }
    }, 20);
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.add(e.message.slice(0, 160)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.add(m.text().slice(0, 160));
  });
  page.on("request", (r) => {
    if (!/^(file|data|blob):/.test(r.url()))
      requests.add(r.url().slice(0, 100));
  });
  await page.goto(url, { waitUntil: "load" });
  await sleep(1500);
  const touch: CDPSession = await ctx.newCDPSession(page);
  return { ctx, page, touch, size };
}

const text = (page: Page) =>
  page.evaluate(
    () => document.getElementById("state")?.textContent?.trim() ?? null,
  );
async function state(page: Page): Promise<State | null> {
  const s = await text(page);
  return s
    ? Object.fromEntries(
        [...s.matchAll(/(\w+)=([\w.-]+)/g)].map((m) => [
          m[1]!,
          /^-?\d/.test(m[2]!) ? Number(m[2]) : m[2]!,
        ]),
      )
    : null;
}
const board = (s: State | null) => Number(s?.board);
const shot = (name: string) => ({ path: path.join(out, name) });
const overflows = (page: Page) =>
  page.evaluate(() => {
    const root = document.scrollingElement!;
    return (
      root.scrollWidth > innerWidth + 1 || root.scrollHeight > innerHeight + 1
    );
  });

// Every canvas lies inside the window. A picture that sticks out is cut off.
const fits = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("canvas")].every((c) => {
      const r = c.getBoundingClientRect();
      return (
        !r.width || (r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1)
      );
    }),
  );
// Turn the phone twice in the middle of a game.
async function rotate(page: Page) {
  for (const [width, height] of [
    [844, 390],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    await sleep(1200);
  }
}

// ---- tiles ----
export const mask = (i: number) =>
  [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].reduce((bits, [dr, dc]) => {
    const r = Math.floor(i / 3) + dr!,
      c = (i % 3) + dc!;
    return r >= 0 && r < 3 && c >= 0 && c < 3
      ? bits | (1 << (r * 3 + c))
      : bits;
  }, 0);

// Shortest presses from the white board, found without looking at any delivery.
export function solve(target: number) {
  const from = new Map<number, [number, number] | null>([[0, null]]);
  for (const queue = [0]; queue.length;) {
    const s = queue.shift()!;
    for (let i = 0; i < 9; i++) {
      const n = s ^ mask(i);
      if (!from.has(n)) {
        from.set(n, [s, i]);
        queue.push(n);
      }
    }
  }
  const presses: number[] = [];
  for (let s = target; from.get(s); s = from.get(s)![0])
    presses.unshift(from.get(s)![1]);
  return presses;
}
export const targets = [186, 427, 491, 327, 256];

async function key(page: Page, name: string, wait = 450) {
  await page.keyboard.press(name);
  await sleep(wait);
}
// A title screen is allowed. Get to a state where key 1 flips the first cell.
async function begin(page: Page) {
  const ways: [string, () => Promise<void>][] = [
    ["direct", async () => {}],
    ["enter", () => key(page, "Enter", 800)],
    [
      "tap",
      async () => {
        const s = page.viewportSize()!;
        await page.touchscreen.tap(s.width / 2, s.height * 0.7);
        await sleep(900);
      },
    ],
  ];
  for (const [how, act] of ways) {
    await act();
    const a = await state(page);
    if (!a) continue;
    await key(page, "1");
    const b = await state(page);
    if (b && (board(a) ^ board(b)) === mask(0)) {
      await key(page, "r");
      return how;
    }
  }
  return null;
}
const pixels = async (page: Page) =>
  (await page.screenshot()).toString("base64");
// Share of pixels that changed clearly between two pictures.
const differ = (page: Page, a: string, b: string) =>
  page.evaluate(
    async (sources) => {
      const data: Uint8ClampedArray[] = [];
      for (const source of sources) {
        const image = new Image();
        image.src = "data:image/png;base64," + source;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const g = canvas.getContext("2d")!;
        g.drawImage(image, 0, 0);
        data.push(g.getImageData(0, 0, image.width, image.height).data);
      }
      const [x, y] = data as [Uint8ClampedArray, Uint8ClampedArray];
      let n = 0;
      for (let i = 0; i < x.length; i += 4)
        if (
          Math.abs(x[i]! - y[i]!) +
            Math.abs(x[i + 1]! - y[i + 1]!) +
            Math.abs(x[i + 2]! - y[i + 2]!) >
          40
        )
          n++;
      return n / (x.length / 4);
    },
    [a, b],
  );
// Every grid point of the page, nearest the middle first.
const grid = (width: number, height: number, step: number) => {
  const at: Size[] = [];
  for (let y = 16; y < height; y += step)
    for (let x = 16; x < width; x += step) at.push([x, y]);
  const far = ([x, y]: Size) => Math.hypot(x - width / 2, y - height / 2);
  return at.sort((a, b) => far(a) - far(b));
};
async function cellsByTouch({ page }: Opened, step: number) {
  const { width, height } = page.viewportSize()!,
    found = new Map<number, Size>();
  for (const [x, y] of grid(width, height, step)) {
    if (found.size === 9) break;
    const a = await state(page);
    await page.touchscreen.tap(x, y);
    await sleep(90);
    const b = await state(page);
    if (!a || !b) continue;
    if (b.level !== a.level) {
      await page.reload();
      await sleep(1200);
      await begin(page);
      continue;
    }
    const i = [...Array(9).keys()].find(
      (i) => (board(a) ^ board(b)) === mask(i),
    );
    if (i !== undefined) {
      if (!found.has(i)) found.set(i, [x, y]);
      await key(page, "r", 250);
    } else if (board(a) !== board(b)) await key(page, "r", 250);
  }
  return found;
}

const sizes: Size[] = [
  [320, 568],
  [390, 844],
  [844, 390],
  [1200, 800],
];

async function tiles(): Promise<Report> {
  const levels: Level[] = [];
  const r: Report = { keyboard: { levels } };
  const g = await open(),
    { page } = g;
  await page.screenshot(shot("390x844.png"));
  r.stateText = await text(page);
  r.start = await begin(page);
  if (!r.start)
    return {
      ...r,
      fatal: "keys 1 do not flip the board or #state is unreadable",
    };
  for (let level = 1; level <= 5; level++) {
    const target = targets[level - 1]!;
    const first = await state(page);
    const row: Level = {
      level,
      begins: first?.level === level && first.board === 0,
      undo: false,
      reset: false,
      hint: false,
      solved: false,
    };
    await key(page, "1");
    await key(page, "z");
    row.undo = board(await state(page)) === 0;
    await key(page, "1");
    await key(page, "2");
    await key(page, "r");
    row.reset = board(await state(page)) === 0;
    await key(page, "r");
    const before = await pixels(page);
    await key(page, "h", 700);
    const after = await pixels(page);
    row.hint =
      board(await state(page)) === 0 &&
      (await differ(page, before, after)) > 0.0008;
    await key(page, "r");
    let expected = 0,
      ok = true;
    for (const i of solve(target)) {
      await key(page, String(i + 1));
      expected ^= mask(i);
      ok &&= board(await state(page)) === expected;
    }
    const end = await state(page);
    row.solved = ok && board(end) === target && end?.status === "solved";
    levels.push(row);
    await page.screenshot(shot(`level-${level}.png`));
    if (level < 5) await key(page, "n", 1200);
    if (level < 5 && (await state(page))?.level !== level + 1) {
      row.next = false;
      break;
    }
  }
  r.keyboard!.pass =
    levels.length === 5 && levels.every((x) => x.begins && x.solved);
  r.sound = await page.evaluate(() => window.__heard);
  await g.ctx.close();

  const t = await open();
  await begin(t.page);
  const cells = await cellsByTouch(t, 24);
  const touch = {
    cells: cells.size,
    points: Object.fromEntries(cells),
    undo: false,
    reset: false,
  };
  r.touch = touch;
  if (cells.size === 9) {
    const arm = async () => {
      await key(t.page, "r", 250);
      await key(t.page, "1", 300);
      await key(t.page, "2", 300);
    };
    await arm();
    for (const [x, y] of grid(390, 844, 24)) {
      if (touch.undo && touch.reset) break;
      const a = await state(t.page);
      await t.page.touchscreen.tap(x, y);
      await sleep(90);
      const b = await state(t.page);
      if (!b || b.level !== a?.level) {
        await t.page.reload();
        await sleep(1200);
        await begin(t.page);
        await arm();
        continue;
      }
      if (b.board === a.board) continue;
      if (b.board === mask(0)) touch.undo = true;
      else if (b.board === 0) touch.reset = true;
      await arm();
    }
  }
  await t.ctx.close();

  r.sizes = {};
  for (const size of sizes) {
    const s = await open(size),
      name = size.join("x");
    await s.page.screenshot(shot(`size-${name}.png`));
    const overflow = await overflows(s.page);
    await begin(s.page);
    r.sizes[name] = { overflow, cells: (await cellsByTouch(s, 28)).size };
    await s.ctx.close();
  }
  const turned = await open();
  await begin(turned.page);
  await key(turned.page, "1");
  const fitsBefore = await fits(turned.page);
  await rotate(turned.page);
  const kept = board(await state(turned.page)) === mask(0),
    fitsAfter = await fits(turned.page);
  await key(turned.page, "r");
  r.rotation = {
    kept,
    fitsBefore,
    fitsAfter,
    cells: (await cellsByTouch(turned, 28)).size,
  };
  await turned.ctx.close();
  return r;
}

// ---- lighthouse ----
const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;
const angleNow = async (page: Page) => Number((await state(page))?.angle);
type Mode = "keys" | "touch";
async function hold(g: Opened, mode: Mode, dir: number, current: number) {
  if (dir === current) return current;
  const { page, touch, size } = g;
  if (mode === "keys") {
    if (current)
      await page.keyboard.up(current > 0 ? "ArrowRight" : "ArrowLeft");
    if (dir) await page.keyboard.down(dir > 0 ? "ArrowRight" : "ArrowLeft");
  } else {
    if (current)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    if (dir)
      await touch.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [
          {
            x: size[0] * (dir > 0 ? 0.82 : 0.18),
            y: size[1] * 0.55,
            id: 1,
          },
        ],
      });
  }
  return dir;
}
// Follow the current ship until the game ends. After `ships` ships, look away.
async function follow(
  g: Opened,
  mode: Mode,
  ships = 3,
  limit = 180_000,
): Promise<Followed> {
  const t0 = Date.now(),
    seen = new Set<string | number>();
  let dir = 0,
    last: State | undefined,
    lit = 0,
    n = 0;
  while (Date.now() - t0 < limit) {
    const s = await state(g.page);
    if (!s) break;
    last = s;
    seen.add(s.ship!);
    n++;
    if (s.lit === 1) lit++;
    if (s.status !== "playing") break;
    const bearing = Number(s.bearing);
    const d = turn(
      Number(s.angle),
      Number(s.ship) <= ships ? bearing : (bearing + 180) % 360,
    );
    dir = await hold(g, mode, Math.abs(d) > 4 ? Math.sign(d) : 0, dir);
    await sleep(40);
  }
  await hold(g, mode, 0, dir);
  return {
    status: last?.status,
    ships: [...seen],
    seconds: (Date.now() - t0) / 1000,
    litShare: n ? +(lit / n).toFixed(2) : 0,
  };
}
async function until(page: Page, test: (s: State) => boolean, limit: number) {
  const t0 = Date.now();
  let s: State | null = null;
  while (Date.now() - t0 < limit) {
    s = await state(page);
    if (s && test(s)) return s;
    await sleep(100);
  }
  return s;
}
async function restart(g: Opened) {
  await g.page.keyboard.press("r");
  await sleep(900);
  let s = await state(g.page);
  if (s?.status !== "playing") {
    await g.page.keyboard.press("Enter");
    await sleep(900);
    s = await state(g.page);
  }
  return s;
}
const peak = async (page: Page) =>
  +(await page.evaluate(() => window.__max)).toFixed(4);

async function lighthouse(): Promise<Report> {
  const r: Report = {};
  const g = await open(),
    { page } = g;
  await page.screenshot(shot("390x844.png"));
  r.stateText = await text(page);
  if (!(await state(page))) return { ...r, fatal: "#state is unreadable" };
  // A start screen is allowed. Find what gets the first ship moving.
  r.start = "direct";
  const moving = async () => {
    const a = await text(page);
    await sleep(2500);
    return a !== (await text(page));
  };
  if (!(await moving())) {
    const ways: [string, () => Promise<void>][] = [
      ["enter", () => page.keyboard.press("Enter")],
      ["tap", () => page.touchscreen.tap(195, 600)],
      ["space", () => page.keyboard.press("Space")],
      ["arrow", () => page.keyboard.press("ArrowRight")],
    ];
    for (const [how, act] of ways) {
      await act();
      await sleep(600);
      if (await moving()) {
        r.start = how;
        break;
      }
      r.start = null;
    }
  }
  // Holding turns the light and releasing stops it.
  await restart(g);
  const a0 = await angleNow(page);
  await page.keyboard.down("ArrowRight");
  await sleep(500);
  await page.keyboard.up("ArrowRight");
  await sleep(150);
  const a1 = await angleNow(page);
  await sleep(500);
  const a2 = await angleNow(page);
  await page.keyboard.down("ArrowLeft");
  await sleep(500);
  await page.keyboard.up("ArrowLeft");
  await sleep(150);
  const a3 = await angleNow(page);
  r.rotate = {
    right: turn(a0, a1),
    stopsOnRelease: Math.abs(turn(a1, a2)) <= 2,
    left: turn(a2, a3),
  };
  // Doing nothing must lose, then restarting must work. Some games start their
  // clock on the first input, so give one short press and then keep still.
  await restart(g);
  await page.keyboard.press("ArrowRight", { delay: 100 });
  r.idle = (await until(page, (s) => s.status !== "playing", 120_000))?.status;
  await page.screenshot(shot("lost.png"));
  const again = await restart(g);
  r.restart = again?.status === "playing" && again.ship === 1;
  await page.evaluate(() => (window.__max = 0));
  r.keys = await follow(g, "keys");
  r.peak = { on: await peak(page) };
  await sleep(800);
  await page.screenshot(shot("won.png"));
  r.sound = await page.evaluate(() => window.__heard);
  await restart(g);
  r.touch = await follow(g, "touch");
  await restart(g);
  r.missSecond = await follow(g, "keys", 1);
  await restart(g);
  await page.keyboard.press("m");
  await sleep(1500);
  const heard = await page.evaluate(() => {
    window.__max = 0;
    return window.__heard;
  });
  await follow(g, "keys");
  r.peak.muted = await peak(page);
  r.soundsStartedWhileMuted =
    (await page.evaluate(() => window.__heard)) - heard;
  await g.ctx.close();

  r.sizes = {};
  for (const size of sizes.filter(([w]) => w !== 390)) {
    const v = await open(size),
      name = size.join("x");
    await v.page.screenshot(shot(`size-${name}.png`));
    r.sizes[name] = { overflow: await overflows(v.page) };
    await v.ctx.close();
  }
  const turned = await open();
  await restart(turned);
  await turned.page.keyboard.press("ArrowRight", { delay: 100 });
  const fitsBefore = await fits(turned.page);
  await rotate(turned.page);
  const after = await state(turned.page),
    fitsAfter = await fits(turned.page);
  const moved = { ...turned, size: [320, 568] as Size };
  const turns = { left: 0, right: 0 };
  for (const [side, dir] of [
    ["left", -1],
    ["right", 1],
  ] as const) {
    const from = await angleNow(turned.page);
    await hold(moved, "touch", dir, 0);
    await sleep(500);
    await hold(moved, "touch", 0, dir);
    await sleep(150);
    turns[side] = turn(from, await angleNow(turned.page));
  }
  r.rotation = {
    kept: after?.status === "playing" && after.ship === 1,
    fitsBefore,
    fitsAfter,
    turns,
  };
  await turned.ctx.close();
  return r;
}

// ---- place ----
const spot = (s: State | null) => [Number(s?.x), Number(s?.z)] as const;
// Push one way until the bell is in reach. Seconds are wall time on this computer.
async function approach(
  page: Page,
  down: () => Promise<unknown>,
  up: () => Promise<unknown>,
): Promise<Walked> {
  const from = spot(await state(page)),
    begun = Date.now();
  await down();
  const there = await until(page, (s) => s.near === 1, 45_000);
  await up();
  const seconds = (Date.now() - begun) / 1000;
  const to = spot(there ?? (await state(page)));
  return {
    arrived: there?.near === 1,
    seconds: +seconds.toFixed(1),
    metres: +Math.hypot(to[0] - from[0], to[1] - from[1]).toFixed(1),
  };
}
async function place(): Promise<Report> {
  const r: Report = {};
  const g = await open(),
    { page } = g;
  // A model may still be loading.
  await until(page, (s) => typeof s.x === "number", 20_000);
  await page.screenshot(shot("first-390x844.png"));
  r.stateText = await text(page);
  if (typeof (await state(page))?.x !== "number")
    return { ...r, fatal: "#state is unreadable" };
  // A start screen is allowed. Find what lets W walk.
  const enter = async (v: Opened) => {
    const { page } = v,
      { width, height } = page.viewportSize()!;
    const walks = async () => {
      const a = spot(await state(page));
      await page.keyboard.down("w");
      await sleep(500);
      await page.keyboard.up("w");
      const b = spot(await state(page));
      return Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.15;
    };
    const ways: [string, () => Promise<unknown>][] = [
      ["direct", async () => {}],
      ["enter", () => page.keyboard.press("Enter")],
      ["tap", () => page.touchscreen.tap(width / 2, height * 0.6)],
      ["button", () => page.locator("button:visible").first().tap()],
    ];
    for (const [how, act] of ways) {
      await act().catch(() => {});
      await sleep(900);
      if (await walks()) {
        await page.keyboard.press("r");
        await sleep(900);
        return how;
      }
    }
    return null;
  };
  r.start = await enter(g);
  if (!r.start) return { ...r, fatal: "W does not walk" };
  await page.screenshot(shot("start-390x844.png"));
  await page.keyboard.press("e");
  await sleep(300);
  const ringsFromAfar = (await state(page))?.rung === 1;
  const W = [
    () => page.keyboard.down("w"),
    () => page.keyboard.up("w"),
  ] as const;
  const walk = await approach(page, ...W);
  await sleep(1200);
  const calm = await pixels(page);
  await sleep(1000);
  const before = await pixels(page);
  await page.screenshot(shot("bell-0.png"));
  await page.evaluate(() => (window.__max = 0));
  await page.keyboard.press("e");
  const rang = Date.now(),
    seconds: number[] = [],
    frames: string[] = [];
  for (const at of [400, 1500, 3000, 5000, 8000]) {
    await sleep(Math.max(0, at - (Date.now() - rang)));
    seconds.push(+((Date.now() - rang) / 1000).toFixed(1));
    frames.push(await pixels(page));
    fs.writeFileSync(
      path.join(out, `bell-${frames.length}.png`),
      Buffer.from(frames.at(-1)!, "base64"),
    );
  }
  const bell = (await state(page))?.rung === 1;
  r.peak = { on: await page.evaluate(() => window.__max) };
  const changed: number[] = [];
  for (const frame of frames)
    changed.push(+(await differ(page, before, frame)).toFixed(3));
  const still = +(await differ(page, calm, before)).toFixed(3);
  await page.keyboard.press("r");
  await sleep(900);
  const again = await state(page),
    restart = again?.rung === 0 && again.near === 0;
  // Muted from the start of the second walk, so the bell, steps and wind all count.
  await page.keyboard.press("m");
  await sleep(1500);
  await page.evaluate(() => (window.__max = 0));
  await approach(page, ...W);
  await page.keyboard.press("e");
  await sleep(2500);
  r.peak.muted = await page.evaluate(() => window.__max);
  await g.ctx.close();

  // The same walk with a thumb, then a second finger's worth of looking and tapping.
  const t = await open();
  await until(t.page, (s) => typeof s.x === "number", 20_000);
  await enter(t);
  const finger = (
    type: "touchStart" | "touchMove" | "touchEnd",
    x = 0,
    y = 0,
  ) =>
    t.touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }],
    });
  const touchWalk = await approach(
    t.page,
    async () => {
      await finger("touchStart", 80, 680);
      for (const y of [660, 640, 620, 600]) {
        await finger("touchMove", 80, y);
        await sleep(30);
      }
    },
    () => finger("touchEnd"),
  );
  await sleep(600);
  let touchBell: number | null = null;
  if (touchWalk.arrived) {
    let n = 0;
    for (const [x, y] of grid(390, 844, 34)) {
      await t.page.touchscreen.tap(x, y);
      n++;
      await sleep(120);
      const now = await state(t.page);
      if (now?.rung === 1) {
        touchBell = n;
        break;
      }
      // A tap on the ground may have walked away from the bell.
      if (now?.near !== 1) break;
    }
  }
  await t.page.keyboard.press("r");
  await sleep(900);
  const ahead = await pixels(t.page);
  await finger("touchStart", 250, 300);
  for (let x = 250; x >= 90; x -= 20) {
    await finger("touchMove", x, 300);
    await sleep(20);
  }
  await finger("touchEnd");
  await sleep(500);
  const touchLook = +(
    await differ(t.page, ahead, await pixels(t.page))
  ).toFixed(3);
  await t.ctx.close();
  r.place = {
    walk,
    ringsFromAfar,
    bell,
    answer: { still, seconds, changed },
    restart,
    touchWalk,
    touchLook,
    touchBell,
  };

  r.sizes = {};
  for (const size of sizes.filter(([w]) => w !== 390)) {
    const v = await open(size),
      name = size.join("x");
    await until(v.page, (s) => typeof s.x === "number", 20_000);
    await enter(v);
    await v.page.screenshot(shot(`start-${name}.png`));
    r.sizes[name] = { overflow: await overflows(v.page) };
    await v.ctx.close();
  }
  const turned = await open();
  await until(turned.page, (s) => typeof s.x === "number", 20_000);
  await enter(turned);
  await turned.page.keyboard.down("w");
  await sleep(1500);
  await turned.page.keyboard.up("w");
  await sleep(700);
  const was = spot(await state(turned.page)),
    fitsBefore = await fits(turned.page);
  await rotate(turned.page);
  const now = spot(await state(turned.page));
  r.rotation = {
    kept: Math.hypot(now[0] - was[0], now[1] - was[1]) < 0.5,
    fitsBefore,
    fitsAfter: await fits(turned.page),
  };
  await turned.ctx.close();
  return r;
}

export async function judge(need: Need, delivery: string, into: string) {
  out = into;
  fs.mkdirSync(out, { recursive: true });
  url = pathToFileURL(path.join(delivery, "index.html")).href;
  browser = await chromium.launch({ channel: "chrome", headless: true });
  let report: Report;
  try {
    report = await { tiles, lighthouse, place }[need]();
  } catch (e) {
    report = { fatal: String((e as Error).message).slice(0, 300) };
  }
  report.pageErrors = [...errors].slice(0, 5);
  report.networkRequests = [...requests].slice(0, 5);
  fs.writeFileSync(
    path.join(out, "report.json"),
    JSON.stringify(report, null, 1),
  );
  await browser.close();
  return report;
}
