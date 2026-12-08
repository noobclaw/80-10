#!/usr/bin/env python3
"""Serve only the local playable build, never the whole workspace."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import argparse

ROOT=Path(__file__).resolve().parents[1]/'build/web-mobile'

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--port',type=int,default=57982);args=parser.parse_args()
    if not (ROOT/'index.html').exists():raise SystemExit('Build the web preview with tools/editor.py web first.')
    print(f'http://127.0.0.1:{args.port}',flush=True)
    try:ThreadingHTTPServer(('127.0.0.1',args.port),partial(SimpleHTTPRequestHandler,directory=str(ROOT))).serve_forever()
    except OSError as error:raise SystemExit(f'Cannot listen on this port: {error}. Try --port 57983.')
