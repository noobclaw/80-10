#!/usr/bin/env python3
"""QA transport workaround: run the unchanged generator through TLS-verified curl.
Python urllib fails its TLS handshake on this host. Payloads and rules are untouched.
"""
import io, runpy, subprocess, sys, urllib.request
from pathlib import Path

def curl_open(url, timeout=45):
    if not isinstance(url, str) or not url.startswith('https://api.worldbank.org/v2/'):
        raise ValueError('Only the official World Bank v2 HTTPS endpoint is allowed')
    response = subprocess.run(['curl', '--fail', '--silent', '--show-error', '--location',
        '--proto', '=https', '--proto-redir', '=https', '--connect-timeout', '15',
        '--max-time', str(timeout), '--retry', '2', url], check=True, stdout=subprocess.PIPE)
    return io.BytesIO(response.stdout)

if __name__ == '__main__':
    urllib.request.urlopen = curl_open
    sys.argv = ['generate_data.py', '--worldbank', *sys.argv[1:]]
    runpy.run_path(str(Path(__file__).resolve().parents[1] / 'tools/generate_data.py'), run_name='__main__')
