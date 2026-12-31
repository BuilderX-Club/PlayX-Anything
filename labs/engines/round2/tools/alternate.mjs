import fs from 'node:fs'
const read=p=>JSON.parse(fs.readFileSync(p))
const {shortest,shifts}=read('reports/choices.json')
for(const n of process.argv.slice(2)){
 const cafe=n.startsWith('cafe')
 const {quality:{key}}=read('delivery/'+n+'/report.json')
 const steps=[{tick:21},{layout:['#start']},{tap:'#start'},{tick:20}]
 const tap=id=>steps.push({tap:'#'+id},{tick:18})
 const actions=cafe?shifts.filter(s=>!s.tea).flatMap(s=>[...(s.wave>1?['next']:[]),...s.example.path]):[...shortest].map(x=>({R:'right',L:'left',U:'up',D:'down'})[x])
 for(const [i,a] of actions.entries()){
 if(i===3||i===10)steps.push({resize:i===3?[844,390]:[390,844]},{tick:18},{layout:cafe?['#clear','#egg','#cat']:['#up','#right']},{capture:i===3?'wide':'tall'})
 tap(a)
 }
 steps.push({capture:'finish'})
 const contains=cafe?'won 3 6 3 -1 44 1':'won 18 13 3 39 0'
 const spec={key,claim:'Complete by touch across two viewport changes',cases:[{id:'touch',size:[390,844],mobile:true,steps,contains}]}
 fs.writeFileSync('reports/'+n+'-touch.json',JSON.stringify(spec,null,2))
}
