import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,timeout:16000})
const timer=setTimeout(()=>void b.close(),45000)
try{
 const c=await b.newContext({offline:true,hasTouch:true})
 try{
 const p=await c.newPage()
 p.setDefaultTimeout(5500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 for(const width of [390,1200]){
 await p.setViewportSize({width,height:820})
 await p.goto(pathToFileURL('index.html').href)
 assert(await p.evaluate(()=>[...document.images].every(i=>i.naturalWidth>0)&&document.body.scrollWidth<=innerWidth))
 for(const f of await p.locator('a').evaluateAll(ls=>ls.map(a=>a.getAttribute('href'))))assert(fs.existsSync(f),f)
 }
 for(let i=0;i<4;i++){
 const link=p.locator('article a:first-child').nth(i)
 await link.click()
 await p.waitForFunction(()=>document.getElementById('state')?.textContent.includes('ready'))
 await p.locator('#start').tap()
 await p.waitForFunction(()=>document.getElementById('state')?.textContent.includes('play'))
 console.log(await p.title())
 await p.goBack()
 }
 assert.deepEqual(errors,[])
 }finally{await c.close()}
}finally{clearTimeout(timer);await b.close();assert(!b.isConnected())}
