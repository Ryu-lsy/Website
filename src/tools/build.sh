set -e; cd .; J=work
python3 - <<'P'
import json,re
l=json.load(open('work/raw/layout.json'));p='./src/room.js';s=open(p).read()
s=re.sub(r"/\*layout\*/.*?/\*end\*/",lambda m:"/*layout*/"+json.dumps({k:l[k] for k in'dm'},separators=(',',':'))+"/*end*/",s,flags=re.S);open(p,'w').write(s)
P
cp src/cnc.js src/room.js src/duct.js $J/cnc/js/; rm -f js/*.js
V=$(cat src/room.js src/cnc.js src/duct.js room/* cnc*.bin | sha256sum | cut -c1-8)
(cd $J/cnc/js && sed -i "s/const LAYOUT = /const LAYOUT = {v:'$V',.../; s#/\*end\*/;#/*end*/};#" room.js && npx esbuild cnc.js room.js duct.js --bundle --minify --splitting --format=esm --log-level=warning --outdir=./js --chunk-names=three-[hash])
sed -i -E "s/(js\/(cnc|room|duct)\.js\?v=)[A-Za-z0-9]+/\1$V/g; s/(room\/[a-z-]+\.webp)(\?v=[a-z0-9]+)?/\1?v=$V/g" index.html; ls -la js | awk '{print $5,$9}'; grep -o "js/[a-z]*.js?v=[a-z0-9]*" index.html
