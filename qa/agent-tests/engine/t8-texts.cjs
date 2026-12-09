// T8: summary / biography / memorial on lives ending at chosen ages. Prints samples for reading, asserts shape.
const fs = require('fs'), path = require('path');
const { E, Tally } = require('./lib.cjs');
const P = new Tally(), found = {}, want = { 'age 1 (youngest the engine can produce)': a => a === 1, 'age 3': a => a === 3, 'age 15': a => a === 15, 'age 40': a => a === 40, 'age 100+': a => a >= 100 }, minAge = { v: 99 };
const live = o => { const s = E.newPerson(o); s.mode = 'life'; for (let g = 0; g < 500 && s.mode === 'life'; g++) E.nextDecision(s); return s; };
let tested = 0; const ageCount = {};
for (let i = 0; i < 9000; i++) {
  const c = ['TCD', 'NGA', 'JPN', null, null, 'CN-西藏'][i % 6], mode = i % 6 >= 4 ? 'china' : 'world', o = { seed: 333667 + i * 9973, mode, auto: true }; if (c) o.country = c;
  const s = live(o); minAge.v = Math.min(minAge.v, s.age);
  for (const k in want) if (want[k](s.age)) {
    ageCount[k] = (ageCount[k] || 0) + 1; tested++;
    let sm, b, m; try { sm = E.summary(s); b = E.biography(s); m = E.memorial(s); } catch (e) { P.hit('THROW ' + k, JSON.stringify(o) + ' ' + e.message); continue; }
    const who = JSON.stringify(o) + ' died ' + s.age;
    if (b.lines.length < 3 || b.lines.length > 6) P.hit('biography line count ' + b.lines.length, who);
    if (!m.things.length || m.things.length > 8) P.hit('memorial things count', who);
    if (m.last.length < 1 || !/离开了这个世界/.test(m.last[m.last.length - 1].text)) P.hit('memorial.last does not end with the death line', who);
    if (m.years.length !== Math.min(120, s.age)) P.hit('memorial.years length', who);
    if (!m.album.length || m.album[0].caption !== '出生') P.hit('album first caption', who);
    if (b.title !== `${s.name}（${s.year}—${s.year + s.age}）`) P.hit('biography title', who + ' ' + b.title);
    if (!b.compare) P.hit('no compare line', who);
    if (s.age < 6 && (sm.jobs.length || sm.partnered || sm.kids || m.things.some(t => /结婚照|全家福|工牌|老花镜|毕业证书/.test(t.name)))) P.hit('adult artefact on a small child', who);
    if (s.age < 6 && b.lines.some(l => /没有上过学/.test(l))) P.hit('BIO tells of a child under 6 "没有上过学"', who + ' :: ' + b.lines.join(''));
    if (s.age < 6 && m.album.some(a => /学龄前/.test(a.caption) === false && a.age > 0)) P.hit('album caption odd for small child', who);
    if (s.age >= 100 && !/一个世纪/.test(sm.headline)) P.hit('centenarian headline', who);
    if (s.age >= 100 && !m.things.some(t => t.name === '老花镜') && m.things.length < 8) P.hit('centenarian without reading glasses', who);
    if (m.colour.name === '浅白' && s.age >= 13) P.hit('colour for child on adult', who);
    if (/undefined|NaN|\[object/.test(JSON.stringify([sm, b, m]))) P.hit('bad token', who);
    if (!found[k] || (k === 'age 40' && !found[k].rich && sm.jobs.length)) found[k] = { opts: o, age: s.age, cause: s.cause, headline: sm.headline, edu: sm.edu, jobs: sm.jobs, title: b.title, lines: b.lines, compare: b.compare, paragraphs: b.paragraphs.map(p => p.title + '：' + p.text.slice(0, 120)), things: m.things.map(t => t.name + '（' + t.note + '）'), colour: m.colour, moments: m.moments.length, last: m.last.map(l => l.age + ' ' + l.text.slice(0, 50)), album: m.album.map(a => a.caption), years: m.years.length, rich: sm.jobs.length > 0 };
  }
}
// calling the three on a newborn before the first year, and on a life in progress
{ const s = E.newPerson({ seed: 9 }); try { const b = E.biography(s), m = E.memorial(s), sm = E.summary(s); found['newborn, age 0, still alive (not a death)'] = { lines: b.lines, title: b.title, things: m.things, colour: m.colour, headline: sm.headline, last: m.last }; if (!/现在0岁/.test(b.lines.join(''))) P.hit('newborn biography', b.lines.join('')); } catch (e) { P.hit('THROW on newborn', e.message); } }
fs.writeFileSync(path.join(__dirname, 'out', 't8.json'), JSON.stringify({ tested, ageCount, minAgeAtDeath: minAge.v, found, problems: P }));
console.log('tested', tested, JSON.stringify(ageCount), 'youngest death age seen', minAge.v); console.log(JSON.stringify(found, null, 1)); console.log(JSON.stringify(P.n, null, 1)); for (const k in P.ex) console.log('  ', k, '=>', P.ex[k][0]);
