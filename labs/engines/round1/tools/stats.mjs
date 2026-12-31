import fs from 'node:fs'
import {PNG} from 'pngjs'
import pixelmatch from 'pixelmatch'
import assert from 'node:assert/strict'
const read=f=>JSON.parse(fs.readFileSync('reports/'+f+'.json'))
const median=a=>{const s=a.slice().sort((a,b)=>a-b);return(s[Math.floor((a.length-1)/2)]+s[Math.floor(a.length/2)])/2}
const q=(a,n)=>a.slice().sort((a,b)=>a-b)[Math.ceil(n*a.length)-1]
const round=n=>Math.round(n*10)/10
const result=[]
for(const [name,engine] of Object.entries({tide:'Eva.js',tideP:'Phaser',tideM:'melonJS',lantern:'melonJS',lanternP:'Phaser',lanternE:'Eva.js'})){
 const rows=read('bench').rows.filter(r=>r.name===name),size=JSON.parse(fs.readFileSync('delivery/'+name+'/report.json'))
 assert.equal(rows.length,6)
 const high=rows.flatMap(r=>r.intervals),start=rows.map(r=>r.ready)
 const load=(n,k)=>PNG.sync.read(fs.readFileSync('delivery/'+n+'/'+k+'.png'))
 const diffs=['stage1','shine','stage2','stage3'].map(key=>{
 const a=load(name,key),b=load(name.startsWith('tide')?'tideP':'lanternP',key)
 return pixelmatch(a.data,b.data,null,a.width,a.height,{threshold:.1,includeAA:true})
 })
 result.push({name,engine,canvas:rows[0].canvas,html:size.size,zip:size.packed,ready:round(median(start)),min:round(Math.min(...start)),max:round(Math.max(...start)),p50:round(median(high)),p95:round(q(high,.95)),over33:high.filter(x=>x>33.5).length,layout:rows.flatMap(r=>r.dims).filter(d=>d.overflow>0||d.bad.length).length,diffs})
}
console.table(result);fs.writeFileSync('reports/summary.json',JSON.stringify(result,null,2))
