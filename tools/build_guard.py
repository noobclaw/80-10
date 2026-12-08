#!/usr/bin/env python3
"""Build in fresh local staging; reject empty scenes despite Creator exit 36."""
from pathlib import Path
import argparse,tempfile,shutil,subprocess,json,sys,os
ROOT=Path(__file__).resolve().parents[1]
EDITOR=Path(os.environ.get('COCOS_CREATOR',str(Path.home()/'.cache/cocos-creator-3.8.8/editor/CocosCreator.app')))/'Contents/MacOS/CocosCreator'
p=argparse.ArgumentParser();p.add_argument('target',choices=['web','wechat']);a=p.parse_args()
stage=Path(tempfile.mkdtemp(prefix='one-life-cocos-build-')).resolve()
for name in ['assets','settings','extensions']:
 if (ROOT/name).exists():shutil.copytree(ROOT/name,stage/name)
for name in ['package.json','tsconfig.json']:shutil.copyfile(ROOT/name,stage/name)
config=json.loads((ROOT/'tools'/('build-'+a.target+'.json')).read_text());configPath=stage/'build.json';configPath.write_text(json.dumps(config))
result=subprocess.run([str(EDITOR),'--project',str(stage),'--build','configPath='+str(configPath)],stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
text=result.stdout.decode(errors='replace');(ROOT/'checks').mkdir(exist_ok=True);(ROOT/'checks'/('build-'+a.target+'.log')).write_text(text)
output=stage/'build'/config['outputName'];main=output/'assets/main/config.json'
healthy=False
try:
 d=json.loads(main.read_text());healthy=bool(d.get('scenes')) and result.returncode==36 and 'Missing class:' not in text and 'is missing or invalid' not in text
 for file in (stage/'assets').rglob('*.meta'):
  if file.name.endswith(('.scene.meta','.ts.meta','.js.meta','.json.meta','.wav.meta')) and json.loads(file.read_text()).get('importer')=='*':healthy=False
except Exception:pass
if not healthy:print('Rejected incomplete Creator output. Stage preserved:',stage);print(text[-1600:]);sys.exit(1)
# Only synchronize generated resource metadata and the validated build.
for file in (stage/'assets').rglob('*.meta'):
 target=ROOT/'assets'/file.relative_to(stage/'assets');target.parent.mkdir(exist_ok=True,parents=True);shutil.copyfile(file,target)
(RootBuild:=ROOT/'build').mkdir(exist_ok=True);dest=RootBuild/config['outputName'];shutil.rmtree(dest,ignore_errors=True);shutil.copytree(output,dest)
print('Validated non-empty scene build:',dest);print('Stage:',stage)
