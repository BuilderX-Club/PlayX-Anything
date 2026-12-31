import Phaser from 'phaser'
import type {Stage} from './shared'
export async function run(s:Stage){
 class Play extends Phaser.Scene{
 sprites:Phaser.GameObjects.Image[]=[]
 create(){
 const ids=new Map<HTMLCanvasElement,string>()
 for(const p of s.pieces){
 if(!ids.has(p.texture)){
 const k='t'+ids.size
 this.textures.addCanvas(k,p.texture)
 ids.set(p.texture,k)
 }
 this.sprites.push(this.add.image(p.x,p.y,ids.get(p.texture)!))
 }
 s.ready()
 }
 update(_t:number,dt:number){
 s.frame(dt)
 this.sprites.forEach((b,i)=>{const p=s.pieces[i];b.setPosition(p.x,p.y).setAlpha(p.opacity).setRotation(p.angle)})
 }
 }
 new Phaser.Game({type:Phaser.AUTO,width:1000,height:562,parent:'view',scene:Play,scale:{mode:Phaser.Scale.FIT},input:{keyboard:false,mouse:false,touch:false},audio:{noAudio:true},banner:false,fps:{smoothStep:false}})
}
