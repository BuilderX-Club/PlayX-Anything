// Optional README capture. Frames come from actual offline builds and player input.
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  timeout: 20000,
});
const requested = process.argv.slice(2);
const wants = (k) => !requested.length || requested.includes(k);
try {
  const ctx = await b.newContext({
    viewport: { width: 960, height: 600 },
    offline: true,
  });
  try {
    const p = await ctx.newPage();
    const errors = [];
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      let now = 0,
        seq = 1;
      const q = new Map();
      Object.defineProperty(performance, "now", { value: () => now });
      window.requestAnimationFrame = (f) => {
        q.set(seq, f);
        return seq++;
      };
      window.cancelAnimationFrame = (id) => q.delete(id);
      window.stepGame = (n) => {
        for (let i = 0; i < n; i++) {
          const work = [...q.values()];
          q.clear();
          now += 1000 / 60;
          for (const f of work) f(now);
        }
      };
    });
    const step = (n) => p.evaluate((k) => window.stepGame(k), n);
    let dir, count;
    const photo = async (n) => {
      await step(n);
      await p.screenshot({
        path: path.join(dir, String(count++).padStart(4, "0") + ".png"),
      });
    };
    const record = async (amount) => {
      for (let i = 0; i < amount; i++) await photo(6);
    };
    async function start(name) {
      dir = fs.mkdtempSync("out/movie-");
      count = 0;
      await p.goto(pathToFileURL("out/" + name + ".html").href);
      await step(2);
      if (errors.length) throw Error(errors[0]);
    }
    function finish(name) {
      if (errors.length) throw Error(errors[0]);
      const result = spawnSync(
        "ffmpeg",
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-y",
          "-framerate",
          "10",
          "-i",
          dir + "/%04d.png",
          "-filter_complex",
          (name === "tide-lantern"
            ? "scale=736:-2"
            : name === "mistweaver"
              ? "scale=672:420"
              : "scale=432:270") +
            ":flags=lanczos,split[a][b];[a]palettegen=max_colors=190[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
          "-loop",
          "0",
          "docs/images/" + name + ".gif",
        ],
        { encoding: "utf8", timeout: 60000 },
      );
      if (result.status !== 0) throw Error(result.stderr || result.error);
      console.log("Captured", name, count, "frames");
      fs.rmSync(dir, { recursive: true });
    }
    const still = async (n) =>
      p.screenshot({ path: "docs/images/" + n + ".png" });
    if (wants("tide-lantern")) {
      await p.setViewportSize({ width: 1040, height: 1050 });
      await p.goto(pathToFileURL("examples/tide-lantern.html").href + "#en");
      await step(3);
      const canvas = p.locator("#grid article canvas").first();
      const area = await canvas.boundingBox(),
        controls = await p.locator("nav").boundingBox();
      const clip = {
        x: Math.floor(area.x),
        y: Math.floor(controls.y) - 8,
        width: Math.floor(area.width),
        height: Math.ceil(area.y + area.height - controls.y) + 8,
      };
      dir = fs.mkdtempSync("out/movie-");
      count = 0;
      const frame = async () => {
        await step(6);
        await p.screenshot({
          clip,
          path: path.join(dir, String(count++).padStart(4, "0") + ".png"),
        });
      };
      const hold = async (n) => {
        for (let j = 0; j < n; j++) await frame();
      };
      async function turn(dx, dy, n) {
        const x = area.x + area.width / 2,
          y = area.y + area.height / 2;
        await p.mouse.move(x, y);
        await p.mouse.down();
        for (let i = 1; i <= n; i++) {
          const q = (1 - Math.cos((Math.PI * i) / n)) * 0.5;
          await p.mouse.move(x + dx * q, y + dy * q);
          await frame();
        }
        await p.mouse.up();
      }
      await hold(5);
      await turn(177, 28, 20);
      await p.locator("#split").evaluate((button) => button.click());
      await hold(6);
      await turn(-200, -12, 20);
      await p.locator("#split").evaluate((button) => button.click());
      await hold(5);
      await turn(23, -16, 8);
      finish("tide-lantern");
      await p.setViewportSize({ width: 960, height: 600 });
    }
    if (requested.includes("styleproofs")) {
      await p.addInitScript(() => {
        let seed = 327;
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      });
      const open = async (name) => {
        await p.goto(pathToFileURL("out/" + name + ".html").href + "#en");
        await step(2);
      };
      await open("mistweaver");
      await p.keyboard.press("Enter");
      await step(280);
      await p.keyboard.press("e");
      for (const [x, y] of [
        [567, 225],
        [448, 297],
        [595, 378],
        [528, 495],
      ])
        await p.mouse.click(x, y);
      await step(25);
      await still("mist-garden-en");
      await p.keyboard.press("q");
      await step(85);
      await p.keyboard.press("Space");
      await step(16);
      for (
        let i = 0;
        i < 12 && !(await p.locator("#state").textContent()).startsWith("loot");
        i++
      )
        await step(120);
      await p.keyboard.press("1");
      await step(115);
      if (!(await p.locator("#state").textContent()).startsWith("fight 2"))
        throw Error("No second arena");
      await still("mist-night-en");
      for (const [id, proof] of [
        ["grind", "grind"],
        ["diner", "diner"],
        ["rush", "flow"],
        ["cable", "cable"],
        ["drift-sol", "field"],
      ]) {
        await open(id);
        if (id === "cable") {
          await p.keyboard.press("Space");
          await step(126);
        }
        if (id === "drift-sol") {
          await p.locator("#play").evaluate((el) => el.click());
          await step(40);
        }
        await still(proof + "-en");
      }
      if (errors.length) throw Error(errors[0]);
    }
    if (wants("stylebook")) {
      await p.setViewportSize({ width: 1350, height: 846 });
      await p.goto(pathToFileURL("examples/stylebook.html").href);
      await p.evaluate(() =>
        Promise.all([...document.images].map((img) => img.decode())),
      );
      await still("stylebook");
      await p.setViewportSize({ width: 960, height: 600 });
    }
    if (wants("mistweaver")) {
      await start("mistweaver");
      await p.keyboard.press("Enter");
      await step(175);
      await record(15);
      await p.keyboard.press("e");
      await record(5);
      await p.mouse.click(567, 225);
      await record(4);
      await p.mouse.click(595, 378);
      await record(5);
      await p.mouse.click(528, 495);
      await record(17);
      await p.keyboard.press("q");
      await p.keyboard.down("ArrowRight");
      await record(4);
      await p.keyboard.up("ArrowRight");
      await record(13);
      finish("mistweaver");
    }
    if (wants("grind")) {
      await start("grind");
      await still("grind");
      await p.keyboard.press("Space");
      await record(9);
      await p.keyboard.press("ArrowUp");
      await record(3);
      await p.keyboard.press("ArrowUp");
      await record(2);
      await record(12);
      await p.keyboard.press("ArrowUp");
      await record(19);
      await p.keyboard.press("ArrowDown");
      await record(10);
      finish("grind");
    }
    if (wants("cable")) {
      await start("cable");
      await p.keyboard.press("Space");
      await record(21);
      await still("cable");
      await record(17);
      await p.keyboard.press("Space");
      await record(13);
      finish("cable");
    }
    if (wants("diner")) {
      await start("diner");
      await still("diner");
      await record(5);
      for (const n of "312") {
        await p.keyboard.press(n);
        await record(13);
      }
      await p.mouse.click(402, 367);
      await record(7);
      finish("diner");
    }
    if (wants("chongqing")) {
      await start("chongqing");
      await record(5);
      for (const [x, y] of [
        [458, 354],
        [648, 354],
        [648, 274],
        [838, 274],
        [838, 194],
      ]) {
        await p.mouse.click(x, y);
        await record(11);
      }
      await record(8);
      finish("chongqing");
    }
    if (wants("rush")) {
      await start("rush");
      await record(4);
      for (const n of "001111") {
        await p.keyboard.press(n === "0" ? "ArrowLeft" : "ArrowRight");
        await record(9);
      }
      finish("rush");
    }
    if (wants("drift")) {
      await start("drift-violet");
      await p.locator("#audio").evaluate((el) => el.click());
      await p.locator("#play").evaluate((el) => el.click());
      await record(4);
      await p.keyboard.down("Enter");
      await record(5);
      await p.keyboard.up("Enter");
      await p.keyboard.down("w");
      await record(16);
      await p.keyboard.up("w");
      await p.keyboard.down("e");
      await record(17);
      await p.keyboard.up("e");
      await p.keyboard.down("w");
      await record(18);
      await p.keyboard.up("w");
      await p.keyboard.down("ArrowRight");
      await record(5);
      await p.keyboard.up("ArrowRight");
      await p.keyboard.down("w");
      await record(14);
      await p.keyboard.up("w");
      await record(3);
      finish("drift");
    }
    if (wants("proofs")) {
      await p.setViewportSize({ width: 1320, height: 680 });
      for (const name of ["board", "firefly", "workshop"]) {
        await p.goto(pathToFileURL("out/" + name + ".html").href);
        if (name === "firefly") await p.mouse.wheel(0, -140);
        await p.screenshot({ path: "docs/images/" + name + ".png" });
      }
      await p.setViewportSize({ width: 396, height: 728 });
      for (const name of ["revision", "stamps", "nap", "chongqing"]) {
        await p.goto(pathToFileURL("out/" + name + ".html").href);
        await step(2);
        await p.screenshot({ path: "docs/images/" + name + ".png" });
      }
    }
    if (errors.length) throw Error(errors.join(","));
  } finally {
    await ctx.close();
  }
} finally {
  await b.close();
  if (b.isConnected()) throw Error("Browser still running");
}
