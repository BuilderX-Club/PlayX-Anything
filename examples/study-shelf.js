import assert from "node:assert/strict";
import fs from "node:fs";
import { withLicense } from "../skills/playx-anything/scripts/attribution.mjs";

import { groups } from "./study-groups.js";

function browse(items, groups) {
  const $ = (s) => document.querySelector(s);
  let lang = location.hash === "#en" ? "en" : "zh",
    group = "all",
    current,
    link;
  const copy = (parts) => parts[lang === "zh" ? 0 : 1];
  const labels = { all: ["全部", "All"], ...groups };
  function button(name, click) {
    const b = document.createElement("button");
    b.textContent = name;
    b.onclick = click;
    return b;
  }
  function render() {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    $("#language").textContent = copy(["EN", "中文"]);
    $("h1").textContent = copy(["万物游乐场", "Worlds at Play"]);
    $("#save").textContent = copy(["保存单款", "Save game"]);
    $("#close").textContent = copy(["← 返回", "← Back"]);
    $("nav").replaceChildren();
    for (const [id, label] of Object.entries(labels)) {
      const b = button(copy(label), () => {
        group = id;
        render();
      });
      b.setAttribute("aria-pressed", group === id);
      $("nav").append(b);
    }
    $("main").replaceChildren();
    let count = 0;
    items.forEach((g, i) => {
      if (group !== "all" && g.group !== group) return;
      count++;
      const [name, hook] = g[lang],
        b = button("", () => play(g));
      b.id = g.id;
      b.innerHTML =
        '<figure><img alt=""></figure><div><small></small><h2></h2><p></p></div>';
      b.querySelector("img").src = "data:image/webp;base64," + g.covers[lang];
      b.querySelector("small").textContent =
        String(i + 1).padStart(2, "0") + "   /   " + copy(labels[g.group]);
      b.querySelector("h2").textContent = name;
      b.querySelector("p").textContent = hook;
      if (g.tip) {
        const tip = document.createElement("aside");
        tip.textContent = g.tip[lang];
        b.append(tip);
      }
      $("main").append(b);
    });
    const total = document.createElement("span");
    total.id = "count";
    total.textContent = count + " / " + items.length;
    $("nav").append(total);
  }
  function play(g) {
    current = g;
    $("#name").textContent = g[lang][0];
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-downloads");
    frame.title = g[lang][0];
    link = URL.createObjectURL(
      new Blob([Uint8Array.from(atob(g.game), (v) => v.charCodeAt(0))], {
        type: "text/html;charset=utf-8",
      }),
    );
    frame.src = link + "#" + lang;
    frame.onload = () => frame.focus();
    $("dialog").append(frame);
    $("dialog").showModal();
  }
  $("#language").onclick = () => {
    lang = lang === "en" ? "zh" : "en";
    location.hash = lang;
    render();
  };
  $("#save").onclick = () => {
    const a = document.createElement("a");
    a.href = link;
    a.download = current.id + ".html";
    a.click();
  };
  $("#close").onclick = () => $("dialog").close();
  $("dialog").onclose = () => {
    $("iframe")?.remove();
    URL.revokeObjectURL(link);
  };
  render();
}
export function shelf(cards) {
  return withLicense(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; media-src data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src blob:; connect-src 'none'">
<title>PlayX / 万物游乐场 · Worlds at Play</title>
<style>
*{box-sizing:border-box}body{background:#101f21;color:#fcf6de;margin:0 auto;max-width:1640px;padding:40px 4vw;font:16px/1.5 system-ui,sans-serif}button{cursor:pointer;color:inherit;font:inherit;border:1px solid #435658;border-radius:9px;padding:8px 16px;background:transparent}
button:focus-visible{outline:3px solid #ffd882;outline-offset:3px}button:hover{border-color:#ffce76}header,nav,section{display:flex;align-items:center;gap:10px}header{border-bottom:1px solid #435658;padding-bottom:18px}b{font-size:26px;letter-spacing:-1px}em{font:700 12px monospace;color:#ffca70;letter-spacing:.1em}
#language,#count,#save{margin-left:auto}h1{font-size:clamp(36px,5vw,74px);letter-spacing:-.04em;margin:24px 0 12px}nav{flex-wrap:wrap;margin-bottom:28px}nav button{border-radius:50px;font-size:14px}button[aria-pressed=true]{background:#ffcb73;color:#0e2625;border-color:#ffcb73;font-weight:bold}
main{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px}
main button{display:flex;flex-direction:column;background:#1c3233;padding:0;text-align:left;border-radius:16px;overflow:hidden;border-color:#32494a;transition:transform .2s}
aside{margin:auto 16px 14px;padding:9px 12px;color:#ffdb91;background:#102629;border-radius:9px;font-size:13px}main button:hover{transform:translateY(-3px)}figure{margin:0;width:100%;aspect-ratio:1.62;background:#0e1719}img{width:100%;height:100%;object-fit:contain;display:block}div{padding:18px 20px 22px}
small,#count{font-size:12px;color:#ffcb73;font-weight:650;white-space:pre;letter-spacing:.06em}h2{margin:5px 0;font-size:22px;letter-spacing:-.02em}h2:after{content:"  ▶";font-size:12px;color:#ffcb73}p{margin:0;font-size:14px;color:#c0d3cb}
dialog{padding:0;max-width:none;max-height:none;width:100%;height:100dvh;border:0;color:inherit;background:#101f21}
dialog[open]{display:flex;flex-direction:column}body:has(dialog[open]){overflow:hidden}section{padding:6px 12px}section button{font-size:14px;padding:7px 10px;flex:none}#name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}iframe{width:100%;flex:1;min-height:0;border:0}
@media(max-width:1200px){main{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:880px){main{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:590px){body{padding:18px}main{grid-template-columns:1fr}nav{gap:6px}nav button{padding:6px 10px}em{font-size:10px}}
</style></head>
<body><header><b>PlayX</b><em> / OFFLINE COLLECTION</em><button id="language"></button></header><h1></h1><nav></nav><main></main>
<dialog><section><button id="close"></button><strong id="name"></strong><button id="save"></button></section></dialog>
<script>(${browse.toString()})(${JSON.stringify(cards).replaceAll("<", "\\u003c")},${JSON.stringify(groups)})</script></body></html>`);
}

export async function testShelf(page, url, cards) {
  await page.goto(url);
  assert.equal(await page.locator("main button").count(), cards.length);
  await page.locator("nav button").nth(1).click();
  assert.equal(
    await page.locator("main button").count(),
    cards.filter((x) => x.group === "motion").length,
  );
  await page.locator("nav button").first().click();
  for (let [i, card] of cards.entries()) {
    if (i === 1) await page.locator("#language").click();
    if (i === 2) await page.setViewportSize({ width: 390, height: 844 });
    const button = page.locator("#" + card.id);
    if (card.tip)
      assert.equal(
        await button.locator("aside").innerText(),
        card.tip[i ? "en" : "zh"],
      );
    await button.click();
    const frame = page.frameLocator("iframe");
    await frame
      .locator(i ? "html[lang^=en] canvas" : "html[lang^=zh] canvas")
      .waitFor();
    await frame
      .locator("#state")
      .filter({ hasText: /\S/ })
      .waitFor({ state: "attached" });
    if (i === 0) {
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.click("#save"),
      ]);
      assert.deepEqual(
        fs.readFileSync(await download.path()),
        Buffer.from(card.game, "base64"),
      );
    }
    await page.click("#close");
    await page.locator("iframe").waitFor({ state: "detached" });
  }
}
