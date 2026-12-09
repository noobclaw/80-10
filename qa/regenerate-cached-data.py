#!/usr/bin/env python3
"""Rebuild from already retrieved official WDI responses after local China data edits.
Use fetch-worldbank.py for fresh network retrieval first. Never substitute demo data.
"""
import datetime,importlib.util,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
p=ROOT/'assets/scripts/Data.js'
previous=json.loads(p.read_text().split('module.exports = ',1)[1].rstrip().removesuffix(';'))
assert previous['dataInfo']['kind']=='worldbank'
previous_info=previous['dataInfo']
if 'retrieved' not in previous_info:
    previous_info=json.loads((ROOT/'data/provenance.json').read_text())['dataInfo']
spec=importlib.util.spec_from_file_location('data_generator',ROOT/'tools/generate_data.py')
gen=importlib.util.module_from_spec(spec);spec.loader.exec_module(gen)
def cached(url,cache,name):
    data=json.loads((cache/name).read_text())
    if len(data)<2 or not isinstance(data[1],list) or not data[1]:raise ValueError('No valid cached response: '+name)
    return data
gen.fetch=cached
countries,cities,info=gen.worldbank(ROOT/'data-cache')
assert countries==previous['countries'],'Cached country values changed unexpectedly'
china,china_cities,china_info=gen.china(countries)
info['retrieved']=previous_info['retrieved']
info['regeneratedFromSameResponses']=datetime.datetime.now(datetime.timezone.utc).isoformat()
for key in ('eras','retiredEras'):
    if key in previous_info:info[key]=previous_info[key]
values={'countries':countries,'china':china,'chinaInfo':china_info,'cities':dict(cities,**china_cities),'dataInfo':info}
if 'eras' in previous:values['eras']=previous['eras']
sys.path.insert(0,str(ROOT/'tools'))
from runtime_data import write_data
write_data(values)
print('Regenerated from the same official responses:',len(countries),'world areas,',len(china),'China areas')
