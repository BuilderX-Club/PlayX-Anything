set -eu
mkdir -p delivery
for id in tide lantern tideP lanternP tideM lanternE;do
 case "$id" in tide*) kind=sea;;*) kind=roof;;esac
 node --input-type=module - "$kind" "$id" <<'JS'
import fs from "node:fs"
const [kind,id]=process.argv.slice(2)
const plan=JSON.parse(fs.readFileSync("reports/"+kind+".json"))
plan.quality.variant=id
if(id==="tide"||id==="lantern"){
 plan.promo.trailer=true;plan.promo.moments=['stage1','shine','stage3']
}
fs.writeFileSync("reports/"+id+"-release-plan.json",JSON.stringify(plan,null,2))
JS
 node "$R/cli.js" --lang zh release "builds/$id.html" "delivery/$id" "reports/$id-release-plan.json" >"reports/$id-release.log" 2>&1 || { tail -c 520 "reports/$id-release.log";exit 1; }
 cmp "delivery/$id/game.zip" "builds/$id/game.zip"
 cp "builds/$id/index.html" "delivery/$id/index.html"
 echo "ready $id"
done
