set -eu
mkdir -p delivery
for id in "$@";do
 kind=${id%-*}
 node --input-type=module - "$kind" "$id" <<'JS'
import fs from 'node:fs'
const [kind,id]=process.argv.slice(2)
const plan=JSON.parse(fs.readFileSync("reports/"+kind+".json"))
plan.quality.variant=id
plan.promo.trailer=!id.endsWith('phaser')
if(kind==='explore')plan.promo.moments=['pick','route26','opened']
fs.writeFileSync("reports/"+id+"-release-plan.json",JSON.stringify(plan,null,2))
JS
 node "$R/cli.js" --lang zh release "builds/$id.html" "delivery/$id" "reports/$id-release-plan.json" >"reports/$id-release.log" 2>&1 || { tail -c 500 "reports/$id-release.log";exit 1; }
 cmp "delivery/$id/game.zip" "builds/$id/game.zip"
 cp "builds/$id/index.html" "delivery/$id/index.html"
 echo "ready $id"
done
