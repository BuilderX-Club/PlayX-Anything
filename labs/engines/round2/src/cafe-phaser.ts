import Phaser from 'phaser'
import {cafe} from './cafe-core'

async function boot() {
 const simulation=await cafe()
 class Counter extends Phaser.Scene {
  private actors:Phaser.GameObjects.Image[]=[]
  create() {
   const frames=new Map<HTMLCanvasElement,string>()
   this.actors=simulation.pieces.map((part,i)=>{
    let key=frames.get(part.texture)
    if(key===undefined){
      key='cafe'+i
      this.textures.addCanvas(key,part.texture)
      frames.set(part.texture,key)
    }
    return this.add.image(part.x,part.y,key).setAlpha(part.opacity).setRotation(part.angle)
   })
   simulation.ready()
  }
  update(time:number,delta:number) {
   simulation.frame(delta);simulation.animateGuest(0);simulation.animateGuest(1)
   for(let i=0; i<this.actors.length;i++) {
    const p=simulation.pieces[i]
    this.actors[i].setPosition(p.x,p.y).setAlpha(p.opacity).setRotation(p.angle)
   }
  }
 }
 new Phaser.Game({type:Phaser.AUTO,width:1000,height:562,parent:'view',scene:Counter,
 scale:{mode:Phaser.Scale.FIT},audio:{noAudio:true},input:{keyboard:false,mouse:false,touch:false},
 banner:false,fps:{smoothStep:false}})
}
void boot().catch(e=>{console.error(e);document.getElementById('state')!.textContent="error "+String(e)})
