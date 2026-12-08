#!/usr/bin/env python3
"""Create the runtime data module from offline demo settings or World Bank WDI."""
import argparse,json,math,urllib.request,datetime
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
FIELDS={'b_rate':'SP.DYN.CBRT.IN','population':'SP.POP.TOTL','le':'SP.DYN.LE00.IN','female':'SP.DYN.LE00.FE.IN','male':'SP.DYN.LE00.MA.IN','u5':'SH.DYN.MORT','ppp':'NY.GDP.PCAP.PP.CD','gi':'SI.POV.GINI','urb':'SP.URB.TOTL.IN.ZS','agr':'SL.AGR.EMPL.ZS','ter':'SE.TER.ENRR','tfr':'SP.DYN.TFRT.IN'}
# eys: expected years of school from the Human Capital Index series (SE.SCH.LIFE is no longer served for most countries;
# the refugee-by-origin series SM.POP.REFG.OR was removed from the API). Checked against the live API on 2026-12-08.
OPTIONAL={'eys':'HD.HCI.EYRS','uem':'SL.UEM.TOTL.ZS','imm':'SH.IMM.IDPT','clab':'SL.TLF.0714.ZS','srb':'SP.POP.BRTH.MF','dcom':'SH.DTH.COMM.ZS','dncd':'SH.DTH.NCOM.ZS','dinj':'SH.DTH.INJR.ZS','btl':'VC.BTL.DETH','netm':'SM.POP.NETM'}
FRESH_YEARS=5  # a battle-death figure older than this is not treated as a current conflict
PLACES=json.loads((ROOT/'tools/places-zh.json').read_text())
def fetch(url,cache,name):
    data=json.load(urllib.request.urlopen(url,timeout=45))
    cache.mkdir(exist_ok=True,parents=True);(cache/name).write_text(json.dumps(data))
    return data

def demo():
    # Intentionally synthetic settings, shared by every demo country; not real statistics.
    labels=[('CHN','中国','北京'),('IND','印度','新德里'),('USA','美国','华盛顿'),('BRA','巴西','巴西利亚'),('FRA','法国','巴黎'),('JPN','日本','东京'),('NGA','尼日利亚','阿布贾'),('ZAF','南非','比勒陀利亚'),('EGY','埃及','开罗'),('IDN','印度尼西亚','雅加达'),('MEX','墨西哥','墨西哥城'),('AUS','澳大利亚','堪培拉')]
    countries=[dict(id=code,ko=name,b=1000000,pop=10000,le=80,gap=4,u5=10,ppp=30000,gi=.35,urb=60,agr=15,eys=14,ter=40,tfr=2.5,wh=6) for code,name,_ in labels]
    return countries,{code:city for code,_,city in labels},{'kind':'demo','attribution':'离线演示参数 · 不代表真实国家统计'}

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
            extra=fetch('https://api.worldbank.org/v2/country/all/indicator/'+series+'?format=json&mrnev=1&per_page=20000',cache,series+'.json')
            if len(extra)<2 or not isinstance(extra[1],list) or not extra[1]:raise ValueError('no data: '+json.dumps(extra[0] if extra else None)[:120])
            for item in extra[1]:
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
        countries.append(dict(id=code,ko=m['name'],b=round(v['b_rate']*v['population']/1000),pop=round(v['population']/1000),le=round(v['le'],2),gap=round(gap,2),u5=v['u5'],ppp=round(v['ppp']),gi=v['gi']/100,urb=v['urb'],agr=v['agr'],ter=v['ter'],tfr=v['tfr'],eys=round(v.get('eys',12),1),wh=6,**{k:round(v[k],3) for k in ('uem','imm','clab','srb','dcom','dncd','dinj') if k in v}))
        entry=countries[-1];pop=v['population']
        # Conflict level 0..1 (game rule): recent battle deaths per 100,000 people. Old wars do not count.
        if 'btl' in v and int(years[code]['btl'])>=datetime.date.today().year-FRESH_YEARS:entry['conf']=round(min(1,v['btl']/pop*100000/40),3)
        # Net migration per 1,000 people per year; negative means more people leave than arrive.
        if 'netm' in v:entry['mig']=round(v['netm']/pop*1000,2)
        entry['en']=m['name'];entry['ko']=PLACES['names'].get(code,m['name'])
        # Chinese city names come from tools/places-zh.json; an area without an entry shows the generic "城里".
        cities[code]=PLACES['cities'].get(code,'')
    countries.sort(key=lambda c:c['b'],reverse=True)
    if len(countries)<20:raise ValueError('Too few complete country records')
    countries=countries[:177];cities={c['id']:cities[c['id']] for c in countries}
    info={'kind':'worldbank','attribution':'World Bank WDI · 各指标采用最近非空年度','sources':[meta_url,source_url],'retrieved':datetime.datetime.now(datetime.timezone.utc).isoformat(),'indicatorYears':{c['id']:years[c['id']] for c in countries},'assumptions':{'missingIndicators':assumptions,'eysDefault':12,'wh':6,'optionalSeries':OPTIONAL,'conflictFreshYears':FRESH_YEARS,'untranslatedNames':[c['id'] for c in countries if c['id'] not in PLACES['names']],'optionalFailed':optional_missing},'license':'World Bank data terms / CC BY 4.0 where applicable; review each indicator metadata'}
    return countries,cities,info

def china(countries):
    # One area per provincial-level region. A field the province file does not have yet falls back to the
    # national row of the country list (and is listed in chinaInfo.fallbacks), never to a made-up number.
    src=json.loads((ROOT/'data/china/provinces.json').read_text());nat=src['national']
    base=next((c for c in countries if c['id']=='CHN'),countries[0])
    known=[p for p in src['provinces'] if p.get('births2024_wan')]
    mainland_unknown=[p for p in src['provinces'] if not p.get('births2024_wan') and not p.get('kind')]
    rest=max(0,nat['births2024_wan']-sum(p['births2024_wan'] for p in known if not p.get('kind')))
    areas=[];fallbacks={};skipped=[]
    for p in src['provinces']:
        births=p.get('births2024_wan')
        if not births:
            if p.get('kind'):skipped.append(p['name']);continue
            births=rest/len(mainland_unknown);fallbacks.setdefault(p['name'],[]).append('births (equal share of the unassigned national total, placeholder)')
        a=dict(base);a.update(id='CN-'+p['name'],ko=p['name'],full=p['full'],cn=True,b=round(births*10000),pop=round((p.get('pop2024_wan') or births*150)*10))
        a['hukou']=not p.get('kind')
        le=p.get('le2024') or p.get('le2020')
        if p.get('leMale2024') and p.get('leFemale2024'):
            le=le or round((p['leMale2024']+p['leFemale2024'])/2,2);a['gap']=round(p['leFemale2024']-p['leMale2024'],2)
        if le:a['le']=le
        else:fallbacks.setdefault(p['name'],[]).append('le')
        if p.get('eduYears2020') and p.get('eduYears2020')>0:
            # The census figure is the mean for everyone aged 15+, old people included; a child born today is expected to
            # stay longer. Keep the national expected years and shift it by the province's distance from the national mean.
            a['eys']=round(base.get('eys',12)+(p['eduYears2020']-nat['eduYears2020']),1);a['eduYears']=p['eduYears2020']
        else:fallbacks.setdefault(p['name'],[]).append('eys')
        for key,field in (('urb','urbanRate2024'),('u5','u5')):
            if p.get(field) is not None:a[key]=p[field]
            else:fallbacks.setdefault(p['name'],[]).append(key)
        if p.get('incomeUrban2024') and p.get('incomeRural2024'):a['incU']=round(p['incomeUrban2024']/nat['income2024'],3);a['incR']=round(p['incomeRural2024']/nat['income2024'],3)
        else:
            if a['hukou']:a['incU']=round(nat['incomeUrban2024']/nat['income2024'],3);a['incR']=round(nat['incomeRural2024']/nat['income2024'],3)
            fallbacks.setdefault(p['name'],[]).append('income (national urban and rural ratio)')
        a['flavor']=p['flavor'];a['region']=p.get('region');a['land']=p.get('land');a.pop('conf',None)
        areas.append(a)
    cities={a['id']:','.join(next(p['cities'] for p in src['provinces'] if p['name']==a['ko'])) for a in areas}
    return areas,cities,{'note':src['note'],'sources':src['sources'],'fallbacks':fallbacks,'notDrawn':skipped}

def main():
    p=argparse.ArgumentParser(description=__doc__);mode=p.add_mutually_exclusive_group(required=True);mode.add_argument('--demo',action='store_true');mode.add_argument('--worldbank',action='store_true');args=p.parse_args()
    values=demo() if args.demo else worldbank(ROOT/'data-cache')
    countries,cities,info=values
    cn_areas,cn_cities,cn_info=china(countries);cities=dict(cities,**cn_cities)
    assert countries and all(math.isfinite(c['le']) and c['b']>0 and c['ppp']>0 for c in countries)
    text='"use strict";\nmodule.exports = '+json.dumps({'countries':countries,'china':cn_areas,'chinaInfo':cn_info,'cities':cities,'dataInfo':info},ensure_ascii=False,separators=(',',':'))+';\n'
    target=ROOT/'assets/scripts/Data.js';target.write_text(text)
    print('Generated',target,'with',len(countries),'countries; mode:',info['kind'])
if __name__=='__main__':main()
