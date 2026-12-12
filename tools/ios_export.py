"""Assemble a fresh Creator 3.8.8 project. Never sign, upload or move absolute Xcode paths."""
import json
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
IOS = ROOT / 'native/engine/ios'


def replace_once(path, marker, replacement):
    text = path.read_text()
    if text.count(marker) != 1:
        raise SystemExit(f'Unexpected Creator template: {path} / {marker}')
    path.write_text(text.replace(marker, replacement))


def prepare(stage, engine, config):
    for folder in ('assets', 'settings', 'extensions'):
        if (ROOT / folder).exists():
            shutil.copytree(ROOT / folder, stage / folder)
    for name in ('package.json', 'tsconfig.json'):
        shutil.copyfile(ROOT / name, stage / name)
    (stage / 'build.json').write_text(json.dumps(config))
    # Creator skips copying the iOS template entirely if the directory already exists.
    dst = stage / 'native/engine/ios'
    shutil.copytree(engine / 'templates/ios', dst)
    shutil.copytree(IOS / 'OneLife', dst / 'OneLife')
    # Leave every vendor file present for the Creator consistency check.
    catalog = dst / 'OneLife.xcassets'
    catalog.mkdir()
    shutil.copyfile(dst / 'Images.xcassets/Contents.json', catalog / 'Contents.json')
    shutil.copytree(IOS / 'AppIcon.appiconset', catalog / 'AppIcon.appiconset')
    for name in ('PrivacyInfo.xcprivacy', 'PostOneLife.cmake'):
        shutil.copyfile(IOS / name, dst / name)

    # Creator's CMake 3.24 looks for CompileSwift in old Xcode logs. Supply
    # the selected toolchain directly, keeping the real try_compile check.
    replace_once(dst / 'CMakeLists.txt', 'project(${APP_NAME} CXX)',
                 '''set(CMAKE_OSX_DEPLOYMENT_TARGET "15.0" CACHE STRING "")
set(CMAKE_Swift_LANGUAGE_VERSION 5)
execute_process(COMMAND xcrun --sdk iphoneos --find swiftc
                OUTPUT_VARIABLE swiftc OUTPUT_STRIP_TRAILING_WHITESPACE
                COMMAND_ERROR_IS_FATAL ANY)
set(CMAKE_Swift_COMPILER "${swiftc}" CACHE FILEPATH "Xcode Swift compiler")
set(CMAKE_TRY_COMPILE_TARGET_TYPE STATIC_LIBRARY)
project(${APP_NAME} CXX Swift)''')
    replace_once(dst / 'CMakeLists.txt', 'add_executable(${EXECUTABLE_NAME} ${CC_ALL_SOURCES})',
                 '''foreach(files CC_ALL_SOURCES CC_UI_RESOURCES)
    list(REMOVE_ITEM ${files} "${CC_PROJECT_DIR}/Images.xcassets")
    list(APPEND ${files} "${CC_PROJECT_DIR}/OneLife.xcassets")
endforeach()
add_executable(${EXECUTABLE_NAME} ${CC_ALL_SOURCES})''')
    delegate = dst / 'AppDelegate.mm'
    replace_once(delegate, '#import "AppDelegate.h"',
                 '#import "AppDelegate.h"\n#import "OneLife/OneLifeBridge.h"')
    launch = '[appDelegateBridge application:application didFinishLaunchingWithOptions:launchOptions];'
    stop = '[appDelegateBridge applicationWillTerminate:application];'
    replace_once(delegate, launch, '[OneLifeBridge install];\n    ' + launch)
    replace_once(delegate, stop, '[OneLifeBridge shutdown];\n    ' + stop)

    info = dst / 'Info.plist'
    values = plistlib.loads(info.read_bytes())
    values.pop('NSAppTransportSecurity', None)  # Game services use HTTPS.
    values.pop('CFBundleIcons~ipad', None)
    values.update(CFBundleIdentifier='$(PRODUCT_BUNDLE_IDENTIFIER)',
                  CFBundleShortVersionString=os.getenv('IOS_VERSION', '1.2.0'),
                  CFBundleVersion=os.getenv('IOS_BUILD', '1'),
                  CFBundleDevelopmentRegion='en',
                  UISupportedInterfaceOrientations=['UIInterfaceOrientationPortrait'])
    # Optional local file, never committed. The SDK is an opt-in SPM dependency.
    if os.getenv('IOS_ADMOB_PLIST'):
        ads = plistlib.loads(Path(os.environ['IOS_ADMOB_PLIST']).read_bytes())
        for key in ('GADApplicationIdentifier', 'OneLifeRewardedUnitID', 'SKAdNetworkItems'):
            if not ads.get(key):
                raise SystemExit(f'Missing {key} in IOS_ADMOB_PLIST')
            values[key] = ads[key]
        values['GADDelayAppMeasurementInit'] = True
    info.write_bytes(plistlib.dumps(values, sort_keys=False))
    return dst


def check_resources(dst, output, config):
    scene = json.loads((output / 'data/assets/main/cc.config.json').read_text())
    if config['scenes'][0]['url'] not in scene.get('scenes', {}):
        raise SystemExit('Launch.scene missing from main bundle')
    js = (output / 'data/assets/main/index.js').read_text()
    if not all(key in js for key in ('OneLife.ready', 'OneLife.request', 'OneLife.entitlement')):
        raise SystemExit('Missing iOS JSB code')
    cfg = (output / 'proj/cfg.cmake').read_text()
    bundle = config['packages']['ios']['packageName']
    for line in (f'set(MACOSX_BUNDLE_GUI_IDENTIFIER {bundle})',
                 'set(TARGET_IOS_VERSION 15.0)', 'set(USE_PORTRAIT ON)'):
        if line not in cfg:
            raise SystemExit(f'Missing iOS setting: {line}')
    orientations = plistlib.loads((dst / 'Info.plist').read_bytes())['UISupportedInterfaceOrientations']
    if orientations != ['UIInterfaceOrientationPortrait']:
        raise SystemExit('Unexpected iOS orientation')
    print('Verified Launch.scene, JSB, portrait, iOS 15.0 and', bundle)


def export(editor):
    engine = editor / 'Contents/Resources/resources/3d/engine'
    if json.loads((engine / 'package.json').read_text())['version'] != '3.8.8':
        raise SystemExit('Requires Creator 3.8.8')
    if not shutil.which('node'):
        raise SystemExit('Put Node.js 20+ on PATH before exporting')
    config = json.loads((ROOT / 'tools/build-ios.json').read_text())
    if os.getenv('IOS_BUNDLE_ID'):
        config['packages']['ios']['packageName'] = os.environ['IOS_BUNDLE_ID']
    (ROOT / 'build').mkdir(exist_ok=True)
    stage = Path(tempfile.mkdtemp(prefix='ios-', dir=ROOT / 'build')).resolve()
    print('iOS workspace:', stage, flush=True)
    dst = prepare(stage, engine, config)
    output = stage / 'build/ios'
    log = stage / 'creator.log'
    command = [str(editor / 'Contents/MacOS/CocosCreator'), '--project', str(stage),
               '--build', f'platform=ios;configPath={stage / "build.json"}']
    with log.open('wb') as stream:
        result = subprocess.run(command, cwd=stage, stdout=stream, stderr=subprocess.STDOUT)
    print('Creator exit:', result.returncode, 'Log:', log)
    text = log.read_text(errors='replace')
    if 'Failed to validate' in text or '校验失败' in text:
        raise SystemExit('Invalid Creator configuration or template, see creator.log')
    if (output / 'proj/cfg.cmake').exists():
        check_resources(dst, output, config)
    if 'Please check if Xcode is installed' in text:
        raise SystemExit('Xcode unavailable. Resource export alone is not an Xcode project.')
    if result.returncode != 36 or 'Missing class:' in text or 'is missing or invalid' in text:
        raise SystemExit('Creator export failed or incomplete, see creator.log')
    project = output / 'proj/OneLife.xcodeproj'
    pbx = (project / 'project.pbxproj').read_text()
    for name in ('OneLifeStoreBridge.swift', 'OneLifeAdsBridge.swift', 'OneLifeBridge.mm',
                 'PrivacyInfo.xcprivacy', 'OneLife.xcassets', 'OneLife-Swift.h'):
        if name not in pbx:
            raise SystemExit(f'Incomplete Xcode project: missing {name}')
    print('Xcode project:', project)
