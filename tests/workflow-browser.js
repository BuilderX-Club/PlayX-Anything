// Browser regression for playx verify, playx plan and playx/feel.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";
import { chromium } from "playwright-core";
import { createProject } from "../dist/author.js";
import { withBuild } from "../dist/verify.js";

const root = path.resolve("."),
  cli = path.join(root, "cli.js");
fs.mkdirSync("out", { recursive: true });
const dir = path.resolve(fs.mkdtempSync("out/workflow-"));
const play = (...args) =>
  spawnSync(process.execPath, [cli, ...args], {
    cwd: dir,
    encoding: "utf8",
    timeout: 240000,
    env: { ...process.env, PLAYX_LANG: "en" },
  });
const pass = (...args) => {
  const r = play(...args);
  assert.equal(r.status, 0, r.stderr + r.stdout);
  return JSON.parse(r.stdout);
};
const edit = (file, from, to) => {
  const f = path.join(dir, file),
    s = fs.readFileSync(f, "utf8");
  assert.equal(s.split(from).length, 2, "Missing in " + file + ": " + from);
  fs.writeFileSync(f, s.replace(from, () => to));
};
const save = (file, plan) =>
  fs.writeFileSync(path.join(dir, file), JSON.stringify(plan));
const project = (name, fixture) => {
  createProject(path.join(dir, name));
  if (fixture)
    fs.copyFileSync("tests/fixtures/" + fixture, path.join(dir, name, "game.ts"));
};
const say = (text, proves) => ({
  expect: { selector: "#state", text, ...(proves ? { proves } : {}) },
});
const phone = { size: [390, 844], mobile: true, fixedClock: true };
const hash = (b) => createHash("sha256").update(b).digest("hex");

try {
  // 1. The blank project starts, reacts and can be drafted without editing.
  project("blank");
  const quick = pass("verify", "blank/game.ts", "--quick");
  assert.equal(quick.status, "passed");
  assert.equal(quick.firstInput.from, "count 0");
  assert.equal(quick.firstInput.to, "count 1");
  const draft = pass("plan", "blank/game.ts", "blank/draft.json");
  assert.equal(draft.replayed, "passed");
  assert.deepEqual(draft.reset, { key: "r" });
  assert.equal(draft.todo.length, 3);
  pass("release", "blank/game.ts", "blank-v1", "blank/draft.json");
  assert.equal(play("plan", "blank/game.ts", "blank/draft.json").status, 2);

  // 2. A game that shows nothing observable gets no invented plan.
  project("mute");
  edit("mute/game.ts", 'state.textContent = "count " + this.count;', "");
  const none = play("plan", "mute/game.ts", "mute/draft.json");
  assert.equal(none.status, 2);
  assert.match(none.stderr, /#state/);
  assert(!fs.existsSync(path.join(dir, "mute/draft.json")));
  // A dead first input is caught although the plan's text matches.
  project("dead");
  edit("dead/game.ts", "this.count += 1;", "");
  save("dead/offline.json", {
    ...phone,
    steps: [{ touch: [195, 422] }, say("count")],
  });
  assert.match(
    play("verify", "dead/game.ts", "--quick").stderr,
    /first input changed nothing in #state/,
  );

  // 3. A bottom bar 30px below the screen fails, says where, and passes once fixed.
  project("bar", "stamp.ts");
  const bar = (bottom) =>
    `<footer style="position:fixed;left:0;right:0;bottom:${bottom};height:56px"><button id="undo" style="width:100%;height:100%">Undo</button></footer>`;
  edit("bar/shell.html", '<div id="view"></div>', '<div id="view"></div>' + bar("-30px"));
  const press = [{ touch: [195, 700] }, { tick: 20 }];
  save("bar/offline.json", {
    ...phone,
    steps: [
      say("prints 0"),
      ...press,
      say("prints 1", "success"),
      { capture: "print" },
      { touchDown: [195, 700] },
      { touchCancel: true },
      { tick: 4 },
      say("prints 1 lost 1", "contrast"),
      { key: "r" },
      { tick: 4 },
      say("prints 0 lost 0", "reset"),
    ],
    promo: { title: "Seal", shots: ["print"] },
  });
  const broken = play("verify", "bar/game.ts", "--quick");
  assert.equal(broken.status, 2);
  assert.match(broken.stderr, /At 390×844: #undo outside viewport bottom \+30px/);
  const line = JSON.parse(broken.stderr.trim().split("\n").at(-1));
  assert.equal(line.check, "first input");
  assert.equal(line.expected, "Controls inside 390×844");
  assert(fs.existsSync(path.join(dir, line.screenshot)));
  edit("bar/shell.html", bar("-30px"), bar("0"));
  const whole = pass("verify", "bar/game.ts", "--full");
  assert.equal(whole.status, "passed");
  assert.equal(whole.rotation, "progress kept");
  assert.equal(whole.promo.hero, "print");
  assert.deepEqual(fs.readdirSync(path.join(dir, whole.screens)).sort(), [
    "1200x800.png",
    "320x568.png",
    "390x844.png",
    "844x390.png",
  ]);
  // A release folder is compared by hash, both ZIP and promo.
  pass("release", "bar/game.ts", "bar-v1");
  assert.equal(
    pass("verify", "bar/game.ts", "--full", "--release", "bar-v1").release,
    "matches",
  );
  edit("bar/game.ts", "0x8c2f24", "0x8c2f25");
  assert.match(
    play("verify", "bar/game.ts", "--full", "--release", "bar-v1").stderr,
    /different source/,
  );

  // 4. Losing progress on rotation fails. So does a plan that proves too little.
  project("turn", "bell.ts");
  const still = {
    ...phone,
    steps: [{ touch: [195, 620] }, { tick: 90 }, say("tolls 1")],
  };
  save("turn/offline.json", still);
  // A clip exists only where ffmpeg does. Without it there is nothing to judge.
  if (spawnSync("ffmpeg", ["-version"]).status === 0)
    assert.match(
      play("verify", "turn/game.ts", "--full").stderr,
      /Nothing visibly changes in the clip.*reducedMotion:false/,
    );
  save("turn/offline.json", {
    ...phone,
    reducedMotion: false,
    steps: [{ touch: [195, 620] }, { tick: 90 }, say("tolls 1", "success"), { capture: "toll" }],
  });
  const partial = play("verify", "turn/game.ts", "--full");
  assert.equal(partial.status, 1, partial.stderr);
  assert.deepEqual(JSON.parse(partial.stdout).notProven, ["contrast", "reset"]);
  edit(
    "turn/game.ts",
    'this.input.keyboard?.on("keydown-R", () => this.scene.restart());',
    "this.scale.once('resize', () => this.scene.restart());",
  );
  const turned = play("verify", "turn/game.ts", "--full");
  assert.equal(turned.status, 2);
  assert.match(turned.stderr, /^rotation: .*tolls 1.*tolls 0/);

  // 5. An opening card that survives the first input is not the main picture.
  project("cover", "stamp.ts");
  edit(
    "cover/game.ts",
    "    this.show();\n  }\n  private show() {",
    `    const card = this.add.rectangle(195, 422, 390, 844, 0x112233).setDepth(9);
    this.time.delayedCall(500, () => card.destroy());
    this.show();
  }
  private show() {`,
  );
  save("cover/offline.json", {
    ...phone,
    steps: [
      { touch: [195, 700] },
      { tick: 4 },
      say("prints 1"),
      { capture: "early" },
      { tick: 60 },
      { capture: "late" },
    ],
    promo: { title: "Seal", shots: ["early", "late"] },
  });
  assert.equal(
    pass("release", "cover/game.ts", "cover-v1").promo.hero,
    "late",
  );

  // 6. One contact, one event, for two unrelated subjects.
  project("stamp", "stamp.ts");
  project("bell", "bell.ts");
  // Count voices from outside. The player ships no test hook.
  const listen = () => {
    window.heard = 0;
    for (const type of [OscillatorNode, AudioBufferSourceNode]) {
      const start = type.prototype.start;
      type.prototype.start = function (...a) {
        // The looping air bed is not a cue.
        if (!this.loop) window.heard++;
        return start.apply(this, a);
      };
    }
  };
  for (const [name, spot, word, voices] of [
    ["stamp", [195, 700], "prints", 1],
    ["bell", [195, 620], "tolls", 2],
  ]) {
    const stats = {};
    const visit = (motion, drive) =>
      withBuild(path.join(dir, name, "game.ts"), "en", ({ visit }) =>
        visit(
          { ...phone, reducedMotion: !motion, steps: [] },
          {
            explore: async (tools) => {
              const { page, frames } = tools;
              await page.evaluate(listen);
              const touch = await page.context().newCDPSession(page);
              const send = (type, ...points) =>
                touch.send("Input.dispatchTouchEvent", {
                  type,
                  touchPoints: points.map(([x, y], id) => ({ x, y, id })),
                });
              const state = () => page.locator("#state").innerText();
              const heard = () => page.evaluate(() => window.heard);
              return drive({ page, frames, send, state, heard });
            },
          },
        ),
      );
    const shots = [];
    for (const motion of [true, true, false])
      shots.push(
        await visit(motion, async ({ page, frames, send, state, heard }) => {
          const seen = [];
          await send("touchStart", spot);
          await frames(2);
          assert.match(await state(), new RegExp(word + " 0"));
          // A second finger never adds a second action.
          await send("touchStart", spot, [spot[0] + 12, spot[1] + 6]);
          await frames(2);
          await send("touchEnd");
          for (const n of [3, 4, 5, 80]) {
            await frames(n);
            seen.push(hash(await page.screenshot()));
          }
          assert.match(await state(), new RegExp(word + " 1"));
          assert.equal(await heard(), voices);
          return seen;
        }),
      );
    // The same ticks give the same pixels. Reduced motion skips the movement and
    // reaches the same resting picture.
    assert.deepEqual(shots[0], shots[1], name + " repeats");
    assert.equal(new Set(shots[0]).size, 4, name + " moves");
    assert.equal(new Set(shots[2]).size, 1, name + " stays still");
    assert.equal(shots[2][3], shots[0][3], name + " rests alike");
    await visit(true, async ({ page, frames, send, state, heard }) => {
      const none = new RegExp(word + " 0");
      await send("touchStart", spot);
      await frames(2);
      await send("touchCancel");
      await frames(4);
      assert.match(await state(), none, "a cancelled touch");
      await send("touchStart", spot);
      await frames(2);
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await frames(2);
      await send("touchEnd");
      await frames(4);
      assert.match(await state(), none, "lost focus");
      await send("touchStart", spot);
      await frames(2);
      await send("touchMove", [20, 60]);
      await frames(2);
      await send("touchEnd");
      await frames(4);
      assert.match(await state(), none, "lifting elsewhere");
      assert.equal(await heard(), 0);
      await page.touchscreen.tap(...spot);
      await frames(4);
      assert.match(await state(), new RegExp(word + " 1"), "still usable");
      await page.keyboard.press("r");
      await frames(4);
      assert.match(await state(), none);
      await page.touchscreen.tap(...spot);
      await frames(4);
      assert.match(await state(), new RegExp(word + " 1"), "once after restart");
      assert.equal(await heard(), 2 * voices);
      if (name === "stamp") {
        await page.keyboard.press("m");
        await page.touchscreen.tap(...spot);
        await frames(4);
        assert.match(await state(), /prints 2/, "muted play still counts");
        assert.equal(await heard(), 2 * voices);
      }
      stats.done = true;
    });
    assert(stats.done);
  }

  // 7. The starter's canvas code fills the page at any density and after a turn, for a
  // layout in page pixels and for a following camera with a second scene on top.
  project("ferry", "ferry.ts");
  const chrome = await chromium.launch({ channel: "chrome", headless: true, chromiumSandbox: true });
  try {
    for (const name of ["blank", "ferry"]) {
      const file = path.join(dir, name + ".html");
      assert.equal(play("build", name + "/game.ts", name + ".html").status, 0);
      for (const deviceScaleFactor of [1, 1.5, 3]) {
        const context = await chrome.newContext({
          viewport: { width: 390, height: 844 },
          deviceScaleFactor,
          isMobile: true,
          hasTouch: true,
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(pathToFileURL(file).href);
        await page.waitForFunction(() => document.querySelector("#state").textContent);
        const pictures = [];
        let taps = 0;
        // The first wait lets a pulse finish. The second turns the phone during one.
        for (const rest of [500, 30])
          for (const [width, height] of [[844, 390], [320, 568], [1200, 800], [390, 844]]) {
            await page.setViewportSize({ width, height });
            await page.waitForFunction(
              ([w, h, density]) => {
                const c = document.querySelector("canvas"),
                  b = c.getBoundingClientRect();
                return (
                  [b.x, b.y, b.width - w, b.height - h].every((n) => Math.abs(n) < 0.5) &&
                  c.width === Math.floor(w * density) &&
                  c.height === Math.floor(h * density)
                );
              },
              [width, height, Math.min(deviceScaleFactor, 2)],
              { timeout: 4000 },
            );
            await page.touchscreen.tap(width / 2, height / 2);
            taps += 1;
            await page.waitForFunction(
              (word) => document.querySelector("#state").textContent.startsWith(word),
              (name === "blank" ? "count " : "stops ") + taps,
              { timeout: 4000 },
            );
            await page.waitForTimeout(rest);
          }
        for (const width of [844, 390]) {
          await page.setViewportSize({ width, height: 1234 - width });
          await page.waitForTimeout(500);
          pictures.push(hash(await page.screenshot()));
          if (name === "blank") continue;
          // Turn away and back in the middle of a pulse. The camera returns to rest.
          await page.touchscreen.tap(width / 2, 300);
          await page.setViewportSize({ width: 1234 - width, height: width });
          await page.waitForTimeout(30);
          await page.setViewportSize({ width, height: 1234 - width });
          await page.waitForTimeout(500);
          assert.equal(hash(await page.screenshot()), pictures.at(-1), "the pulse returns");
        }
        assert.deepEqual(errors, []);
        await context.close();
      }
    }
  } finally {
    await chrome.close();
  }

  // 8. The same commands check a Three.js entry: a tap on the starter, then a drag
  // around an imported model. Both keep their state through every size and turn.
  createProject(path.join(dir, "place"), false, "blank-3d");
  const place = play("verify", "place/game.ts", "--full");
  assert.equal(place.status, 1, place.stderr);
  assert.deepEqual(JSON.parse(place.stdout).notProven, ["success", "contrast", "reset"]);
  createProject(path.join(dir, "lantern"), false, "blank-3d");
  fs.copyFileSync("tests/fixtures/lantern.ts", path.join(dir, "lantern/game.ts"));
  fs.copyFileSync("examples/tide-lantern.glb", path.join(dir, "lantern/lantern.glb"));
  save("lantern/offline.json", {
    ...phone,
    steps: [
      say("front of 97 parts"),
      { swipe: [240, 422, 180, 422] },
      { tick: 2 },
      say("right of 97 parts", "success"),
      { capture: "right" },
      { swipe: [150, 422, 280, 422] },
      { tick: 2 },
      say("left of", "contrast"),
      { key: "r" },
      { tick: 2 },
      say("front of", "reset"),
    ],
    promo: { title: "Lantern", shots: ["right"] },
  });
  const round = pass("verify", "lantern/game.ts", "--full");
  assert.equal(round.rotation, "progress kept");
  assert.equal(round.networkAttempts, 0);

  // 9. A place to walk through. The template's own replay looks, walks up to the stone
  // with a thumb and films what the touch changes.
  createProject(path.join(dir, "night"), false, "moonbloom");
  const stroll = pass("verify", "night/game.ts", "--full");
  assert.equal(stroll.rotation, "progress kept");
  assert.equal(stroll.networkAttempts, 0);
  // It is seen, walked and filmed on both screens, and measured on this computer.
  const both = ["390×844", "844×390"];
  for (const part of ["views", "walks", "films"])
    assert.deepEqual(Object.keys(stroll.scene[part]), both, part);
  for (const size of both) {
    assert.match(stroll.scene.walks[size][0], /^stone in \d+(\.\d)? s$/);
    assert.equal(stroll.scene.films[size].opening.length, 5);
    assert(Object.keys(stroll.scene.frame).some((k) => k.startsWith(size)));
  }
  assert(stroll.scene.size.html > stroll.scene.size.zip);
  for (const name of ["scene", "night-390x844", "night-844x390", "opening-5-844x390"])
    assert(fs.existsSync(path.join(dir, stroll.screens, name + ".png")), name);

  // 10. The two faults of a place: a subject that only a tall screen loses, and a way
  // that is blocked. A wall with a way around it is not one of them.
  const visit = (name, plan) =>
    withBuild(path.join(dir, name, "game.ts"), "en", ({ visit }) =>
      visit({ ...phone, ...plan }),
    );
  const camp = [{ key: "Space" }, { tick: 2 }, say("far camp")];
  const night = { view: { name: "night", shows: ["arch", "moon"] } };
  const stone = [...camp, { walk: { to: "stone" } }, say("stone")];
  createProject(path.join(dir, "narrow"), false, "moonbloom");
  const lens = /camera\.fov = Math\.min\([\s\S]*?\n {6}\);/;
  const narrow = path.join(dir, "narrow/view.ts");
  const art = fs.readFileSync(narrow, "utf8");
  assert.match(art, lens);
  fs.writeFileSync(narrow, art.replace(lens, "camera.fov = 52;"));
  await visit("narrow", { size: [844, 390], steps: [...camp, night] });
  await assert.rejects(visit("narrow", { steps: [...camp, night] }), (e) => {
    assert.match(e.message, /night at 390×844: only \d+% of moon is in the picture, \d+px past the right/);
    return true;
  });
  await assert.rejects(
    visit("narrow", { steps: [...camp, { view: { name: "far", shows: ["tower"] } }] }),
    /No landmark called tower\. The game shows arch, stone, moon/,
  );
  createProject(path.join(dir, "wall"), false, "moonbloom");
  edit("wall/dunes.ts", "export const solids: Solid[] = [", `export const solids: Solid[] = [
  { x: 0, z: 6, r: 0, w: 60, h: 0.4 },`);
  await assert.rejects(
    visit("wall", { steps: stone }),
    /Cannot walk to stone: \d+\.\d m away after \d+\.\d s, something solid is in the way/,
  );
  edit("wall/dunes.ts", "w: 60", "w: 4");
  const around = await visit("wall", { steps: stone });
  assert(Object.values(around.scene.walks)[0].detours > 0);
  // Without a touch screen the same walk uses the mouse and the arrow keys.
  const desk = await visit("night", { size: [1200, 800], mobile: false, steps: stone });
  assert.equal(Object.values(desk.scene.walks)[0].detours, undefined);
  // A page that names no landmarks, and a film in which nothing happens.
  const tap = [{ touch: [195, 422] }, say("count 1")];
  await assert.rejects(visit("place", { steps: [...tap, night] }), /canvas\.sights\(\)/);
  await assert.rejects(
    visit("place", { steps: [...tap, { tick: 60 }, { film: { name: "still", ticks: 60, shots: 2 } }] }),
    /Nothing visible changes in film still/,
  );

  // 11. The shared input owner alone, with two fingers down at once.
  const module = (name, globalName) =>
    buildSync({
      entryPoints: [`runtime/${name}.ts`],
      bundle: true,
      write: false,
      format: "iife",
      globalName,
    }).outputFiles[0].text;
  const fingers = await chromium.launch({ channel: "chrome", headless: true, chromiumSandbox: true });
  try {
    const context = await fingers.newContext({
      viewport: { width: 400, height: 800 },
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.setContent(
      `<body style="margin:0"><canvas style="width:400px;height:800px;touch-action:none"></canvas>
      <button style="position:fixed;top:0;left:0" onclick="log.clicks++">Sound</button>
      <div id="pad" style="position:fixed;width:100px;height:100px;display:none"><i></i></div></body>`,
    );
    await page.addScriptTag({ content: module("walk", "walk") });
    await page.evaluate(() => {
      const log = (window.log = { turn: 0, taps: [], pauses: [], keys: [], clicks: 0, lifts: 0 });
      window.input = new walk.WalkInput(
        document.querySelector("canvas"),
        {
          look: (dx) => (log.turn += dx),
          tap: (x, y) => log.taps.push([x, y]),
          lift: () => log.lifts++,
          pause: (on) => log.pauses.push(on),
          key: (code) => void log.keys.push(code),
        },
        document.querySelector("#pad"),
      );
    });
    const read = () =>
      page.evaluate(() => ({
        aside: input.aside,
        ahead: input.ahead,
        run: input.run,
        pad: document.querySelector("#pad").style.display,
        ...log,
      }));
    const cdp = await context.newCDPSession(page);
    const touch = async (type, ...points) => {
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([id, x, y]) => ({ id, x, y })),
      });
      // Chrome delivers moves with the next frame.
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
    };
    await touch("touchStart", [1, 80, 600]);
    await touch("touchMove", [1, 80, 500]);
    await touch("touchStart", [1, 80, 500], [2, 300, 300]);
    await touch("touchMove", [1, 80, 500], [2, 240, 300]);
    let now = await read();
    assert.deepEqual([now.aside, now.ahead, now.turn, now.pad], [0, 1, -60, "block"]);
    // The thumb lifts. The other finger keeps looking and never becomes a stick.
    await touch("touchEnd", [1, 80, 500]);
    await touch("touchMove", [2, 200, 700]);
    now = await read();
    assert.deepEqual([now.aside, now.ahead, now.turn, now.pad], [0, 0, -100, ""]);
    await touch("touchEnd");
    assert.deepEqual((await read()).taps, []);
    await page.touchscreen.tap(320, 200);
    assert.deepEqual((await read()).taps, [[320, 200]]);
    // A short tap counts where the stick is too, and a finger may tremble. One that wanders
    // off and comes back was a drag, and one that rests on the stick is no tap.
    await touch("touchStart", [4, 90, 620]);
    await touch("touchMove", [4, 96, 625]);
    await touch("touchEnd");
    now = await read();
    assert.deepEqual([now.taps.length, now.aside, now.pad], [2, 0, ""]);
    await touch("touchStart", [5, 300, 300]);
    await touch("touchMove", [5, 340, 300]);
    await touch("touchMove", [5, 300, 300]);
    await touch("touchEnd");
    await touch("touchStart", [6, 90, 620]);
    await page.waitForTimeout(450);
    await touch("touchEnd");
    now = await read();
    assert.deepEqual([now.taps.length, now.lifts], [2, 6]);
    // The system takes the touch away, as an incoming call does.
    await touch("touchStart", [3, 80, 600]);
    await touch("touchMove", [3, 116, 600]);
    assert.equal((await read()).aside, 1);
    await touch("touchCancel");
    assert.equal((await read()).aside, 0);
    // The phone turns under a held thumb. Nothing keeps walking once it lifts.
    await touch("touchStart", [7, 80, 600]);
    await touch("touchMove", [7, 80, 560]);
    await page.setViewportSize({ width: 800, height: 400 });
    await touch("touchEnd");
    now = await read();
    assert.deepEqual([now.aside, now.ahead, now.pad], [0, 0, ""]);
    await page.setViewportSize({ width: 400, height: 800 });
    // After a tap on a button, Space still belongs to the game. After Tab, to the button.
    await page.touchscreen.tap(20, 10);
    await page.keyboard.press("Space");
    now = await read();
    assert.deepEqual([now.clicks, now.keys], [1, ["Space"]]);
    await page.touchscreen.tap(320, 200);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    now = await read();
    assert.deepEqual([now.clicks, now.keys], [2, ["Space", "Tab"]]);
    // Keys add up, a shortcut is not a step, and losing focus lets go of everything.
    await page.keyboard.down("KeyW");
    await page.keyboard.down("ArrowRight");
    await page.keyboard.down("Shift");
    now = await read();
    assert.deepEqual([now.aside, now.ahead, now.run], [1, 1, true]);
    await page.evaluate(() => dispatchEvent(new Event("blur")));
    now = await read();
    assert.deepEqual([now.aside, now.ahead, now.run, now.pauses], [0, 0, false, [true]]);
    await page.keyboard.up("Shift");
    await page.keyboard.up("KeyW");
    await page.keyboard.up("ArrowRight");
    await page.keyboard.down("Control");
    await page.keyboard.down("KeyD");
    assert.equal((await read()).aside, 0);

    // 12. A restart ends what rings and what still waits. The next voice sounds again.
    await page.addScriptTag({ content: module("soundscape", "sound") });
    await page.mouse.click(200, 400);
    const heard = await page.evaluate(async () => {
      const tone = { hz: 440, end: 440, ms: 900, gain: 0.3 };
      const s = new sound.Soundscape({ long: [tone, { ...tone, delay: 500 }] }, 0);
      // The meter falls a little with each reading, so read it all the while.
      const wait = async (ms) => {
        for (const end = performance.now() + ms; performance.now() < end; s.level())
          await new Promise((r) => setTimeout(r, 15));
      };
      s.unlock();
      s.play("long");
      await wait(250);
      const rings = s.level();
      s.hush();
      await wait(600);
      const hushed = s.level();
      s.play("long");
      await wait(250);
      const again = s.level();
      s.dispose();
      return { rings, hushed, again };
    });
    assert(heard.rings > 60 && heard.again > 60, JSON.stringify(heard));
    assert(heard.hushed < heard.rings / 3, JSON.stringify(heard));
  } finally {
    await fingers.close();
  }
  console.log(
    "PASS verify quick and full, 30px bar, rotation, plan draft, main picture, one-event feedback, a sharp canvas after turning, Three.js entries, scenes seen and walked on both screens, two fingers at once, and a hush",
  );
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
