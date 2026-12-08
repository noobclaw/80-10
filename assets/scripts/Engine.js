"use strict";
// 人生模拟规则层：不依赖 Cocos，可在 Node 中直接测试（tools/check-engine.cjs）。
// 所有随机都来自存档里的种子，读档重来得到同一结果。
// 模型说明见 README「规则模型」；这里的公式是游戏规则，不是现实预测。

exports.loadArchive = exports.load = exports.save = exports.endLife = exports.nextDecision = exports.advance = exports.choose = exports.focuses = exports.focusHints = exports.focusLabels = exports.phase = exports.log = exports.newPerson = exports.area = exports.random = exports.liveKey = exports.archiveKey = exports.clamp = exports.bindStorage = exports.expectedLife = exports.quintileShare = exports.sourceLabel = void 0;
let storage;
function bindStorage(adapter) { storage = adapter; }
exports.bindStorage = bindStorage;
const Data = require("./Data.js");
const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));
exports.clamp = clamp;
exports.archiveKey = 'one-life.rebuild.archive.v2';
exports.liveKey = 'one-life.rebuild.current.v2';
const VERSION = 2;

// ---------- 随机 ----------
function random(s) { let x = s.seed | 0; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; s.seed = x >>> 0; return s.seed / 4294967296; }
exports.random = random;
const pick = (s, a) => a[Math.floor(random(s) * a.length)];
const chance = (s, p) => random(s) < p;
function gauss(s) { const u = Math.max(1e-9, random(s)), v = random(s); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function poisson(s, mean) { const L = Math.exp(-Math.max(0, mean)); let k = 0, p = 1; do { k++; p *= random(s); } while (p > L && k < 20); return k - 1; }
function weighted(s, weights) { const total = weights.reduce((n, w) => n + w, 0); let r = random(s) * total; for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; } return weights.length - 1; }

// ---------- 数据 ----------
const area = s => Data.countries.find(c => c.id === s.country) || Data.countries[0];
exports.area = area;
const byId = id => Data.countries.find(c => c.id === id) || Data.countries[0];
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const sourceLabel = () => (Data.dataInfo && Data.dataInfo.kind === 'worldbank' ? '世界银行 WDI' : '演示参数，非真实统计');
exports.sourceLabel = sourceLabel;
const fact = text => `（${text}；${sourceLabel()}）`;

// ---------- 统计工具 ----------
function normCdf(x) { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2); const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
function probit(p) { let lo = -8, hi = 8; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (normCdf(mid) < p) lo = mid; else hi = mid; } return (lo + hi) / 2; }
// 用基尼系数按对数正态分布推出五个收入组各自相当于人均水平的倍数。
const shareCache = new Map();
function quintileShare(gini) {
    const g = clamp(num(gini, .35), .2, .65), key = g.toFixed(3);
    if (!shareCache.has(key)) {
        const sigma = Math.SQRT2 * probit((1 + g) / 2), lorenz = p => (p <= 0 ? 0 : p >= 1 ? 1 : normCdf(probit(p) - sigma));
        shareCache.set(key, [1, 2, 3, 4, 5].map(q => (lorenz(q / 5) - lorenz((q - 1) / 5)) * 5));
    }
    return shareCache.get(key);
}
exports.quintileShare = quintileShare;

// ---------- 死亡率 ----------
// 5岁前：按该地区5岁以下死亡率分配到各年（第一年占七成）。
// 5岁后：意外底数 + 随年龄指数上升的老化项；老化项的水平按该地区、该性别的出生时预期寿命校准。
const AGING = .088, ACCIDENT = .0004;
function hazardCurve(u5, level) { const q = clamp(u5, .5, 400) / 1000, h = []; for (let a = 0; a <= 115; a++) h.push(a === 0 ? q * .7 : a < 5 ? q * .3 / 4 : Math.min(.95, ACCIDENT + level * Math.exp(AGING * (a - 30)))); return h; }
function lifeFromCurve(h) { let alive = 1, years = 0; for (let a = 0; a < h.length; a++) { years += alive * (1 - h[a] / 2); alive *= 1 - h[a]; } return years; }
const curveCache = new Map();
function curveFor(c, sex) {
    const key = c.id + sex;
    if (!curveCache.has(key)) {
        const target = clamp(num(c.le, 72) + (sex === '女' ? 1 : -1) * num(c.gap, 4) / 2, 35, 95);
        let lo = 1e-7, hi = .05;
        for (let i = 0; i < 50; i++) { const mid = Math.sqrt(lo * hi); if (lifeFromCurve(hazardCurve(c.u5, mid)) > target) lo = mid; else hi = mid; }
        curveCache.set(key, hazardCurve(c.u5, Math.sqrt(lo * hi)));
    }
    return curveCache.get(key);
}
const expectedLife = (c, sex) => lifeFromCurve(curveFor(c, sex));
exports.expectedLife = expectedLife;
const WEALTH_RISK = [1.22, 1.1, 1, .93, .87];
function yearlyRisk(s) { const h = curveFor(area(s), s.sex)[clamp(s.age - 1, 0, 115)]; return Math.min(.97, h * (s.age <= 5 ? 1 : clamp((112 - s.health) / 52, .55, 2.2)) * WEALTH_RISK[s.quintile - 1]); }
function drawDeathAge(s, c, sex, from = 0) { const h = curveFor(c, sex); for (let a = from; a < h.length; a++) if (chance(s, h[a])) return a; return 115; }

// ---------- 文案 ----------
const fullNames = { CHN: ['陈沐言', '林知远', '许安宁', '周予安', '沈星禾', '陆景行'], IND: ['Aarav Sharma', 'Anaya Patel', 'Ishaan Kumar', 'Diya Singh'], FRA: ['Léna Mercier', 'Louis Martin', 'Camille Bernard', 'Gabriel Laurent'], USA: ['Emma Williams', 'Noah Miller', 'Olivia Bennett', 'Ethan Wilson'], JPN: ['佐藤陽葵', '鈴木悠真', '高橋結衣', '田中陽翔'], NGA: ['Ada Okafor', 'Chidi Eze', 'Amara Bello'], KOR: ['김서연', '이민준', '박지우'], BRA: ['Lucas Silva', 'Ana Costa', 'Gabriel Santos'] };
const anyNames = ['Alex Morgan', 'Mira Santos', 'Samir Ali', 'Lina Martin', 'Daniel Silva', 'Amara Diallo', 'Noor Rahman', 'Tomas Novak'];
const wealthWords = ['最贫困的五分之一', '偏低收入', '中等收入', '偏高收入', '最富裕的五分之一'];
const TEMPERS = { warm: '重感情', driven: '有冲劲', curious: '爱琢磨', lively: '坐不住' };
const TEMPER_LIKES = { warm: { family: 2.2, rest: 1.2 }, driven: { work: 2.2, learn: 1.3 }, curious: { learn: 2.2, hobby: 1.4 }, lively: { health: 1.8, hobby: 1.6 } };
const JOBS = {
    farm: { n: '务农', pay: .32, pension: .12 }, manual: { n: '体力劳动者', pay: .5, pension: .2 }, service: { n: '服务业员工', pay: .62, pension: .28 },
    clerk: { n: '办公室职员', pay: .85, pension: .4 }, craft: { n: '技术工人', pay: .95, pension: .38 }, tech: { n: '技术人员', pay: 1.25, pension: .42 }, pro: { n: '专业人士', pay: 1.7, pension: .45 }
};
const DAILY = {
    child: ['你认得了回家的每一条小路。', '你和别的孩子比谁跑得快，输了也不服气。', '夜里停电，一家人挤在一起说话。', '你偷偷尝了大人的饭菜，被辣得直流眼泪。', '你捡到一样小东西，当成宝贝藏了起来。', '有人教你写自己的名字，你写了满满一页。', '你学会了骑车，膝盖上多了一块疤。', '下雨天，你和邻居家的孩子在屋檐下玩了一下午。', '你第一次自己去买东西，把找回的零钱攥得很紧。', '家里来了客人，你躲在门后偷偷看。', '你养的小动物走丢了，难过了好几天。', '你把一件旧玩具修好了，高兴了很久。'],
    teen: ['你有了一个不想告诉家里人的秘密。', '你迷上了一样东西，攒了很久的钱。', '你帮家里办成了一件事，大人第一次认真谢了你。', '你在很多人面前出了丑，后来发现没人记得。', '你和朋友约好以后要去同一个地方。', '有个晚上你睡不着，想了很多以后的事。', '你和最好的朋友吵了一架，过了一周才和好。', '你开始在意自己的样子。', '一位老师的一句话，你记了很多年。', '你熬夜做完了一件自己真正想做的事。', '你第一次独自出远门。', '你发现父母也有他们解决不了的事。'],
    adult: ['你生了一场小病，才想起很久没好好休息。', '邻居家办喜事，你去帮了一整天的忙。', '你把一个拖了很久的决定做了。', '有人向你借钱，你想了一夜。', '你学会了做一道家乡的菜。', '一场大雨把出门的计划全打乱了，你在家待了一天。', '你在路上被人认错，对方道歉时你们都笑了。', '你把旧衣服整理出来，送给了用得上的人。', '你和朋友分享了一顿简单的饭，聊到很晚。', '工作上的一件小事，让你觉得自己还是有用的。', '有些计划没有如期发生，日子照样往前走。', '你换了一条回家的路，发现一家没去过的小店。', '你攒钱买了一件想了很久的东西。', '一位旧友突然来信，你们约好再见面。', '你搬了一次家，扔掉很多东西，也留下一些。', '你开始记账，发现钱都花在了哪里。'],
    elder: ['你把年轻时的事讲给孩子们听，他们半信半疑。', '你的记性不如从前，开始把事情写在纸上。', '你坐在门口，看了一下午来来往往的人。', '有个年轻人来请教你，你讲得很高兴。', '你学着用一样新东西，学得很慢，但学会了。', '天气转凉，旧伤又开始疼。', '你把一些东西分给了家里人。', '早晨的散步成了你一天里最喜欢的时间。', '你翻出一张旧照片，看了很久。', '你把一门手艺教给了一个年轻人。', '老朋友又少了一位，你去送了他。', '你在窗台上种的东西开花了。', '晚饭后，你给很久没联系的人打了个电话。']
};
const REFLECT = {
    5: ['五岁的你，最离不开的是什么？', [['家里人的怀抱', { relations: 3, happiness: 2 }, 'family'], ['院子外面的世界', { knowledge: 3, happiness: 1 }, 'learn'], ['能跑能跳的身体', { health: 3, happiness: 1 }, 'health']]],
    15: ['十五岁，你最想证明什么？', [['我能靠自己', { knowledge: 2, happiness: 2 }, 'work'], ['有人懂我', { relations: 4 }, 'family'], ['我和别人不一样', { happiness: 3, knowledge: 1 }, 'hobby']]],
    30: ['三十岁回头看，哪件事最值得？', [['一直没放下的人', { relations: 4, happiness: 1 }, 'family'], ['学到手的本事', { knowledge: 3, happiness: 1 }, 'learn'], ['咬牙撑过去的那几年', { happiness: 3, health: 1 }, 'work']]],
    50: ['五十岁，你想把时间留给什么？', [['身边的人', { relations: 4, happiness: 2 }, 'family'], ['还没做完的事', { knowledge: 2, happiness: 2 }, 'work'], ['自己的身体', { health: 4 }, 'health']]],
    70: ['七十岁，你怎么看这一路？', [['够了，我很知足', { happiness: 5 }, 'rest'], ['还有想见的人', { relations: 4, happiness: 1 }, 'family'], ['还有想弄明白的事', { knowledge: 3, happiness: 1 }, 'learn']]]
};

// ---------- 出生 ----------
function newPerson(options = {}) {
    const s = { version: VERSION, seed: (options.seed >>> 0) || Math.floor(Math.random() * 4294967295) || 1, mode: 'birth', age: 0, part: 0, speed: 1, paused: false, auto: !!options.auto, focus: 'balance', health: 80, happiness: 52, knowledge: 50, relations: 50, assets: 0, income: 0, education: 0, schoolYears: 0, inSchool: false, job: '学龄前', jobKind: null, partner: null, partnerAge: 0, children: 0, kids: [], grandchildren: 0, history: [], decisions: [], queue: [], pending: null, halt: false, year: options.year || 2026, duration: options.duration || 60, id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), world: options.world || 'now', origin: options.origin || 'CHN', retired: false, alive: true, flags: {} };
    const field = options.draw === 'pop' ? 'pop' : 'b';
    let roll = random(s) * Data.countries.reduce((n, c) => n + c[field], 0), c = Data.countries[Data.countries.length - 1];
    for (const entry of Data.countries) { roll -= entry[field]; if (roll <= 0) { c = entry; break; } }
    if (options.country) c = byId(options.country);
    s.country = c.id;
    const boys = num(c.srb, 1.05);
    s.sex = chance(s, boys / (1 + boys)) ? '男' : '女';
    s.quintile = options.quintile || 1 + Math.floor(random(s) * 5);
    s.urban = random(s) * 100 < num(c.urb, 50);
    s.city = s.urban ? pick(s, String((Data.cities && Data.cities[c.id]) || c.ko).split(',')) : '乡村';
    s.name = pick(s, fullNames[c.id] || anyNames);
    s.temper = pick(s, Object.keys(TEMPERS));
    s.wealth = quintileShare(c.gi)[s.quintile - 1];
    // 家人：父母各自按同一地区的死亡率走完一生；兄弟姐妹人数围绕总和生育率。
    s.mother = 18 + Math.floor(random(s) * 18);
    s.father = s.mother + Math.floor(random(s) * 8);
    s.motherDies = Math.max(1, drawDeathAge(s, c, '女', s.mother) - s.mother);
    s.fatherDies = Math.max(1, drawDeathAge(s, c, '男', s.father) - s.father);
    s.siblings = Math.min(9, poisson(s, Math.max(0, num(c.tfr, 2.4) - 1)));
    s.wantKids = Math.min(8, poisson(s, num(c.tfr, 2.4)));
    // 计划上学年数：地区预期受教育年限，按家境、城乡和个人差异调整。
    s.schoolPlan = Math.round(clamp(num(c.eys, 12) + (s.quintile - 3) * 1.1 * clamp(num(c.gi, .35) / .35, .6, 1.7) + (s.urban ? .6 : -.9) + gauss(s) * 1.6, 0, 17));
    s.health = clamp(Math.round(78 + gauss(s) * 6 - (s.quintile === 1 ? 4 : 0)), 45, 96);
    s.happiness = clamp(Math.round(52 + gauss(s) * 7), 30, 75);
    s.peers = Array.from({ length: 4 }, () => { const p = pick(s, Data.countries), sex = chance(s, .51) ? '男' : '女'; return { name: pick(s, fullNames[p.id] || anyNames), country: p.ko, cid: p.id, sex, quintile: 1 + Math.floor(random(s) * 5), longevity: drawDeathAge(s, p, sex), note: '刚出生' }; });
    s.yearSec = s.duration * 60 / expectedLife(c, s.sex);
    log(s, `${s.year}年，你出生在${c.ko}${s.city === '乡村' ? '的乡村' : s.city}，家里属于当地${wealthWords[s.quintile - 1]}，是个${s.sex === '女' ? '女孩' : '男孩'}。${s.siblings ? `上面有${s.siblings}个兄弟姐妹。` : '你是家里第一个孩子。'}`);
    return s;
}
exports.newPerson = newPerson;
function log(s, text, big = false) { s.history.unshift({ age: s.age, text, star: false, big }); if (big) s.halt = true; }
exports.log = log;

// ---------- 阶段与重心 ----------
function stage(s) { return s.age < 6 ? 'baby' : s.inSchool ? (s.education >= 3 ? 'uni' : 'school') : s.age < 15 ? 'kid' : s.retired ? 'elder' : s.jobKind ? 'adult' : 'idle'; }
const PHASES = { baby: '童年', school: '求学', uni: '大学生活', kid: '没上学的童年', elder: '退休生活', adult: '成年生活', idle: '寻找工作' };
function phase(s) { return PHASES[stage(s)]; }
exports.phase = phase;
exports.focusLabels = { balance: '平衡生活', study: '专心学习', play: '玩耍交友', help: '帮助家人', sport: '运动', hobby: '兴趣爱好', work: '努力工作', family: '陪伴家人', health: '照顾健康', learn: '持续学习', rest: '休息', mind: '保持心智', parttime: '打零工', career: '准备找工作' };
exports.focusHints = { balance: '各方面都顾一点', study: '知识↑ 快乐↓', play: '关系↑ 快乐↑', help: '关系↑ 知识略↓', sport: '健康↑', hobby: '快乐↑', work: '收入↑ 健康↓ 关系↓', family: '关系↑ 快乐↑', health: '健康↑ 花一点钱', learn: '知识↑ 机会↑', rest: '健康↑ 快乐↑ 知识略↓', mind: '知识↑ 记性保持', parttime: '有点收入 知识↓', career: '第一份工作更好 快乐↓' };
const FOCUS_SETS = { baby: [], school: ['study', 'play', 'help', 'sport', 'hobby'], uni: ['study', 'play', 'parttime', 'career', 'sport', 'hobby'], kid: ['help', 'play', 'parttime', 'sport'], idle: ['career', 'learn', 'parttime', 'family', 'health', 'hobby'], adult: ['work', 'balance', 'family', 'health', 'learn', 'hobby'], elder: ['family', 'health', 'mind', 'hobby', 'rest'] };
function focuses(s) { return FOCUS_SETS[stage(s)]; }
exports.focuses = focuses;
// [健康, 快乐, 知识, 关系]
const FOCUS_FX = { balance: [.6, .8, .5, .8], study: [-.4, -1, 3.2, -.6], play: [.3, 2.6, -.3, 2.4], help: [0, .6, -.6, 2.6], sport: [2.6, 1, 0, .6], hobby: [.3, 2.8, .6, .4], work: [-1.6, -1, .6, -1.4], family: [.3, 2, 0, 3], health: [3, .6, 0, 0], learn: [-.2, -.4, 2.6, -.2], rest: [1.4, 1.8, -.6, 0], mind: [.2, .8, 2, .8], parttime: [-.4, -.4, -.8, .6], career: [-.2, -1.4, 1.4, 0] };
const FOCUS_KIND = { study: 'learn', learn: 'learn', mind: 'learn', career: 'work', work: 'work', parttime: 'work', family: 'family', help: 'family', play: 'family', health: 'health', sport: 'health', hobby: 'hobby', rest: 'rest', balance: 'rest' };

// ---------- 抉择 ----------
const option = (label, effect = {}, hint = '', kind = '', act = '', w = 1) => ({ label, effect, hint, kind, act, w });
function offer(s, id, title, body, choices, repeat = false) {
    if (!repeat && s.decisions.includes(id)) return;
    s.queue.push({ id, title, body, choices });
    pump(s);
}
function pump(s) { while (!s.pending && s.queue.length) { s.pending = s.queue.shift(); if (s.auto) choose(s, autoPick(s, s.pending.choices)); } }
function autoPick(s, choices) { const likes = TEMPER_LIKES[s.temper] || {}; return weighted(s, choices.map(o => (o.w || 1) * (likes[o.kind] || 1))); }
function choose(s, index) {
    if (!s.pending) return;
    const d = s.pending, o = d.choices[index];
    if (!o) return;
    for (const [key, value] of Object.entries(o.effect || {})) s[key] = typeof value === 'number' ? (s[key] || 0) + value : value;
    tidy(s);
    s.decisions.push(d.id);
    s.pending = null;
    log(s, `${d.title}：${o.label}。`);
    if (o.act && ACTS[o.act]) ACTS[o.act](s);
    pump(s);
    save(s);
}
exports.choose = choose;
function tidy(s) { for (const key of ['health', 'happiness', 'knowledge', 'relations']) s[key] = clamp(s[key]); }
const ppp = s => num(area(s).ppp, 12000);
const pay = (s, kind) => Math.round(ppp(s) * JOBS[kind].pay * (.75 + .25 * s.wealth) * (.85 + s.knowledge / 300));
const jobText = kind => (kind === 'farm' ? '开始务农' : '成为' + JOBS[kind].n);
function startJob(s, kind) { s.jobKind = kind; s.job = JOBS[kind].n; s.income = pay(s, kind); s.inSchool = false; }
function firstJob(s) {
    const c = area(s), farmShare = clamp(num(c.agr, 20) / 100 * (s.urban ? .25 : 1.9), 0, .95);
    if (chance(s, farmShare) && s.education < 3) return 'farm';
    if (s.education >= 3) return chance(s, .35 + s.knowledge / 250) ? 'pro' : chance(s, .6) ? 'tech' : 'clerk';
    if (s.education === 2) return chance(s, .25 + (s.flags.prep ? .2 : 0)) ? 'clerk' : chance(s, .45) ? 'craft' : 'service';
    return chance(s, .55) ? 'manual' : 'service';
}
const ACTS = {
    stay(s) { s.schoolPlan = Math.max(s.schoolPlan, s.schoolYears + 3); s.assets -= Math.round(ppp(s) * .08); },
    leave(s) { leaveSchool(s, '你离开了学校'); },
    apply(s) {
        const c = area(s), p = clamp(num(c.ter, 35) / 100 * (.45 + s.knowledge / 90) * (.7 + s.quintile * .1), .03, .95);
        if (chance(s, p)) { s.education = 3; s.inSchool = true; s.job = '大学生'; s.schoolPlan = Math.max(s.schoolPlan, s.schoolYears + 4); s.assets -= Math.round(ppp(s) * .35); log(s, '你被录取了。' + fact(`该地区高等教育毛入学率约${Math.round(num(c.ter, 35))}%`)); }
        else if (!s.flags.retook) offer(s, 'retake', '没有被录取', '名单上没有你的名字。', [option('再准备一年', { happiness: -3, knowledge: 3 }, '明年再试一次', 'learn', 'retake'), option('去找工作', {}, '', 'work', 'leave')]);
        else { log(s, '这一次还是没有被录取。'); leaveSchool(s, '你决定开始工作'); }
    },
    retake(s) { s.flags.retook = true; s.flags.retakeAt = s.age + 1; s.inSchool = false; s.job = '备考'; },
    trade(s) { s.knowledge = clamp(s.knowledge + 3); s.flags.prep = true; leaveSchool(s, '你去学了一门手艺'); },
    partner(s) { s.partner = '伴侣'; s.flags.kidWait = Math.max(s.flags.kidWait || 0, s.age + 1); s.partnerAge = s.age + Math.round(gauss(s) * 3); s.partnerDies = Math.max(s.age + 1, drawDeathAge(s, area(s), s.sex === '女' ? '男' : '女', Math.max(16, s.partnerAge)) - (s.partnerAge - s.age)); },
    child(s) { addChild(s); },
    city(s) { s.urban = true; s.city = pick(s, String((Data.cities && Data.cities[s.country]) || area(s).ko).split(',')); if (s.jobKind === 'farm') startJob(s, chance(s, .6) ? 'manual' : 'service'); else s.income = Math.round(s.income * 1.2); },
    treat(s) { s.assets -= Math.round(ppp(s) * .25); s.flags.chronic = 0; },
    endure(s) { s.flags.chronic = 2; },
    switchJob(s) { const up = { farm: 'manual', manual: 'craft', service: 'clerk', clerk: 'tech', craft: 'tech', tech: 'pro' }[s.jobKind]; if (up && chance(s, .3 + s.knowledge / 200)) { startJob(s, up); log(s, `你换了工作，${jobText(up)}。`); } else { s.income = Math.round(s.income * .9); log(s, '新工作不如预想，收入反而少了一些。'); } },
    wait(s) { s.flags.kidWait = s.age + 3; },
    solo(s) { s.flags.meetWait = s.age + 2; },
    retire(s) { doRetire(s); },
    workOn(s) { s.flags.lateRetire = s.age + 5; }
};
function leaveSchool(s, text) {
    if (s.education < 3) s.education = s.schoolYears >= 12 ? 2 : s.schoolYears >= 6 ? 1 : 0;
    s.inSchool = false;
    if (s.age < 15) { s.job = '在家帮忙'; log(s, `${text}，上了${s.schoolYears}年学。` + fact(`该地区预期受教育年限约${num(area(s).eys, 12)}年`)); return; }
    const c = area(s), idle = clamp(num(c.uem, 6) / 100 * (s.flags.prep ? 1.2 : 2.4), .02, .6);
    if (chance(s, idle)) { s.job = '待业'; s.jobKind = null; s.income = 0; log(s, `${text}，但一时没找到工作。` + fact(`该地区失业率约${num(c.uem, 6).toFixed(1)}%`)); }
    else { startJob(s, firstJob(s)); log(s, `${text}，${jobText(s.jobKind)}。`); }
}
function addChild(s) {
    const c = area(s), kid = { born: s.age, alive: true };
    s.kids.push(kid); s.children = s.kids.filter(k => k.alive).length;
    s.happiness = clamp(s.happiness + 5); s.assets -= Math.round(ppp(s) * .06);
    log(s, s.kids.length === 1 ? '你的第一个孩子出生了。' : `你的第${s.kids.length}个孩子出生了。`);
    if (chance(s, clamp(num(c.u5, 30) / 1000 * WEALTH_RISK[s.quintile - 1], 0, .6))) kid.dies = s.age + (chance(s, .7) ? 0 : 1 + Math.floor(random(s) * 4));
}
function doRetire(s) { s.retired = true; s.income = Math.round(s.income * (JOBS[s.jobKind] ? JOBS[s.jobKind].pension : .2)); s.jobKind = null; s.job = '退休'; }

// ---------- 每年发生的事 ----------
function schooling(s) {
    const c = area(s), a = s.age;
    if (a === 6) {
        if (s.schoolPlan <= 0) { s.job = '在家帮忙'; log(s, '到了上学的年纪，家里没有送你去学校。' + fact(`该地区预期受教育年限约${num(c.eys, 12)}年`)); }
        else { s.inSchool = true; s.education = 1; s.job = '小学生'; offer(s, 'school', '第一天上学', '教室里坐满了不认识的孩子。', [option('坐到前排去', { focus: 'study', knowledge: 3 }, '', 'learn'), option('先找个伴', { focus: 'play', relations: 4 }, '', 'family'), option('盯着窗外的操场', { focus: 'sport', health: 2, happiness: 2 }, '', 'health')]); }
    }
    if (s.flags.retakeAt === a) { s.flags.retakeAt = null; ACTS.apply(s); return; }
    if (!s.inSchool) return;
    s.schoolYears++;
    if (s.education < 3 && s.schoolYears === 6) { s.job = '中学生'; s.education = 2; log(s, '你升入了中学。'); }
    if (s.education === 3) { if (s.schoolYears >= s.schoolPlan) { log(s, '你从大学毕业了。'); leaveSchool(s, '毕业后你开始找工作'); } return; }
    if (s.schoolYears >= 12) {
        offer(s, 'after', '中学读完了', '接下来的路要自己选。', [option('申请大学', {}, '录取并不容易，还要一笔学费', 'learn', 'apply', s.schoolPlan > 12 ? 4 : 1), option('学一门手艺', {}, '早点有收入', 'hobby', 'trade'), option('直接去工作', {}, '', 'work', 'leave')]);
        return;
    }
    if (s.schoolYears >= s.schoolPlan) {
        if (s.quintile === 1 && chance(s, .6)) { leaveSchool(s, '家里供不起了，你离开了学校'); return; }
        offer(s, 'stay' + s.schoolYears, '家里希望你回来帮忙', `你已经上了${s.schoolYears}年学。继续读下去，家里要多撑几年。`, [option('想办法继续读', { happiness: -2, relations: -2 }, '家里会更紧', 'learn', 'stay'), option('回家帮忙', { relations: 3 }, '', 'family', 'leave')], true);
    }
}
function childhood(s) {
    const c = area(s), a = s.age, frail = clamp(num(c.u5, 30) / 250, .01, .5);
    if (a === 1 && typeof c.imm === 'number' && random(s) * 100 > c.imm) { s.health = clamp(s.health - 5); log(s, '你没能按时打上疫苗。' + fact(`该地区一岁儿童百白破疫苗接种率约${Math.round(c.imm)}%`)); }
    if (a < 10 && chance(s, frail * .5)) { s.health = clamp(s.health - 4 - random(s) * 6); log(s, pick(s, ['你发了几天高烧，家里人轮流守着你。', '一场腹泻让你瘦了一圈。', '你咳了一整个雨季才好。'])); }
    if (a >= 7 && a < 15 && !s.inSchool && typeof c.clab === 'number' && !s.flags.work && chance(s, c.clab / 100 * 1.5)) { s.flags.work = true; s.knowledge = clamp(s.knowledge - 3); log(s, '你开始跟着大人干活挣钱。' + fact(`该地区7至14岁儿童参与劳动的比例约${Math.round(c.clab)}%`)); }
    if (a < 12 && s.siblings > 0 && !s.flags.sibLoss && chance(s, clamp(num(c.u5, 30) / 1000 * s.siblings * .25, 0, .3))) { s.flags.sibLoss = true; s.siblings--; s.happiness = clamp(s.happiness - 8); log(s, '家里一个年幼的孩子没能活下来。' + fact(`该地区每千名儿童约${Math.round(num(c.u5, 30))}人活不到5岁`), true); }
}
function work(s) {
    const c = area(s), a = s.age;
    if (s.retired || s.inSchool || a < 15) return;
    if (!s.jobKind && a >= 65) { s.retired = true; s.job = '退休'; return; }
    if (!s.jobKind) {
        if (s.job === '备考') return;
        const found = clamp(.55 + (s.focus === 'career' ? .25 : 0) + s.knowledge / 400, .2, .95);
        if (chance(s, found)) { startJob(s, firstJob(s)); log(s, s.jobKind === 'farm' ? '你回到地里，开始务农。' : `你找到了工作，成为${s.job}。`); } else if (chance(s, .4)) log(s, '这一年你还是没找到稳定的工作。');
        return;
    }
    s.income = Math.round(s.income * (s.focus === 'work' ? 1.045 : s.focus === 'learn' ? 1.025 : 1.012));
    if (chance(s, clamp(num(c.uem, 6) / 100 * (s.education >= 3 ? .35 : .6), .005, .25))) { s.flags.lostJob = JOBS[s.jobKind].n; s.jobKind = null; s.job = '待业'; s.income = 0; s.happiness = clamp(s.happiness - 6); log(s, '你失业了。' + fact(`该地区失业率约${num(c.uem, 6).toFixed(1)}%`)); return; }
    if (a >= 25 && a < 50 && chance(s, .045)) offer(s, 'switch' + a, '另一份工作找上门', '收入可能更高，也可能不如现在稳。', [option('去试试', { happiness: 1 }, '有风险', 'work', 'switchJob'), option('留在原处', { relations: 1 }, '', 'rest')], true);
    if (!s.urban && a >= 16 && a <= 32 && chance(s, clamp(num(c.urb, 50) / 100 * .08, .005, .08))) offer(s, 'city', '有人叫你一起进城', '城里挣得多，但要离开熟悉的人。', [option('进城', { relations: -4, happiness: 1 }, '收入上升，离家远了', 'work', 'city'), option('留在村里', { relations: 2 }, '', 'family')]);
    const due = s.flags.lateRetire || 62 + (s.jobKind === 'farm' ? 6 : 0);
    if (a >= due) { if (s.jobKind === 'farm' || s.flags.lateRetire) { doRetire(s); log(s, '你干不动了，把活交给了年轻人。'); } else offer(s, 'retire', '该不该停下来', '身边同龄的人开始退休。', [option('退休', { happiness: 3, health: 2 }, '收入下降', 'rest', 'retire'), option('再干几年', { health: -2 }, '', 'work', 'workOn')]); }
}
function family(s) {
    const a = s.age, c = area(s);
    for (const [who, at, key] of [['母亲', s.motherDies, 'm'], ['父亲', s.fatherDies, 'f']]) if (a === at && !s.flags['lost' + key]) {
        s.flags['lost' + key] = true; s.happiness = clamp(s.happiness - (a < 18 ? 14 : 8)); if (a < 18) s.schoolPlan = Math.min(s.schoolPlan, s.schoolYears + 2);
        log(s, `你的${who}去世了。`, true);
        if (s.flags.lostm && s.flags.lostf && a >= 18) { const left = Math.round(ppp(s) * s.wealth * .5); s.assets += left; if (left > 0) log(s, '父母留下的东西分到了你手里。'); }
    }
    if (!s.partner && a >= 18 && a <= 48 && !s.flags.single && a >= (s.flags.meetWait || 0) && chance(s, clamp(.09 + s.relations / 450, .06, .3))) offer(s, 'meet' + a, '遇见一个人', '和这个人待在一起，时间过得很快。', [option('走近一些', { relations: 6, happiness: 5 }, '', 'family', 'partner', 2), option('先顾好自己', { knowledge: 1 }, '', 'work', 'solo')], true);
    if (s.partner && a === s.partnerDies) { s.partner = null; s.flags.single = true; s.happiness = clamp(s.happiness - 12); s.relations = clamp(s.relations - 6); log(s, '你的伴侣去世了。', true); }
    if (s.partner && a < 55 && s.relations < 28 && chance(s, .06)) { s.partner = null; s.happiness = clamp(s.happiness - 6); log(s, '你和伴侣分开了。', true); }
    if (s.partner && a >= 18 && a <= 42 && s.kids.length < s.wantKids && a >= (s.flags.kidWait || 0) && chance(s, .42)) { if (!s.kids.length) offer(s, 'child', '要不要孩子', '你们开始认真谈这件事。', [option('要一个孩子', {}, '', 'family', 'child', 2), option('再等等', { relations: 1 }, '', 'work', 'wait')], true); else addChild(s); }
    for (const kid of s.kids) {
        if (kid.alive && kid.dies === a) { kid.alive = false; s.children = s.kids.filter(k => k.alive).length; s.happiness = clamp(s.happiness - 18); log(s, '你的一个孩子夭折了。' + fact(`该地区每千名儿童约${Math.round(num(c.u5, 30))}人活不到5岁`), true); }
        if (kid.alive && !kid.grand && a - kid.born >= 24 && a - kid.born <= 40 && chance(s, clamp(num(c.tfr, 2.4) / 30, .02, .2))) { kid.grand = true; s.grandchildren++; s.happiness = clamp(s.happiness + 4); log(s, s.grandchildren === 1 ? '你当上了祖辈。' : `你有了第${s.grandchildren}个孙辈。`); }
    }
}
function body(s) {
    const a = s.age;
    if (s.flags.chronic) s.health = clamp(s.health - s.flags.chronic);
    if (a >= 35 && !s.flags.ill && chance(s, clamp((a - 30) / 900 + (70 - s.health) / 600, .002, .12))) { s.flags.ill = true; s.health = clamp(s.health - 8); offer(s, 'ill', '身体出了问题', '医生说，这个病要长期治。', [option('花钱好好治', { health: 6 }, '要一大笔钱', 'health', 'treat'), option('先扛着', { happiness: -2 }, '身体会一年年变差', 'work', 'endure')]); }
    if (a >= 15 && chance(s, .006)) { s.health = clamp(s.health - 10); log(s, pick(s, ['你出了一次事故，养了很久才好。', '一次受伤让你落下了老毛病。'])); }
}
function peersTick(s) {
    for (const p of s.peers) {
        const c = byId(p.cid), a = s.age;
        if (a >= p.longevity) { p.note = `${p.longevity}岁时去世`; continue; }
        const school = Math.round(clamp(num(c.eys, 12) + (p.quintile - 3) * 1.1, 0, 16));
        p.note = a < 6 ? `${a}岁` : a < 6 + school ? `${a}岁 · 在上学` : a < 15 ? `${a}岁 · 在家帮忙` : a < 63 ? `${a}岁 · 在工作` : `${a}岁 · 年纪大了`;
    }
}
function autoFocus(s) {
    const fs = focuses(s);
    if (!fs.length) return;
    if (!s.auto) { if (!fs.includes(s.focus)) s.focus = fs.includes('balance') ? 'balance' : fs[0]; return; }
    if (fs.includes(s.focus) && s.age % 3) return;
    const likes = TEMPER_LIKES[s.temper] || {};
    s.focus = s.health < 40 && fs.includes('health') ? 'health' : fs[weighted(s, fs.map(f => likes[FOCUS_KIND[f]] || 1))];
}
// 日常片段：同一句用过就不再出现，整组用完才重新开始。
function daily(s) {
    const key = s.age < 13 ? 'child' : s.age < 20 ? 'teen' : s.age < 65 ? 'adult' : 'elder', pool = DAILY[key], used = s.flags['d' + key] || (s.flags['d' + key] = []);
    if (used.length >= pool.length) used.length = 0;
    const left = pool.map((_, i) => i).filter(i => !used.includes(i)), i = pick(s, left);
    used.push(i); log(s, pool[i]);
}
function completeYear(s) {
    s.age++; s.part = 0;
    const fx = FOCUS_FX[s.focus] || FOCUS_FX.balance, old = s.age > 55 ? (s.age - 55) * .045 : 0;
    s.health = clamp(s.health + fx[0] - .5 - old + gauss(s) * .9);
    s.happiness = clamp(s.happiness + fx[1] - .9 + gauss(s) * 1.4 + (50 - s.happiness) * .03);
    s.knowledge = clamp(s.knowledge + fx[2] - .6 - (s.age > 70 && s.focus !== 'mind' ? .8 : 0) + gauss(s) * .6);
    s.relations = clamp(s.relations + fx[3] - 1 + gauss(s) * .9);
    if (s.focus === 'health') s.assets -= Math.round(ppp(s) * .01);
    if (s.focus === 'parttime') s.assets += Math.round(ppp(s) * .05);
    if (s.income > 0) s.assets = Math.round(s.assets + s.income * (.14 - .04 * s.children));
    if (random(s) < yearlyRisk(s) || s.age >= 115) { endLife(s); return; }
    if (s.age < 15) childhood(s);
    schooling(s);
    work(s);
    family(s);
    body(s);
    if (REFLECT[s.age]) { const [q, opts] = REFLECT[s.age]; offer(s, 'reflect' + s.age, `${s.age}岁，停一停`, q, opts.map(o => option(o[0], o[1], '', o[2]))); }
    if (s.age > 5 && chance(s, .42)) daily(s);
    peersTick(s);
    autoFocus(s);
    save(s);
}
function advance(s, ms) {
    if (!s || s.mode !== 'life' || s.paused || s.pending) return;
    let n = ms / 1000 * s.speed / s.yearSec;
    while (n > 0 && s.mode === 'life' && !s.pending) { const step = Math.min(n, 1 - s.part); s.part += step; n -= step; if (s.part >= .999999) completeYear(s); }
}
exports.advance = advance;
// 快进到下一个抉择；遇到至亲离世这类大事会停下来。
function nextDecision(s) {
    if (s.mode !== 'life') return;
    s.paused = false; s.halt = false;
    if (s.pending) return;
    for (let i = 0; i < 120 && s.mode === 'life' && !s.pending && !s.halt; i++) completeYear(s);
}
exports.nextDecision = nextDecision;
function endLife(s) {
    s.mode = 'result'; s.alive = false; s.pending = null; s.queue = [];
    log(s, `你在${s.age}岁时离开了这个世界。` + fact(`该地区出生时预期寿命约${num(area(s).le, 72)}岁`));
    const records = loadArchive();
    if (!records.some(p => p.id === s.id)) { records.unshift(JSON.parse(JSON.stringify(s))); try { storage.setItem(exports.archiveKey, JSON.stringify(records.slice(0, 50))); } catch { /* 存储已满时只保留当前这一生 */ } }
    save(s);
}
exports.endLife = endLife;
function save(s) {
    try {
        storage.setItem(exports.liveKey, JSON.stringify(s));
        if (s.mode === 'result') { const a = loadArchive(), i = a.findIndex(x => x.id === s.id); if (i >= 0) { a[i] = s; storage.setItem(exports.archiveKey, JSON.stringify(a)); } }
        return true;
    }
    catch { return false; }
}
exports.save = save;
function load() {
    try { const s = JSON.parse(storage.getItem(exports.liveKey)); return s && s.version === VERSION && Data.countries.some(c => c.id === s.country) && Array.isArray(s.history) && s.health >= 0 ? s : null; }
    catch { return null; }
}
exports.load = load;
function loadArchive() {
    try { const x = JSON.parse(storage.getItem(exports.archiveKey) || '[]'); return Array.isArray(x) ? x : []; }
    catch { return []; }
}
exports.loadArchive = loadArchive;
