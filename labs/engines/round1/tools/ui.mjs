import {chromium} from "playwright-core"
import {pathToFileURL} from "node:url"
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,timeout:16000})
const guard=setTimeout(()=>void b.close(),90000)
try{
 const c=await b.newContext({offline:true,hasTouch:true,viewport:{width:1200,height:810}})
 try{
 const p=await c.newPage()
 p.setDefaultTimeout(7000)
 const errors=[];p.on("pageerror",e=>errors.push(e.message.slice(0,125)))
 await p.goto(pathToFileURL('index.html').href)
 assert.equal(await p.locator('#data tr').count(),6)
 for(const game of ['roof','sea']){
 await p.locator('#'+game).click()
 for(const engine of ['eva','melon']){
 await p.locator('#which').selectOption(engine)
 for(const key of ['stage3','shine','stage2','stage1']){
 await p.locator('#stage').selectOption(key)
 await p.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())))
 }
 }}
 await p.locator('#mix').press('ArrowRight')
 assert.equal(await p.locator('#handle').evaluate(el=>el.style.left),'51%')
 await p.evaluate(()=>window.scrollTo(0,0))
 await p.screenshot({path:'reports/home.png'})
 await p.setViewportSize({width:390,height:844})
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
 for(const id of ['tide','lantern']){
 await p.goto(pathToFileURL('delivery/'+id+'/index.html').href)
 await p.locator('#start').tap()
 await p.locator('#pause').tap()
 await p.locator('#pause').tap()
 await p.keyboard.press(id==='tide'?'ArrowDown':'Space')
 console.log(id,await p.locator('#state').innerText())
 assert.match(await p.locator('#state').innerText(),/run/)
 }
 assert.deepEqual(errors,[])
 }finally{await c.close()}
}finally{clearTimeout(guard);await b.close();console.log('closed',!b.isConnected())}
