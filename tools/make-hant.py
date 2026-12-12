#!/usr/bin/env python3
"""生成 assets/scripts/Hant.js 里的简繁对照表。

需要 OpenCC：  pip install opencc-python-reimplemented
用法：        python tools/make-hant.py          （在仓库根目录）

做法：把游戏里会显示的所有文字（Engine.js、LifeApp.ts、Data.js、Platform.js）里的汉字段落抽出来，
用 OpenCC 的 s2tw 整段转换（台湾标准字形，不做词汇改写）。单字对照写进 chars；整段转换和逐字转换结果不一样的地方（一简对多繁，
例如 头发→頭髮、以后→以後、皇后→皇后），把那个字连同前后各一个字记成词，写进 phrases。
生成后请人工扫一遍 phrases，再跑 node tools/check-hant.cjs。
"""
import json, re, sys
from pathlib import Path
try:
    from opencc import OpenCC
except ImportError:
    sys.exit('先安装：pip install opencc-python-reimplemented')
root = Path(__file__).resolve().parent.parent
cc = OpenCC('s2tw')
runs = set()
for name in ['Engine.js', 'LifeApp.ts', 'Data.js', 'Platform.js', 'Moments.js']:
    f = root / 'assets' / 'scripts' / name
    if f.exists():
        runs.update(re.findall(r'[一-鿿]+', f.read_text(encoding='utf8')))
runs.update(['以后','头发','出发','这里','公里','一只猫','只有','干净','干活','面条','见面','历史','日历','复习','恢复','中国','80亿分之一'])
chars, phrases = {}, {}
for ch in sorted({c for r in runs for c in r}):
    t = cc.convert(ch)
    if len(t) == 1 and t != ch:
        chars[ch] = t
for run in sorted(runs):
    whole = cc.convert(run)
    if len(whole) != len(run):
        continue
    for i, ch in enumerate(run):
        if whole[i] != chars.get(ch, ch):
            a, b = max(0, i - 1), min(len(run), i + 2)
            phrases[run[a:b]] = whole[a:b]
js = (root / 'assets' / 'scripts' / 'Hant.js').read_text(encoding='utf8')
new = "const table = { complete: true, chars: %s, phrases: %s };" % (
    json.dumps(''.join(k + v for k, v in chars.items()), ensure_ascii=False),
    json.dumps(phrases, ensure_ascii=False, sort_keys=True))
js, n = re.subn(r"const table = \{.*?\};", lambda m: new, js, count=1, flags=re.S)
assert n == 1
(root / 'assets' / 'scripts' / 'Hant.js').write_text(js, encoding='utf8')
print(f'{len(runs)} 段文字，{len(chars)} 个单字，{len(phrases)} 个词')
