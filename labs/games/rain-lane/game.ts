import Phaser from "phaser"
import {gallery,pose,ActionTrack,impulse} from "playx/stagecraft"
import {Soundscape} from "playx/soundscape"
import {guidance,rewindCost,rank,hintCost,freshClue} from "playx/coach"
import bowls from "./art/bowls/frames"
import room from "./room.webp"
import {start,play,plan,actions,nights,late,type State,type Action} from "./rules"
const node=(id:string)=>document.getElementById(id)!
const button=(id:string)=>node(id) as HTMLButtonElement
const audio=new Soundscape({
 pour:[{wave:"noise",hz:840,end:2250,gain:.24,ms:460}],
 clink:[{hz:930,end:896,gain:.23,ms:315}],
 error:[{hz:206,end:86,gain:.25,ms:235}]
},.065)
const names=["清汤","红油","清汤加蛋","红油加蛋"]
const brief=["先选汤底，再把面送给点单的客人。每次操作消耗一拍。","每碗蛋面需要三拍。小兔很着急，看看谁的时间更紧。","两份都加蛋。先做快走的那位，每一拍都很珍贵。"]
const clues=["蓝碗是清汤，红碗是红油。做一碗就送一碗，不能同时做两份。","红油不用加蛋，两拍就能端上桌。留三拍给另一碗。","先看橘猫的单子。第一碗要在第三拍结束前送到。"]
let s=start(),history:State[]=[],assisted=false,tip="",extra="",help:"none"|"clue"|"offer"|"solution"="none"
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const track=new ActionTrack({s,old:s,who:-1})
const record=[0,0,0]
try{const saved=JSON.parse(localStorage.getItem("rain-lane-v1")||"null");if(Array.isArray(saved)&&saved.length===3&&saved.every(i=>Number.isInteger(i)&&i>=0&&i<=3))record.splice(0,3,...saved)}catch{}
function sync(){
 const win=s.given===3,failed=late(s)
 node("title").textContent=win?"客人满意而归":failed?"错过了末班车":s.bowl<0?"锅已烧热":"锅里 · "+names[s.bowl]
 node("night").textContent=["一夜 · 初雨","二夜 · 赶车","三夜 · 收摊"][s.night]
 node("turn").textContent="第 "+s.turn+" 拍　/　"+record.reduce((t,x)=>t+x,0)+" ★"
 const stars=rank(s.turn,[4,5,6][s.night],true,assisted)
 node("rank").textContent=win?"本夜 "+"★".repeat(stars):assisted?"本局已辅助 · 重开可冲三星":"三星 · 无辅助，"+[4,5,6][s.night]+" 拍内完成"
 node("guide").textContent=tip||extra||(win?"锅底还有余温。下一回，谁会先推开门？":failed?"用线索回到最后能赶上的那一拍，或自行撤回。":brief[s.night])
 nights[s.night].forEach(([id,d],i)=>{
  const tag=node(i?"b":"a"),done=!!(s.given&(1<<i))
  tag.classList.toggle("done",done)
  tag.innerHTML=done?"✓ 谢谢款待":names[id]+"<br><i>"+(d<=s.turn?"已离开":"还等 "+(d-s.turn)+" 拍")+"</i>"
 })
 button("next").hidden=!win;button("next").textContent=s.night===2?"再开一轮":"迎接下一夜"
 button("hint").disabled=win
 button("hint").textContent=help==="offer"?"救援":help==="clue"?"指路":"线索"
 button("undo").disabled=!history.length||win
 for(const a of actions)button(a).disabled=win||failed||((a==="clear"||a==="chili")&&s.bowl>=0)||(a==="egg"&&(s.bowl<0||s.bowl>=2))
 node("state").textContent=[s.night+1,win?"served":failed?"late":"play",s.turn,s.given,s.bowl,assisted?"help":"solo",help].join(" ")
}
function act(a:string){
 audio.unlock()
 if(a==="sound"){audio.mute(!audio.muted);node(a).textContent=audio.muted?"已静音":"声音开";return}
 tip=extra=""
 if(a==="hint"&&s.given!==3){
  const solution=plan(s),h=guidance(help,!solution)
  if(hintCost(h))assisted=true
  if(h==="offer"){help=h;tip="剩下的拍数已不够。点救援可退回分岔，会计作辅助。"}
  if(h==="clue"){help=h;tip=freshClue(node("guide").textContent||"",[clues[s.night],brief[s.night]])+" 指路算辅助。"}
  if(h==="solution"){help=h;tip="下一步 · "+node(solution![0]).textContent}
  if(h==="rescue"){let count=rewindCost(history,s,x=>!!plan(x))??0;while(count-->0)s=history.pop()!;help="none";extra="已回到能按时出餐的那一步。";track.submit({s,old:s,who:-1},0,"snap")}
  sync();return
 }
 help="none"
 if(a==="reset"||a==="next"){
  s=start(a==="reset"?s.night:(s.night+1)%3);history=[];assisted=false
 }else if(a==="undo"&&history.length&&s.given!==3)s=history.pop()!
 else if(actions.includes(a as Action)){
  const t=play(s,a as Action)
  if(!t){audio.play("error");extra=s.bowl===-1?"先选汤底再送餐。":"这碗和客人的订单不符。看看还缺什么，或撤回。";sync();return}
  const old=s;history.push(s);s=t
  const who=a==="cat"?0:a==="rabbit"?1:-1
  audio.play(who<0?"pour":"clink")
  track.submit({s,old,who},210,reduced.matches?"snap":"queue")
  if(s.given===3){
   record[s.night]=Math.max(record[s.night],rank(s.turn,[4,5,6][s.night],true,assisted))
   try{localStorage.setItem("rain-lane-v1",JSON.stringify(record))}catch{}
  }
  sync();return
 }else return
 track.submit({s,old:s,who:-1},0,"snap");sync()
}
gallery({room,bowls}).then(mount=>{
 class Shop extends Phaser.Scene{
 private pot!:Phaser.GameObjects.Sprite
 private served:Phaser.GameObjects.Sprite[]=[]
 private seen?:State
 create(){
 mount(this);this.add.image(640,360,"room").setDisplaySize(1280,720)
 for(const x of [385,895])this.served.push(this.add.sprite(x,654,"bowls",0))
 this.pot=this.add.sprite(640,678,"bowls",0)
 document.querySelectorAll('button').forEach(b=>b.onclick=()=>act(b.id))
 document.addEventListener("keydown",e=>{if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const key=({z:"undo",h:"hint",r:"reset"} as Record<string,string>)[e.key]||actions[Number(e.key)-1];if(key&&!button(key).disabled)act(key)}})
 document.addEventListener("visibilitychange",()=>audio.suspend(document.hidden))
 sync()
 }
 update(_t:number,dt:number){
 const item=track.advance(dt),v=item.s
 if(this.seen===v)return
 this.seen=v
 this.pot.setVisible(v.bowl>=0)
 this.tweens.killTweensOf(this.pot)
 if(v.bowl>=0){
 pose(this.pot,v.bowl,bowls.anchors);this.pot.setDisplaySize(290,265);this.pot.y=678
 if(!reduced.matches)this.tweens.add({targets:this.pot,y:{from:733,to:678},duration:180,ease:"Sine.easeOut"})
 }
 this.served.forEach((b,i)=>{
 this.tweens.killTweensOf(b)
 b.setVisible(!!(v.given&(1<<i))).setX(i?895:385)
 pose(b,nights[v.night][i][0],bowls.anchors);b.setDisplaySize(237,222)
 if(item.who===i&&!reduced.matches){
 this.tweens.add({targets:b,x:{from:640,to:b.x},duration:200,ease:"Sine.easeOut"})
 impulse(this,.012,210,false)
 }
 })
 }
 }
 new Phaser.Game({type:Phaser.AUTO,parent:"view",width:1280,height:720,scale:{mode:Phaser.Scale.FIT},audio:{noAudio:true},input:{keyboard:false,touch:false,mouse:false},scene:Shop,banner:false})
})
