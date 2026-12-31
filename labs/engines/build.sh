#!/bin/sh
# From a checkout that has already run npm run build:tools.
set -eu
cd "$(dirname "$0")"
root=$(cd ../.. && pwd)
for round in round1 round2; do
 (
  cd "$round"
  mkdir -p builds reports
  cp "$root/dist/phaser/engine.js" vendor/phaser.js
  cp "$root/dist/phaser/LICENSE.md" vendor/Phaser-LICENSE.md
  npm ci --ignore-scripts --no-audit --no-fund
  node_modules/.bin/tsc -p .
  node tools/build.mjs
  if [ "$round" = round1 ]; then
    node --experimental-transform-types tools/plans.mjs
    set -- tide tideP tideM lantern lanternP lanternE
  else
    node --experimental-strip-types tools/choices.mjs
    set -- cafe-eva cafe-phaser explore-melon explore-phaser
  fi
  temp=$(mktemp -d builds/.sealed-XXXXXX)
  trap 'rm -rf "$temp"' EXIT
  for name do
    node "$root/cli.js" pack "builds/$name.html" "$temp/$name" > "reports/$name-static.json"
    mkdir -p "builds/$name"
    cp "$temp/$name/game.zip" "builds/$name/"
    unzip -qo "builds/$name/game.zip" -d "builds/$name"
  done
 )
done
