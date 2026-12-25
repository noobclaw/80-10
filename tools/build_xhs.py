"""Build the offline app. No project installation or Cocos build required."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
SRC = ROOT / 'xhs'
ASSETS = ROOT / 'assets'
RUNTIME = Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
CURSOR = Path('/Applications/Cursor.app/Contents/Resources/app')
NODE = os.getenv('NODE') or shutil.which('node') or RUNTIME/'bin/node'
ESBUILD = os.getenv('ESBUILD') or shutil.which('esbuild') or CURSOR/'molten/node_modules/@esbuild/darwin-arm64/bin/esbuild'
FFMPEG = os.getenv('FFMPEG') or shutil.which('ffmpeg') or Path.home()/'Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
ZIP = DIST/'one-life-xhs-1.0.1.zip'
OUT = DIST/'xhs-minitool'


def check(out):
    files = sorted(f.relative_to(out).as_posix() for f in out.rglob('*') if f.is_file())
    assert files == ['audio/award.wav','audio/bgm.mp3','audio/ending.wav','audio/fate.wav',
                     'audio/page.wav','audio/spin.wav','game.js','index.html','paper.css']
    assert (out/'audio/bgm.mp3').stat().st_size <= 700000
    html = (out/'index.html').read_text()
    assert re.findall(r'<script\b.*?</script>', html, re.I | re.S) == ['<script defer src="./game.js"></script>']
    assert not re.search(r'\bon\w+\s*=|<(iframe|object|a|input)\b', html, re.I)
    banned = (r'https?://|\bfetch\s*\(|XMLHttpRequest|WebSocket|WebAssembly|EventSource|\beval\s*\('
              r'|new\s+Function|window\.(prompt|open)|onclick\s*=|(import|export)|navigator\.clipboard'
              r'|mgbtc|TapTap|Net\.js|Ads\.js|javascript:|\b(localStorage|sessionStorage)\b')
    for name in files[-3:]:
        bad = re.search(banned, (out/name).read_text(), re.I)
        if bad:
            raise ValueError((name, bad.group()))
    env = dict(os.environ, NODE_PATH=os.pathsep.join([os.getenv('NODE_PATH',''),str(CURSOR/'node_modules')]))
    subprocess.run([NODE,'-e',"""const acorn=require('acorn');
        acorn.parse(require('fs').readFileSync(process.argv[1],'utf8'),{ecmaVersion:2017,sourceType:'script'});
        console.log('Acorn',acorn.version,'ES2017 script 1/1 PASS, static scan PASS');""",out/'game.js'],env=env,check=True)
    return files


def build(tmp):
    out = tmp/'app'
    (out/'audio').mkdir(parents=True)
    (tmp/'tsconfig.json').write_text('{}')
    for name in ('index.html','paper.css'):
        shutil.copyfile(SRC/name,out/name)
    for name in ('main.js','xhs-host.js','art.js','sound.js','gifts.js','bonus.js','panels.js'):
        shutil.copyfile(SRC/name,tmp/name)
    for name in ('Engine.js','Scene.js','BirthPoints.js','Hant.js'):
        shutil.copyfile(ASSETS/'scripts'/name,tmp/name)
    # Adapt only the temporary bundle input. Ordinary 14-field life codes stay unmodified.
    engine = tmp/'Engine.js'
    body = engine.read_text()
    for marker, replacement in [
        ('    return s;\n}\nexports.newPerson', "    require('./bonus').apply(s,options.gifts);\n    return s;\n}\nexports.newPerson"),
        ('    if (s.age < 15) childhood(s);', "    require('./bonus').explore(s,offer,option);\n    if (s.age < 15) childhood(s);"),
        ('o.era || 0]));', 'o.era || 0].concat(o.gifts ? [o.gifts] : [])));'),
        ('v.length !== 14', '(v.length !== 14 && !(v.length === 15 && int(v[14],1,3)))'),
        ('newPerson({ seed: v[1]', 'newPerson({ gifts: v[14], seed: v[1]')
    ]:
        assert body.count(marker) == 1, marker
        body = body.replace(marker, replacement)
    engine.write_text(body)
    shutil.copyfile(ROOT/'delivery/Data.js',tmp/'Data.js')
    cn = json.loads((ROOT/'data/china/provinces.json').read_text())
    data = json.loads((tmp/'Data.js').read_text().split('module.exports = ',1)[1].strip().rstrip(';'))
    assert len(data['countries']) == 177 and len(data['china']) == 34
    assert {p['ko'] for p in data['china']} == {p['name'] for p in cn['provinces']}
    (tmp/'national.json').write_text(json.dumps(cn['national']['le2020']))
    shutil.copyfile(ASSETS/'resources/world-points.json',tmp/'points.json')
    # Keep the drawing API. The browser-specific download path violates the sandbox.
    moments = (ASSETS/'scripts/Moments.js').read_text()
    assert moments.count('function exportEnding(') == 1
    (tmp/'Moments.js').write_text(moments.split('function exportEnding(')[0]+'module.exports={heat,endingCanvas};')
    subprocess.run([ESBUILD,'main.js','--bundle','--tsconfig=tsconfig.json','--format=iife','--target=es2017,chrome61',
                    '--charset=utf8','--legal-comments=none','--minify','--outfile=bundle.js'],cwd=tmp,check=True)
    # Rename only the generated CommonJS wrapper property, including helper references.
    subprocess.run([ESBUILD,'bundle.js','--tsconfig=tsconfig.json','--target=es2017,chrome61',
                    '--charset=utf8','--minify','--mangle-props=^exports$','--outfile=app/game.js'],cwd=tmp,check=True)
    for f in (SRC/'audio').iterdir():
        if f.suffix in ('.mp3','.wav'):
            shutil.copyfile(f,out/'audio'/f.name)
    files = check(out)
    archive = tmp/ZIP.name
    with zipfile.ZipFile(archive,'w') as z:
        for name in files:
            z.writestr(zipfile.ZipInfo(name), (out/name).read_bytes(), zipfile.ZIP_DEFLATED,9)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None and z.namelist() == files and len(files) <= 15
        assert all(z.read(name) == (out/name).read_bytes() for name in files)
    assert archive.stat().st_size <= 2*1024*1024
    if OUT.exists():
        extra = [p for p in OUT.rglob('*') if p.is_symlink() or p.relative_to(OUT).as_posix() not in files+['audio','audio/tap.wav','audio/station.mp3']]
        if extra or OUT.is_symlink():
            raise ValueError(('unexpected files in output', extra))
        OUT.rename(tmp/'previous')
    out.rename(OUT)
    archive.replace(ZIP)
    print({name:(OUT/name).stat().st_size for name in files})
    print(len(files),'files,',ZIP.stat().st_size,'bytes, SHA-256',hashlib.sha256(ZIP.read_bytes()).hexdigest())


if __name__ == '__main__':
    DIST.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=DIST) as directory:
        build(Path(directory))
