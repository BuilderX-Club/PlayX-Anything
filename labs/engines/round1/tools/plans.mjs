import fs from "node:fs"
import assert from "node:assert/strict"
import {Round} from '../src/rules.ts'
for(const kind of ['sea','roof']){
 const sea=kind==='sea',title=sea?'鲸落拾光':'月檐飞信'
 const r=new Round(kind)
 let steps=[],shots=[],elapsed=0
 const tick=n=>{if(!n)return;assert(n>0);steps.push({tick:n});elapsed+=n;for(let k=0;k<n;k++)r.step()}
 const tap=a=>{steps.push({tap:'#'+a});if(a==='start')r.start();else if(a==='pause')r.pause();else r.action(a==='up'?-1:1)}
 const check=n=>steps.push({expect:{selector:'#state',text:n}})
 const snap=name=>{steps.push({capture:name});shots.push(name)}
 tick(6);check('1 ready');tap('start');tick(28);tap('pause');check('1 pause');tick(12);tap('pause')
 for(let level=0;level<3;level++){
 if(level){tap('start');elapsed=0}else elapsed-=18
 for(const [i,g] of r.gates.entries()){
  const at=g.at
  if(sea){
   tick(at-47-elapsed)
   while(r.lane!==g.slot)tap(g.slot<r.lane?'up':'down')
   tick(at-16-elapsed)
  }else{
   tick(at-(g.slot?39:23)-elapsed)
   tap('up')
   if(g.slot){tick(19);tap('up')}
   tick(at-8-elapsed)
  }
  if(i===1&&level===0||i===2&&level>0)snap('stage'+(level+1))
  tick(at+5-elapsed)
  if(i===3&&level===0)snap('shine')
 }
 tick(30)
 console.log(kind,r.status())
 assert.equal(r.health,3);assert.equal(r.count,r.gates.length)
 check(r.status().split(' ').slice(0,5).join(' '))
 }
 steps.push({tap:'#retry'},{tick:5});check('3 ready')
 const plan={fixedClock:true,reducedMotion:false,mobile:true,size:[1200,790],quality:{id:kind,variant:"trial"},steps,promo:{title,lang:'zh',hook:sea?'追着鲸歌，捡回沉城的光。':'趁月亮还没落下，送完这一程。',controls:sea?'点上浮或下潜，避开粉色水母。':'点一下起跳，空中再跳一次接高灯。',shots,hero:'stage1',trailer:false}}
 console.log(steps.length)
 fs.writeFileSync('reports/'+kind+'.json',JSON.stringify(plan,null,2))
 const loss={...plan,steps:[{tick:6},{tap:'#start'},{tick:650},{expect:{selector:'#state',text:'1 lost'}},{tap:'#start'},{tick:5},{expect:{selector:'#state',text:'1 run'}}]}
 delete loss.promo
 fs.writeFileSync('reports/'+kind+'-loss.json',JSON.stringify(loss,null,2))
}
