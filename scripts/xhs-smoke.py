"""Use the installed Node Playwright driver with a clean offline Chrome context."""
import os, json, wave, math, array, zipfile
from pathlib import Path
import shutil
import subprocess
import tempfile

root = Path(__file__).resolve().parents[1]
runtime = Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/node'
node = os.getenv('NODE') or shutil.which('node') or runtime/'bin/node'
env = dict(os.environ, NODE_PATH=os.pathsep.join(filter(None,[os.getenv('NODE_PATH'),str(runtime/'node_modules')])))
ffmpeg = os.getenv('FFMPEG') or shutil.which('ffmpeg') or Path.home()/'Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
app = root/'dist/xhs-minitool'
report = root/'dist/xhs-smoke'
report.mkdir(exist_ok=True)
with zipfile.ZipFile(root/'dist/one-life-xhs-1.0.2.zip') as package:
    assert sorted(package.namelist()) == sorted(str(f.relative_to(app)) for f in app.rglob('*') if f.is_file())
    assert all((app/name).read_bytes()==package.read(name) for name in package.namelist())
bgm = app/'audio/bgm.mp3'
raw = subprocess.run([ffmpeg,'-v','error','-i',bgm,'-ac','1','-ar','44100','-f','s16le','-'],check=True,capture_output=True).stdout
log = subprocess.run([ffmpeg,'-hide_banner','-nostats','-i',bgm,'-af','loudnorm=print_format=json','-f','null','-'],check=True,capture_output=True,text=True).stderr
stats = json.loads(log[log.rindex('{'):log.rindex('}')+1])
audio = dict(duration=len(raw)/88200,lufs=float(stats['input_i']),truePeak=float(stats['input_tp']),peaks={})
for fx in (app/'audio').glob('*.wav'):
    with wave.open(str(fx),'rb') as wav:
        assert wav.getsampwidth()==2
        peak = max(map(abs,array.array('h',wav.readframes(wav.getnframes()))))
        audio['peaks'][fx.stem]=round(20*math.log10(peak/32768),3)
(report/'audio.json').write_text(json.dumps(audio,indent=2))
with tempfile.TemporaryDirectory() as temp:
    # An independent, unbundled oracle, using unchanged V1.1.1 source and data.
    for src in ('assets/scripts/Engine.js','delivery/Data.js'):
        shutil.copyfile(root/src, Path(temp)/Path(src).name)
    subprocess.run([node,'xhs/smoke.cjs',temp],cwd=root,env=env,check=True)
subprocess.run([node,'xhs/touch-check.cjs'],cwd=root,env=env,check=True)
for screen in ('home','result','follow'):
    header = (report / ('v102-' + screen + '.png')).read_bytes()[:24]
    assert header[16:24] == (390).to_bytes(4,'big') + (844).to_bytes(4,'big')
