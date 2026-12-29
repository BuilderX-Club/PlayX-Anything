// Optional visual review. Capture the animated scene surface from the playable
// HTML rather than the menu or the texture atlas. This is controlled time.
import { chromium } from "playwright-core";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const render = (args, opts = {}) =>
  execFileSync("ffmpeg", ["-v", "error", "-y", ...args], {
    timeout: 90000,
    ...opts,
  });
const clips = [];
const b = await chromium.launch({
  channel: "chrome",
  headless: true,
  timeout: 17000,
});
try {
  const ctx = await b.newContext({
    offline: true,
    viewport: { width: 960, height: 540 },
    locale: "zh-CN",
  });
  try {
    const p = await ctx.newPage(),
      errors = [];
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      let time = 0;
      const q = [];
      window.requestAnimationFrame = (fn) => q.push(fn);
      window.step = (n) => {
        for (let j = 0; j < n; j++) {
          time += 1000 / 60;
          for (const fn of q.splice(0)) fn(time);
        }
      };
    });
    await p.goto(pathToFileURL("out/dispatch.html").href);
    await p
      .waitForFunction(
        () =>
          document
            .querySelector("#app")
            .shadowRoot.querySelector("canvas")
            .getContext("2d")
            .getImageData(6, 6, 1, 1).data[3] === 255,
        null,
        { polling: 50 },
      )
      .catch(async () => {
        await p.evaluate(() => window.step(1));
      });
    await p.evaluate(() =>
      Promise.all(
        [
          ...Object.values(dispatchData.portraits),
          ...Object.values(dispatchData.fronts),
        ].map((src) => {
          const img = new Image();
          img.src = src;
          return img.decode();
        }),
      ),
    );
    const inputs = [
      "20",
      "12",
      "01",
      "01",
      "01",
      "11",
      "12",
      "13",
      "10",
      "02",
      "00",
      "01",
      "20",
      "02",
      "10",
      "01",
    ];
    for (let j = 0; j < inputs.length; j++) {
      await p.click("#list");
      await p.click("#station" + j);
      const frames = [];
      for (let f = 0; f < 80; f++) {
        let [first, second] = j === 10 ? [10, 26] : [17, 49];
        // Call the cast from the opposite edge before the next interaction.
        if (f === 4 || f === 24)
          await p.mouse.move([0, 3, 5, 11, 13].includes(j) ? 944 : 16, 244);
        if (f === 39) await p.mouse.move(480, 245);
        if (f === 68)
          await p.mouse.move([0, 3, 5, 11, 13].includes(j) ? 944 : 16, 244);
        if (f === first || f === second)
          await p.click("#choice" + inputs[j][f === first ? 0 : 1]);
        const data = await p.evaluate(() => {
          window.step(3);
          return document
            .querySelector("#app")
            .shadowRoot.querySelector("canvas")
            .toDataURL("image/jpeg", 0.92)
            .split(",")[1];
        });
        frames.push(Buffer.from(data, "base64"));
      }
      assert(!frames[0].equals(frames[14]), "No idle motion at " + j);
      assert(!frames[16].equals(frames[23]), "No response at " + j);
      assert.deepEqual(errors, []);
      const file = "out/perform-" + String(j + 1).padStart(2, "0") + ".mp4";
      render(
        [
          "-f",
          "image2pipe",
          "-framerate",
          "20",
          "-vcodec",
          "mjpeg",
          "-i",
          "pipe:0",
          "-an",
          "-pix_fmt",
          "yuv420p",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "16",
          file,
        ],
        { input: Buffer.concat(frames) },
      );
      clips.push(file);
      console.log(j + 1, frames.length, "frames");
    }
  } finally {
    await ctx.close();
  }
} finally {
  await b.close();
  assert(!b.isConnected());
}
const rows = [];
for (let i = 0; i < 4; i++) {
  let name = "part-" + i + ".mp4";
  render([
    ...clips.slice(i * 4, i * 4 + 4).flatMap((v) => ["-i", v]),
    "-filter_complex",
    "xstack=inputs=4:layout=0_0|960_0|0_540|960_540",
    "-c:v",
    "libx264",
    "-crf",
    "17",
    "out/" + name,
  ]);
  rows.push("file " + name);
}
fs.writeFileSync("out/perform.txt", rows.join("\n"));
render([
  "-f",
  "concat",
  "-safe",
  "1",
  "-i",
  "out/perform.txt",
  "-c",
  "copy",
  "-movflags",
  "faststart",
  "out/PlayX-Acting.mp4",
]);
