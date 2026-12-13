"""Export Creator 3.8.8 into an isolated workspace. Never handle signing keys."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ANDROID = ROOT / 'native/engine/android'
NDK = '28.2.13676358'


def prepare(stage, config, sdk, ndk):
    for folder in ('assets', 'settings', 'extensions'):
        if (ROOT / folder).exists():
            shutil.copytree(ROOT / folder, stage / folder,
                            ignore=shutil.ignore_patterns('cocos-service.json'))
    for name in ('package.json', 'tsconfig.json'):
        shutil.copyfile(ROOT / name, stage / name)
    java = os.environ.get('JAVA_HOME', '')
    config['packages']['android'].update(sdkPath=str(sdk), ndkPath=str(ndk),
                                         javaHome=java, javaPath=java)
    (stage / 'build.json').write_text(json.dumps(config))
    home = stage / '.CocosCreator'
    home.mkdir()
    return home


def configure(stage, config, sdk, ndk):
    output = stage / 'build/android'
    proj = output / 'proj'
    dst = stage / 'native/engine/android'
    params = config['packages']['android']
    manifest = dst / 'app/AndroidManifest.xml'
    name = '{http://schemas.android.com/apk/res/android}'
    activity = ET.parse(manifest).find(f"./application/activity[@{name}name='com.cocos.game.AppActivity']")
    if activity is None or activity.get(name + 'screenOrientation') != 'portrait':
        raise SystemExit('Creator did not export the portrait AppActivity')
    # Overlay only after Creator has created the complete vendor template.
    shutil.copytree(ANDROID, dst, dirs_exist_ok=True)
    gradle = dst / 'app/build.gradle'
    if 'signingConfig signingConfigs.release' not in gradle.read_text():
        raise SystemExit('Unexpected release signing template')
    with gradle.open('a') as f:
        f.write("\napply from: 'play.gradle'\n")
    # The CMake target stays ASCII. Localize only the launcher label.
    for folder, label in [('values', '1/80'), ('values-zh', '80亿分之一')]:
        values = proj / 'res' / folder
        values.mkdir(exist_ok=True)
        strings = values / 'strings.xml'
        resources = ET.parse(strings).getroot() if strings.exists() else ET.Element('resources')
        app_name = resources.find("./string[@name='app_name']")
        if app_name is None:
            app_name = ET.SubElement(resources, 'string', name='app_name')
        app_name.attrib.pop('translatable', None)
        app_name.text = label
        ET.ElementTree(resources).write(strings, encoding='utf-8', xml_declaration=True)
    props = proj / 'gradle.properties'
    # Discard *all* editor signing defaults. Gradle receives RELEASE_* via
    # ORG_GRADLE_PROJECT_* only during bundleRelease.
    text = re.sub(r'(?m)^[ \t]*#?[ \t]*RELEASE_.*$', '', props.read_text())
    api = params['apiLevel'].removeprefix('android-')
    if not api.isdecimal() or int(api) < 36:
        raise SystemExit('Google Play requires Android API 36 or higher')
    expected = {
        'PROP_COMPILE_SDK_VERSION': api, 'PROP_TARGET_SDK_VERSION': api,
        'PROP_MIN_SDK_VERSION': '24', 'PROP_BUILD_TOOLS_VERSION': '35.0.0',
        'PROP_APP_ABI': ':'.join(params['appABIs']), 'PROP_NDK_VERSION': ndk.name,
        'PROP_ENABLE_INSTANT_APP': 'false', 'PROP_ENABLE_INPUTSDK': 'false',
        'PROP_IS_DEBUG': 'false', 'APPLICATION_ID': params['packageName'],
    }
    for key, value in expected.items():
        text, count = re.subn(rf'(?m)^{key}=.*$', f'{key}={value}', text)
        if count != 1:
            raise SystemExit(f'Unexpected Creator property: {key}')
    props.write_text(text)
    (proj / 'local.properties').write_text(f'sdk.dir={sdk}\n')
    (proj / 'gradlew').chmod(0o755)
    main = output / 'data/assets/main'
    scene = json.loads((main / 'cc.config.json').read_text())
    if config['scenes'][0]['url'] not in scene.get('scenes', {}):
        raise SystemExit('Launch.scene missing from main bundle')
    js = (main / 'index.js').read_text()
    for event in ('OneLife.ready', 'OneLife.request', 'OneLife.reply', 'OneLife.entitlement'):
        if event not in js:
            raise SystemExit(f'Missing JSB event: {event}')
    print('Verified Launch.scene, JSB, portrait and', expected)
    return proj


def export():
    editor = Path(os.getenv('COCOS_CREATOR', Path.home() /
                            '.cache/cocos-creator-3.8.8/editor/CocosCreator.app')).resolve()
    engine = editor / 'Contents/Resources/resources/3d/engine'
    if json.loads((engine / 'package.json').read_text())['version'] != '3.8.8':
        raise SystemExit('Requires Creator 3.8.8')
    sdk = Path(os.getenv('ANDROID_HOME', Path.home() / 'Library/Android/sdk')).resolve()
    ndk = sdk / 'ndk' / NDK
    if not (ndk / 'source.properties').exists():
        print(f'Project export only. Install SDK 36 and NDK {NDK} before Gradle compilation.')
    config = json.loads((ROOT / 'tools/build-android.json').read_text())
    (ROOT / 'build').mkdir(exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix='android-', dir=ROOT / 'build')).resolve()
    home = prepare(stage, config, sdk, ndk)
    log = stage / 'creator.log'
    print('Creator log:', log, flush=True)
    cmd = [str(editor / 'Contents/MacOS/CocosCreator'), '--home', str(home), '--project', str(stage),
           '--build', f'platform=android;configPath={stage / "build.json"}']
    with log.open('wb') as stream:
        result = subprocess.run(cmd, cwd=stage,
                                env=dict(os.environ, ANDROID_HOME=str(sdk), ANDROID_NDK_HOME=str(ndk)),
                                stdout=stream, stderr=subprocess.STDOUT)
    text = log.read_text(errors='replace')
    if result.returncode != 36 or any(msg in text for msg in (
            'Failed to validate', '校验失败', 'Missing class:', 'is missing or invalid')):
        raise SystemExit(f'Creator export failed ({result.returncode}), see {log}')
    print('Gradle project:', configure(stage, config, sdk, ndk))


if __name__ == '__main__':
    export()
