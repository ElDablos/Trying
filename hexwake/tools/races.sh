#!/bin/sh
# Race balance with strong bots, one process per core. Usage: races.sh [games per core] [overrides JSON]
cd "$(dirname "$0")"
T=$(mktemp -d)
for c in 0 1 2 3; do node sim.mjs "${1:-130}" 2 "${2:-{\}}" 3,4 $((c * 100000)) > "$T/$c" & done; wait
grep -h RAW "$T"/* | node -e '
const E=["Emberkin","Tidefolk","Stoneborn","Galewing","Dawnsworn","Umbral"],t=E.map(()=>[0,0]);
require("fs").readFileSync(0,"utf8").trim().split("\n").forEach(l=>JSON.parse(l.slice(4)).forEach((r,i)=>{t[i][0]+=r[0];t[i][1]+=r[1]}));
console.log(E.map((n,i)=>n+" "+(t[i][0]/t[i][1]).toFixed(2)).join("  ")+"  (seats each ~"+t[0][1]+")")'
rm -r "$T"
