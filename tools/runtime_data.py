"""Keep statistical provenance in the repository, outside the runtime module."""
import hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def runtime_values(values):
    runtime={k:values[k] for k in ('countries','china','cities')}
    if 'eras' in values:runtime['eras']=values['eras']
    runtime['dataInfo']={k:values.get('dataInfo',{})[k] for k in ('kind','attribution') if k in values.get('dataInfo',{})}
    runtime['chinaInfo']={'note':values.get('chinaInfo',{}).get('note','')}
    return runtime

def write_data(values, root=ROOT, *, preserve_existing=False):
    runtime=runtime_values(values)
    text='"use strict";\nmodule.exports = '+json.dumps(runtime,ensure_ascii=False,separators=(',',':'))+';\n'
    numeric={k:runtime[k] for k in ('countries','china','eras') if k in runtime}
    core_hash=hashlib.sha256(json.dumps(numeric,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
    provenance={'schema':1,'dataInfo':values.get('dataInfo',{}),'chinaInfo':values.get('chinaInfo',{}),'runtimeSHA256':hashlib.sha256(text.encode()).hexdigest(),'coreSHA256':core_hash}
    archive=root/'data/provenance.json'
    # Re-running on an already stripped module must never erase archived evidence.
    if preserve_existing and set(values.get('dataInfo',{})) <= {'kind','attribution'}:
        if not archive.exists():raise ValueError('Stripped runtime has no archived evidence')
        previous=json.loads(archive.read_text())
        if previous.get('coreSHA256') != core_hash or previous['dataInfo'].get('kind') != runtime['dataInfo'].get('kind'):
            raise ValueError('Stripped runtime differs from archived evidence; supply full provenance before writing')
        provenance.update(dataInfo=previous['dataInfo'],chinaInfo=previous['chinaInfo'])
    archive.parent.mkdir(parents=True,exist_ok=True)
    archive.write_text(json.dumps(provenance,ensure_ascii=False,indent=1)+'\n')
    target=root/'assets/scripts/Data.js';target.write_text(text)
    return target

if __name__=='__main__':
    source=ROOT/'assets/scripts/Data.js'
    values=json.loads(source.read_text().split('module.exports = ',1)[1].strip().removesuffix(';'))
    before=source.stat().st_size;write_data(values,preserve_existing=True)
    print(f'Runtime Data.js: {before} -> {source.stat().st_size} bytes; provenance: data/provenance.json')
