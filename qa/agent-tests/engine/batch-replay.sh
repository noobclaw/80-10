#!/bin/sh
# Replay / decision batches. Each node call is kept under ~100 s.
cd "$(dirname "$0")"
for st in 0 1500 3000 4500; do node t5-replay.cjs random $st 1500 | head -1 | cut -c1-420; done
for st in 0 1500; do node t5-replay.cjs ui $st 1500 | head -1 | cut -c1-420; done
node t5-replay.cjs focusback 0 2000 | head -1 | cut -c1-420
for st in 1500 3000; do node t5-replay.cjs nofocus $st 1500 | head -1 | cut -c1-420; node t5-replay.cjs uisafe $st 1500 | head -1 | cut -c1-420; done
node t5-replay.cjs midlife 0 1500 | head -1 | cut -c1-420
node t5-tamper.cjs 60 240 > out/t5-tamper-60.txt; tail -3 out/t5-tamper-60.txt | cut -c1-200
for st in 0 250; do node t3-decisions.cjs world $st 250 | head -1 | cut -c1-300; node t3-decisions.cjs china $st 250 | head -1 | cut -c1-300; done
