import {Application,Sprite,event,video,device} from 'melonjs'
import type {Stage} from './shared'
export async function run(s:Stage){
 const app=new Application(1000,562,{parent:'view',renderer:device.isWebGLSupported({failIfMajorPerformanceCaveat:false})?video.WEBGL:video.CANVAS,scale:1,consoleHeader:false})
 await app.init()
 const sprites=s.pieces.map((p,i)=>{
 const b=new Sprite(p.x,p.y,{image:p.texture,anchorPoint:{x:.5,y:.5}})
 app.world.addChild(b,i+1)
 return b
 })
 app.world.sortNow()
 let last=0
 event.on(event.GAME_BEFORE_UPDATE,(time:number)=>{
 const ms=last?time-last:1000/60;last=time
 s.frame(ms)
 sprites.forEach((b,i)=>{
 const p=s.pieces[i];b.pos.set(p.x,p.y,i+1);b.setOpacity(p.opacity)
 b.currentTransform.identity();b.currentTransform.rotate(p.angle)
 })
 app.repaint()
 })
 s.ready()
}
