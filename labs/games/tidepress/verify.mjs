import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const reached=new Map([[0,[]]])
for(const [ink,path] of reached)for(const [i,mask] of [11,23,38,89,186,308,200,464,416].entries())if(!reached.has(ink^mask))reached.set(ink^mask,[...path,i])
const paths=[186,427,491,327,256].map(x=>reached.get(x))
assert.equal(reached.size,512);assert.deepEqual(paths.map(x=>x.length),[1,2,3,4,5]);console.log('states',reached.size,paths)
const b=await chromium.launch({channel:'chrome',headless:true,timeout:15000,chromiumSandbox:true,args:['--disable-webgl']})
const timer=setTimeout(()=>void b.close(),50000)
try{const c=await b.newContext({offline:true,hasTouch:true,viewport:{width:390,height:844}})
try{const p=await c.newPage();p.setDefaultTimeout(4500);const err=[];p.on('pageerror',e=>err.push(e.message))
await p.goto(pathToFileURL('release/index.html').href)
const tap=async id=>p.locator('#'+id).tap(),state=async()=>p.locator('#state').innerText()
await tap('b0');assert.match(await state(),/^dry/);await tap('undo');await tap('b4')
for(const [width,height] of [[390,844],[844,390],[320,568],[1200,800]]){
 await p.setViewportSize({width,height});await p.waitForFunction(()=>document.querySelector('canvas').clientWidth>0)
 await p.screenshot({path:width+'.png'});const layout=await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,document.querySelector('canvas').clientWidth,document.querySelector('#grid').clientWidth]);assert.deepEqual(layout.slice(0,2),[width,height]);assert(Math.abs(layout[2]-layout[3])<=1);console.log(width,layout)
}
await tap('next');await tap('b3');await tap('next');assert.match(await p.locator('#msg').innerText(),/撤回/);await p.keyboard.press('z')
for(let i=1;i<5;i++){
 for(const k of paths[i].reverse())await p.keyboard.press(String(k+1))
 assert.match(await state(),/^win/);await tap('next')
}
console.log(await state(),err);assert.deepEqual(err,[])
}finally{await c.close()}}finally{clearTimeout(timer);await b.close()}
