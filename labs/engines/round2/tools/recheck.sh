set -eu
mkdir -p journey
node tools/alternate.mjs "$@"
for n in "$@";do
 node "$R/cli.js" quality journey delivery/$n reports/$n-touch.json journey/$n || exit 1
done
