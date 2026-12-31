import {PNG} from 'pngjs'
import diff from 'pixelmatch'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const proof={}
for(const [kind,engine] of [['cafe','eva'],['explore','melon']]){
 const ids=[kind+'-'+engine,kind+'-phaser']
 const shots=JSON.parse(fs.readFileSync('reports/'+kind+'.json')).promo.shots
 const result=proof[kind]={}
 for(const id of ids){
  const read=p=>fs.readFileSync('delivery/'+id+'/'+p)
  const r=JSON.parse(read('report.json')),m=JSON.parse(read('promo/manifest.json'))
  assert.equal(r.status,'checked');assert.equal(r.networkAttempts,0)
  assert.equal(r.steps,kind==='cafe'?65:114)
  assert.equal(createHash('sha256').update(read('game.zip')).digest('hex'),r.sha256)
  assert.equal(m.sha256,r.sha256)
  for(const [file,hash] of Object.entries(r.quality.assets))assert.equal(createHash('sha256').update(read('promo/'+file)).digest('hex'),hash)
  result[id]=r.sha256
 }
 for(const shot of shots){
  const [a,b]=ids.map(n=>PNG.sync.read(fs.readFileSync('delivery/'+n+'/'+shot+'.png')))
  assert.equal(a.width,b.width);assert.equal(a.height,b.height)
  const mismatch=diff(a.data,b.data,null,a.width,a.height,{threshold:.1})
  result[shot]={mismatch,percent:+(mismatch*100/a.width/a.height).toFixed(3)}
 }
}
console.log(proof)
fs.writeFileSync('reports/proof.json',JSON.stringify(proof,null,2))
