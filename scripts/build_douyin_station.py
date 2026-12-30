"""Refresh offline data, rule modules and cues only. Never write into the source channel."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'douyin-station'
ASSETS = ROOT / 'assets'
CORE = OUT / 'core'


def resources():
    CORE.mkdir(exist_ok=True, parents=True)
    for name in ('Engine.js', 'Hant.js', 'Scene.js', 'BirthPoints.js'):
        shutil.copyfile(ASSETS / 'scripts' / name, CORE / name)
    shutil.copyfile(ASSETS / 'resources/world-points.json', CORE / 'points.json')
    source = ROOT / 'delivery/Data.js'
    data = json.loads(source.read_text().split('module.exports = ', 1)[1].strip().rstrip(';'))
    cn = json.loads((ROOT / 'data/china/provinces.json').read_text())
    assert data['dataInfo']['kind'] == 'worldbank' and len(data['countries']) == 177
    assert len(data['china']) == 34
    assert {p['ko'] for p in data['china']} == {p['name'] for p in cn['provinces']}
    shutil.copyfile(source, CORE / 'Data.js')
    (CORE / 'national.json').write_text(json.dumps(cn['national']['le2020']))
    # Keep only the original heat palette, with no text input or poster exporter.
    palette = (ASSETS / 'scripts/Moments.js').read_text().split('function heat(', 1)[1].splitlines()[0]
    (CORE / 'Moments.js').write_text('function heat(' + palette + '\nmodule.exports={heat}\n')


def audio(source):
    ff = shutil.which('ffmpeg')
    if not ff:
        import imageio_ffmpeg
        ff = imageio_ffmpeg.get_ffmpeg_exe()
    dest = OUT / 'audio'
    dest.mkdir(exist_ok=True)
    for name in ('bgm', 'page', 'spin', 'fate', 'award', 'ending'):
        file = source / (name + ('.mp3' if name == 'bgm' else '.wav'))
        target = dest / (name + '.mp3')
        if name == 'bgm':
            shutil.copyfile(file, target)
        else:
            subprocess.run([ff, '-y', '-v', 'error', '-i', file, '-map_metadata', '-1',
                            '-ar', '44100', '-b:a', '128k', target], check=True)
        check = subprocess.run([ff, '-hide_banner', '-i', target, '-f', 'null', '-'],
                               capture_output=True, text=True, check=True)
        info = next(line for line in check.stderr.splitlines() if 'Audio: mp3' in line)
        assert '44100 Hz' in info
        print(name, info.strip())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('audio_source', type=Path, help='directory of six original tools/xhs_audio.py outputs')
    resources()
    audio(parser.parse_args().audio_source)
