#!/usr/bin/env python3
"""Run the installed Creator; never substitute a different engine or publish."""
from pathlib import Path
import argparse
import os
import subprocess
import sys

ROOT=Path(__file__).resolve().parents[1]
DEFAULT=Path.home()/'.cache/cocos-creator-3.8.8/editor/CocosCreator.app'

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=['web','wechat','ios','open','typecheck'])
    parser.add_argument('--editor',type=Path,default=Path(os.environ.get('COCOS_CREATOR',str(DEFAULT))))
    args=parser.parse_args();editor=args.editor.resolve()
    if not editor.exists():raise SystemExit('Install Creator 3.8.8 and pass --editor /path/CocosCreator.app')
    resources=editor/'Contents/Resources/resources/3d/engine'
    if args.action=='ios':
        from ios_export import export
        return export(editor)
    if args.action=='typecheck':command=['node',str(resources/'node_modules/typescript/bin/tsc'),'-p',str(ROOT/'tsconfig.json'),'--noEmit']
    else:
        command=[sys.executable,str(ROOT/'tools/build_guard.py'),args.action] if args.action in ('web','wechat') else [str(editor/'Contents/MacOS/CocosCreator'),'--project',str(ROOT)]
    env=dict(os.environ,COCOS_CREATOR=str(editor))
    code=subprocess.call(command,cwd=ROOT,env=env)
    # Creator documents 36 as a successful CLI build, 32/34 as failures.
    # https://docs.cocos.com/creator/3.8/manual/zh/editor/publish/publish-in-command-line.html
    if args.action in ('web','wechat') and code==36:code=0
    raise SystemExit(code)

if __name__=='__main__':main()
