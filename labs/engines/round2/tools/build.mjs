import fs from "node:fs"
import {build} from 'esbuild'
import {adapters} from './offline.mjs'
const read=p=>fs.readFileSync(p,'utf8')
const variants=['cafe-eva','cafe-phaser','explore-melon','explore-phaser']
fs.mkdirSync("builds",{recursive:true});fs.mkdirSync("reports",{recursive:true})
for(const id of (process.argv.length>2?process.argv.slice(2):variants)){
 if(!variants.includes(id))throw Error(id)
 const [kind,engine]=id.split('-')
 const entry='import "./src/'+id+'.ts"'
 const out=await build({stdin:{contents:entry,resolveDir:process.cwd()},minify:true,format:"iife",write:false,metafile:true,loader:{".webp":"dataurl",".png":"dataurl",".svg":"dataurl",".jpg":"dataurl"},platform:'browser',target:'es2021',bundle:true,legalComments:'inline',alias:{phaser:process.cwd()+'/vendor/phaser.js'},plugins:adapters})
 const js=out.outputFiles[0].text
 const deps=[...new Set(Object.keys(out.metafile.inputs).filter(x=>x.startsWith('node_modules/')).map(x=>x.split('/').slice(1,x.startsWith('node_modules/@')?3:2).join('/')))]
 if(/<\/script/i.test(js))throw Error("inline boundary")
 let notices=engine==='phaser'?read('vendor/Phaser-LICENSE.md'):engine==='eva'?read('vendor/Eva-LICENSE.txt'):''
 for(const name of deps){
 const dir='node_modules/'+name
 const f=fs.readdirSync(dir).find(x=>/^licen[cs]e(\.(txt|md))?$/i.test(x))
 notices+='\n'+name+'\n'+(f?read(dir+'/'+f):JSON.parse(read(dir+'/package.json')).license)
 }
 const html=read('src/'+kind+'.html').replace('/*GAME*/',()=>js)+'\n<!--\n'+notices.replaceAll('-->','-- >')+'\n-->'
 fs.writeFileSync('builds/'+id+'.html',html)
 fs.writeFileSync('reports/'+id+'-deps.json',JSON.stringify(deps,null,2))
 console.log(id,Buffer.byteLength(html),deps.length)
}
