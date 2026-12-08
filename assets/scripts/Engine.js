"use strict";

exports.loadArchive = exports.load = exports.save = exports.endLife = exports.nextDecision = exports.advance = exports.choose = exports.focuses = exports.focusLabels = exports.phase = exports.log = exports.newPerson = exports.area = exports.random = exports.liveKey = exports.archiveKey = exports.clamp = exports.bindStorage = void 0;
let storage;
function bindStorage(adapter) { storage = adapter; }
exports.bindStorage = bindStorage;
const Data_js_1 = require("./Data.js");
const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));
exports.clamp = clamp;
exports.archiveKey = 'one-life.rebuild.archive.v1', exports.liveKey = 'one-life.rebuild.current.v1';
function random(s) { let x = s.seed | 0; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; s.seed = x >>> 0; return s.seed / 4294967296; }
exports.random = random;
const pick = (s, a) => a[Math.floor(random(s) * a.length)];
const area = s => Data_js_1.countries.find(c => c.id === s.country) || Data_js_1.countries[0];
exports.area = area;
const fullNames = { CHN: ['陈沐言', '林知远', '许安宁', '周予安', '沈星禾', '陆景行'], IND: ['Aarav Sharma', 'Anaya Patel', 'Ishaan Kumar', 'Diya Singh'], FRA: ['Léna Mercier', 'Louis Martin', 'Camille Bernard', 'Gabriel Laurent'], USA: ['Emma Williams', 'Noah Miller', 'Olivia Bennett', 'Ethan Wilson'], JPN: ['佐藤陽葵', '鈴木悠真', '高橋結衣', '田中陽翔'], NGA: ['Ada Okafor', 'Chidi Eze', 'Amara Bello'], KOR: ['김서연', '이민준', '박지우'], BRA: ['Lucas Silva', 'Ana Costa', 'Gabriel Santos'] };
function newPerson(options = {}) {
    const s = { version: 1, seed: Math.floor(Math.random() * 4294967295) || 1, mode: 'birth', age: 0, part: 0, speed: 1, paused: false, auto: false, focus: 'balance', health: 80, happiness: 52, knowledge: 50, relations: 50, assets: 0, income: 0, education: 0, job: '学龄前', partner: null, children: 0, notes: [], history: [], decisions: [], pending: null, year: options.year || 2026, duration: options.duration || 60, id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), world: options.world || 'now', origin: options.origin || 'CHN' };
    const field = options.draw === 'pop' ? 'pop' : 'b';
    let total = Data_js_1.countries.reduce((n, c) => n + c[field], 0), roll = random(s) * total;
    let c = Data_js_1.countries[Data_js_1.countries.length - 1];
    for (const entry of Data_js_1.countries) {
        roll -= entry[field];
        if (roll <= 0) {
            c = entry;
            break;
        }
    }
    s.country = c.id;
    s.sex = random(s) < (c.id === 'CHN' ? .528 : .512) ? '男' : '女';
    s.quintile = 1 + Math.floor(random(s) * 5);
    s.urban = random(s) * 100 < c.urb;
    s.city = s.urban ? pick(s, (Data_js_1.cities[c.id] || c.ko).split(',')) : '乡村';
    s.name = pick(s, fullNames[c.id] || ['Alex Morgan', 'Mira Santos', 'Samir Ali', 'Lina Martin', 'Daniel Silva', 'Amara Diallo']);
    s.mother = 24 + Math.floor(random(s) * 15);
    s.father = s.mother + Math.floor(random(s) * 7);
    s.siblings = Math.floor(random(s) * Math.min(5, Math.max(1, c.tfr || 2)));
    s.health = 74 + Math.round(random(s) * 18);
    s.happiness = 45 + Math.round(random(s) * 20);
    s.peers = Array.from({ length: 4 }, () => { const p = pick(s, Data_js_1.countries); return { name: pick(s, fullNames[p.id] || ['Mira Santos', 'Daniel Silva', 'Amara Diallo', 'Alex Morgan']), country: p.ko, sex: random(s) > .5 ? '男' : '女', longevity: Math.round(p.le + random(s) * 18) }; });
    s.yearSec = s.duration * 60 / (c.le + c.gap / 2);
    s.retired = false;
    s.alive = true;
    log(s, `${s.year}年12月，你出生在${c.ko}${s.city === '乡村' ? '的乡村' : s.city}，一个${['最贫困阶层', '所得后20～40%', '普通', '家境不错', '最富裕阶层'][s.quintile - 1]}的家庭，是个${s.sex === '女' ? '女孩' : '男孩'}。上面有${s.siblings}位兄弟姐妹。`);
    return s;
}
exports.newPerson = newPerson;
function log(s, text) { s.history.unshift({ age: s.age, text, star: false }); }
exports.log = log;
function phase(s) { return s.age < 6 ? '童年' : s.age < 18 ? '求学' : s.retired ? '退休生活' : s.job === '大学生' ? '大学生活' : s.job === '待业' ? '寻找工作' : '成年生活'; }
exports.phase = phase;
exports.focusLabels = { balance: '平衡生活', study: '专心学习', play: '玩耍交友', help: '帮助家人', sport: '运动', hobby: '兴趣爱好', work: '努力工作', family: '陪伴家人', health: '照顾健康', learn: '持续学习', rest: '休息', mind: '保持心智' };
function focuses(s) { return s.age < 6 ? [] : s.age < 18 ? ['study', 'play', 'help', 'sport', 'hobby'] : s.retired ? ['family', 'health', 'mind', 'hobby', 'rest'] : ['work', 'balance', 'family', 'health', 'learn', 'hobby']; }
exports.focuses = focuses;
const focusChanges = { balance: [.3, 1, .5, 1], study: [-.3, -.2, 3, .2], play: [0, 3, .2, 2], help: [0, 1, .5, 3], sport: [2, 1, .3, 1], hobby: [.5, 3, 1, 1], work: [-1, -.5, .5, -.5], family: [.5, 2, .1, 3], health: [3, 1, 0, 0], learn: [0, .5, 2, 0], rest: [1, 2, 0, -.5], mind: [.1, 1, 2, 1] };
function offer(s, id, title, body, choices) { if (s.decisions.includes(id))
    return; s.pending = { id, title, body, choices }; if (s.auto)
    choose(s, 0); }
function choose(s, index) { if (!s.pending)
    return; const d = s.pending, o = d.choices[index]; if (!o)
    return; for (const [key, value] of Object.entries(o.effect || {})) {
    if (typeof value === 'number')
        s[key] = (s[key] || 0) + value;
    else
        s[key] = value;
} for (const key of ['health', 'happiness', 'knowledge', 'relations'])
    s[key] = (0, exports.clamp)(s[key]); s.decisions.push(d.id); s.pending = null; log(s, `${d.title}：${o.label}。`); save(s); }
exports.choose = choose;
const option = (label, effect, hint = '') => ({ label, effect, hint });
function yearlyDecision(s) {
    const a = s.age;
    if ([5, 15, 30, 50, 70].includes(a)) {
        offer(s, 'reflect' + a, `${a}岁，停一停`, a < 18 ? '你正一点点认识这个世界。此刻，什么对你来说最重要？' : '如果能对这一年的自己说一句话，你会说什么？', [option('珍惜身边的人', { relations: 3, happiness: 2 }), option('继续走自己的路', { knowledge: 2, happiness: 2 })]);
        return;
    }
    if (a === 6) {
        s.job = '小学生';
        s.education = 1;
        offer(s, 'school', '到了上学的年纪', '你第一次走进学校，未来的路开始变得具体。', [option('认真学习', { focus: 'study', knowledge: 4 }), option('多结交朋友', { focus: 'play', relations: 5 })]);
    }
    if (a === 12) {
        s.job = '中学生';
        s.education = 2;
        log(s, '你开始了中学生活。新课程、新朋友，也有新的烦恼。');
    }
    if (a === 18)
        offer(s, 'uni', '毕业之后', '升学、工作，或学习一门手艺。每条路都需要付出。', [option('申请大学', { job: '大学生', education: 3, assets: -800, knowledge: 8 }, '继续学习，承担教育支出'), option('学习职业技能', { job: '技术学徒', education: 2, knowledge: 4 }, '尽早开始积累经验'), option('直接寻找工作', { job: '待业', happiness: 2 })]);
    if (a === 22 || a === 19 && s.job !== '大学生')
        offer(s, 'job', '新的工作机会', '你收到了几份工作邀请。', [option('选择稳定的工作', { job: '办公室职员', income: Math.round((0, exports.area)(s).ppp * .55) }, '稳定收入，平衡生活'), option('选择技术岗位', { job: '技术人员', income: Math.round((0, exports.area)(s).ppp * .7), knowledge: 3 }, '收入较高，也需要更多学习'), option('选择热爱的工作', { job: '手工艺师', income: Math.round((0, exports.area)(s).ppp * .4), happiness: 8 }, '靠兴趣和手艺谋生')]);
    if (a === 26)
        offer(s, 'love', '遇见一个人', '相处时，你感到轻松而自在。你愿意走近这个人吗？', [option('试着建立一段关系', { partner: '伴侣', relations: 8, happiness: 7 }), option('暂时专注自己的生活', { knowledge: 3 })]);
    if (a === 32 && s.partner)
        offer(s, 'child', '成为父母', '你们开始谈论养育孩子这件事。', [option('迎接一个新生命', { children: 1, happiness: 6, assets: -1500 }), option('先珍惜两个人的生活', { relations: 3 })]);
    if (a === 38)
        offer(s, 'home', '一个属于自己的家', '关于安定生活，你有了新的计划。', [option('为买房积蓄', { focus: 'work', happiness: 2 }), option('选择灵活的租住生活', { focus: 'balance', relations: 2 })]);
    if (a === 48)
        offer(s, 'checkup', '一份体检报告', '医生建议你更认真地照顾身体。', [option('接受检查并调整生活', { health: 10, assets: -500, focus: 'health' }), option('先改善作息', { health: 4, focus: 'balance' })]);
    if (a === 65) {
        s.retired = true;
        s.job = '退休';
        s.income = Math.round(s.income * .4);
        offer(s, 'retire', '慢下来的日子', '终于有了更多属于自己的时间。', [option('与家人分享日常', { focus: 'family', relations: 5 }), option('培养新的兴趣', { focus: 'hobby', happiness: 6 }), option('认真照顾健康', { focus: 'health', health: 5 })]);
    }
    if (a === 78)
        offer(s, 'care', '有人陪伴的日子', '你开始思考晚年生活的安排。', [option('与家人互相照顾', { relations: 6, happiness: 3 }), option('保留独立的生活', { happiness: 4, health: 2 })]);
}
const ordinary = ['你和朋友分享了一顿简单的饭，聊了很久。', '平常的一年，也有值得记住的日常。', '你学会用新的眼光看待熟悉的生活。', '一次短暂的散步，让你重新感受到生活的美好。', '你和家人一起度过了一个难忘的节日。', '有些计划没有如期发生，但生活仍在继续。'];
function completeYear(s) {
    s.age++;
    s.part = 0;
    const effects = focusChanges[s.focus] || focusChanges.balance;
    ['health', 'happiness', 'knowledge', 'relations'].forEach((k, i) => s[k] = (0, exports.clamp)(s[k] + effects[i] + (random(s) - .5) * 2 - (k === 'health' && s.age > 50 ? .7 : 0)));
    if (s.age >= 18 && s.income > 0) {
        const gain = s.income * (s.focus === 'work' ? 1.06 : 1.02);
        s.income = Math.round(gain);
        s.assets = Math.round(s.assets + gain * .18 - (s.children ? gain * .04 : 0));
    }
    if (s.age > 6 && random(s) < .5)
        log(s, pick(s, ordinary));
    yearlyDecision(s);
    if (!s.pending) {
        const c = (0, exports.area)(s);
        let hazard = s.age < 5 ? c.u5 / 1000 / 5 : s.age < 40 ? .0003 : s.age < 65 ? .001 * Math.exp((s.age - 40) / 14) : .006 * Math.exp((s.age - 65) / 9);
        hazard *= (0, exports.clamp)((110 - s.health) / 40, .4, 2.5);
        if (s.age >= 110 || random(s) < hazard)
            endLife(s);
    }
    save(s);
}
function advance(s, ms) { if (!s || s.mode !== 'life' || s.paused || s.pending)
    return; let n = ms / 1000 * s.speed / s.yearSec; while (n > 0 && s.mode === 'life' && !s.pending) {
    const step = Math.min(n, 1 - s.part);
    s.part += step;
    n -= step;
    if (s.part >= .999999)
        completeYear(s);
} }
exports.advance = advance;
function nextDecision(s) { if (s.mode !== 'life')
    return; s.paused = false; if (s.pending)
    return; for (let i = 0; i < 115 && s.mode === 'life' && !s.pending; i++)
    completeYear(s); }
exports.nextDecision = nextDecision;
function endLife(s) { s.mode = 'result'; s.alive = false; s.pending = null; log(s, `你在${s.age}岁时离开了这个世界。这一生，仅此一次。`); const records = loadArchive(); if (!records.some(p => p.id === s.id)) {
    records.unshift(JSON.parse(JSON.stringify(s)));
    storage.setItem(exports.archiveKey, JSON.stringify(records.slice(0, 50)));
} save(s); }
exports.endLife = endLife;
function save(s) { try {
    storage.setItem(exports.liveKey, JSON.stringify(s));
    if (s.mode === 'result') {
        const a = loadArchive();
        const i = a.findIndex(x => x.id === s.id);
        if (i >= 0) {
            a[i] = s;
            storage.setItem(exports.archiveKey, JSON.stringify(a));
        }
    }
    return true;
}
catch {
    return false;
} }
exports.save = save;
function load() { try {
    const s = JSON.parse(storage.getItem(exports.liveKey));
    return s?.version === 1 && Data_js_1.countries.some(c => c.id === s.country) && Array.isArray(s.history) && s.health >= 0 ? s : null;
}
catch {
    return null;
} }
exports.load = load;
function loadArchive() { try {
    const x = JSON.parse(storage.getItem(exports.archiveKey) || '[]');
    return Array.isArray(x) ? x : [];
}
catch {
    return [];
} }
exports.loadArchive = loadArchive;
