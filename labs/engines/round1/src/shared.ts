import sheet from './sheet/frames'
import {Round,lanes,type Kind,type Cue} from './rules'
export type Piece={texture:HTMLCanvasElement;x:number;y:number;angle:number;opacity:number}
export type Stage={pieces:Piece[];frame:(ms:number)=>void;ready:()=>void}
const el=(id:string)=>document.getElementById(id)!
const art=async(src:string)=>{const i=new Image();i.src=src;await i.decode();return i}
const texture=(w:number,h:number)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
let ctx:AudioContext|undefined,muted=false
function sfx(cue:Cue){
 if(!ctx||muted||ctx.state!=='running')return
 const o=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
 const [freq,stop,dur]=({start:[300,600,.13],move:[270,500,.09],catch:[1350,1630,.17],hurt:[177,50,.25],miss:[310,79,.31],finish:[380,1660,.36]})[cue]
 o.type=cue==='hurt'?'triangle':'sine'
 o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(stop,t+dur)
 gain.gain.setValueAtTime(.05,t);gain.gain.exponentialRampToValueAtTime(.0001,t+dur)
 o.connect(gain).connect(ctx.destination);o.start(t);o.stop(t+dur)
}
function unlock(){try{if(!muted&&window.AudioContext){ctx??=new AudioContext();if(ctx.state==='suspended')void ctx.resume().catch(()=>{})}}catch{}}
export async function stage(kind:Kind,background:string,runUrl?:string):Promise<Stage>{
 document.documentElement.dataset.playxArt='loading'
 const [bg,atlas,runner]=await Promise.all([art(background),art(sheet.url),runUrl?art(runUrl):null])
 const wet=kind==='sea',r=new Round(kind,sfx)
 const pieces:Piece[]=[]
 function item(t:HTMLCanvasElement,x=0,y=0,opacity=1){const obj={texture:t,x,y,angle:0,opacity};pieces.push(obj);return obj}
 function tile(i:number,w:number,h:number){
 const [x,y,a,b]=sheet.frames[i],t=texture(w,h)
 t.getContext('2d')!.drawImage(atlas,x+3,y+2,a-6,b-4,0,0,w,h);return t
 }
 const wall=texture(1000,562)
 const pen=wall.getContext('2d')!;pen.drawImage(bg,0,0,1000,562)
 if(wet){
 pen.strokeStyle='#d0fcff42';pen.setLineDash([12,12]);pen.lineWidth=2
 for(const y of [220,350]){pen.beginPath();pen.moveTo(0,y);pen.lineTo(1000,y);pen.stroke()}
 }else{
 const strip=pen.createLinearGradient(0,473,0,562);strip.addColorStop(0,'#252441');strip.addColorStop(1,'#111128');pen.fillStyle=strip;pen.fillRect(0,473,1000,89)
 pen.fillStyle='#ffae68';pen.fillRect(0,472,1000,3)
 for(let x=0;x<1040;x+=35){pen.strokeStyle='#534162';pen.lineWidth=3;pen.beginPath();pen.moveTo(x,476);pen.lineTo(x-22,520);pen.stroke();pen.fillStyle='#ad734d';pen.beginPath();pen.arc(x-21,518,4,0,Math.PI*2);pen.fill()}
 }
 item(wall,500,281)
 const speck=texture(12,12),p=speck.getContext('2d')!
 p.fillStyle=wet?'#beffff':'#ffcc88';p.beginPath();p.arc(6,6,4,0,Math.PI*2);p.fill()
 const sparks=Array.from({length:30},(_,i)=>item(speck,0,0,.15+(i%5)*.075))
 const hazard=wet?tile(1,79,81):tile(4,147,86),prize=wet?tile(2,44,44):tile(5,52,61)
 const waves=Array.from({length:8},()=>({bad:[item(hazard),...(wet?[item(hazard)]:[])],good:item(prize)}))
 const tail=Array.from({length:9},()=>item(speck))
 const player=item(wet?tile(0,110,99):tile(3,110,86),188,r.y)
 const gait=runner?[[25,91,561,455],[661,101,560,430],[22,683,574,441],[660,666,559,539]].map(([x,y,w,h])=>{
  const frame=texture(111,Math.round(h*111/w))
  frame.getContext('2d')!.drawImage(runner,x,y,w,h,0,0,frame.width,frame.height)
  return item(frame,188,475-frame.height/2,0)
 }):[]
 const flash=Array.from({length:12},()=>item(speck))
 const names=wet?['鲸影遗城','暗涌回廊','深蓝之眼']:['暮色古街','星火长巷','月下飞阁']
 const title=wet?'鲸落拾光':'月檐飞信'
 const loot=wet?'珍珠':'灯笼'
 const desc=wet?'点上方或下方换航道，收珍珠，避水母。':'点一下起跳，空中再点一次接高灯笼。'
 const record='playx-2026-'+kind
 let best=0
 try{best=Number(localStorage.getItem(record))||0}catch{}
 document.body.className=kind
 el('brand').textContent=document.title=title;el('tag').textContent=wet?'THE SUNKEN LIGHT':'LANTERN EXPRESS'
 el('keys').textContent=wet?'↑ ↓ 切换航道　 ·　 P 暂停':'空格 跳跃　 ·　 P 暂停'
 el('help').textContent=desc
 el('up').textContent=wet?'↑　上浮':'跃起　 /　 空中再跳'
 el('down').hidden=!wet
 const sync=()=>{
  el('life').textContent='♥ '.repeat(r.health)+'♡ '.repeat(3-r.health)
  el('level').textContent='0'+(r.level+1)+' / 03　'+names[r.level]
  el('count').textContent=loot+'　'+r.count+' / '+r.need
  el('progress').style.width=Math.min(100,r.time/(r.gates[r.gates.length-1].at+28)*100)+'%'
  el('streak').textContent=r.streak>1?'连收 × '+r.streak:('最佳　'+best)
  el('pause').textContent=r.mode==='pause'?'继续':'暂停'
  ;(el('pause') as HTMLButtonElement).disabled=!['run','pause'].includes(r.mode)
  el('notice').hidden=r.mode==='run'
  el('note').textContent=({ready:'每段收集 '+r.need+(wet?' 颗':' 盏')+loot+'，坚持到终点。',pause:'准备好再继续。',lost:r.reason+' · 本段收集 '+r.count+' / '+r.need,next:'已收集 '+r.score+' · 下一段速度提升',won:'收集 '+r.score+' / '+(wet?21:18)+' · 最长连收 '+r.bestStreak})[r.mode as 'ready']
  el('start').textContent=({ready:wet?'启航　→':'出发　→',pause:'继续',lost:'重试本段',next:'下一段　→',won:'再来一次'})[r.mode as 'ready']
  el('result').textContent=({ready:names[r.level],pause:'暂歇片刻',lost:'还差一点',next:'穿过一程',won:wet?'点亮深海':'飞信送达'})[r.mode as 'ready']
  el('state').textContent=r.status()
 }
 let last='',age=0,acc=0
 const draw=()=>{
  const t=r.time
  if(last!==r.status()){last=r.status();if(r.score>best){best=r.score;try{localStorage.setItem(record,String(best))}catch{}}sync()}
  for(let j=0;j<waves.length;j++){
   const g=r.gates[j],{good,bad}=waves[j]
   const gx=g?r.x(g):-999
   good.x=gx;good.opacity=g&&!g.got&&!g.hit&&gx<1050&&gx>-50?1:0
   good.y=g?(wet?lanes[g.slot]:r.ground-(g.slot?291:164)):0
   for(let n=0;n<bad.length;n++){
    const b=bad[n];b.x=gx;b.opacity=g&&gx<1090&&gx>-90&&(!wet||n<g.danger.length)?(g.hit?.35:1):0
    b.y=wet?lanes[g?.danger[n]??0]+(reduced?0:5*Math.sin(t*.055+j)):434
   }
  }
  const u=reduced?0:t||age
  player.y=r.y+(wet&&!reduced?Math.cos(u*.06)*4:0);player.angle=reduced?0:wet?(lanes[r.lane]-r.y)*.0016:r.vy*.013
  player.opacity=r.hurt>0&&r.hurt%8<4?.48:1
  const running=!wet&&r.mode==="run"&&!r.jumps&&!reduced
  gait.forEach((v,i)=>{v.opacity=running&&Math.floor(u/6)%4===i?player.opacity:0})
  if(running)player.opacity=0
  tail.forEach((v,i)=>{v.x=136-i*12;v.y=player.y+18+Math.sin(i+u*.16)*9;v.opacity=reduced?0:.65-i*.07})
  sparks.forEach((v,i)=>{v.x=1050-((i*173+u*(1+i%4)*.55)%1120);v.y=494-((i*37+u*.31)%442)})
  flash.forEach((v,i)=>{const k=(25-r.pulse)*3,a=i*Math.PI/6;v.x=player.x+Math.cos(a)*k;v.y=r.y+Math.sin(a)*k;v.opacity=reduced?0:r.pulse/25})
 }
 function act(move:number){unlock();r.action(move);draw()}
 function pause(){r.pause();draw()}
 function reset(){r.load(r.level);draw()}
 el('start').onclick=()=>act(0)
 el('pause').onclick=()=>{el('pause').blur();pause()};el('retry').onclick=reset
 el('sound').onclick=()=>{muted=!muted;el('sound').textContent=muted?'声音关':'声音开';unlock()}
 el('up').onclick=()=>act(-1);el('down').onclick=()=>act(1)
 el('stage').addEventListener('pointerdown',e=>{if(e.target!==el('stage')&&!(e.target instanceof HTMLCanvasElement))return;e.preventDefault();const b=el('stage').getBoundingClientRect();act(e.clientY<b.y+b.height/2?-1:1)})
 document.addEventListener('keydown',e=>{
 if(e.code==='Enter'&&document.activeElement instanceof HTMLButtonElement)return; if(e.code==='Space'&&document.activeElement instanceof HTMLButtonElement)document.activeElement.blur(); if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
 if(['Space','ArrowUp','ArrowDown','Enter'].includes(e.code)){e.preventDefault();act(e.code==='ArrowDown'?1:e.code==='ArrowUp'?-1:0)}
 else if(e.code==='KeyP')pause();else if(e.code==='KeyR')reset()
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&r.mode==='run')pause()})
 draw()
 return {pieces,ready(){document.documentElement.dataset.playxArt='decoded';sync()},frame(ms:number){
 if(!Number.isFinite(ms))return
 if(r.mode==='run'){
 acc+=Math.min(80,ms);while(acc>=1000/60-.0001){acc-=1000/60;r.step()}
 }else {acc=0;if(r.mode==='ready')age+=ms*.06}
 draw()
 }}
}
