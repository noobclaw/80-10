#!/usr/bin/env python3
"""Verify source archival, runtime allowlist and rejection of stale provenance."""
from pathlib import Path
import hashlib,json,sys,tempfile,copy
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
from runtime_data import write_data
runtime=(ROOT/'assets/scripts/Data.js').read_bytes()
values=json.loads(runtime.decode().split('module.exports = ',1)[1].strip().removesuffix(';'))
archive=json.loads((ROOT/'data/provenance.json').read_text())
assert set(values)=={'countries','china','cities','eras','dataInfo','chinaInfo'}
assert set(values['dataInfo'])=={'kind','attribution'}
assert set(values['chinaInfo'])=={'note'}
assert archive['runtimeSHA256']==hashlib.sha256(runtime).hexdigest()
assert (ROOT/'delivery/Data.js').read_bytes()==runtime
assert '1970' in values['eras'] and '1960' not in values['eras']
assert archive['dataInfo']['eras']['1970']['provenance']
full=copy.deepcopy(values);full.update(dataInfo=archive['dataInfo'],chinaInfo=archive['chinaInfo'])
with tempfile.TemporaryDirectory() as temporary:
    root=Path(temporary);(root/'assets/scripts').mkdir(parents=True)
    target=write_data(full,root);assert target.read_bytes()==runtime
    before=(root/'data/provenance.json').read_bytes()
    write_data(values,root,preserve_existing=True);assert (root/'data/provenance.json').read_bytes()==before
    changed=copy.deepcopy(values);changed['countries'][0]['le']+=1
    try:write_data(changed,root,preserve_existing=True)
    except ValueError:pass
    else:raise AssertionError('Changed runtime accepted without matching evidence')
print(json.dumps({'runtimeBytes':len(runtime),'sameDelivery':True,'allowlistPassed':True,'provenancePreserved':True,'staleProvenanceRejected':True,'fails':[]},indent=1))
