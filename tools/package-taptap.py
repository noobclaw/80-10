#!/usr/bin/env python3
"""Package a validated Creator Web Mobile release with ASCII paths only."""
import hashlib,json,zipfile,re,datetime,subprocess
from pathlib import Path
from package_checks import require_clean
ROOT=Path(__file__).resolve().parents[1]
build=ROOT/'build/web-mobile';out=ROOT/'delivery';out.mkdir(exist_ok=True)
settings=json.loads((build/'src/settings.json').read_text())
assert settings['engine']['debug'] is False,'Use a release build'
assert json.loads((build/'assets/main/config.json').read_text()).get('scenes'),'Empty build'
assert (ROOT/'assets/scripts/Data.js').read_bytes()==(out/'Data.js').read_bytes(),'Data snapshot differs'
runtime=json.loads((out/'Data.js').read_text().split('module.exports = ',1)[1].strip().removesuffix(';'))
assert set(runtime)<={'countries','china','cities','eras','dataInfo','chinaInfo'},'Unexpected runtime fields'
assert set(runtime['dataInfo'])=={'kind','attribution'},'Runtime must not contain provenance metadata'
assert set(runtime['chinaInfo'])=={'note'},'Runtime must not contain regional source metadata'

index=build/'index.html';text=index.read_text();text=re.sub(r'<title>.*?</title>','<title>80亿分之一 | 1/80</title>',text,count=1);index.write_text(text)
version='V'+json.loads((ROOT/'package.json').read_text())['version']
archive=out/('1-80-'+version+'-taptap-h5.zip');top='game'
temporary=archive.with_suffix('.zip.tmp')
with zipfile.ZipFile(temporary,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    files=[(p,Path(top)/p.relative_to(build)) for p in sorted(build.rglob('*')) if p.is_file()]
    files += [(p,Path(top)/'THIRD_PARTY_NOTICES'/p.name) for p in sorted((ROOT/'THIRD_PARTY_NOTICES').iterdir()) if p.is_file()]
    for p,name in files:
        rel=name.as_posix();assert rel.isascii(),rel
        assert not {'server','tools','qa','docs'}&set(name.parts),rel
        assert p.suffix!='.map','Release must not contain source maps'
        entry=zipfile.ZipInfo(rel,date_time=(*datetime.date.today().timetuple()[:3],0,0,0));entry.compress_type=zipfile.ZIP_DEFLATED;entry.external_attr=0o100644<<16
        payload=p.read_bytes();require_clean(payload,rel)
        z.writestr(entry,payload)
with zipfile.ZipFile(temporary) as z:
    assert {Path(n).parts[0] for n in z.namelist()}=={top}
    assert top+'/index.html' in z.namelist();assert z.testzip() is None
    for name in z.namelist():require_clean(z.read(name),name)
assert temporary.stat().st_size <= 2200000,'TapTap package exceeds 2.2 MB'
temporary.replace(archive)
manifest={'version':version,'name':'80亿分之一','englishName':'1/80','engine':'Cocos Creator 3.8.8','target':'web-mobile / TapTap H5','file':archive.name,'bytes':archive.stat().st_size,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'dataTag':subprocess.check_output(['node','-e',"console.log(require('./assets/scripts/Engine.js').dataTag())"],cwd=ROOT,text=True).strip(),'dataSHA256':hashlib.sha256((out/'Data.js').read_bytes()).hexdigest(),'root':top,'index':'game/index.html','releaseURL':'https://github.com/noobclaw/80-10/releases/download/'+version+'/'+archive.name}
(out/'build-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n');print(json.dumps(manifest,ensure_ascii=False,indent=2))
