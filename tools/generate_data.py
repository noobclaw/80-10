#!/usr/bin/env python3
"""Create the runtime data module from offline demo settings or World Bank WDI."""
import argparse,json,math,urllib.request,datetime
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
FIELDS={'b_rate':'SP.DYN.CBRT.IN','population':'SP.POP.TOTL','le':'SP.DYN.LE00.IN','female':'SP.DYN.LE00.FE.IN','male':'SP.DYN.LE00.MA.IN','u5':'SH.DYN.MORT','ppp':'NY.GDP.PCAP.PP.CD','gi':'SI.POV.GINI','urb':'SP.URB.TOTL.IN.ZS','agr':'SL.AGR.EMPL.ZS','ter':'SE.TER.ENRR','tfr':'SP.DYN.TFRT.IN'}
OPTIONAL={'eys':'SE.SCH.LIFE','uem':'SL.UEM.TOTL.ZS','imm':'SH.IMM.IDPT','clab':'SL.TLF.0714.ZS','srb':'SP.POP.BRTH.MF'}
def fetch(url,cache,name):
    data=json.load(urllib.request.urlopen(url,timeout=45))
    cache.mkdir(exist_ok=True,parents=True);(cache/name).write_text(json.dumps(data))
    return data

def demo():
    # Intentionally synthetic settings, shared by every demo country; not real statistics.
    # Made-up areas in three tiers so the rules can be exercised; none stands for a real country.
    tiers=[dict(le=58,gap=3,u5=95,ppp=2500,gi=.42,urb=30,agr=60,eys=7,ter=6,tfr=5.2,uem=7,imm=62,clab=30,srb=1.03),
           dict(le=71,gap=5,u5=28,ppp=11000,gi=.40,urb=55,agr=25,eys=12,ter=32,tfr=2.4,uem=8,imm=88,clab=6,srb=1.05),
           dict(le=83,gap=5,u5=4,ppp=52000,gi=.31,urb=82,agr=3,eys=17,ter=78,tfr=1.5,uem=5,imm=96,clab=0,srb=1.05)]
    names='甲乙丙丁戊己庚辛壬癸子丑'
    countries=[dict(id='DEMO%02d'%i,ko='演示地区'+names[i],b=1000000,pop=10000,wh=6,**tiers[i%3]) for i in range(12)]
    return countries,{c['id']:c['ko']+'城' for c in countries},{'kind':'demo','attribution':'离线演示参数 · 虚构地区 · 不代表任何真实国家的统计'}

def worldbank(cache):
    meta_url='https://api.worldbank.org/v2/country?format=json&per_page=400'
    source_url='https://api.worldbank.org/v2/country/all/indicator/'+(';'.join(FIELDS.values()))+'?source=2&format=json&mrnev=1&per_page=20000'
    meta=fetch(meta_url,cache,'countries.json');data=fetch(source_url,cache,'indicators.json')
    if len(meta)<2 or len(data)<2 or not isinstance(data[1],list):raise ValueError('Unexpected World Bank response')
    if data[0].get('pages',1)>1:raise ValueError('Response is paginated; increase per_page before generating')
    by={};years={}
    for item in data[1]:
        code=item.get('countryiso3code');value=item.get('value')
        if not code or value is None:continue
        field=next((k for k,v in FIELDS.items() if v==item['indicator']['id']),None)
        if field:by.setdefault(code,{})[field]=float(value);years.setdefault(code,{})[field]=item['date']
    optional_missing=[]
    for field,series in OPTIONAL.items():
        try:
            extra=fetch('https://api.worldbank.org/v2/country/all/indicator/'+series+'?source=2&format=json&mrnev=1&per_page=20000',cache,series+'.json')
            for item in (extra[1] if len(extra)>1 and isinstance(extra[1],list) else []):
                code=item.get('countryiso3code');value=item.get('value')
                if code and value is not None:by.setdefault(code,{})[field]=float(value);years.setdefault(code,{})[field]=item['date']
        except Exception as error:
            optional_missing.append(field+': '+str(error)[:80])
    countries=[];cities={};assumptions={}
    for m in meta[1]:
        if m.get('region',{}).get('id')=='NA':continue
        code=m['id'];v=by.get(code,{})
        if not all(v.get(k,0)>0 for k in ['b_rate','population','le','u5','ppp']):continue
        # wh is not a queried series. eys, uem, imm, clab and srb are optional: when a country has no value the engine
        # falls back to a declared default (eys 12, uem 6, srb 1.05) or skips the related event (imm, clab).
        defaults={'gi':35,'urb':50,'agr':20,'ter':30,'tfr':2.5}
        assumptions[code]={k:value for k,value in defaults.items() if k not in v}
        for k,value in defaults.items():v.setdefault(k,value)
        gap=max(0,v.get('female',v['le'])-v.get('male',v['le']))
        countries.append(dict(id=code,ko=m['name'],b=round(v['b_rate']*v['population']/1000),pop=round(v['population']/1000),le=round(v['le'],2),gap=round(gap,2),u5=v['u5'],ppp=round(v['ppp']),gi=v['gi']/100,urb=v['urb'],agr=v['agr'],ter=v['ter'],tfr=v['tfr'],eys=round(v.get('eys',12),1),wh=6,**{k:round(v[k],3) for k in ('uem','imm','clab','srb') if k in v}))
        cities[code]=m.get('capitalCity') or m['name']
    countries.sort(key=lambda c:c['b'],reverse=True)
    if len(countries)<20:raise ValueError('Too few complete country records')
    countries=countries[:177];cities={c['id']:cities[c['id']] for c in countries}
    info={'kind':'worldbank','attribution':'World Bank WDI · 各指标采用最近非空年度','sources':[meta_url,source_url],'retrieved':datetime.datetime.now(datetime.timezone.utc).isoformat(),'indicatorYears':{c['id']:years[c['id']] for c in countries},'assumptions':{'missingIndicators':assumptions,'eysDefault':12,'wh':6,'optionalSeries':OPTIONAL,'optionalFailed':optional_missing},'license':'World Bank data terms / CC BY 4.0 where applicable; review each indicator metadata'}
    return countries,cities,info

def main():
    p=argparse.ArgumentParser(description=__doc__);mode=p.add_mutually_exclusive_group(required=True);mode.add_argument('--demo',action='store_true');mode.add_argument('--worldbank',action='store_true');args=p.parse_args()
    values=demo() if args.demo else worldbank(ROOT/'data-cache')
    countries,cities,info=values
    assert countries and all(math.isfinite(c['le']) and c['b']>0 and c['ppp']>0 for c in countries)
    text='"use strict";\nmodule.exports = '+json.dumps({'countries':countries,'cities':cities,'dataInfo':info},ensure_ascii=False,separators=(',',':'))+';\n'
    target=ROOT/'assets/scripts/Data.js';target.write_text(text)
    print('Generated',target,'with',len(countries),'countries; mode:',info['kind'])
if __name__=='__main__':main()
