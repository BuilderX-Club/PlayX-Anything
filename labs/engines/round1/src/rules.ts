export const lanes=[155,285,415]
export type Kind='sea'|'roof'
type Mode='ready'|'run'|'pause'|'lost'|'next'|'won'
export type Cue='move'|'miss'|'catch'|'finish'|'start'|'hurt'
export const patterns={
 sea:[[1,0,1,2,1,0],[2,1,0,2,1,2,0],[0,2,1,0,1,2,0,2]],
 roof:[[0,0,0,1,0],[0,1,0,1,1,0],[1,0,1,1,0,1,0]]
}
export type Gate={at:number;slot:number;danger:number[];hit:boolean;got:boolean}
export class Round{
 level=0;mode:Mode='ready';time=0;health=3;count=0;bank=0;streak=0;bestStreak=0
 y=0;lane=1;vy=0;jumps=0;hurt=0;pulse=0;gates:Gate[]=[];reason=''
 constructor(readonly kind:Kind,readonly cue:(k:Cue)=>void=()=>{}){this.load(0)}
 get wet(){return this.kind==='sea'}
 get speed(){return [5.4,6.1,6.9][this.level]}
 get need(){return this.gates.length-2}
 get ground(){return 435}
 get score(){return this.bank+this.count}
 load(level:number){
  this.level=level;this.mode='ready';this.time=this.hurt=this.pulse=this.count=this.jumps=this.vy=this.streak=0
  this.lane=1;this.y=this.wet?lanes[1]:this.ground;this.health=3;this.reason=''
  if(!level)this.bank=this.bestStreak=0
  this.gates=patterns[this.kind][level].map((slot,i)=>({
   at:104+i*[96,88,79][level],slot,hit:false,got:false,danger:!this.wet?[]:level===0||level===1&&i%2===0?[(slot+(i%2?1:2))%3]:[0,1,2].filter(n=>n!==slot)
  }))
 }
 x(g:Gate){return 188+(g.at-this.time)*this.speed}
 start(){
  if(this.mode==='run')return
  if(this.mode==='pause'){this.mode='run';return}
  if(this.mode==='won')this.load(0)
  if(this.mode==='next'){this.bank+=this.count;this.load(this.level+1)}
  if(this.mode==='lost')this.load(this.level)
  this.mode='run';this.cue('start')
 }
 action(move:number){
  if(this.mode!=='run'){this.start();return}
  if(this.wet){
   const n=Math.max(0,Math.min(2,this.lane+move));if(n===this.lane)return
   this.lane=n
  }else{
   if(this.jumps>=2)return
   this.vy=this.jumps===0?-14.6:-13.5; this.jumps++
  }
  this.cue('move')
 }
 pause(){if(this.mode==='run')this.mode='pause';else if(this.mode==='pause')this.mode='run'}
 step(){
 if(this.mode!=='run')return
 this.time++;this.hurt=Math.max(0,this.hurt-1);this.pulse=Math.max(0,this.pulse-1)
 if(this.wet){const d=lanes[this.lane]-this.y;this.y+=Math.sign(d)*Math.min(14,Math.abs(d))}
 else{this.y+=this.vy;this.vy+=.62;if(this.y>=this.ground){this.y=this.ground;this.vy=this.jumps=0}}
 for(const g of this.gates){
 const dx=Math.abs(this.x(g)-188)
 const danger=this.wet?g.danger.some(i=>Math.abs(lanes[i]-this.y)<63):this.y>this.ground-76
 const pickup=this.wet?lanes[g.slot]:this.ground-(g.slot?291:164)
 if(dx<55&&!g.hit&&danger){
 this.health--;this.hurt=28;this.streak=0;g.hit=true;this.cue('hurt')
 if(!this.health){this.reason=this.wet?'碰到水母':'撞上烟囱';this.mode='lost';return}
 }
 if(!g.got&&!g.hit&&dx<39&&Math.abs(pickup-this.y)<49){
 g.got=true;this.streak++;this.count++;this.pulse=25;this.bestStreak=Math.max(this.bestStreak,this.streak);this.cue('catch')
 }
 if(this.time===g.at+13&&!g.got)this.streak=0
 }
 if(this.time>=this.gates[this.gates.length-1].at+28){
 this.mode=this.count<this.need?'lost':this.level===2?'won':'next'
 if(this.mode==='lost')this.reason='收集不足'
 this.cue(this.mode==='lost'?'miss':'finish')
 }
 }
 status(){return [this.level+1,this.mode,this.count,this.health,this.bank,this.time,this.jumps,this.lane].join(' ')}
}
