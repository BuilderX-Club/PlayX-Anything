import 'pixi.js/unsafe-eval'
import {Game,System,GameObject,Component,type UpdateParams} from '@eva/eva.js'
import {RendererSystem} from '@eva/plugin-renderer'
import {Sprite,Texture,CanvasSource} from 'pixi.js'
import {cafe,type Piece} from './cafe-core'
class Layer extends Component {
 static componentName="CafeLayer"
 constructor(readonly piece:Piece){super()}
}
class Paint extends Component {
 static componentName="CafePaint"
 constructor(readonly sprite:Sprite){super()}
}
class Guest extends Component {
 static componentName="CafeGuest"
 constructor(readonly seat:number){super()}
}
async function open(){
 const s=await cafe()
 const canvas=document.createElement('canvas')
 document.getElementById('view')!.appendChild(canvas)
 const game=new Game()
 const render=new RendererSystem({canvas,width:1000,height:562,preference:['webgl','canvas'],resolution:1,autoStart:false,sharedTicker:false})
 const entities:GameObject[]=[]
 const guests:GameObject[]=[]
 const textures=new Map<HTMLCanvasElement,Texture>()
 class GuestSystem extends System{
  static systemName='Guests'
  update(e:UpdateParams){
   s.frame(e.deltaTime)
   for(const o of guests)s.animateGuest(o.getComponent<Guest>(Guest.componentName).seat)
  }
 }
 class Service extends System{
  static systemName='Service'
  update(){
   for(const o of entities){
    const p=o.getComponent<Layer>(Layer.componentName)!.piece
    o.transform.position.x=p.x;o.transform.position.y=p.y
    o.transform.rotation=p.angle
   }
  }
 }
 class Plating extends System{
  static systemName='Plating'
  update(){
   for(const o of entities){
    const b=o.getComponent<Paint>(Paint.componentName)!.sprite
    b.alpha=o.getComponent<Layer>(Layer.componentName)!.piece.opacity
   }
  }
  lateUpdate(){
   for(const o of entities){
    const sprite=o.getComponent<Paint>(Paint.componentName)!.sprite
    const c=render.containerManager.getContainer(o.id)
    if(c&&!sprite.parent)c.addChild(sprite)
   }
  }
 }
 await game.init({autoStart:false,frameRate:60,systems:[new GuestSystem(),new Service(),new Plating(),render]})
 s.pieces.forEach((p,i)=>{
 const o=new GameObject(p.role+i,{position:{x:p.x,y:p.y}})
 if(!textures.has(p.texture))textures.set(p.texture,new Texture({source:new CanvasSource({resource:p.texture})}))
 const sp=new Sprite(textures.get(p.texture)!)
 sp.anchor.set(.5);sp.alpha=p.opacity
 o.addComponent(new Layer(p));o.addComponent(new Paint(sp))
 if(p.role==='diner'){o.addComponent(new Guest(p.owner));guests.push(o)}
 entities.push(o);game.scene.addChild(o)
 })
 game.start();s.ready()
}
open().catch(e=>{document.getElementById('state')!.textContent=String(e);console.error(e)})
