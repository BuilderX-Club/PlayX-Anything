import fs from 'node:fs'
const read=f=>fs.readFileSync(f,'utf8')
fs.writeFileSync('index.html',read('tools/index.template').replace('/*DATA*/',()=>read('reports/summary.json')))
