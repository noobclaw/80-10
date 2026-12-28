import fs from 'node:fs'
import assert from 'node:assert/strict'
import {git,read,write,sha,cjk} from './crazygames_common.mjs'

// One fixed-width ASCII token per source character keeps substring tests,
// dictionary keys, compound locations and the engine's "fits" regexes aligned.
export const encode = s => s.replace(/[一-鿿]/g,c=>'Q_'+(c.charCodeAt(0)-0x4e00).toString(36).padStart(3,'0'))
const slots = s => (s.match(/\{\d+\}/g)||[]).sort()
export function compileCatalog() {
  const ref = git('rev-parse','origin/feat/ios-global-i18n')
  const source = name => git('show',ref+':assets/scripts/'+name+'.js')
  const table = name => JSON.parse(source(name).split('module.exports = ')[1]
    .replace(/^\s*(cities|names|surnames|given):/gm,'"$1":').replace(/,(\s*})/g,'$1').replace(/;$/,''))
  const dir = 'crazygames/generated/'
  fs.mkdirSync(dir,{recursive:true})
  const dataHash = sha('delivery/Data.js')
  assert.equal(dataHash,JSON.parse(read('data/provenance.json')).runtimeSHA256)
  const data = JSON.parse(read('delivery/Data.js').split('module.exports = ')[1].trim().slice(0,-1))
  const rawEngine = read('assets/scripts/Engine.js')
  assert.equal(rawEngine.trimEnd(),source('Engine'))
  const [ui,events,memories,regions,proper] = ['Interface','Events','Memories','Regions','ProperNames'].map(table)
  const counts = [ui,events,memories,regions].map(t=>Object.keys(t).length)
  assert.deepEqual(counts,[282,463,419,211])
  const english = dict => Object.fromEntries(Object.entries(dict).map(([k,row])=>{
    assert.ok(row[0].trim() && !cjk.test(row[0]),k)
    assert.deepEqual(slots(k), slots(row[0]),k)
    return [k,row[0]]
  }))
  const all = [...data.countries,...data.china]
  assert.deepEqual(all.map(c=>c.id).sort(),Object.keys(regions).sort())
  for(const city of Object.values(data.cities).join(',').split(',').filter(Boolean)) assert.ok(proper.cities[city],city)
  for(const c of data.china) for(const line of Object.values(c.flavor).flat()) assert.ok(memories[line.replace(/^[UR]:/, '')],line)
  for(const group of Object.values(proper)) for(const name of Object.values(group)) assert.ok(name && !cjk.test(name))
  // Import only the interface vocabulary consumed by the book and engine.
  const interfaceRows = Object.fromEntries(Object.entries(english(ui)).filter(([key],i)=>
    [[47,47],[53,57],[60,60],[76,78],[83,83],[91,96],[99,134],[144,146],[149,149],[158,159],[165,166],[176,177],[179,193],[199,203],[245,246],[252,252],[261,261],[264,273],[276,280]].some(([a,b])=>i+4>=a && i+4<=b)))
  const catalog = {...interfaceRows,...english(events),...english(memories)}
  write(dir+'english.json',encode(JSON.stringify({catalog,regions:english(regions),...proper})))
  write(dir+'data.json',encode(JSON.stringify({...data,dataInfo:{kind:data.dataInfo.kind},chinaInfo:{}})))
  const engine = rawEngine.replace('"./Data.js"','"./data.json"')
    .replace(/(const SURNAMES = '[^']+')\.split\(''\)/,'$1.match(/.{5}/g)')
  write(dir+'engine.cjs',encode(engine+'\nexports.traits=TEMPERS;exports.incomes=wealthWords;'))
  // Specialize the studio formatter to English. Source offsets counting Han
  // characters must advance by five, punctuation and Latin offsets by one.
  const src = source('I18n')
  const formatter = src.slice(src.indexOf('const byName'),src.indexOf('// Store terminology'))
    .replace(/    const source = [\s\S]*?\n}/,'    return regions[id];\n}')+
    '\nfunction t(key, vars = {}) {\n    const str = catalog[key] || key;\n'+
    src.slice(src.indexOf('    return str.replace'),src.indexOf('// Return a display copy only.'))
      .replace("lang === 'zh-Hans' || ",'').replace("lang === 'zh-Hant' || ",'')
      .replace('column() >= 0 && ','')
      .replaceAll('surnames[s[0]]','surnames[s.slice(0,5)]')
      .replaceAll('s.slice(1)','s.slice(5)').replace('tr(s.slice(2).replace','tr(s.slice(10).replace')
      .replace('s.slice(0,-4)','s.slice(0,-20)')
      .replaceAll('[一-鿿]','(?:Q_[0-9a-z]{3})').replace('(略?)','((?:略)?)')
      .replace(/^.*约¥.*$/m,'')
  write(dir+'translate.cjs',encode("const Data=require('./data.json');\nconst {catalog,regions,cities,names,surnames,given}=require('./english.json');\n"+formatter+
    '\nmodule.exports={tr:localizeText,region:localizeCountry,city:localizeCity,t,labels:'+JSON.stringify(['健康','幸福','知识','关系','你出生了','继续','人生记录','这一次，出生在哪里？','开始这一生','这一生走到了终点','音乐','每一段走完的人生，都会留在这里。'].map(k=>catalog[k]))+'}'))
  return {ref,dataHash,counts,englishRows:Object.keys(catalog).length,proper:Object.values(proper).map(g=>Object.keys(g).length)}
}
