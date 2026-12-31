import fs from 'node:fs'
export const plugin={name:"pixi-offline-lab",setup(b){
 const version=JSON.parse(fs.readFileSync('./node_modules/pixi.js/package.json')).version
 if(version!=='8.24.0')throw Error("Different PixiJS")
 b.onLoad({filter:/\/(BrowserAdapter|extractAttributesFromGlProgram)\.mjs$/},({path})=>{
 let contents=fs.readFileSync(path,'utf8')
 function swap(a,v){if(contents.split(a).length!==2)throw Error(a);contents=contents.replace(a,()=>v)}
 if(path.endsWith("BrowserAdapter.mjs"))swap("fetch: (url, options) => fetch(url, options),",'fetch: () => {throw Error("Only embedded art is available")},')
 else for(const expr of ['i','gl.getAttribLocation(program, keys[i])'])swap('attributes[keys[i]].location = '+expr+';', 'attributes[keys[i]] = {...attributes[keys[i]], location: '+expr+'};')
 return {contents,loader:'js'}
 })
}}
