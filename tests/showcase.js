// Capture the project's own sprites and real game, without network resources.
import { chromium } from "playwright-core";
import { readFileSync, mkdirSync } from "node:fs";
import { generate } from "../skills/playx-anything/scripts/art.mjs";
const boat = JSON.parse(readFileSync("examples/harbor/boat.json"));
const night = {
  ...boat,
  palette: {
    ...boat.palette,
    red: "#875ce5",
    teal: "#3c285c",
    foam: "#a5eeff",
    glass: "#fda021",
    gold: "#f5d389",
  },
};
night.shapes = night.shapes.slice(0, -4).concat([
  ["box", "gold", 7, 11, 19, 9, 13, 22],
  ["box", "navy", 7, 24, 20, 9, 24, 22],
  ["box", "red", 2, 20, 20, 14, 28, 20],
]);
const url = (b) => "data:image/png;base64," + Buffer.from(b).toString("base64");
const shot = url(readFileSync("out/play-375.png"));
const [a, b] = await Promise.all([generate(boat), generate(night)]);
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  timeout: 15000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 540 },
    offline: true,
  });
  page.setDefaultTimeout(4000);
  await page.setContent(`<style>
 *{box-sizing:border-box}body{margin:0;color:#fdf1da;background:radial-gradient(ellipse at 90% 20%,#224d64,transparent 60%),#101d31;font-family:Arial;overflow:hidden}
 main{position:absolute;inset:0;background:radial-gradient(#b1dcff21 1px,transparent 1.1px) 0 0 / 18px 18px;padding:60px 72px}
 label{font:bold 19px monospace;color:#ffba5f;letter-spacing:3px}
 h1{font-size:82px;letter-spacing:-5px;line-height:1;margin:45px 0 15px}
 p{font: italic 38px Georgia;margin:0;color:#ffd397}
 #game{position:absolute;right:85px;top:32px;width:280px;border-radius:12px;box-shadow:12px 14px #10172588}
 footer{position:absolute;bottom:51px;width:650px;border-top:1px solid #ffffff42}
 i{display:inline-block;width:126px;height:120px;background-size:2944px 184px;background-repeat:no-repeat;image-rendering:pixelated}
 section{display:flex;align-items:center;justify-content:space-around;height:100%;background:#131d32}
 article{width:45%;background:#234a5a;border-radius:16px;padding:20px}
 article+article{background:#442d60}article i{width:30%;height:146px}strong{display:block;font-size:20px;margin:14px}
 </style><main><label>BUILDERX　/　GAME CREATION SKILL</label>
 <h1>PlayX-Anything</h1><p>Turn anything into a game.</p>
 <img id="game" src="${shot}"><footer></footer></main>`);
  const sprites = (png, angles) =>
    angles
      .map(
        (n) =>
          `<i style="background-image:url(${url(png)});background-position:${-184 * n - 29}px -28px"></i>`,
      )
      .join("");
  await page
    .locator("footer")
    .evaluate((el, v) => (el.innerHTML = v), sprites(a.png, [0, 2, 4, 6, 8]));
  mkdirSync("docs/images", { recursive: true });
  await page.screenshot({ path: "docs/images/cover.png" });
  await page.setViewportSize({ width: 1080, height: 310 });
  await page.evaluate(
    (v) => (document.body.innerHTML = v),
    `<section><article><strong>Day shift　/　Signal red</strong>${sprites(a.png, [2, 4, 8])}</article><article><strong>Night shift　/　Twin beacons</strong>${sprites(b.png, [2, 4, 8])}</article></section>`,
  );
  await page.screenshot({ path: "docs/images/proofs.png" });
} finally {
  await browser.close();
}
