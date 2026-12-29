import { actingKit } from "../assets/acting.js";
import { figureKit } from "../assets/figure.js";
import { motionKit } from "../assets/motion.js";
import { puppetKit } from "../assets/puppet.js";
import { dispatchLife } from "../assets/dispatch-life.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withLicense } from "./attribution.mjs";
import { dispatchRules, mountDispatch } from "../assets/dispatch.js";
const asset = (name, encoding = "utf8") =>
  fs.readFileSync(new URL("../assets/" + name, import.meta.url), encoding);
export function dispatchKit(only) {
  const cards = JSON.parse(asset("styles.json"))
    .filter((c) => c.sample?.collection === "dispatch")
    .sort((a, b) => a.sample.station - b.sample.station);
  if (cards.length !== 16 || cards.some((c, i) => c.sample.station !== i + 1))
    throw Error("Invalid dispatch order");
  const selected = cards
    .map(({ id, medium, palette, label, zh, figure }, i) => ({
      figure,
      id,
      medium,
      palette,
      en: label,
      cn: zh.label,
      sheet: i >> 2,
      source: [(i % 2) * 836 + 3, (i % 4 > 1 ? 470 : 0) + 3, 830, 464],
    }))
    .filter((row) => !only || only.has(row.id));
  if (only && (!only.size || selected.length !== only.size))
    throw Error("Use a literal sceneKit ID from the dispatch collection");
  const images = {};
  for (const { sheet } of selected)
    images[sheet] ??=
      "data:image/webp;base64," +
      asset("dispatch-" + (sheet + 1) + ".webp", "base64");
  const portraits = {},
    fronts = {};
  const ids = selected.map((card) => card.figure.portrait);
  const extras = only ? {} : JSON.parse(asset("cast/variants.json"));
  ids.push(...Object.keys(extras));
  for (const name of ids) {
    if (!/^[a-z0-9-]+$/.test(name)) throw Error("Invalid portrait name");
    fronts[name] =
      "data:image/webp;base64," +
      asset("cast/front/" + name + ".webp", "base64");
    portraits[name] =
      "data:image/webp;base64," + asset("cast/" + name + ".webp", "base64");
  }
  return {
    cards: selected,
    images: only ? images : Object.values(images),
    portraits,
    fronts,
    extras,
  };
}
export function dispatchRuntime() {
  return (
    [motionKit, puppetKit, actingKit, figureKit, dispatchLife, dispatchRules]
      .map((fn) => fn.toString())
      .join("\n") +
    "\n" +
    mountDispatch.toString() +
    "\nconst dispatchData=" +
    JSON.stringify(dispatchKit()).replaceAll("<", "\\u003c") +
    ";\n"
  );
}
export function dispatchBuild() {
  return withLicense(`<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data:;connect-src 'none';base-uri 'none'">
 <title>万物邮局 · Elsewhere Post</title>
 <style>*{box-sizing:border-box}body{margin:0;background:#101726;min-height:100dvh;display:grid;place-items:center}#app{width:min(100%,177.77dvh)}@media(max-width:760px){#app{width:100%}}@media(max-width:580px) and (orientation:portrait){body{background:#131c29}#app{background:var(--ink);padding-block:3vh;border-block:2px dashed var(--paper)}#app::before{content:"✉    E L S E W H E R E     /     P O S T";display:block;text-align:center;font:600 12px monospace;color:var(--paper);padding-bottom:2vh;letter-spacing:1px}}</style>
 <div id="app"></div><script>
 ${dispatchRuntime()}
 const [language,station]=location.hash.slice(1).split('/')
 const i=Math.max(0,dispatchData.cards.findIndex(c=>c.id===station))
 const lang=['zh','en'].includes(language)?language:(/^zh/i.test(navigator.language)?'zh':'en')
 document.documentElement.lang=lang
 mountDispatch(document.querySelector('#app'),dispatchData,i,lang)
 </script></html>`);
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (!process.argv[2]) throw Error("Choose a new HTML file");
  fs.writeFileSync(process.argv[2], dispatchBuild(), { flag: "wx" });
}

// A downloaded source file contains no image payload. stage.mjs resolves the
// explicitly selected art from the installed Skill at build time.
export function sceneStarter(card, lang = "en") {
  if (card.sample?.collection !== "dispatch")
    throw Error("Expected a playable style");
  const label = lang === "zh" ? (card.zh?.label ?? card.label) : card.label;
  const note = lang === "zh" ? (card.zh?.layout ?? card.layout) : card.layout;
  const prompt =
    lang === "zh"
      ? "依次触碰三个光标 · 点错重来"
      : "Tap the beacons in order · A miss resets";
  return `// Build with node cli.js canvas your-source.js game.html
const directions = [${JSON.stringify({ id: card.id, title: label, note })}];
function createGame({ctx, dot, rect, text, input}) {
  const scene = sceneKit(${JSON.stringify(card.id)});
  const [ink,paper,accent,secondary,gold] = scene.palette;
  const motion=motionKit({reduced:matchMedia("(prefers-reduced-motion: reduce)").matches})
  const cast=figureKit(ctx,motion)
  let time=0, from=120, to=120, when=-2
  const position=()=>motion.mix(from,to,motion.smooth((time-when)/1.1))
  // Move these anchors to match your subject. Replace the rules independently.
  const points = [[590,190],[287,302],[724,356]];
  let step = 0;
  return {
    width:960, height:540, title:${JSON.stringify(label)}, lang:${JSON.stringify(lang)},
    hint:${JSON.stringify(prompt)}, background:ink, ready:scene.ready,
    status:()=>step===3?'complete':'seek '+(step+1),
    reset(){cast.reset();time=0;step=0;from=120;to=120;when=-2},
    tick(dt){time+=dt},
    action(type) {
      if(type!=='down') return;
      from=position();when=time;
      if(step===points.length){step=0;to=120;return}
      const [x,y]=points[step];
      step=Math.hypot(x-input.x,y-input.y)<=56?step+1:0;
      to=step?x-90:120;
    },
    draw(){
      scene.paint(ctx,0,0,960,540);
      const x=position(), aim=points[Math.max(0,step-1)];
      const dir=to>=from?1:-1
      cast.paint({design:scene.figure,portrait:scene.portrait,front:scene.front,x,y:410,height:145,time,dir,step:time-when<1.1,travel:(x-from)*dir,lookAt:aim,mood:step===points.length?1:0})
      points.forEach(([x,y],i)=>{
        dot(x,y,43,ink);dot(x,y,38,i<step?secondary:paper);
        text(i<step?'✓':String(i+1),x,y,'bold 33px system-ui',ink,'center');
      });
      rect(104,437,752,73,ink,18);
      text(step===3?${JSON.stringify(lang === "zh" ? "完成 · 轻点重来" : "Complete · Tap to replay")}:this.hint,480,474,'bold 26px system-ui',paper,'center');
    }
  };
}
`;
}
