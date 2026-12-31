import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=p=>JSON.parse(fs.readFileSync('reports/'+p+'.json'))
const bench=read('bench'),fallback=read('fallback')
const quant=(a,q)=>+a.sort((a,b)=>a-b)[Math.ceil(a.length*q)-1].toFixed(2)
const table={}
assert.equal(bench.rows.length,30)
assert.equal(fallback.rows.length,4)
for(const r of [...bench.rows,...fallback.rows]){
 const cafe=r.name.startsWith('cafe')
 assert.deepEqual(r.errors,[])
 assert.equal(r.end,cafe?'next 1 5 3 -1 15 1':'play 4 3 1 5 1')
 assert.equal(r.reset,cafe?'play 1 0 0 -1 0 1':'ready 1 1 0 0 0')
 for(const l of r.layouts){assert.deepEqual(l.bad,[]);assert.equal(l.overflow,0)}
 assert.equal(r.samples.length,102)
}
for(const name of ['cafe-eva','cafe-phaser','cafe-eva+','cafe-phaser+','explore-melon','explore-phaser']){
 const rows=bench.rows.filter(r=>r.name===name)
 assert.equal(rows.length,5)
 const id=name.replace('+','')
 const alt=fallback.rows.find(r=>r.name===id)
 assert.equal(alt.backend,'2d')
 const s=rows.flatMap(r=>r.samples)
 table[name]={api:rows[0].backend,ready:quant(rows.map(r=>r.ready),.5),frame95:quant(s.map(r=>r[0]),.95),js50:quant(s.map(r=>r[1]),.5),js95:quant(s.map(r=>r[1]),.95),slow:s.filter(r=>r[0]>25).length,zip:fs.statSync('builds/'+id+'/game.zip').size}
}
fs.writeFileSync('reports/summary.json',JSON.stringify(table,null,2))
console.table(table)
