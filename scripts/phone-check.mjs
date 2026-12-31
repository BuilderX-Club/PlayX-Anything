// Companion for USB testing only. Serve the sealed player bytes without instrumenting the game.
// The outer page samples browser RAF intervals, physical gestures and the player's read-only HUD.
import { createServer } from "node:http";
import { readFileSync, appendFileSync } from "node:fs";
import { randomUUID, createHash } from "node:crypto";
import { unzipSync } from "fflate";
import { inspect, readInput } from "../src/core.js";
const [zip, log, port = "41786"] = process.argv.slice(2);
const raw = readFileSync(zip);
const game = unzipSync(raw)["index.html"];
if (
  !inspect(readInput("game.zip", raw)).archive ||
  !game ||
  Object.keys(unzipSync(raw)).length !== 1
)
  throw Error("Expected checked standalone ZIP");
const sha256 = createHash("sha256").update(raw).digest("hex");
const base = "/" + (process.env.PLAYX_RUN_ID || randomUUID()) + "/";
const shell = `<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>PlayX · USB 测试</title>
<style>body{margin:0;background:#10192c}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}iframe.wide{width:100vh;height:100vw;transform-origin:top left;transform:translateX(100vw) rotate(90deg)}small{position:fixed;bottom:0;left:5px;opacity:.8;color:white;pointer-events:none;font:10px system-ui}</style></head>
<body><iframe src="player" allow="autoplay"></iframe><small>PlayX · USB</small><button id="turn" style="position:fixed;right:5px;bottom:5px;border-radius:20px;padding:7px">横屏测试</button><script>
const frame=document.querySelector('iframe'), status=document.querySelector('small')
const turn=document.getElementById('turn')
turn.onclick=async()=>{
 if(frame.classList.contains('wide')){
   frame.classList.remove('wide')
   screen.orientation.unlock?.()
   if(document.fullscreenElement)await document.exitFullscreen()
   turn.textContent='横屏测试'
   return
 }
 try{
  if(!document.fullscreenElement){
   await document.documentElement.requestFullscreen()
   await screen.orientation.lock('landscape')
   turn.textContent='退出横屏'
  }else{
   screen.orientation.unlock()
   await document.exitFullscreen()
   turn.textContent='横屏测试'
  }
 }catch(e){post({kind:'orientation-error',name:e.name});frame.classList.add('wide');turn.textContent='退出横向视口'}
}
const records=[]
const post=x=>records.push({ms:Math.round(performance.now()),w:innerWidth,h:innerHeight,dpr:devicePixelRatio,...x})
let sending=false
setInterval(async()=>{
 if(sending || !records.length)return
 sending=true
 try{
  const data=records.slice(0,4)
  const response=await fetch('report',{cache:'no-store',method:'POST',body:JSON.stringify(data),signal:AbortSignal.timeout(2000)})
  if(response.ok)records.splice(0,data.length)
 }catch{}finally{sending=false}
},450)
frame.addEventListener('load',()=>{
 const win=frame.contentWindow,doc=frame.contentDocument
 const state=()=>doc.getElementById('state')?.textContent
 const sound=doc.getElementById('sound')
 const box=id=>{let b=doc.querySelector(id)?.getBoundingClientRect();return b?[b.x,b.y,b.width,b.height].map(Math.round):null}
 const layout=()=>post({kind:'layout',viewport:[win.innerWidth,win.innerHeight],rotatedFrame:frame.classList.contains('wide'),screen:[screen.width,screen.height],canvas:box('canvas'),pad:box('#hold'),sound:box('#sound'),reset:box('#retry'),angle:screen.orientation?.angle})
 setTimeout(layout,650)
 win.addEventListener('resize',()=>setTimeout(layout,450))
 document.addEventListener('visibilitychange',()=>post({kind:'visibility',hidden:document.hidden}))
 for(const ev of ['pointerdown','pointerup','pointercancel'])doc.addEventListener(ev,e=>post({kind:ev,pointer:e.pointerType,trusted:e.isTrusted,x:Math.round(e.clientX),y:Math.round(e.clientY),target:e.target.id||e.target.tagName,state:state()}),true)
 win.addEventListener('error',e=>post({kind:'error',message:e.message.slice(0,150)}))
 let prev=0,deltas=[],phase='',maxPeak=0,last=0,total=0,top=0,worst=0,slow=0,actions=0
 function tick(t){
  const p=state(),audio=sound?.dataset.audio,muted=sound?.getAttribute('aria-pressed')
  const peak=Number(sound?.dataset.peak||0)
  maxPeak=Math.max(peak,maxPeak)
  if(!document.hidden&&prev&&t>prev)deltas.push(t-prev)
  prev=t
  if(p!==phase){actions++;phase=p;post({kind:'state',state:p,audio,muted})}
  if(t-last>1200&&deltas.length){
    const sorted=deltas.sort((a,b)=>a-b),fps=Math.round(1000*sorted.length/sorted.reduce((a,b)=>a+b))
    total+=deltas.length;top=Math.max(top,maxPeak);worst=Math.max(worst,sorted.at(-1));slow+=deltas.filter(x=>x>33.4).length;status.textContent='USB · '+fps+' fps · '+(audio||'待触控')+' · '+top.toFixed(3)+' · '+total+' / '+slow+' / '+Math.round(worst)+' · '+actions
    post({kind:'sample',state:p,audio,muted,maxPeak,viewport:[win.innerWidth,win.innerHeight],frames:sorted.map(d=>Math.round(d*10)/10)})
    deltas=[];maxPeak=0;last=t
  }
  requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
})
</script></body></html>`;
const server = createServer((req, res) => {
  const send = (code, type, data) => {
    res.writeHead(code, {
      "Content-Type": type,
      "Cache-Control": "no-store",
      Connection: "close",
      "Referrer-Policy": "no-referrer",
    });
    res.end(data);
  };
  if (req.headers.host === "127.0.0.1:" + port) {
    if (req.method === "GET" && req.url === base)
      return send(200, "text/html;charset=utf-8", shell);
    if (req.method === "GET" && req.url === base + "player")
      return send(200, "text/html;charset=utf-8", game);
    if (req.method === "POST" && req.url === base + "report") {
      let s = "";
      req.on("data", (b) => {
        if (s.length < 8192) s += b;
      });
      req.on("end", () => {
        try {
          for (const record of JSON.parse(s))
            appendFileSync(log, JSON.stringify({ ...record, sha256 }) + "\n");
          send(204, "text/plain", "");
        } catch {
          send(400, "text/plain", "invalid");
        }
      });
      return;
    }
  }
  send(404, "text/plain", "closed");
});
server.listen(Number(port), "127.0.0.1", () =>
  console.log("http://127.0.0.1:" + port + base),
);
setTimeout(() => server.close(), 25 * 60 * 1000).unref();
