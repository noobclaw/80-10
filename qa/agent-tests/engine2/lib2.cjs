// Round-2 engine re-verification helpers. Real Engine.js + Data.js, nothing mocked.
// State at the moment a line is logged is captured by shadowing history.unshift / ills.push on the instance.
const path = require('path'), fs = require('fs'), Module = require('module');
const root = path.resolve(__dirname, '../../..'), file = root + '/assets/scripts/Engine.js';
const E = require(file), D = require(root + '/assets/scripts/Data.js');
const mem = {};
E.bindStorage({ getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; }, removeItem: k => { delete mem[k]; } });
// read-only look at the engine's private tables: an in-memory second copy with an extra export (file on disk untouched)
function internals() { const m = new Module(file + '#instr'); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file)); m._compile(fs.readFileSync(file, 'utf8') + '\n;exports.__int={DAILY,CN_DAILY,JOBS,ILLS,THEMES,CHINA,NAME_SETS,NAME_IDS};', file); return m.exports.__int; }
const I = internals();
const dailySet = new Set(), dailyKey = {};
const addD = (l, k) => { l = l.replace(/^[UR]:/, ''); dailySet.add(l); dailyKey[l] = k; };
for (const k in I.DAILY) I.DAILY[k].forEach(l => addD(l, 'DAILY.' + k));
for (const k in I.CN_DAILY) I.CN_DAILY[k].forEach(l => addD(l, 'CN_DAILY.' + k));
for (const c of I.CHINA) { const f = c.flavor; if (!f) continue; if (Array.isArray(f)) f.forEach(l => addD(l, c.id + '.flavor')); else for (const k in f) f[k].forEach(l => addD(l, c.id + '.' + k)); }
const JOBNAMES = new Set(Object.values(I.JOBS).map(j => j.n));
function rng(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
function stepYear(s) { E.advance(s, s.yearSec * 1000 / s.speed * (1 - s.part) + 1e-6); }
class Agg {
  constructor() { this.n = {}; this.ex = {}; this.sum = {}; this.min = {}; }
  hit(k, ex) { this.n[k] = (this.n[k] || 0) + 1; if (ex !== undefined) { const a = this.ex[k] || (this.ex[k] = []); if (a.length < 3) a.push(ex); } }
  add(k, v) { this.sum[k] = (this.sum[k] || 0) + v; }
  low(k, v, ex) { if (!this.min[k] || v < this.min[k][0]) this.min[k] = [v, ex]; }
  merge(o) { for (const k in o.n) this.n[k] = (this.n[k] || 0) + o.n[k]; for (const k in o.ex) this.ex[k] = (this.ex[k] || []).concat(o.ex[k]).slice(0, 3); for (const k in o.sum) this.sum[k] = (this.sum[k] || 0) + o.sum[k]; for (const k in o.min) if (!this.min[k] || o.min[k][0] < this.min[k][0]) this.min[k] = o.min[k]; }
}
const BAD = /undefined|NaN|null|\[object|Infinity/;
const RE = {
  kid: /孩子|晚辈/, kidB: /儿子|女儿|娃|子女|儿女/, grand: /孙/, partner: /老伴|伴侣|爱人|两口子/, partnerB: /丈夫|妻子|老公|老婆|另一半/,
  school: /体育课|考试|卷子|老师|班里|同桌|放学|作业|课|晚自习|月考|成绩|奖状|运动会|学校/, schoolB: /同学|书包|课堂|上学|班主任|黑板|宿舍|暑假|寒假|开学|校/,
  work: /加班|同事|工作上|搭档|顶了一次班|单位|下班|工资|工作的城市/, workB: /上班|老板|领导|客户|出差|办公室|工地|车间|工友|工作|厂里|升职|年终/,
  parents: /爸妈|父母|给家里打|家里人/
};
const REGIONS = { 'CN-香港': 1, 'CN-澳门': 1, 'CN-台湾': 1 };
const MAINLAND = /春运|国庆长假|晚自习|月考|高考|中考|户口/, MAINLAND2 = /春节联欢晚会|双十一|医保|社保|公积金|居委会|村委会|生产队|乡镇/;
const band = a => a <= 5 ? '01-05' : a <= 29 ? '06-29' : a <= 39 ? '30-39' : '40+';

// o: {seed, mode, country?, gentle?, theme?, v:'auto'|'step'|'next'}  — v=step/next are manual lives with pseudo-random choices
function runLife(o, A, cfg = {}) {
  const tag = JSON.stringify(o), rnd = rng(o.seed * 31 + 7), region = REGIONS[o.country] ? o.country : null;
  const opt = { seed: o.seed, auto: o.v === 'auto', mode: o.mode, gentle: !!o.gentle }; if (o.country) opt.country = o.country; if (o.theme != null) opt.theme = o.theme;
  const L = { lastHeld: null, jl: null, bk: null, warAges: new Set(), admits: [], themeState: null };
  let s;
  const T = (k, extra) => A.hit(k, extra ? tag + ' ' + extra : tag);
  const track = () => {
    if (s.jobKind) L.lastHeld = s.job;
    if (s.war) L.warAges.add(s.age);
    const idle = s.age >= 16 && s.age < 65 && !s.inSchool && !s.retired && !s.jobKind && !s.refugee && !s.war && s.job !== '备考';
    if (idle) { if (L.jl == null) L.jl = s.age; L.jlMax = Math.max(L.jlMax || 0, s.age - L.jl); } else L.jl = null;
    if (s.job === '备考') { if (L.bk == null) L.bk = s.age; L.bkMax = Math.max(L.bkMax || 0, s.age - L.bk); } else L.bk = null;
  };
  const onLog = h => {
    const t = h.text, a = s.age; track();
    if (BAD.test(t)) T('INV bad text in history', `age ${a}: ${t}`);
    if (/^你被录取了/.test(t)) { L.admits.push(a); if (s.refugee != null) T('E-13 admitted while refugee', 'age ' + a); if (s.war) T('E-13 admitted while s.war set', 'age ' + a); }
    if (/^战火/.test(t)) L.warAges.add(a);
    if (/爸妈去外地打工|爸妈带你去/.test(t) && (s.motherGone || s.fatherGone)) T('E-16 parents-migrate line after a parent died', `age ${a}: ${t.slice(0, 20)}`);
    if (region) {
      const ab = s.abroad != null ? ' (after emigrating)' : '';
      if (/全国|世界银行/.test(t)) T('R11 全国/世界银行 line' + ab, `age ${a}: ${t}`);
      if (MAINLAND.test(t)) T('R11 mainland-only word' + ab, `age ${a}: ${t}`);
      if (MAINLAND2.test(t)) T('R11b other mainland-flavoured word (not in claim)' + ab, `age ${a}: ${t}`);
    }
    if (dailySet.has(t)) {
      A.hit('daily lines total');
      const ex = `age ${a} job=${s.job}: ${t}`, liveKid = s.kids.some(k => k.alive);
      if (s.war || s.refugee != null) T('D10 daily line during war/refugee', ex);
      if (RE.grand.test(t) && !s.grandchildren) T('D10 grandchild line, no grandchild', ex);
      if (RE.kid.test(t) && !liveKid && a >= 20) T('D10 child line, no living child (age>=20)', ex);
      if (RE.kidB.test(t) && !liveKid) T('D10x child-ish word, no living child: ' + t, ex);
      if (RE.partner.test(t) && !s.partner) T('D10 partner line, no partner', ex);
      if (RE.partnerB.test(t) && !s.partner) T('D10x partner-ish word, no partner: ' + t, ex);
      if (RE.school.test(t) && !s.inSchool) T('D10 school line, not in school', ex);
      else if (RE.schoolB.test(t) && !s.inSchool) T('D10x school-ish word, not in school: ' + t, ex);
      const nojob = !s.jobKind || s.jobKind === 'farm';
      if (RE.work.test(t) && nojob) T(a >= 20 ? 'D10 work line, no job/farm/retired (age>=20)' : 'D10 work line, no job (age<20)', ex);
      else if (RE.workB.test(t) && nojob) T('D10x work-ish word, no job/farm/retired: ' + t, ex);
      if (RE.parents.test(t) && s.motherGone && s.fatherGone) T('D10 parents line, both parents dead', ex);
    }
  };
  const yearEnd = () => {
    track();
    for (const k of ['health', 'happiness', 'knowledge', 'relations']) if (!(s[k] >= 0 && s[k] <= 100)) T('INV stat out of 0..100', `${k}=${s[k]} age ${s.age}`);
    if (!Number.isFinite(s.assets) || !Number.isFinite(s.income)) T('INV assets/income not finite', 'age ' + s.age);
    if (s.income < 0) T('NEW negative income', 'age ' + s.age);
    if (s.retired && s.jobKind) T('NEW retired but jobKind set', 'age ' + s.age);
    if (s.inSchool && s.jobKind) T('NEW in school and employed', 'age ' + s.age);
    if (s.auto && s.pending) T('INV auto life left a decision pending', 'age ' + s.age);
    if (region && region !== 'CN-台湾' && s.abroad == null && (!s.urban || s.jobKind === 'farm' || s.job === '务农' || s.city === '乡村')) T('R11 rural/farming in HK/MO', `age ${s.age} urban=${s.urban} job=${s.job}`);
    const th = o.theme != null ? I.THEMES[o.theme] : null;
    if (th && s.age === th.age) L.themeState = { blocked: !!s.war || s.refugee != null };
  };
  try {
    s = E.newPerson(opt);
    if (cfg.birth) cfg.birth(s);
    const hu = s.history.unshift, ip = s.ills.push;
    Object.defineProperty(s.history, 'unshift', { value: function (h) { onLog(h); return hu.call(this, h); }, enumerable: false });
    Object.defineProperty(s.ills, 'push', { value: function (ill) {
      if (ill.id === 'workinj' && !s.jobKind) T('I8 work injury without a job', 'age ' + s.age);
      if (/抑郁/.test(ill.name) && s.age < 18) T('I8 depression before 18', 'age ' + s.age);
      if (ill.id === 'malaria') { A.hit('malaria cases in ' + s.country); if (/^(NOR|JPN|USA)$/.test(s.country)) T('I8 malaria in NOR/JPN/USA', 'age ' + s.age); }
      return ip.call(this, ill); }, enumerable: false });
    for (const h of s.history) if (BAD.test(h.text)) T('INV bad text in history', h.text);
    s.mode = 'life'; yearEnd();
    let stuck = 0;
    for (let i = 0; i < 3000 && s.mode === 'life'; i++) {
      const a0 = s.age, h0 = s.history.length;
      if (o.v === 'next') E.nextDecision(s); else stepYear(s);
      let g = 0; while (s.pending && g++ < 60) E.choose(s, Math.floor(rnd() * s.pending.choices.length));
      if (s.pending) { T('INV decision cannot be resolved'); break; }
      if (s.mode !== 'life') break;
      yearEnd();
      if (o.v !== 'auto') { const fs2 = E.focuses(s); if (fs2 && fs2.length && rnd() < .3) s.focus = fs2[Math.floor(rnd() * fs2.length)]; if (o.v === 'step' && rnd() < .02) s.auto = !s.auto; }
      if (s.age === a0 && s.history.length === h0) { if (++stuck > 5) { T('INV life stuck', 'age ' + s.age); break; } } else stuck = 0;
    }
    if (s.mode !== 'result') { T('INV life did not end', 'age ' + s.age); return s; }
    endChecks(s, o, A, L, T, cfg);
  } catch (e) { T('INV exception: ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | ').slice(0, 200)); }
  for (const k in mem) delete mem[k];
  return s;
}
function endChecks(s, o, A, L, T, cfg) {
  const m = E.summary(s), bio = E.biography(s), mm = typeof E.memorial === 'function' ? E.memorial(s) : null;
  const hist = s.history.slice().reverse(), texts = hist.map(h => h.text);
  const blob = JSON.stringify([m, bio, mm]);
  A.hit('lives'); A.add('age', s.age); if (m.le) { A.add('le', m.le); A.hit('lives with le'); }
  A.add('age_' + s.sex, s.age); A.hit('lives_' + s.sex);
  if (BAD.test(blob.replace(/:null/g, ':0').replace(/\[null/g, '[0').replace(/,null/g, ',0'))) T('INV bad text in summary/biography/memorial', (BAD.exec(blob.replace(/:null/g, ':0')) || [''])[0]);
  for (let i = 1; i < hist.length; i++) if (hist[i].age < hist[i - 1].age) { T('INV history ages not monotonic'); break; }
  if (!s.name || s.name !== m.name) T('INV name mismatch');
  // 1. E-11
  const jobs = m.jobs || [];
  if (texts.some(t => t.includes('你考上了公务员'))) { A.hit('E-11 civil servants'); if (!jobs.includes('公务员')) T('E-11 civil servant missing from summary.jobs', JSON.stringify(jobs)); }
  if (L.lastHeld) { A.hit('E-11 lives with a last job'); if (!jobs.includes(L.lastHeld)) T('E-11 last job held missing from summary.jobs', L.lastHeld + ' vs ' + JSON.stringify(jobs)); if (m.lastJob !== L.lastHeld) T('NEW summary.lastJob differs from the job actually held last', `lastJob=${m.lastJob} held=${L.lastHeld} jobs=${JSON.stringify(jobs)}`); }
  if (new Set(jobs).size !== jobs.length) T('NEW duplicate in summary.jobs', JSON.stringify(jobs));
  for (const j of jobs) if (!JOBNAMES.has(j)) T('NEW odd entry in summary.jobs: ' + j, JSON.stringify(jobs));
  A.hit('jobs count ' + Math.min(jobs.length, 6));
  if (s.age >= 40 && !jobs.length && !m.refugee) T('NEW died at 40+ never having had a job (not refugee)', `age ${s.age} edu=${m.edu}`);
  if (s.age >= 40) A.hit('lives reaching 40');
  if ((L.jlMax || 0) >= 8) T('NEW jobless 8+ consecutive years (working age, peace)', 'run ' + L.jlMax);
  A.hit('max jobless run ' + Math.min(L.jlMax || 0, 10));
  if ((L.bkMax || 0) >= 3) T('NEW stuck in 备考 3+ years', 'run ' + L.bkMax);
  // 2. E-12
  const byAge = {};
  for (const h of hist) { const b = byAge[h.age] || (byAge[h.age] = [0, 0]); if (/一时没找到工作/.test(h.text)) b[0]++; if (/找到了工作|开始务农/.test(h.text)) b[1]++; }
  for (const a in byAge) if (byAge[a][0] && byAge[a][1]) { T('E-12 "没找到工作" and "找到了工作/开始务农" at one age', 'age ' + a); break; }
  // 3. E-13 (same-year view)
  for (const a of L.admits) { A.hit('E-13 admissions'); if (L.warAges.has(a)) T('E-13 admitted in a year at war (same age)', 'age ' + a); }
  // 4. E-14
  let wars = 0, last = null, on = false;
  for (const h of hist) {
    if (/^战火/.test(h.text)) { wars++; on = true; if (last) { const gap = h.age - last[0]; A.low('min gap after ' + last[1], gap, JSON.stringify(o)); if (gap < 12) T('E-14 new war <12y after ' + last[1], `gap ${gap}, ended ${last[0]}, next ${h.age}`); } }
    else if (/仗终于打完了/.test(h.text)) { last = [h.age, 'peace']; on = false; }
    else if (/住进了难民营/.test(h.text)) { last = [h.age, 'flee']; on = false; }
    else if (on && /^你(搬到了|被安置到了)/.test(h.text)) { last = [h.age, 'emigrating mid-war']; on = false; }
  }
  A.hit('wars per life: ' + Math.min(wars, 5)); if (wars) { A.hit('lives with war'); if (s.cn) T('E-14 war in china-mode life'); if (o.gentle) T('E-14 war with gentle:true'); }
  if (m.war !== (wars > 0)) T('INV summary.war disagrees with history');
  if (s.abroad != null) A.hit('lives that emigrated');
  if (m.refugee) A.hit('lives with refugee');
  // 5. E-15
  A.hit(`death ${band(s.age)}: ${s.cause}`);
  if (s.age < 40 && /心脏病/.test(s.cause)) T('E-15 heart attack as cause under 40', 'age ' + s.age);
  if (!s.cause) T('INV no cause of death');
  // 7. E-18/19
  if (s.age <= 1) { A.hit('deaths at age<=1'); if (!/还没满一岁/.test(s.history[0].text)) T('E-18 death line lacks 还没满一岁', s.history[0].text); if (!/还没满一岁/.test(bio.lines.join(''))) T('E-18 biography lacks 还没满一岁', bio.lines.join('')); if (mm && /1岁|一岁时/.test(JSON.stringify(mm)) && !/还没满一岁/.test(JSON.stringify(mm))) T('E-18b memorial says 1岁 for an infant', JSON.stringify(mm).slice(0, 160)); }
  else if (/还没满一岁/.test(s.history[0].text)) T('E-18 还没满一岁 for age>1');
  if (!/离开了这个世界/.test(s.history[0].text)) T('INV last line is not the death line', s.history[0].text);
  if (s.age < 7) { A.hit('deaths before 7'); if (/没有上过学/.test(JSON.stringify(bio))) T('E-19 biography says 没有上过学 before 7'); if (/没上过学|没有上过学/.test(JSON.stringify([m.headline, m.card, mm]))) T('E-19b headline/card/memorial says 没上过学 before 7', JSON.stringify([m.headline, mm]).slice(0, 200)); }
  // 8
  const cancers = s.ills.filter(i => /癌/.test(i.name)); if (cancers.length > 1) T('I8 more than one cancer', cancers.map(i => i.name).join('+'));
  if (new Set(s.ills.map(i => i.id)).size !== s.ills.length) T('NEW same illness twice');
  // misc milestones
  for (const re of [/你有了第一个孙辈/, /你的母亲去世了/, /你的父亲去世了/, /父母留下的东西/, /你开始领城乡居民养老金/, /你办了退休/, /最后一笔房贷/]) if (texts.filter(t => re.test(t)).length > 1) T('NEW milestone twice: ' + re.source);
  const gl = texts.filter(t => /^你有了第.+个孙辈/.test(t)).length; if (gl !== s.grandchildren) T('NEW grandchild lines != grandchildren', `${gl} vs ${s.grandchildren}`);
  if (s.grandchildren > s.kids.length) T('NEW more grandchildren than children');
  const th = o.theme != null ? I.THEMES[o.theme] : null;
  if (th && s.age > th.age) { A.hit('theme lives past theme age'); const has = hist.some(h => h.age === th.age && (h.text === th.line || /写给已经不在的人/.test(h.text))); if (!has) { if (L.themeState && L.themeState.blocked) A.hit('theme skipped (war/refugee)'); else if (!L.themeState) A.hit('theme state unknown (next variant)'); else T('NEW theme line missing', th.name); } else if (hist.filter(h => h.text === th.line).length > 1) T('NEW theme line twice'); }
  // 12 replay
  if (cfg.replay) {
    A.hit('replay tried ' + (o.v === 'auto' ? 'auto' : 'manual'));
    let r, code; try { code = E.lifeCode(s); r = E.replay(code); } catch (e) { T('R12 replay threw', String(e)); return; }
    if (!r) T('R12 replay returned null (' + (o.v === 'auto' ? 'auto' : 'manual') + ')');
    else { const same = r.age === s.age && r.cause === s.cause && r.name === s.name && r.history.length === s.history.length && r.history.every((h, i) => h.text === s.history[i].text && h.age === s.history[i].age); if (!same) T('R12 replay differs (' + (o.v === 'auto' ? 'auto' : 'manual') + ')', `age ${r.age}/${s.age} cause ${r.cause}/${s.cause}`); else if (E.lifeCode(r) !== code) T('R12 replayed life gives a different code'); }
    if (cfg.codes && cfg.codes.length < 40) cfg.codes.push(code);
  }
}
module.exports = { E, D, I, mem, rng, stepYear, Agg, runLife, dailySet, dailyKey, RE, root };
