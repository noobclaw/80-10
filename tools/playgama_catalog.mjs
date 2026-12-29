import fs from 'node:fs'
import assert from 'node:assert/strict'
import {git,read,write,sha,cjk} from './playgama_common.mjs'

import {execFileSync} from 'node:child_process'

// The engine matches fragments inside composed messages and indexes names
// by source character. Use fixed-width romanized dictionary keys throughout
// and distinguish homophones. No runtime decoding or hidden string tables.
function romanizer(input) {
  const letters=[...new Set(input.match(/[一-鿿]/g))].sort()
  const words=execFileSync('swift',['-e',`
    import Foundation
    let text = readLine()!
    print(text.applyingTransform(.mandarinToLatin, reverse:false)!
        .applyingTransform(.stripDiacritics, reverse:false)!)
  `],{input:letters.join(' '),encoding:'utf8'}).trim().split(/ +/)
  assert.equal(words.length,letters.length)
  const seen=new Map(), keys=new Map()
  letters.forEach((letter,i)=>{
    const word=words[i].toLowerCase()
    assert.match(word,/^[a-z]{1,6}$/)
    const rank=(seen.get(word)||0)+1
    seen.set(word,rank)
    assert(rank<100)
    keys.set(letter,'_'+word.padEnd(6,'_')+String(rank).padStart(2,'0'))
  })
  const punctuation={'（':'«','）':'»','。':'!','，':',','、':'~','：':':','；':';','「':'‹','」':'›','　':' ','？':'?','／':'/'}
  return s=>s.replace(/[一-鿿]/g,c=>keys.get(c)??assert.fail('Missing syllable'))
    .replace(/[（），。、：；「」　？／]/g,c=>punctuation[c])
}
const slots = s => (s.match(/\{\d+\}/g)||[]).sort()
export function compileCatalog(dir) {
  const ref = 'fcae85be247efe7d376d613360368eab6bf77d16'
  const source = name => git('show',ref+':assets/scripts/'+name+'.js')
  const table = name => JSON.parse(source(name).split('module.exports = ')[1]
    .replace(/^\s*(cities|names|surnames|given):/gm,'"$1":').replace(/,(\s*})/g,'$1').replace(/;$/,''))
  dir += '/'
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
    return [k,row[0].replace('A long-awaited purchase after saving','You finally bought what you had saved up for.')]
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
  const src = source('I18n')
  const encode = romanizer([rawEngine,src,JSON.stringify({data,catalog,proper})].join(''))
  write(dir+'english.json',encode(JSON.stringify({catalog,regions:english(regions),...proper})))
  write(dir+'data.json',encode(JSON.stringify({...data,dataInfo:{kind:data.dataInfo.kind},chinaInfo:{}})))
  const engine = rawEngine.replace('"./Data.js"','"./data.json"')
    .replace(/const b64 = [\s\S]*?exports.replay = replay;/,'')
    .replace(/(const SURNAMES = '[^']+')\.split\(''\)/,'$1.match(/.{9}/g)')
  write(dir+'engine.cjs',encode(engine+'\nexports.traits=TEMPERS;exports.incomes=wealthWords;'))
  // Specialize the studio formatter to English. Source offsets counting Han
  // characters must advance by nine, punctuation and Latin offsets by one.
  const formatter = src.slice(src.indexOf('const byName'),src.indexOf('// Store terminology'))
    .replace(/    const source = [\s\S]*?\n}/,'    return regions[id];\n}')+
    '\nfunction t(key, vars = {}) {\n    const str = catalog[key] || key;\n'+
    src.slice(src.indexOf('    return str.replace'),src.indexOf('// Return a display copy only.'))
      .replace("lang === 'zh-Hans' || ",'').replace("lang === 'zh-Hant' || ",'')
      .replace('column() >= 0 && ','')
      .replaceAll('surnames[s[0]]','surnames[s.slice(0,9)]')
      .replaceAll('s.slice(1)','s.slice(9)').replace('tr(s.slice(2).replace','tr(s.slice(18).replace')
      .replace('s.slice(0,-4)','s.slice(0,-36)')
      .replaceAll('[一-鿿]','(?:_[a-z_]{6}[0-9]{2})').replace('(略?)','((?:略)?)')
      .replace(/^.*约¥.*$/m,'')
  write(dir+'translate.cjs',encode("const Data=require('./data.json');\nconst {catalog,regions,cities,names,surnames,given}=require('./english.json');\n"+formatter+
    '\nmodule.exports={tr:localizeText,region:localizeCountry,city:localizeCity,t,labels:'+JSON.stringify(['健康','幸福','知识','关系','你出生了','继续','人生记录','这一次，出生在哪里？','开始这一生','这一生走到了终点','音乐','每一段走完的人生，都会留在这里。'].map(k=>catalog[k]))+'}'))
  return {ref,dataHash,counts,englishRows:Object.keys(catalog).length,proper:Object.values(proper).map(g=>Object.keys(g).length)}
}
