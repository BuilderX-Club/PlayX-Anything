import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({headless:true,channel:'chrome',chromiumSandbox:true,timeout:18000}),timer=setTimeout(()=>void b.close(),220000)
const out={chrome:b.version(),platform:process.platform,arch:process.arch,rows:[]}
const list=['tide','lanternP','tideM','lanternE','tideP','lantern']
try{
 for(let round=-1;round<6;round++){
 for(const name of [...list.slice(Math.max(0,round)),...list.slice(0,Math.max(0,round))]){
 const c=await b.newContext({viewport:{width:1200,height:790},offline:true,locale:'zh-CN',hasTouch:true,serviceWorkers:'block'})
 try{
 console.log(round,name);const p=await c.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,115)))
 p.on('request',req=>{if(/^https?:/i.test(req.url()))errors.push(req.url().slice(0,110))})
 p.setDefaultTimeout(7500)
 await p.addInitScript(()=>{
 const fn=HTMLCanvasElement.prototype.getContext,types=new WeakMap()
 HTMLCanvasElement.prototype.getContext=function(k,...o){const x=fn.call(this,k,...o);if(x)types.set(this,k);return x}
 window.typeOfCanvas=el=>types.get(el)
 let measuring=false,started=0
 new MutationObserver((_m,obs)=>{
 const s=document.getElementById('state')?.innerText
 if(!window.startAt&&s?.includes('1 ready')&&document.documentElement.dataset.playxArt==='decoded'){
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!window.startAt)window.startAt=performance.now()}))
 }
 if(!measuring&&s?.includes('1 run')){
 measuring=true;const frames=[]
 function frame(t){if(started)frames.push(t-started);started=t;if(frames.length<73)requestAnimationFrame(frame);else window.samples=frames.slice(8)}
 requestAnimationFrame(frame);obs.disconnect()
 }
 }).observe(document,{childList:true,subtree:true,attributes:true,characterData:true})
 })
 await p.goto(pathToFileURL('builds/'+name+'/index.html').href)
 await p.waitForFunction(()=>window.startAt>0)
 await p.locator('#start').tap()
 await p.waitForFunction(()=>window.samples?.length===65)
 const detail=await p.evaluate(()=>({ready:window.startAt,intervals:window.samples,canvas:window.typeOfCanvas(document.querySelector('canvas')),canvasCount:document.querySelectorAll('canvas').length}))
 assert.equal(detail.canvasCount,1)
 await p.locator('#pause').tap();await p.waitForTimeout(55)
 assert.match(await p.locator('#state').innerText(),/pause/)
 const paused=await p.locator('#state').innerText()
 let dims=[]
 for(const [width,height] of [[390,844],[844,390],[320,568]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(115)
 const state=await p.evaluate(()=>({state:document.querySelector('#state').innerText,w:innerWidth,h:innerHeight,overflow:document.body.scrollWidth-innerWidth,bad:[...document.querySelectorAll("button,canvas")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.top<-.5||r.left<-.5||r.bottom>innerHeight+1||r.right>innerWidth+1)}).map(el=>el.id||el.tagName)}))
 assert.equal(state.state,paused);dims.push(state)
 if(!round)await p.screenshot({path:'reports/'+name+'-'+width+'.png'})
 }
 await p.locator('#pause').tap();await p.waitForTimeout(55)
 await p.keyboard.press(name.startsWith('tide')?'ArrowUp':'Space')
 assert.match(await p.locator('#state').innerText(),/run/)
 await p.keyboard.press('r')
 assert.match(await p.locator('#state').innerText(),/ready/)
 assert.deepEqual(errors,[])
 if(round>=0)out.rows.push({name,round,...detail,dims})
 }finally{await c.close()}
 }
 fs.writeFileSync('reports/bench.json',JSON.stringify(out,null,2));console.log('done',round)
 }
}finally{clearTimeout(timer);await b.close();console.log('closed',!b.isConnected())}
