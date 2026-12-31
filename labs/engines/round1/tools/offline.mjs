import fs from "node:fs"
import {plugin} from './pixi.mjs'
const get=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n')
function replace(src,original,replacement){
 if(src.split(original).length!==2)throw Error("Review version-specific adaptation: "+original)
 return src.replace(original,()=>replacement)
}
export const adapters=[plugin,{name:'embedded-only',setup(b){
 for(const [name,v] of Object.entries({'@eva/eva.js':'2.0.2','@eva/plugin-renderer':'2.0.2','melonjs':'20.25.1','phaser':'4.3.0'}))if(JSON.parse(get('node_modules/'+name+'/package.json')).version!==v)throw Error('Review '+name)
 b.onLoad({filter:/\/melonjs\/build\/index\.js$/},({path})=>{
 let s=get(path)
 const strip=(a,b,v)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);if(i<0||j<i)throw Error(a);s=replace(s,s.slice(i,j),v)}
 strip('function fetchDataXHR(', 'function percentDecodeBytes(', '')
 strip('const request = url.startsWith("data:") ? decodeDataURI(url)', 'return request.then((response)', 'if(!url.startsWith("data:"))throw Error("Embedded assets only"); const request=decodeDataURI(url);\n  ')
 strip('return fetch(url).then((r) => {','function imageSource(json, buffers', 'throw Error("External models unavailable");\n  }\n  throw Error("External images unavailable");\n}\n')
 return {contents:s,loader:'js'}
 })
 b.onLoad({filter:/\/eva\.js\/dist\/eva\.js\.esm\.js$/},({path})=>{
 let s=get(path)
 s=replace(s,"import { Assets } from 'pixi.js';",'const Assets={load(){throw Error("Only embedded images")},add(){throw Error("Only embedded images")},unload(){}};')
 // Eva 2.0.2 uses a separate timeline. Supply the same RAF time as the replay driver.
 s=replace(s,'this._ticker = () => {','this._ticker = (now) => {')
 s=replace(s,'this._requestId = requestAnimationFrame(this._ticker);\n                this.update();','this._requestId = requestAnimationFrame(this._ticker);\n                this.update(now);')
 s=replace(s,'update() {\n        const currentTime = this.timeline.currentTime;', 'update(now) {\n        const currentTime = now ?? this.timeline.currentTime; if(!this._frameCount)this._lastFrameTime=currentTime-this._frameDuration-0.0001;')
 return {contents:s,loader:'js'}
 })
}}]
