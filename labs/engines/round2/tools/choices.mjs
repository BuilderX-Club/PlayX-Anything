import {begin,step,late,ids} from '../src/cafe-rules.ts'
import {rows} from '../src/explore.ts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const shifts=[]
for(let wave=0;wave<3;wave++)for(const tea of [0,1]){
 const ends=[]
 function visit(s,path){
 if(s.mask===3){ends.push({coins:s.coins,turn:s.turn,tea:s.tea,path});return}
 if(late(s))return
 for(const a of ids){const t=step(s,a);if(t.state!==s)visit(t.state,[...path,a])}
 }
 visit(begin(wave,0,tea),[])
 const max=Math.max(...ends.map(e=>e.coins))
 shifts.push({wave:wave+1,tea,count:ends.length,max,shortest:Math.min(...ends.map(e=>e.turn)),example:ends.find(e=>e.coins===max)})
}
const W=rows[0].length
const g=rows.join('')
const gems=Array.from(g,(s,i)=>s==='*'?i:-1).filter(x=>x>=0)
const todo=[{p:g.indexOf('S'),mask:0,path:''}],seen=new Set()
let shortest
for(const n of todo){
 if(seen.has(n.p*8+n.mask))continue
 seen.add(n.p*8+n.mask)
 if(g[n.p]==='G'&&n.mask===7){shortest=n.path;break}
 for(const [a,d] of Object.entries({R:1,U:-W,D:W,L:-1})){
 const p=n.p+d,i=gems.indexOf(p)
 if(g[p]&&g[p]!=='#')todo.push({p,mask:n.mask|(i>=0?1<<i:0),path:n.path+a})
 }
}
assert(shortest)
const best=Math.max(...[0,1,2].map(k=>shifts.reduce((m,v)=>m+((v.wave-1===k)===(v.tea===1)?v.max:0),0)))
const result={shifts,best,gems,steps:shortest.length,shortest}
fs.writeFileSync('reports/choices.json',JSON.stringify(result,null,2))
console.log(JSON.stringify(result))
