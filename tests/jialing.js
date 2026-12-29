// Full offline keyboard drive. Controlled time verifies behavior, never real FPS.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { comparison } from "../skills/playx-anything/scripts/compare.mjs";
import { bend, goal } from "../examples/jialing/track.js";
const capture = process.argv.includes("--capture");
const dir = "out/jialing-run";
fs.mkdirSync(dir, { recursive: true });
let frame = 0;
const frames = capture ? fs.mkdtempSync(dir + "/film-") : null;
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  timeout: 18000,
});
try {
  const c = await b.newContext({
    offline: true,
    viewport: { width: 1120, height: 630 },
  });
  try {
    const p = await c.newPage(),
      errs = [];
    p.setDefaultTimeout(12000);
    await p.addInitScript(() => {
      let q = [],
        now = 0;
      window.requestAnimationFrame = (f) => q.push(f);
      window.tick = (n = 1) => {
        const delta = n ? 100 : 0;
        for (let i = 0; i < (n || 1); i++) {
          let f = q;
          q = [];
          now += delta;
          for (const cb of f) cb(now);
        }
      };
    });
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("request", (r) => {
      if (r.url().startsWith("http")) errs.push(r.url());
    });
    const tick = (n) => p.evaluate((n) => window.tick(n), n),
      click = (id) => p.locator("#" + id).click(),
      state = () =>
        p.evaluate(() => ({
          ...document.querySelector("#hud").dataset,
          sector: document.querySelector("#sector").innerText,
          kmh: +document.querySelector("#speed").innerText,
          pos: +document.querySelector("#pos").innerText,
          time: document.querySelector("#time").innerText,
          phase: document.querySelector("#menu").hidden ? "race" : "menu",
        }));
    const shot = (n) => p.screenshot({ path: dir + "/" + n + ".png" });
    const snap = () =>
      p.screenshot({
        path: frames + "/" + String(frame++).padStart(4, "0") + ".png",
      });
    await p.goto(pathToFileURL("examples/jialing/index.html").href + "#en");
    await tick(3);
    await shot("cover");
    assert.equal(await p.title(), "Jialing Rush");
    await p.keyboard.press("Enter");
    await p.keyboard.down("KeyW");
    await tick(45);
    let u = await state();
    assert(u.kmh > 20);
    console.log(u);
    await p.keyboard.press("p");
    await tick(8);
    assert.equal((await state()).time, u.time);
    await p.keyboard.press("p");
    await p.keyboard.up("KeyW");
    await p.keyboard.down("KeyW");
    let old = {},
      drift = false,
      nitro = false;
    for (let n = 0; n < 480; n++) {
      const s = await state();
      if (s.phase === "menu") {
        assert.equal(+s.metres, goal);
        await shot("result");
        console.log("finish", s.time, s.pos);
        break;
      }
      const x = +s.lane,
        z = +s.metres,
        vel = s.kmh / 3.6;
      if (n % 45 === 0) console.log(n, z, x, s.kmh, s.pos, s.time);
      const where = [
        [87, "nitro"],
        [195, "tower"],
        [506, "city"],
        [771, "cave"],
        [973, "street"],
        [1723, "tunnel"],
        [2113, "curve"],
        [2780, "finish"],
      ].find((a) => z >= a[0] && z < a[0] + 17);
      if (where && !old[where[1]]) {
        await shot(where[1]);
        if (capture && where[1] === "city")
          await p.screenshot({
            path: "docs/images/jialing-en.jpg",
            quality: 52,
          });
        if (capture && where[1] === "cave")
          await p.screenshot({
            path: "docs/images/jialing-turn.jpg",
            quality: 89,
          });
        old[where[1]] = true;
        if (where[1] === "city") {
          for (let k = 0; k < 3; k++) {
            await click("quality");
            await tick(0);
            assert.deepEqual(await state(), s);
            await shot(["low", "mid", "high"][k]);
          }
        }
      }
      let curve = bend(z + vel * 0.21 + 4),
        target = z < 70 ? 1.6 : z < 340 ? -4.6 : z < 685 ? 1.6 : -1.4;
      let desired = curve * vel * vel * 0.22 - (x - target) * 3.6;
      let active = {
        ArrowRight: desired > 1.9,
        ArrowLeft: desired < -1.9,
        ShiftLeft:
          (z > 54 && z < 200) ||
          (z > 440 && z < 590) ||
          (z > 1060 && z < 1240) ||
          z > 2580,
        Space:
          ((z > 726 && z < 828) || (z > 2068 && z < 2199)) &&
          Math.abs(desired) > 2,
        ArrowDown:
          ((z > 684 && z < 799) || (z > 2000 && z < 2295)) && s.kmh > 150,
      };
      for (const key in active) {
        if (old[key] !== active[key])
          await p.keyboard[active[key] ? "down" : "up"](key);
        old[key] = active[key];
      }
      if (
        capture &&
        ((z > 87 && z < 152) ||
          (z > 476 && z < 542) ||
          (z > 717 && z < 826) ||
          (z > 1650 && z < 1732))
      ) {
        await snap();
        await tick(1);
        await snap();
        await tick(1);
      } else await tick(2);
      drift ||= s.drift === "1";
      nitro ||= s.nitro === "1";
    }
    console.log("drift", drift, "nitro", nitro, errs);
    assert(drift && nitro);
    assert.equal((await state()).phase, "menu");
    assert(old.cave && old.finish && old.tunnel);
    fs.writeFileSync(
      dir + "/comparison.html",
      comparison(
        dir + "/low.png",
        dir + "/high.png",
        JSON.parse(fs.readFileSync("examples/jialing/compare.json", "utf8")),
      ),
    );
    if (capture) {
      execFileSync(
        "ffmpeg",
        [
          "-nostdin",
          "-hide_banner",
          "-loglevel",
          "error",
          "-y",
          "-framerate",
          "10",
          "-i",
          frames + "/%04d.png",
          "-filter_complex",
          "fps=8,scale=480:270:flags=lanczos,split[a][b];[a]palettegen=max_colors=155[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
          "-loop",
          "0",
          "docs/images/jialing.gif",
        ],
        { timeout: 60000 },
      );
      console.log("Captured", frame, "frames");
    }
    await p.keyboard.press("r");
    await tick(32);
    assert((await state()).metres < 12);
    await p.reload();
    await tick(3);
    assert(await p.innerText("#best"));
    await click("lang");
    await tick(0);
    assert.equal(await p.title(), "嘉陵夜驰");
    if (capture) {
      await p.keyboard.press("Enter");
      await p.keyboard.down("KeyW");
      await tick(90);
      await p.keyboard.up("KeyW");
      await p.screenshot({ path: "docs/images/jialing.jpg", quality: 52 });
    }
    assert.deepEqual(errs, []);
  } finally {
    await c.close();
  }
} finally {
  await b.close();
  if (frames) fs.rmSync(frames, { recursive: true, force: true });
  assert(!b.isConnected());
}
