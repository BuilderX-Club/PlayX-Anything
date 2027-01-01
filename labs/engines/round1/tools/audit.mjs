import {chromium} from "playwright-core"
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from "node:url"
const {auditFile}=await import(pathToFileURL(path.resolve(process.env.R??"../PlayX-Anything","src/offline.js")).href)
const b=await chromium.launch({channel:'chrome',headless:true,timeout:18000,chromiumSandbox:true}),timer=setTimeout(()=>b.close().catch(()=>{}),230000)
try{
for(const name of process.argv.slice(2)){
 const file=path.resolve('builds/'+name+'/index.html'),planName=name.startsWith('tide')?'sea':'roof'
 for(const suffix of ['', '-loss']){
 try{
 const plan=JSON.parse(fs.readFileSync('reports/'+planName+suffix+'.json'))
 const res=await auditFile(b,file,[file],plan,{lang:'zh',observation:{selector:'#state',locale:"zh-CN"}})
 for(const [n,data] of Object.entries(res.screenshots))fs.writeFileSync('reports/'+name+'-'+n,data)
 console.log(name,suffix,res.observed,res.steps)
 }catch(e){console.log(name,suffix,e.message.slice(0,300));process.exitCode=1}
 }
}
}finally{clearTimeout(timer);await b.close();console.log('closed',!b.isConnected())}
