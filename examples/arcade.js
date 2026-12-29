// A single offline shelf for distribution. Individual games never load the shelf.
import { withLicense } from "../skills/playx-anything/scripts/attribution.mjs";
import fs from "node:fs";
import { catalog } from "./catalog.js";
const cards = catalog.filter((item) => item.card);
function base(file) {
  return fs.readFileSync(file).toString("base64");
}
const tools = new Set(
  cards.filter((item) => item.kind === "tool").map((item) => item.id),
);
const games = cards.length - tools.size;
function cover(name) {
  const suffix = fs.existsSync("docs/images/" + name + ".jpg")
    ? ".jpg"
    : ".png";
  const en = "docs/images/" + name + "-en" + suffix;
  return {
    mime: suffix === ".jpg" ? "jpeg" : "png",
    img: base("docs/images/" + name + suffix),
    imgEn: fs.existsSync(en) ? base(en) : undefined,
  };
}
const data = cards.map(({ id, card, entry }) => ({
  id,
  tool: tools.has(id),
  copy: card.zh.flatMap((text, i) => [text, card.en[i]]),
  ...cover(card.cover),
  file: base(entry),
}));
fs.writeFileSync(
  "examples/arcade.html",
  withLicense(`<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'">
<title>PlayX-Anything · Arcade</title><style>
*{box-sizing:border-box}body{background:#121926;color:#faf1db;margin:0;font:16px/1.54 system-ui}main{max-width:1230px;margin:auto;padding:25px 4vw 8vh}
header,footer{display:flex;align-items:center;justify-content:space-between}header{padding-bottom:15px;border-bottom:1px solid #344253}
strong{font:700 18px monospace;display:flex;align-items:center;gap:12px}strong img{width:46px}h1{margin:34px 0 14px;font-size:clamp(30px,5vw,60px);line-height:1.15}h2{margin:12px 0;font-size:25px}
p{margin:5px 0 24px;color:#bbced6}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,288px),1fr));gap:20px;margin-top:26px}
article{background:#202c3c;border-radius:15px;overflow:hidden;display:flex;flex-direction:column}article p{padding:0 19px;flex:1}
h2,small{padding:0 19px}small{display:block;margin-top:15px;color:#82dfca;letter-spacing:.055em}
a,button{color:inherit;text-decoration:none;font:inherit;cursor:pointer}
button{background:#233848;border-radius:22px;border:0;font-size:14px;padding:10px 16px}
a:hover,button:hover{filter:brightness(1.14);text-decoration:underline}
footer{padding:0 19px 19px}footer a:first-child{color:#12202a;background:#ffcc6c;border-radius:8px;padding:9px 17px;font-weight:700}
footer a:last-child{font-size:14px}article img{width:100%;display:block;aspect-ratio:1.6;object-fit:cover;object-position:center 38%;background:#0f2238}
</style>
<main><header><strong><img alt="" src="data:image/svg+xml;base64,${base("docs/images/mark.svg")}">PlayX-Anything</strong><button id="lang">EN / 中文</button></header><h1></h1><p></p><section></section></main>
<script>
const shelf=${JSON.stringify(data).replaceAll("<", "\\u003c")}
const key='playx-arcade:lang';
function preferred(){
 if(location.hash==='#en'||location.hash==='#zh')return location.hash.slice(1)
 try{const choice=localStorage.getItem(key);if(choice==='en'||choice==='zh')return choice}catch{}
 return /^zh/i.test(navigator.language)?'zh':'en'
}
let en=Number(preferred()==='en')
function render(){
 document.documentElement.lang=en?'en':'zh-CN'
 document.getElementById('lang').textContent=en?'简体中文':'English'
 document.title=en?'PlayX-Anything · Arcade':'PlayX-Anything · 试玩馆'
 document.querySelector('h1').textContent=en?'What can become a game?':'什么都能玩一局。'
 document.querySelector('p').textContent=en?'${games} games and ${tools.size} art tools. All included in this file. Open in a new tab or save a standalone copy. Game languages vary.':'${games} 款游戏，${tools.size} 个创作工具。点击封面直接玩，也能单独保存，断网照样打开。'
 const parent=document.querySelector('section')
 parent.replaceChildren()
 for(const item of shelf){
  if(!item.url)item.url=URL.createObjectURL(new Blob([Uint8Array.from(atob(item.file),c=>c.charCodeAt(0))],{type:'text/html;charset=utf-8'}))
  const a=document.createElement('article')
  a.dataset.id=item.id
  a.innerHTML='<a target="_blank" rel="noopener"><img></a><small></small><h2></h2><p></p><footer><a target="_blank" rel="noopener"></a><a download></a></footer>'
  const img=a.querySelector('img');img.src='data:image/'+item.mime+';base64,'+(en&&item.imgEn||item.img);img.alt=item.copy[en]
  a.querySelector('small').textContent=item.copy[2+en]
  a.querySelector('h2').textContent=item.copy[en]
  a.querySelector('p').textContent=item.copy[4+en]
  const links=a.querySelectorAll('a')
  for(const link of links)link.href=item.url+(en?'#en':'#zh')
  links[1].textContent=!item.tool?(en?'Play ↗':'玩一局 ↗'):(en?'Open ↗':'打开 ↗')
  links[2].download=item.id+'.html';links[2].textContent=en?'Save HTML':'保存 HTML'
  parent.append(a)
 }
}
document.getElementById('lang').onclick=()=>{en=1-en;try{localStorage.setItem(key,en?'en':'zh')}catch{}render()};render()
</script></html>`),
);
