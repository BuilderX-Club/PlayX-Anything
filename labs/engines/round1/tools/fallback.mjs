import {chromium} from "playwright-core"
import fs from "node:fs"
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome',headless:true,timeout:18000,chromiumSandbox:true,args:['--disable-webgl']})
const guard=setTimeout(()=>void b.close(),90000),data=[]
try{
for(const name of ["tide","tideP","tideM","lantern","lanternP","lanternE"]){
 const c=await b.newContext({offline:true,hasTouch:true,viewport:{width:900,height:660},locale:"zh-CN"})
 try{
 const p=await c.newPage();p.setDefaultTimeout(4600)
 const errors=[]
 p.on("pageerror",e=>errors.push(e.message.slice(0,120)))
 await p.goto(pathToFileURL('builds/'+name+'/index.html').href)
 await p.waitForFunction(()=>document.getElementById('state').innerText.includes('ready'))
 await p.locator('#start').tap()
 await p.waitForFunction(()=>parseInt(document.querySelector('#state').innerText.split(' ')[5])>=28)
 const canvas=await p.evaluate(()=>!!document.querySelector('canvas')?.getContext("2d"))
 await p.screenshot({path:"reports/"+name+"-fallback.png"})
 data.push({name,canvas,errors})
 }catch(e){data.push({name,failed:e.message.slice(0,130),status:await c.pages()[0].locator("#state").textContent()})}
 finally{await c.close()}
}
fs.writeFileSync("reports/fallback.json",JSON.stringify(data,null,2));console.log(data)
}finally{clearTimeout(guard);await b.close();console.log("closed",!b.isConnected())}
