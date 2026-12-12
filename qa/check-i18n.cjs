'use strict';
// node qa/check-i18n.cjs — offline, in-memory only. No Cocos or browser required.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const scripts = path.resolve(__dirname, '../assets/scripts');
const read = file => fs.readFileSync(path.join(scripts, file), 'utf8');
const I = require('../assets/scripts/I18n.js');
const E = require('../assets/scripts/Engine.js');
const D = require('../assets/scripts/Data.js');
const regions = require('../assets/scripts/Regions.js');
const packs = ['Interface','Events','Memories'].map(name => require(path.join(scripts, name + '.js')));
const locales = ['zh-Hans','zh-Hant','en','ja','ko','de','fr'];
const values = new Map();
const storage = { getItem:k=>values.get(k), setItem:(k,v)=>values.set(k,v) };
const fails = new Set();
const check = (ok, label) => { if (!ok) fails.add(label); };
const slots = s => (s.match(/\{\d+\}/g)||[]).sort().join();
const han = /\p{Script=Han}/u;
const simplified = /[这们说过还没见岁业习经给让问门开关东车书买钱边语亲爱华简选择终录难历顾]/u;
function inspect(s, source) {
    const l = I.getLang();
    check(typeof s==='string' && s.trim() && !/undefined|NaN|\{\w+\}|�/.test(s), l+' invalid '+source);
    if (!l.startsWith('zh')) check(!(l==='ja'?simplified:han).test(s), l+' '+source+' → '+s);
}
function scan(value) {
    if (typeof value==='string' && value) inspect(I.localizeText(value),value);
    else if (value && typeof value==='object') Object.values(value).forEach(scan);
}
function detection() {
    const original = Object.getOwnPropertyDescriptor(globalThis,'navigator');
    const tap = Object.getOwnPropertyDescriptor(globalThis,'tap');
    const restore = (key, descriptor) => descriptor ? Object.defineProperty(globalThis,key,descriptor) : delete globalThis[key];
    try {
        delete globalThis.tap;
        for (const [language, lang] of Object.entries({'zh-CN':'zh-Hans','zh-SG':'zh-Hans','zh-HK':'zh-Hant',
            'zh-TW':'zh-Hant','zh-Hant-MO':'zh-Hant','zh-Hans-TW':'zh-Hans','en-GB':'en','ja-JP':'ja',
            'ko_KR':'ko','fr-CA':'fr','de-AT':'de','pt-BR':'en','es':'en'})) {
            Object.defineProperty(globalThis,'navigator',{configurable:true,value:{language}});
            assert.equal(I.init(storage),lang,language);
        }
        globalThis.tap = {};
        assert.equal(I.init(storage),'zh-Hans');
        for (const code of locales) {
            assert.ok(I.setLang(code));
            assert.equal(values.get('one-life.lang'),code);
            assert.equal(I.init(storage),code);
        }
        assert.equal(I.setLang('bad'),false);
        for (const [v,code] of [['hant','zh-Hant'],['hans','zh-Hans'],['bad','zh-Hans']]) {
            values.set('one-life.lang',v);
            assert.equal(I.detectLang(),code);
        }
    } finally { restore('navigator', original); restore('tap',tap); values.clear(); }
}
assert.deepEqual(I.languages().map(l=>l.code),locales);
assert.equal(E.dataTag(),'0.3.6.jm84t9');
assert.equal(D.countries.length,177);
assert.equal(D.china.length,34);
detection();
const all = [...D.countries,...D.china];
const keys = packs.flatMap(pack=>Object.keys(pack));
// Guard against a row disappearing in all five translations at once.
assert.deepEqual(packs.map(pack=>Object.keys(pack).length),[282,463,419]);
assert.equal(new Set(keys).size,keys.length);
assert.deepEqual(Object.keys(regions).sort(),all.map(c=>c.id).sort());
const support = keys.find(s=>s.includes('12356'));
assert.ok(support);
const memories = D.china.flatMap(c=>Object.values(c.flavor).flat().map(s=>s.replace(/^[UR]:/,'')));
const engine = read('Engine.js');
for (const name of ['DAILY','CN_DAILY']) {
    const block = engine.split('const '+name+' = {')[1].split('\n};')[0];
    memories.push(...Array.from(block.matchAll(/'([^']+)'/g),m=>m[1]));
}
for (const key of memories) check(!!packs[2][key], 'Missing memory '+key);
const fixed = ['80亿分之一','语言','这一次，出生在哪里？','正在 80 亿人中为你寻找起点…','你出生了','开始这一生',
    '人生记录','下个抉择','第一天上学','坐到前排去','写一句此刻的想法','如果你正难受','每一年的幸福',
    '生平摘要','一段人生，走到了最后','保存结局长图','一根柱子是一年 · 低 / 中 / 高','回到首页'];
// Source literals from long dialogs and offline export error paths.
for (const file of ['LifeApp.ts','Moments.js']) {
    for (const [,v] of read(file).matchAll(/'([^'\n]*[一-鿿][^'\n]*)'/g)) {
        if (v.length>18 && !v.includes('(') && !v.includes('」今天') && !v.startsWith('」')) fixed.push(v.replace(/\\n/g,'\n'));
    }
}
for (const pack of [...packs,regions]) for (const [key,row] of Object.entries(pack)) {
    check(row.length===5 && row.every(x=>typeof x==='string' && x.trim() && slots(x)===slots(key)), 'Incomplete '+key);
}
E.bindStorage({getItem:()=>null,setItem:()=>{}});
const snapshots = s => [s.age,E.birthArea(s).id,s.country,s.cause,s.decisions,s.trail,s.history,s.album,s.years,s.seed];
const runs = [];
const dialogs = [];
for (const [index,c] of all.entries()) {
    const s = E.newPerson({mode:c.cn?'china':'world',country:c.id,seed:(index+1)*1791013,
        auto:index%4===0,theme:index%7,era:[null,1970,1990,2050][index%4]});
    assert.equal(E.birthArea(s).id,c.id);
    s.mode='life';
    for (let k=0;k<400 && s.mode==='life';k++) {
        E.nextDecision(s);
        if (s.pending) {
            const d=s.pending;
            dialogs.push([d.title,d.body,...d.choices.flatMap(o=>[o.label,o.hint])]);
            E.choose(s,(s.age+index)%d.choices.length);
        }
    }
    assert.equal(s.mode,'result');
    runs.push([E.lifeCode(s),snapshots(s)]);
}
assert.equal(new Set(runs.map(([code])=>code)).size,all.length);
for (const lang of locales) {
    I.setLang(lang);
    assert.equal(I.getLang(),lang);
    if (lang==='en') {
        assert.equal(I.localizeText('菲律宾马尼拉 · 父母的家 · 与家人一起生活'),'Philippines · Manila · Living at home with family');
        assert.equal(I.localizeCity('萨尔瓦多'),'Salvador');
        assert.equal(I.localizeCountry('SLV'),'El Salvador');
        assert.equal(I.localizeText('巴西萨尔瓦多'),'Brazil · Salvador');
        assert.equal(I.t('{0}岁',{0:21}),'21 yr');
    }
    const crisis=I.localizeText(support);
    const mainland=lang==='zh-Hans';
    check(['12356','120','110'].every(n=>crisis.includes(n)===mainland) && crisis.includes('findahelpline.com')!==mainland,lang+' support');
    for (const key of keys) {
        const translated=I.t(key,[17,23,37,43]);
        inspect(translated,key);
        if (!lang.startsWith('zh')) check(!translated.includes('—') || key.includes('—'),lang+' placeholder '+key);
    }
    for (const c of all) {
        const label=I.localizeCountry(c);
        inspect(label,c.id);
        if (!lang.startsWith('zh')) assert.equal(label,regions[c.id][locales.indexOf(lang)-2]);
        assert.equal(I.localizeText(c.ko),label);
        if (c.full) scan(c.full);
    }
    for (const city of Object.values(D.cities).join(',').split(',').filter(Boolean)) inspect(I.localizeCity(city),city);
    scan([fixed,dialogs,E.focusLabels,E.focusHints,E.themes,'菲律宾马尼拉 · 父母的家 · 与家人一起生活','巴西萨尔瓦多',
        '母亲（39岁）　家里还有2人　 ›','母亲 52岁\n父亲 已去世\n兄弟姐妹 0人\n伴侣 有\n孩子 1人',
        '● 此刻有 3 人在这里过着各自的人生。\n1分钟前 · 有人在广东出生了',
        '如果生在法国：那里的预期寿命是 82 岁，这一生比那少了 4 年。','这段人生的颜色是青绿：身体一直不错。　那天的主题是「家书」。']);
    for (const [code,baseline] of runs) {
        const s=E.replay(code);
        assert.ok(s);
        const b=E.biography(s), m=E.memorial(s);
        scan([s.name,s.city,s.job,s.cause,s.history.map(h=>h.text),s.peers.map(p=>[p.name,p.country,p.note]),
            b.lines,b.compare,b.paragraphs,b.summary.headline,m.things,m.colour,m.album.map(a=>a.caption)]);
        const display=I.localizeEngineOutput(s.history);
        assert.notEqual(display,s.history);
        assert.deepEqual(snapshots(s),baseline,lang+' replay '+E.birthArea(s).id);
        assert.equal(E.lifeCode(s),code);
    }
}
console.log(JSON.stringify({dataTag:E.dataTag(),locales,keys:keys.length,memories:memories.length,
    countries:D.countries.length,regions:D.china.length,dialogs:dialogs.length,replays:runs.length*locales.length,
    fails:[...fails].slice(0,30),failureCount:fails.size},null,2));
process.exitCode=fails.size?1:0;
