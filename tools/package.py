#!/usr/bin/env python3
"""Package only local source and validated Cocos output; never publish."""
from pathlib import Path
import json,zipfile,argparse,hashlib
ROOT=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);args=p.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=True)
for platform in ['web-mobile','wechatgame']:
 d=json.loads((ROOT/'build'/platform/'assets/main/config.json').read_text());assert d.get('scenes')
archives=[]
for kind in ['source','wechatgame','web-mobile']:
 path=out/('OneLife-Cocos-0.1.0-'+kind+'.zip')
 with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as z:
  if kind=='source':
   for folder in ['assets','settings','tools','THIRD_PARTY_NOTICES']:
    for f in sorted((ROOT/folder).rglob('*')):
     if f.is_file() and '__pycache__' not in f.parts and f.name!='.DS_Store':z.write(f,Path('one-life-cocos')/f.relative_to(ROOT))
   for name in ['package.json','tsconfig.json','.gitignore','README.md']:
    z.write(ROOT/name,Path('one-life-cocos')/name)
   for name in ['browser.json','verification.json','home-mobile.png','life-mobile.png','decision-mobile.png','result-mobile.png']:
    f=ROOT/'checks'/name
    if f.exists():z.write(f,Path('one-life-cocos/checks')/name)
  else:
   base=ROOT/'build'/kind
   for f in sorted(base.rglob('*')):
    if f.is_file():z.write(f,Path('one-life-'+kind)/f.relative_to(base))
   for f in (ROOT/'THIRD_PARTY_NOTICES').glob('*'):z.write(f,Path('one-life-'+kind)/'THIRD_PARTY_NOTICES'/f.name)
   z.write(ROOT/'README.md',Path('one-life-'+kind)/'README-project.md')
   z.writestr('one-life-'+kind+'/运行说明.txt','开发起步版，尚未完成像素级及全规则对齐。\n'+('使用微信开发者工具导入当前目录；官方测试AppID，不是用户正式AppID，尚未真机验收。' if kind=='wechatgame' else '在当前目录运行 python3 -m http.server 57982 --bind 127.0.0.1，浏览器打开 http://127.0.0.1:57982/，不要直接双击index.html。'))
 archives.append({'file':path.name,'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()})
manifest={'date':'2026-12-08','version':'0.1.0','status':'partial, not pixel-perfect or full original-rule parity','archives':archives}
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2));print(json.dumps(manifest,ensure_ascii=False,indent=2))
