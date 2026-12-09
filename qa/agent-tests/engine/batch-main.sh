#!/bin/sh
# Main batches: 10,000 lives per mode x style, plus option variants. Each node call stays well under 100 s.
cd "$(dirname "$0")"
node run-lives.cjs world-auto world auto 0 10000
node run-lives.cjs world-manual world manual 10000 10000
node run-lives.cjs china-auto china auto 0 10000
node run-lives.cjs china-manual china manual 10000 10000
node run-lives.cjs world-pop world auto 0 10000 '{"draw":"pop"}'
node run-lives.cjs china-pop china auto 0 10000 '{"draw":"pop"}'
node run-lives.cjs world-birthopt world auto 0 10000 '{"draw":"birth"}'
node run-lives.cjs world-gentle world manual 20000 6000 '{"gentle":true}'
for c in UKR SOM SDN SYR ISR; do node run-lives.cjs gentle-$c world auto 0 1500 "{\"gentle\":true,\"country\":\"$c\"}"; node run-lives.cjs war-$c world manual 0 1500 "{\"country\":\"$c\"}"; done
for c in JPN NGA USA IND CHN NOR TCD CN-上海 CN-西藏 CN-广东 CN-河南 CN-香港 CN-澳门 CN-台湾; do m=world; case $c in CN-*) m=china;; esac; node run-lives.cjs fix-$c $m auto 0 3000 "{\"country\":\"$c\"}"; done
for q in 1 2 3 4 5; do node run-lives.cjs q$q-world world auto 0 2000 "{\"quintile\":$q}"; node run-lives.cjs q$q-china china auto 0 2000 "{\"quintile\":$q}"; done
