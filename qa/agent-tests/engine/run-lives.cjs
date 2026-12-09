// T1 (feature coverage), T2 (yearly invariants), part of T3 (decision shape), T6 (statistics).
// usage: node run-lives.cjs <tag> <mode world|china> <style auto|manual> <start> <count> [extraOptsJSON]
// Steps every life ONE YEAR AT A TIME through E.advance so invariants are checked each year.
const fs = require('fs'), path = require('path');
const { E, D, rng, BAD_TEXT, stepYear, Tally, optTag } = require('./lib.cjs');
const [tag, mode, style, startS, countS, extraS] = process.argv.slice(2);
const start = +startS, count = +countS, extra = extraS ? JSON.parse(extraS) : {};
const P = new Tally(), F = new Tally();           // P = problems (invariant breaks), F = feature counters
const stats = { lives: 0, years: 0, decisions: 0, byArea: {}, causes: {}, ageHist: {}, sumAge: 0, sumExp: 0, sumLe: 0, u5: 0, age1: 0, c100: 0, maxAge: 0, minAge: 999, decisionIds: {}, minChoices: 99, maxQueue: 0, queuedBehind: 0, illByArea: {}, maxHistory: 0, negAssetsAtDeath: 0, minAssets: 0, maxAssets: 0, maxIncome: 0, minPartnerAge: 99, minMeetAge: 99, minKidAt: 99, maxKidAt: 0, minJobAge: 99, birth: {}, sex: {}, quint: {}, kidsSum: 0, schoolSum: 0 };
const FEATS = FEAT_LIST();
const STAT = ['health', 'happiness', 'knowledge', 'relations'];
const JOBLINES = /加了很久的班|帮同事顶了一次班|工作换了个新搭档|工作上的一件小事|加班到很晚/;
const SCHOOLLINES = /学校开运动会|晚自习下课|月考成绩|体育课上测八百米|班里换座位|得了一张奖状|一次考试没考好/;
const MAINLAND_ONLY = /春运|春节联欢晚会|国庆长假|双十一|晚自习|月考|高考|中考|户口|彩礼|城乡居民养老金/;
for (let i = start; i < start + count; i++) {
  const seed = 700001 + i * 7919, opts = Object.assign({ seed, mode, auto: style === 'auto' }, extra), who = optTag(opts);
  const r = rng(seed ^ 0x9e3779b9);
  let s;
  try { s = E.newPerson(opts); } catch (e) { P.hit('THROW newPerson', who + ' ' + e.message); continue; }
  s.mode = 'life'; stats.lives++;
  const b0 = s.country; stats.birth[b0] = (stats.birth[b0] || 0) + 1; stats.sex[s.sex] = (stats.sex[s.sex] || 0) + 1; stats.quint[s.quintile] = (stats.quint[s.quintile] || 0) + 1;
  if (extra.country && s.country !== extra.country) P.hit('fixed country not honoured', who + ' got ' + s.country);
  if (extra.quintile && s.quintile !== extra.quintile) P.hit('fixed quintile not honoured', who);
  if (mode === 'china' && !extra.country && !String(s.country).startsWith('CN-')) P.hit('china mode born outside CN list', who);
  if (mode === 'world' && !extra.country && String(s.country).startsWith('CN-')) P.hit('world mode born in CN province list', who);
  const expLife = E.expectedLife(E.birthArea(s), s.sex); stats.sumExp += expLife; stats.sumLe += E.birthArea(s).le;
  let prev = { partner: false, kid: false, job: false, school: false }; let seen = 0, guard = 0, wasPartner = false, prevJobKind = null, everRefugee = false, everWar = false;
  const scan = () => {   // look at history lines added since last scan, against the state right now
    const fresh = s.history.slice(0, s.history.length - seen); seen = s.history.length;
    const sameAge = {};
    for (const h of fresh) {
      const t = h.text;
      if (typeof t !== 'string' || !t.length) { P.hit('history text not a string', who); continue; }
      if (BAD_TEXT.test(t)) P.hit('bad token in history', who + ' age ' + h.age + ': ' + t);
      if (h.age > s.age) P.hit('history entry from the future', who);
      if (/和伴侣为一件小事|和老伴坐着/.test(t) && !s.partner && !prev.partner) P.hit('TEXT partner line without a partner', who + ' age ' + h.age + ': ' + t);
      if (/孩子问了一个|孩子们回来看你|孩子们都回来了/.test(t) && !s.kids.some(k => k.alive) && !prev.kid) P.hit('TEXT children line without living children', who + ' age ' + h.age + ': ' + t);
      if (/和孙辈说几句话/.test(t) && !s.grandchildren) P.hit('TEXT grandchildren line without grandchildren', who + ' age ' + h.age + ': ' + t);
      if (JOBLINES.test(t) && !s.jobKind && !prev.job) P.hit('TEXT work line while not employed (' + (s.refugee ? 'refugee' : s.retired ? 'retired' : s.inSchool ? 'student' : 'jobless') + ')', who + ' age ' + h.age + ': ' + t);
      if (SCHOOLLINES.test(t) && !s.inSchool && !prev.school && s.job !== '备考') P.hit('TEXT school line while not in school', who + ' age ' + h.age + ' job=' + s.job + ': ' + t);
      if (s.refugee && /新电视|双十一|搬了一次家|国庆长假|换了一条回家的路/.test(t)) P.hit('TEXT settled-life line inside refugee camp', who + ' age ' + h.age + ': ' + t);
      if (/发现父母也有/.test(t) && s.flags.lostm && s.flags.lostf) P.hit('TEXT parents line after both parents died', who + ' age ' + h.age);
      if (/^爸妈/.test(t) && (s.flags.lostm || s.flags.lostf)) P.hit('TEXT "爸妈" left-behind/follow line after a parent died', who + ' age ' + h.age + ': ' + t);
      if (s.cn && !s.abroad && E.birthArea(s).region && MAINLAND_ONLY.test(t)) P.hit('TEXT mainland-only wording in ' + E.birthArea(s).region, who + ' age ' + h.age + ': ' + t);
      if (!s.cn && MAINLAND_ONLY.test(t)) P.hit('TEXT china wording in world game', who + ' ' + t);
      if (/全国/.test(t) && s.cn && E.birthArea(s).region) F.hit('fact says 全国 for hk/mo/tw', who + ' ' + t);
      if (opts.gentle && /战火|难民|打仗|当兵|战乱|逃/.test(t)) P.hit('gentle life has war/refugee text', who + ' ' + t);
      (sameAge[h.age] = sameAge[h.age] || []).push(t);
      // features by text
      for (const [k, re] of FEATS) if (re.test(t)) { F.hit(k); lifeFeat.add(k); }
    }
    for (const a in sameAge) { const ts = sameAge[a].join('|'); if (/一时没找到工作/.test(ts) && /你找到了工作|回到地里/.test(ts)) P.hit('TEXT "did not find work" and "found work" in the same year', who + ' age ' + a); if (sameAge[a].filter(x => /成为[^难]|开始务农|进了外省/.test(x) && !/：/.test(x.slice(0, 12))).length > 1) P.hit('TEXT two job starts in the same year', who + ' age ' + a + ': ' + ts.slice(0, 160)); }
  };
  const lifeFeat = new Set();
  const check = (prevAge) => {
    stats.years++;
    if (s.age !== prevAge + 1) P.hit('age did not increase by exactly 1', who + ' ' + prevAge + '->' + s.age);
    for (const k of STAT) if (!(s[k] >= 0 && s[k] <= 100)) P.hit('stat out of range: ' + k, who + ' age ' + s.age + ' ' + s[k]);
    for (const k of ['assets', 'income', 'part', 'seed']) if (!Number.isFinite(s[k])) P.hit('non-finite ' + k, who + ' age ' + s.age);
    if (s.income < 0) P.hit('negative income', who);
    if (!s.years || s.years.length !== s.age) P.hit('years.length != age', who + ' age ' + s.age + ' len ' + (s.years && s.years.length));
    if (s.children !== s.kids.filter(k => k.alive).length) P.hit('children counter wrong', who);
    for (const k of s.kids) { if (k.born < 12 || s.age - k.born > s.age - 12) P.hit('child older than parent minus 12', who); stats.minKidAt = Math.min(stats.minKidAt, k.born); stats.maxKidAt = Math.max(stats.maxKidAt, k.born); }
    if (s.jobKind && s.age < 15) P.hit('job under 15', who + ' age ' + s.age + ' ' + s.job);
    if (s.jobKind) stats.minJobAge = Math.min(stats.minJobAge, s.age);
    if (s.income > 0 && s.age < 15) P.hit('income under 15', who + ' age ' + s.age);
    if (s.partner && s.age < 18) P.hit('partner under 18', who + ' age ' + s.age);
    if (s.partner && !wasPartner) { stats.minMeetAge = Math.min(stats.minMeetAge, s.age); const pa = s.partnerAge; stats.minPartnerAge = Math.min(stats.minPartnerAge, pa); if (pa < 16) P.hit('PARTNER younger than 16 at pairing', who + ' my age ' + s.age + ' partnerAge ' + pa); else if (pa < 18) F.hit('partner aged 16-17 at pairing'); }
    wasPartner = !!s.partner;
    if (s.inSchool && s.jobKind) P.hit('in school with a job', who + ' age ' + s.age);
    if (s.inSchool && s.refugee) P.hit('in school while in refugee camp', who + ' age ' + s.age + ' job=' + s.job);
    if (s.retired && s.jobKind) P.hit('retired with a job', who);
    if (s.retired && s.age < 55) P.hit('retired before 55', who + ' age ' + s.age);
    if (s.inSchool && s.age > 32) P.hit('still in school after 32', who + ' age ' + s.age + ' job=' + s.job);
    if (s.schoolYears > Math.max(0, s.age - 5)) P.hit('more school years than possible', who);
    if (s.grandchildren > 0 && s.age < 42) P.hit('grandchild before 42', who);
    if (s.war && opts.gentle) P.hit('gentle life at war', who);
    if (s.refugee && opts.gentle) P.hit('gentle life refugee', who);
    if (s.war) everWar = true; if (s.refugee) everRefugee = true;
    if (s.cn && !s.abroad && !String(s.country).startsWith('CN-')) P.hit('cn life in non-CN area without abroad flag', who);
    if (s.hukou && !E.birthArea(s).hukou) P.hit('hukou in a region without hukou', who);
    if (s.ills.length > 5) P.hit('more than 5 illnesses', who);
    if (new Set(s.ills.map(x => x.id)).size !== s.ills.length) P.hit('same illness twice', who);
    if (s.assets < stats.minAssets) stats.minAssets = s.assets; if (s.assets > stats.maxAssets) stats.maxAssets = s.assets; if (s.income > stats.maxIncome) stats.maxIncome = s.income;
    try { const m = E.sceneModel(s); if (!m.place || !m.home || !m.people.length || m.people.some(p => !(p.age >= 0))) P.hit('sceneModel broken', who + ' age ' + s.age + ' ' + JSON.stringify(m.people)); for (const p of m.people) { if (p.role === 'child' && p.age > s.age - 12) P.hit('scene child too old', who); if ((p.role === 'mother' || p.role === 'father') && p.age < s.age + 12) P.hit('scene parent too young', who); } } catch (e) { P.hit('THROW sceneModel', who + ' ' + e.message); }
    try { if (E.phase(s) === undefined) P.hit('phase undefined', who); } catch (e) { P.hit('THROW phase', who); }
    scan();
    prev = { partner: !!s.partner, kid: s.kids.some(k => k.alive), job: !!s.jobKind, school: !!s.inSchool };
  };
  try {
    while (s.mode === 'life' && guard++ < 2000) {
      if (s.pending) {
        const d = s.pending, n = d.choices.length; stats.decisions++;
        const idk = d.id.replace(/\d+$/, ''); stats.decisionIds[idk] = (stats.decisionIds[idk] || 0) + 1;
        stats.minChoices = Math.min(stats.minChoices, n); if (n < 2) P.hit('decision with <2 choices', who + ' ' + d.id);
        if (BAD_TEXT.test(d.title + d.body + d.choices.map(o => o.label + o.hint).join(''))) P.hit('bad token in decision', who + ' ' + d.id);
        if (d.choices.some(o => !o.label)) P.hit('choice without label', who + ' ' + d.id);
        if (new Set(d.choices.map(o => o.label)).size !== n) P.hit('duplicate choice labels', who + ' ' + d.id);
        if (s.queue.length) { stats.queuedBehind++; stats.maxQueue = Math.max(stats.maxQueue, s.queue.length); }
        const before = s.decisions.length; E.choose(s, Math.floor(r() * n));
        if (s.decisions.length < before + 1) P.hit('choice not recorded', who + ' ' + d.id);
        if (s.mode === 'life') scan();
        continue;
      }
      if (s.auto && s.queue.length) P.hit('auto life left a queue', who);
      const a = s.age, adv = stepYear(s);
      if (adv !== 1) P.hit('advance did not move one year', who + ' adv ' + adv);
      check(a);
    }
  } catch (e) { P.hit('THROW during life', who + ' age ' + s.age + ' ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' / ')); continue; }
  if (s.mode !== 'result') { P.hit('life did not end', who + ' age ' + s.age); continue; }
  // ---- end of life checks ----
  const snap = JSON.stringify(s);
  E.advance(s, 1e9); E.nextDecision(s); E.choose(s, 0); stepYear(s);
  if (JSON.stringify(s) !== snap) P.hit('dead person changed after more calls', who);
  if (s.alive !== false || !s.cause) P.hit('result without cause/alive flag', who);
  if (s.pending || s.queue.length) P.hit('result with pending/queue', who);
  const al = (s.album || []).map(x => x.age); if (al.some((v, j) => j && v <= al[j - 1]) || al[0] !== 0 || al.some(v => v > s.age)) P.hit('album ages not increasing/unique', who + ' ' + al);
  if (s.history.some((h, j) => j && h.age > s.history[j - 1].age)) P.hit('history not in age order', who);
  if (!/离开了这个世界/.test(s.history[0].text)) P.hit('last history line is not the death line', who + ' ' + s.history[0].text);
  if (s.history.filter(h => /离开了这个世界/.test(h.text)).length !== 1) P.hit('death line count != 1', who);
  for (const re of [/你的母亲去世了/, /你的父亲去世了/, /你升入了中学/, /你从大学毕业了/, /当上了祖辈/, /第一个孩子出生/]) if (s.history.filter(h => re.test(h.text)).length > 1) P.hit('milestone twice: ' + re.source, who);
  let sm, bio, me;
  try { sm = E.summary(s); bio = E.biography(s); me = E.memorial(s); const all = JSON.stringify([sm.headline, sm.edu, sm.jobs, bio.title, bio.lines, bio.compare, bio.paragraphs, me.things, me.moments, me.last, me.colour, me.album.map(x => x.caption)]); if (/undefined|NaN|\[object|Infinity/.test(all) || /"null"|null岁|因null/.test(all)) P.hit('bad token in summary/biography/memorial', who + ' ' + (all.match(/.{20}(undefined|NaN|null|\[object).{20}/) || [''])[0]); } catch (e) { P.hit('THROW summary/biography/memorial', who + ' ' + e.message); }
  if (sm) {
    if (s.jobKind === 'civil' || s.history.some(h => /考上了公务员/.test(h.text))) { F.hit('civil servant'); if (!sm.jobs.includes('公务员')) P.hit('SUMMARY civil servant missing from jobs list', who + ' jobs=' + sm.jobs + ' headline=' + sm.headline); }
    if (s.jobKind && !sm.jobs.includes(s.job) && s.jobKind !== 'civil') P.hit('SUMMARY final job missing from jobs list', who + ' job=' + s.job + ' jobs=' + sm.jobs);
    if (/大半辈子/.test(sm.headline) && s.age < 30) P.hit('HEADLINE "most of a lifetime" for someone under 30', who + ' age ' + s.age + ' ' + sm.headline);
    if (bio.lines.some(l => /没有上过学/.test(l)) && s.age < 7) F.hit('bio says "never went to school" for a child under 7');
  }
  const code = E.lifeCode(s); stats.maxCode = Math.max(stats.maxCode || 0, code.length);
  // statistics
  const b = s.born || s.country, A = stats.byArea[b] = stats.byArea[b] || { n: 0, age: 0, exp: 0, u5: 0, c100: 0, war: 0, refugee: 0, moved: 0 };
  A.n++; A.age += s.age; A.exp += expLife; if (s.age <= 5) A.u5++; if (s.age >= 100) A.c100++; if (everWar) A.war++; if (everRefugee) A.refugee++; if (s.abroad != null) A.moved++;
  stats.sumAge += s.age; if (s.age <= 5) stats.u5++; if (s.age <= 1) stats.age1++; if (s.age >= 100) stats.c100++; stats.maxAge = Math.max(stats.maxAge, s.age); stats.minAge = Math.min(stats.minAge, s.age);
  stats.causes[s.cause] = (stats.causes[s.cause] || 0) + 1; stats.ageHist[Math.floor(s.age / 10) * 10] = (stats.ageHist[Math.floor(s.age / 10) * 10] || 0) + 1;
  stats.maxHistory = Math.max(stats.maxHistory, s.history.length); if (s.assets < 0) stats.negAssetsAtDeath++; stats.kidsSum += s.kids.length; stats.schoolSum += s.schoolYears;
  for (const ill of s.ills) { const I = stats.illByArea[ill.id] = stats.illByArea[ill.id] || {}; I[b] = (I[b] || 0) + 1; }
  const ci = s.ills.find(x => x.name === s.cause); if (ci && ['malaria', 'pneu', 'gut'].includes(ci.id) && s.age - ci.since >= 10) P.hit('CAUSE death from an acute infection caught 10+ years earlier', who + ' ' + ci.name + ' at ' + ci.since + ', died ' + s.age);
  if (ci && ci.id === 'malaria') F.hit('death from malaria'); 
  // per-life feature flags
  const f = s.flags, dset = new Set(s.decisions.map(x => x.replace(/\d+$/, '')));
  const mark = (k, c) => { if (c) F.hit('LIFE ' + k); };
  mark('went to school', s.schoolYears > 0); mark('never schooled (age>8)', !s.schoolYears && s.age > 8); mark('secondary', s.schoolYears >= 6); mark('university', s.education >= 3); mark('master', f.master); mark('vocational', f.vocational); mark('retook exam', f.retook);
  mark('had a job', sm && sm.jobs.length > 0); mark('retired', s.retired); mark('partner', f.hadPartner); mark('remarried', f.remarried); mark('children', s.kids.length > 0); mark('lost a child', s.kids.some(k => !k.alive)); mark('grandchildren', s.grandchildren > 0);
  mark('illness', s.ills.length > 0); mark('illness treated', s.ills.some(x => x.treated)); mark('illness untreated decision', dset.has('ill-') || s.decisions.some(x => x.startsWith('ill-')));
  mark('war', everWar); mark('refugee', everRefugee); mark('served', f.served); mark('war death', s.cause === '战乱'); mark('emigrated', s.abroad != null); mark('citizen', f.citizen); mark('resettled', s.decisions.some(x => x.startsWith('resettle')));
  mark('hukou rural', s.hukou === '农村'); mark('hukou urban', s.hukou === '城镇'); mark('left-behind', f.cnKid === 'left'); mark('followed parents', f.cnKid === 'follow'); mark('zhongkao sat', f.zk); mark('zhongkao failed decision', s.decisions.includes('zhongkao')); mark('gaokao/after', s.decisions.includes('after')); mark('factory migrant', f.migrant); mark('goout offered', s.decisions.includes('goout'));
  mark('aftergrad', s.decisions.includes('aftergrad')); mark('civil exam passed', s.history.some(h => /考上了公务员/.test(h.text))); mark('civil exam failed', s.history.some(h => /笔试没有过线/.test(h.text))); mark('house decision', s.decisions.includes('house')); mark('house bought', f.house); mark('mortgage paid off', s.history.some(h => /最后一笔房贷/.test(h.text)));
  mark('parent hospitalised', f.carem || f.caref); mark('rural pension', s.history.some(h => /城乡居民养老金/.test(h.text))); mark('wedding', s.decisions.includes('wedding')); mark('moved to city', s.decisions.includes('city')); mark('child labour', f.work); mark('sibling loss', f.sibLoss);
  mark('region hk', E.birthArea(s).region === 'hk'); mark('region mo', E.birthArea(s).region === 'mo'); mark('region tw', E.birthArea(s).region === 'tw');
  mark('region exam text', s.history.some(h => /^(文凭试|升大学|学测)：/.test(h.text))); mark('region retire text', s.history.some(h => /强积金|现金分享|劳保/.test(h.text))); mark('region house text', s.decisions.includes('house') && !!E.birthArea(s).region);
  // cross-feature consistency
  if (f.vocational && s.decisions.includes('after')) P.hit('vocational student sat gaokao', who);
  if (E.birthArea(s).region && (f.zk || f.cnKid || dset.has('wedding') || dset.has('goout') || s.hukou)) P.hit('hukou-system event in hk/mo/tw', who);
  if (!s.cn && (f.zk || f.cnKid || f.house || f.carem || f.caref || f.migrant)) P.hit('china-only feature in world game', who);
  if (mode === 'china' && everWar) P.hit('war in china mode', who);
  if (f.house && !s.history.some(h => /贷款买房/.test(h.text))) P.hit('house without decision line', who);
  if (s.grandchildren > s.kids.length) P.hit('more grandchildren than children (one per child rule)', who);
  if (f.remarried && !f.hadPartner) P.hit('remarried without first partner', who);
  if (s.education >= 3 && s.schoolYears < 12) P.hit('university with <12 school years', who + ' sy=' + s.schoolYears);
  if (f.master && s.education < 3) P.hit('master without university', who);
}
function FEAT_LIST() { return [['TXT vaccine missed', /没能按时打上疫苗/], ['TXT childhood sickness', /发了几天高烧|腹泻让你瘦|咳了一整个雨季/], ['TXT school closed by war', /学校关了门/], ['TXT job lost to war', /打仗以后/], ['TXT war over', /仗终于打完了/], ['TXT home from camp', /回到了原来住的地方/], ['TXT separated', /你和伴侣分开了/], ['TXT widowed', /你的伴侣去世了/], ['TXT inheritance', /父母留下的东西/], ['TXT unemployed', /你失业了/], ['TXT job switch ok', /你换了工作/], ['TXT job switch bad', /新工作不如预想/], ['TXT dropped out poor', /家里供不起了/], ['TXT uni admitted', /你被录取了/], ['TXT uni rejected twice', /这一次还是没有被录取/], ['TXT master admitted', /考上了研究生/], ['TXT master failed', /考研没有考上/], ['TXT zhongkao pass', /考上了普通高中/], ['TXT voc graduated', /从职业学校毕业/], ['TXT not sent to school', /家里没有送你去学校/], ['TXT province flavour(any)', /胡同|长城|银杏/]]; }
const out = { tag, mode, style, start, count, extra, stats, problems: P, features: F };
fs.writeFileSync(path.join(__dirname, 'out', tag + '.json'), JSON.stringify(out));
console.log(tag, 'lives', stats.lives, 'years', stats.years, 'decisions', stats.decisions, 'mean', (stats.sumAge / stats.lives).toFixed(2), 'problems', JSON.stringify(P.n));
