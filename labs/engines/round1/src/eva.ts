import 'pixi.js/unsafe-eval'
import {Game,System,GameObject,type UpdateParams} from '@eva/eva.js'
import {RendererSystem} from '@eva/plugin-renderer'
import {Sprite,Texture,CanvasSource} from 'pixi.js'
import type {Stage} from './shared'
export async function run(s:Stage){
 const canvas=document.createElement('canvas')
 document.getElementById('view')!.appendChild(canvas)
 const game=new Game()
 const render=new RendererSystem({canvas,width:1000,height:562,preference:['webgl','canvas'],resolution:1,autoStart:false,sharedTicker:false})
 const entities:GameObject[]=[]
 const sprites:Sprite[]=[]
 const textures=new Map<HTMLCanvasElement,Texture>()
 class Fleet extends System{
 static systemName='Fleet'
 update(e:UpdateParams){
 s.frame(e.deltaTime)
 entities.forEach((o,i)=>{
 const p=s.pieces[i]
 o.transform.position.x=p.x;o.transform.position.y=p.y;o.transform.rotation=p.angle
 sprites[i].alpha=p.opacity
 })
 }
 lateUpdate(){
 entities.forEach((o,i)=>{
 const c=render.containerManager.getContainer(o.id)
 if(c&&!sprites[i].parent)c.addChild(sprites[i])
 })
 }
 }
 await game.init({autoStart:false,frameRate:60,systems:[new Fleet(),render]})
 s.pieces.forEach((p,i)=>{
 const o=new GameObject('layer'+i,{position:{x:p.x,y:p.y}})
 entities.push(o);game.scene.addChild(o)
 if(!textures.has(p.texture))textures.set(p.texture,new Texture({source:new CanvasSource({resource:p.texture})}))
 const sp=new Sprite(textures.get(p.texture)!)
 sp.anchor.set(.5);sp.alpha=p.opacity;sprites.push(sp)
 })
 game.start();s.ready()
}
