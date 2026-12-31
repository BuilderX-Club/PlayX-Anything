import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const fallback=process.argv.includes('--canvas')
const small=process.argv.includes('--quick')
const passes=small||fallback?1:5
const dir=small?'smoke':fallback?'fallback':'bench'
const b=await chromium.launch({channel:'chrome',headless:true,timeout:18000,chromiumSandbox:true,args:fallback?['--disable-webgl']:[]})
const watchdog=setTimeout(()=>void b.close(),260000)
const report={browser:b.version(),os:process.platform,arch:process.arch,rows:[]}
const tests=['cafe-eva','cafe-phaser','explore-melon','explore-phaser',...(fallback?[]:['cafe-eva+','cafe-phaser+'])]
const requested=process.argv.filter(s=>tests.includes(s))
try{
for(let round=passes===1?0:-1;round<passes;round++){
 const queue=requested.length?requested:tests
 for(const name of [...queue.slice(round+1),...queue.slice(0,round+1)]){
 const stress=name.endsWith('+'),id=name.replace('+',''),cafe=id.startsWith('cafe')
 const c=await b.newContext({viewport:{width:1200,height:800},offline:true,locale:'zh-CN',hasTouch:true,acceptDownloads:false,serviceWorkers:'block'})
 const errors=[]
 try{
 const p=await c.newPage()
 p.setDefaultTimeout(7500)
 p.on('pageerror',e=>errors.push(e.message.slice(0,145)))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,90))})
 await p.addInitScript(()=>{
 const get=HTMLCanvasElement.prototype.getContext,types=new WeakMap()
 HTMLCanvasElement.prototype.getContext=function(k,...args){const v=get.call(this,k,...args);if(v)types.set(this,k);return v}
 const raf=window.requestAnimationFrame.bind(window)
 const work=new Map()
 window.requestAnimationFrame=fn=>raf(t=>{
 const from=performance.now()
 try{fn(t)}finally{work.set(t,(work.get(t)||0)+performance.now()-from)}
 })
 const frame=[]
 let running=false
 new MutationObserver((a,obs)=>{
 const status=document.querySelector('#state')?.textContent||''
 if(!running&&status.includes('ready')){
 running=true;obs.disconnect()
 raf(()=>raf(()=>{window.readyStamp=performance.now()}))
 }
 }).observe(document,{subtree:true,characterData:true,childList:true})
 window.measure=()=>{let previous=null;function sample(t){
 if(previous!==null)frame.push([t-previous,work.get(previous)||0])
 previous=t
 if(frame.length<114)raf(sample)
 else window.result={samples:frame.slice(12),backend:types.get(document.querySelector('#view canvas')||document.querySelector('canvas')),ready:window.readyStamp}
 }raf(sample)}
 })
 await p.goto(pathToFileURL('builds/'+id+'/index.html').href+(stress?'?stress=1':''))
 await p.waitForFunction(()=>window.readyStamp)
 await p.locator('#start').tap()
 const read=()=>p.locator('#state').innerText()
 await p.evaluate(()=>window.measure())
 const inputs=cafe?['1','4','2','3','5']:['ArrowUp','ArrowRight','ArrowRight','ArrowRight','ArrowDown','ArrowDown']
 const states=[]
 for(const key of inputs){
 await p.keyboard.press(key)
 await p.waitForTimeout(cafe?315:355)
 states.push(await read())
 }
 await p.waitForFunction(()=>window.result)
 const metrics=await p.evaluate(()=>window.result)
 const end=await read()
 if(!round)await p.screenshot({path:'reports/'+dir+'-'+name+'.png'})
 const layouts=[]
 if(!stress&&!round){
 for(const [width,height] of [[390,844],[844,390],[320,568]]){
 await p.setViewportSize({width,height});await p.waitForTimeout(175)
 layouts.push(await p.evaluate(()=>({w:innerWidth,h:innerHeight,overflow:document.body.scrollWidth-innerWidth,bad:[...document.querySelectorAll('canvas,button')].filter(el=>{const q=el.getBoundingClientRect();return q.width&&q.height&&(q.left<-.5||q.right>innerWidth+1||q.top<-.5||q.bottom>innerHeight+1)}).map(el=>el.id||el.tagName)})))
 if(!fallback)await p.screenshot({path:'reports/'+dir+'-'+id+'-'+width+'.png'})
 }
 }
 await p.keyboard.press('r')
 await p.waitForTimeout(180)
 const reset=await read()
 const row={round,name,states,end,reset,...metrics,errors,layouts}
 console.log(round,name,metrics.backend,Math.round(metrics.ready),end,reset,errors,layouts.map(l=>l.bad))
 if(round>=0)report.rows.push(row)
 fs.writeFileSync('reports/'+dir+'.json',JSON.stringify(report))
 }catch(e){console.error(name,errors,e.message.slice(0,200));if(!small)throw e}
 finally{await c.close()}
 }
}
}finally{clearTimeout(watchdog);await b.close();assert(!b.isConnected())}
