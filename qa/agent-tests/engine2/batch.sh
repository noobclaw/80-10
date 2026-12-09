#!/bin/sh
# Re-runs everything behind qa/AGENT-TEST-engine-round2.md. Each node call takes 3-35 s. Then: node agg.cjs
cd "$(dirname "$0")"
for i in 1 2 3; do node run.cjs world.$i world - 4000 $((10000019*i)); done
for i in 1 2 3; do node run.cjs china.$i china - 4000 $((20000033*i+5)); done
k=0; for c in ISR UKR PSE RUS SDN NOR JPN USA; do k=$((k+1)); node run.cjs $c.1 world $c 1000 $((3000017*k)); done
for c in 香港 澳门 台湾; do k=$((k+1)); node run.cjs CN-$c.1 china CN-$c 1000 $((3000017*k)); done
for c in ISR UKR PSE SDN; do k=$((k+1)); node run.cjs gentle$c.1 world $c 500 $((3000017*k)) mix 1; done
node run.cjs gentleWorld.1 world - 3000 77000001 mix 1
node run.cjs themeW.1 world - 2800 88000001 auto 0 rot; node run.cjs themeW.2 world - 1400 89000001 step 0 rot
node run.cjs themeC.1 china - 2100 98000001 auto 0 rot; node run.cjs themeWar.1 world SDN 1400 99000001 step 0 rot
node names.cjs; node tamper.cjs; node e16.cjs
