import room from './cafe-art/room.webp'
import atlas from './cafe-art/sheet.webp'
import {begin,ids,late,left,names,orders,step,type Shift,type Action} from './cafe-rules'
export type Piece={texture:HTMLCanvasElement,x:number,y:number,angle:number,opacity:number,owner:number,role:string}
const el=(id:string)=>document.getElementById(id)!
const btn=(id:string)=>el(id) as HTMLButtonElement
const canvas=(w:number,h:number,paint:(g:CanvasRenderingContext2D)=>void)=>{
 const c=document.createElement("canvas");c.width=w;c.height=h;paint(c.getContext('2d')!);return c
}
const image=async(url:string)=>{const img=new Image();img.src=url;await img.decode();return img}
const crops=[[31,10,560,565],[658,15,569,561],[30,635,561,581],[656,637,572,581]]
const guests=['橘猫','小兔']
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
const stress=location.search.includes('stress=1')
export async function cafe(){
 document.documentElement.dataset.playxArt='loading'
 const [wall,food]=await Promise.all([room,atlas].map(image))
 const pieces:Piece[]=[]
 function add(texture:HTMLCanvasElement,x:number,y:number,role:string,owner=-1,opacity=1){
 const p={texture,x,y,role,owner,opacity,angle:0};pieces.push(p);return p
 }
 const roomCanvas=canvas(1000,562,g=>g.drawImage(wall,0,0,1000,562))
 add(canvas(1000,562,g=>{
 g.drawImage(roomCanvas,0,0)
 g.save()
 g.beginPath()
 g.rect(212,124,313,255);g.rect(562,125,222,254)
 g.clip()
 g.filter='blur(2px)'
 g.drawImage(roomCanvas,492,38,100,237,199,115,346,193)
 g.drawImage(roomCanvas,756,37,96,214,548,115,257,193)
 g.drawImage(roomCanvas,134,287,73,89,195,289,613,91)
 g.filter='none'
 const shade=g.createLinearGradient(0,120,0,318)
 shade.addColorStop(0,'#08213955');shade.addColorStop(1,'#080e1c66');g.fillStyle=shade;g.fillRect(200,120,620,248)
 g.restore()
 for(const y of [125,292]){
 g.fillStyle='#311813';g.fillRect(203,y-4,592,10)
 g.fillStyle='#673628';g.fillRect(203,y-3,592,2)
 }
 for(const x of [212,523,566,784]){
 g.fillStyle='#341d1d';g.fillRect(x-4,33,9,258)
 g.fillStyle='#764030';g.fillRect(x-3,33,2,258)
 }
 }),500,281,'room')
 const rain=canvas(3,28,g=>{g.strokeStyle='#b7f8ff';g.lineWidth=1.1;g.beginPath();g.moveTo(2,0);g.lineTo(0,28);g.stroke()})
 const drops=Array.from({length:50},(_,i)=>add(rain,191+(i*137)%625,60+(i*77)%230,'rain',-1,.2))
 const paths=['M220 379 Q216 313 280 262 Q252 231 286 204 L286 140 Q307 138 334 162 Q361 150 381 155 Q410 121 418 138 L428 181 Q486 216 453 263 Q519 316 518 380Z','M568 380 Q559 344 600 317 Q579 277 599 248 Q616 221 633 218 Q625 171 663 141 Q678 136 672 202 Q709 128 732 149 Q749 190 691 230 Q721 251 717 301 Q759 314 776 354 L746 375Z']
 const people=paths.map((d,i)=>canvas(320,258,g=>{
 g.translate(i?-504:-206,-125);g.clip(new Path2D(d));g.drawImage(roomCanvas,0,0)
 }))
 const diners=people.map((p,i)=>add(p,i?664:366,254,'diner',i))
 add(canvas(1000,186,g=>g.drawImage(roomCanvas,0,376,1000,186,0,0,1000,186)),500,469,'counter')
 const dishes=crops.map(([x,y,w,h])=>canvas(190,176,g=>g.drawImage(food,x,y,w,h,0,0,190,176)))
 const shade=canvas(185,42,g=>{const fill=g.createRadialGradient(92,21,1,92,21,88);fill.addColorStop(0,'#1f0b00bf');fill.addColorStop(1,'#12050000');g.scale(1,.23);g.fillStyle=fill;g.fillRect(0,0,185,183)})
 const active=[0,1,2].map(i=>{
 const x=[306,694,500][i],y=i===2?471:434
 const shadow=add(shade,x,y+58,'shadow',i,0)
 const bowls=dishes.map(d=>add(d,x,y,'bowl',i,0))
 return {x,y,shadow,bowls}
 })
 const happy=canvas(56,54,g=>{g.fillStyle='#ffbb54';g.strokeStyle='#87311f';g.lineWidth=2;const p=new Path2D('M28 46 C-32 0 20 -2 28 14 C42 -8 86 4 28 46Z');g.fill(p);g.stroke(p)})
 const hearts=[add(happy,259,180,'heart',0,0),add(happy,747,179,'heart',1,0)]
 const mini=stress?people.map(p=>canvas(33,27,g=>g.drawImage(p,0,0,33,27))):[]
 const crowd=Array.from({length:stress?500:0},(_,i)=>add(mini[i%2],0,0,'stress',i%2,.57))
 let mode='ready',s=begin(),log:Shift[]=[],msg='',ms=0,change=0,reaction=-1,arrival=0,mute=false,ctx:AudioContext|undefined
 function cue(ok:boolean){
 if(mute||!window.AudioContext)return
 try{ctx??=new AudioContext();if(ctx.state==='suspended')void ctx.resume().catch(()=>{})
 const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
 o.frequency.value=ok?1180:196
 o.frequency.exponentialRampToValueAtTime(ok?600:90,t+.1)
 g.gain.value=.035;g.gain.exponentialRampToValueAtTime(.0001,t+.15)
 o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.16)
 }catch{}
 }
 const fresh=()=>mode==='won'?'全晚送完六碗，最高可赚 46 枚。':mode==='next'?'一杯茶能让整批客人多等两拍，留到最需要的时候。':mode==='lost'?'客人等不及了。撤回上一拍，或重开本批。':s.bowl>=0?'核对汤底和配料，再把面送给客人。送错也会用掉一拍。':['先选汤底，按单加蛋再送餐。赶在最后一拍前送到，多赚一枚。','小兔赶末班车，先算算两碗面的出餐顺序。','两人都要蛋。茶还在的话，现在能多留两拍。'][s.wave]
 function sync(){
 const playing=mode==='play'
 el('state').textContent=[mode,s.wave+1,s.turn,s.mask,s.bowl,s.coins,s.tea].join(' ')
 el('night').textContent=['初雨','赶车','夜深'][s.wave]+' · '+(s.wave+1)+'/3'
 el('coins').textContent=s.coins+' 枚'
 el('turn').textContent='第 '+s.turn+' 拍'
 el('pot').textContent=s.bowl<0?'汤锅空闲':names[s.bowl]+' · 待送'
 el('msg').textContent=msg||fresh()
 orders[s.wave].forEach(({dish,deadline},i)=>{
 const tag=el('ticket'+i),served=!!(s.mask&(1<<i)),n=left(s,i)
 tag.className='ticket '+(served?'ok':n<=2?'warn':'')
 el('order'+i).textContent=served?'已上桌':names[dish]
 el('due'+i).textContent=guests[i]+' · '+(served?'谢谢款待':n<=0?'已离开':'还等 '+n+' 拍')
 el('time'+i).style.width=served?'100%':Math.max(0,n/(deadline+s.extension)*100)+'%'
 })
 for(const a of ids)btn(a).disabled=!playing||step(s,a).result==='blocked'
 btn("undo").disabled=!log.length||!['play','lost'].includes(mode)
 el("tea").textContent=s.tea?'⑥ 续茶 +2 拍':'茶已用完'
 el("start").hidden=mode!=='ready'
 el("next").hidden=mode!=='next'
 el("again").hidden=!['won','lost'].includes(mode)
 el("again").textContent=mode==='won'?'再开一晚':'重开本批'
 el("undo").textContent=mode==='lost'?'退回一步':'撤回'
 const end=mode==='won'||mode==='lost'||mode==='next'
 el('panel').hidden=!end
 el('finish').textContent=mode==='won'?'温暖收摊':mode==='lost'?'客人离开了':'两碗都齐了'
 el('subtitle').textContent=mode==='lost'?'可撤回失误，试试改变顺序。':'共赚 '+s.coins+' 枚 · '+(mode==='won'?'送完六碗面':'下一批客人已到')
 }
 function act(a:string){
 if(a==='sound'){mute=!mute;el(a).textContent=mute?'已静音':'音效开';return}
 if(btn(a).disabled||btn(a).hidden)return
 msg='';reaction=-1;change=ms
 if(a==='start'||a==='reset'||a==='next'||a==='again'){
 if(a==='next')s=begin(s.wave+1,s.coins,s.tea)
 else if(a==='again'&&mode==='lost')s=log[0]??begin()
 else s=begin()
 mode='play';log=[];arrival=ms
 }else if(a==='undo'){
 s=log.pop()!;mode='play';msg='回到上一拍。'
 }else{
 const outcome=step(s,a as Action)
 if(outcome.state===s)return
 log.push(s);s=outcome.state
 if(outcome.result==='wrong'){reaction=outcome.who!;msg='送错了，耽误一拍！可以撤回。'}
 if(outcome.result==='tea')msg='续茶扣一拍，两位客人净多等两拍。'
 if(outcome.result==='served'){reaction=outcome.who!;msg=guests[reaction]+' 收到面，赚了 '+(s.coins-log[log.length-1].coins)+' 枚。'}
 if(late(s))mode='lost'
 else if(s.mask===3)mode=s.wave===2?'won':'next'
 }
 cue(mode!=='lost'&&!msg.includes('送错'));sync()
 }
 document.querySelectorAll('button').forEach(b=>b.onclick=()=>{b.blur();act(b.id)})
 document.addEventListener('keydown',e=>{
 if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
 const a=({r:'reset',z:'undo',Enter:mode==='ready'?'start':mode==='next'?'next':'again'} as Record<string,string>)[e.key]||ids[Number(e.key)-1]
 if(a){e.preventDefault();act(a)}
 })
 function frame(dt:number){
 ms+=dt
 const f=motion?Math.min(1,(ms-change)/245):1,phase=motion?ms:0
 drops.forEach((d,i)=>{d.y=54+(i*83+phase*(.18+(i%4)*.038))%228})
 active.forEach(({x,y,bowls,shadow},i)=>{
 const dish=i===2?s.bowl:s.mask&(1<<i)?orders[s.wave][i].dish:-1
 const progress=i===reaction&&dish>=0?1-(1-f)**3:1
 bowls.forEach((b,j)=>{
 b.opacity=j===dish?1:0
 b.x=500+(x-500)*progress;b.y=471+(y-471)*progress-Math.sin(progress*Math.PI)*52
 if(i===2)b.y+=20*(1-f)
 })
 shadow.opacity=dish<0?0:progress*.76
 })
 crowd.forEach((d,i)=>{d.x=(i*59+ms*.082)%1040-20;d.y=126+Math.sin(ms*.001+(i%19))*77+(i%13)*12})
 }
 function animateGuest(i:number){
 const d=diners[i],f=motion?Math.min(1,(ms-change)/245):1,phase=motion?ms:0
 const served=!!(s.mask&(1<<i)),arrive=motion&&mode!=='ready'?Math.max(0,1-(ms-arrival)/320):0
 const pulse=reaction===i?Math.sin(Math.PI*f):0
 d.x=(i?664:366)+(i?1:-1)*arrive*arrive*117
 d.y=255-(served?3:0)+(motion?Math.sin(phase*.003+i*2)*3:0)-pulse*9
 d.angle=motion?Math.sin(phase*.0014+i*3)*.019+pulse*(served?.065:-.12):0
 if(!served&&left(s,i)<=0){
 d.x+=(i?1:-1)*f*152;d.opacity=1-f
 }else{
 d.opacity=1
 if(!served&&motion&&left(s,i)===1)d.x+=Math.sin(ms*.018)*3
 }
 hearts[i].opacity=served?.95:0;hearts[i].y=170+Math.sin(phase*.003)*6
 }
 return {pieces,frame,animateGuest,ready(){animateGuest(0);animateGuest(1);document.documentElement.dataset.playxArt='decoded';frame(0);sync()}}
}
