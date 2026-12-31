import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const load=f=>JSON.parse(fs.readFileSync(f))
const summary=load('reports/summary.json')
assert.equal(summary.length,6)
for(const {name,layout} of summary){
 const dir='delivery/'+name+'/'
 const report=load(dir+'report.json')
 assert.equal(digest(dir+'game.zip'),report.sha256)
 assert.equal(digest(dir+'index.html'),digest('builds/'+name+'/index.html'))
 assert.equal(report.networkAttempts,0)
 assert.equal(report.steps,111)
 assert.equal(layout,0)
 assert(report.promo.cards==='ready')
 for (const [file,hash] of Object.entries(report.quality.assets))assert.equal(digest(dir+'promo/'+file),hash)
 const logs=fs.readFileSync('reports/final.log','utf8')
 assert(logs.includes(name+'  3 ready')&&logs.includes(name+' -loss 1 run'))
 const fallback=load('reports/fallback.json').find(v=>v.name===name)
 assert(fallback.canvas&&!fallback.errors.length)
 console.log(name,report.sha256.slice(0,12),'PASS')
}
