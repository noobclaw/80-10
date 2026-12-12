'use strict';
// All saved values, scenes and replay input stay in Engine's original vocabulary.
// Only display strings cross this boundary. Never pass player notes through it.
const Hant = require('./Hant.js');
const Data = require('./Data.js');
const regions = require('./Regions.js');
const { cities, names, surnames, given } = require('./ProperNames.js');
const catalog = Object.assign(Object.create(null), require('./Interface.js'), require('./Events.js'), require('./Memories.js'));
const labels = { 'zh-Hans': '简体中文', 'zh-Hant': '繁體中文', en: 'English', ja: '日本語', ko: '한국어', de: 'Deutsch', fr: 'Français' };
const codes = Object.keys(labels);
const languages = () => codes.map(code => ({ code, name: labels[code] }));
const savedKey = 'one-life.lang';
let storage;
function detectLang(store = storage) {
    try {
        const pref = (store || globalThis.localStorage).getItem(savedKey);
        if (codes.includes(pref)) return pref;
        if (pref === 'hans' || pref === 'hant') return pref === 'hant' ? 'zh-Hant' : 'zh-Hans';
    } catch (_) { /* Storage may be denied. */ }
    if (typeof tap !== 'undefined') return 'zh-Hans';
    const parts = String(typeof navigator !== 'undefined' && navigator.language || '').toLowerCase().split(/[-_]/);
    if (parts[0] === 'zh') return !parts.includes('hans') && parts.some(p => ['hant','hk','mo','tw'].includes(p)) ? 'zh-Hant' : 'zh-Hans';
    return codes.includes(parts[0]) ? parts[0] : 'en';
}
let lang = detectLang();
const getLang = () => lang;
const column = () => codes.indexOf(lang) - 2;
function init(store) { storage = store; lang = detectLang(); return lang; }
function setLang(code) {
    if (!codes.includes(code)) return false;
    lang = code;
    try { (storage || globalThis.localStorage).setItem(savedKey, code); } catch (_) { /* Keep this session. */ }
    return true;
}
const byName = new Map();
for (const c of [...Data.countries, ...(Data.china || [])]) {
    byName.set(c.ko, c.id);
    if (c.full) byName.set(c.full, c.id);
}
const prefixes = Array.from(byName.keys()).sort((a,b) => b.length - a.length);
function localizeCountry(c) {
    const id = typeof c === 'string' ? byName.get(c) || c : c.id;
    const source = typeof c === 'string' ? (id.startsWith('CN-') ? id.slice(3) : (Data.countries.find(x => x.id === id) || {}).ko || c) : c.ko;
    if (column() < 0) return lang === 'zh-Hant' ? Hant.convert(source) : source;
    return regions[id] ? regions[id][column()] : source;
}
// Store terminology and local moderation use explicit Traditional Chinese copy.
const traditional = {
    "暂无可显示的人生。": "暫無可顯示的人生。",
    "一根柱子是一年。越高，那一年过得越好。": "一根柱子是一年。越高，那一年過得越好。",
    "人生馆 Pro": "人生館 Pro",
    "宣纸白": "宣紙白",
    "午夜蓝": "午夜藍",
    "全年代通行证 · 1970 / 1990 / 2050": "全年代通行證 · 1970 / 1990 / 2050",
    "午夜蓝夜间主题": "午夜藍夜間主題",
    "永久免广告": "永久免廣告",
    "无限次悔一步": "無限次悔一步",
    "一次性买断 Pro": "一次買斷 Pro",
    "恢复购买": "恢復購買",
    "打赏罐": "打賞罐",
    "请开发者喝杯咖啡": "請開發者喝杯咖啡",
    "请开发者吃顿饭": "請開發者吃頓飯",
    "打赏自愿，不会解锁 Pro。": "打賞自願，不會解鎖 Pro。",
    "网页模拟，不会扣款。": "網頁模擬，不會扣款。",
    "模拟成功，未扣款。": "模擬成功，未扣款。",
    "正在载入…": "正在載入…",
    "商店暂不可用，请稍后重试。": "商店暫不可用，請稍後重試。",
    "正在处理…": "正在處理…",
    "谢谢你的支持！": "謝謝你的支持！",
    "已恢复购买。": "已恢復購買。",
    "已解锁 Pro。": "已解鎖 Pro。",
    "已取消。": "已取消。",
    "等待批准。": "等待核准。",
    "没有可恢复的购买。": "沒有可恢復的購買。",
    "操作失败，请稍后重试。": "操作失敗，請稍後重試。",
    "换一种出生": "換一種出生",
    "悔一步": "悔一步",
    "从最后一个抉择重新走": "從最後一個抉擇重新走",
    "同样的出生再活一次": "同樣的出生再活一次",
    "举报并屏蔽": "檢舉並封鎖",
    "举报仅记录在本机，不会上传。屏蔽后，这段人生将不再显示。": "檢舉僅記錄在本機，不會上傳。封鎖後，這段人生將不再顯示。",
};
const crisisKey = Object.keys(catalog).find(k => k.startsWith('游戏里的事有时'));
function t(key, vars = {}) {
    let str = key;
    if (lang === 'zh-Hant') {
        str = key === crisisKey
            ? '遊戲裡的故事有時會勾起痛苦的回憶。\n\n請找信任的人聊聊，也可以到 findahelpline.com 尋找當地的心理支援。\n\n若有立即危險，請撥打當地的緊急救援電話。'
            : traditional[key] || Hant.convert(key);
    } else if (catalog[key] && column() >= 0) str = catalog[key][column()];
    return str.replace(/\{(\w+)\}/g, (_, k) => vars[k] == null || Number.isNaN(vars[k]) ? '—' : String(vars[k]));
}

// Older archives and gallery responses carry composed sentences, not event IDs.
// Match whole source templates, most specific first, then translate their slots.
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const templates = Object.keys(catalog).filter(k => k.includes('{0}'))
    .sort((a,b) => b.length - a.length).map(key => {
        const pieces = key.split(/\{\d+\}/);
        const slot = /^\{0\}(岁|年|人|朵花|年学|岁时去世)$/.test(key) ? '([0-9.]+)' : '(.+?)';
        return [key, new RegExp('^' + pieces.map(escape).join(slot) + '$')];
    });
function localizeCity(city) {
    return column() >= 0 && cities[city] || localizeText(city);
}
function location(s) {
    const place = prefixes.find(p => s.startsWith(p) && s.length > p.length);
    if (!place) return null;
    const city = s.slice(place.length);
    if (!cities[city] && !['城里','乡村','的乡村','乡下','外省的工业区'].includes(city)) return null;
    const region = localizeCountry(place);
    // E.g. Brazil's Salvador is a city, not the country El Salvador.
    return region + ' · ' + localizeCity(city);
}
function localizeText(value) {
    const s = String(value == null ? '' : value);
    if (!s || lang === 'zh-Hans' || !/[一-鿿]/.test(s)) return s;
    if (lang === 'zh-Hant' || catalog[s]) return t(s);
    if (byName.has(s)) return localizeCountry(s);
    if (names[s] || cities[s]) return names[s] || cities[s];
    if (surnames[s[0]] && given[s.slice(1)]) return surnames[s[0]] + ' ' + given[s.slice(1)];
    const tr = localizeText;
    if (s.includes('\n')) return s.split('\n').map(tr).join('\n');
    if (s.trim() !== s) return s.replace(s.trim(), tr(s.trim()));
    // The mobile dialog uses one space, the wider family panel aligns columns with several.
    const relative = /^(母亲|父亲|兄弟姐妹|伴侣|孩子) +(.+)$/.exec(s);
    if (relative) return tr(relative[1]) + ' · ' + tr(relative[2]);
    if (/^[▶✓] /.test(s)) return s.slice(0,2) + tr(s.slice(2));
    if (s.endsWith(' ›') && !s.startsWith('母亲（') && !s.startsWith('拿来对比')) return tr(s.slice(0,-2)) + ' ›';
    const fact = /^(.+)（([^；]+)；([^；]+)）$/.exec(s);
    if (fact) return tr(fact[1]) + ' (' + tr(fact[2]) + ' · ' + tr(fact[3]) + ')';
    if (s.includes('：') && s.endsWith('。') && !/^(如果生在|这段人生)/.test(s)) {
        return s.slice(0,-1).split('：').map(tr).join(' › ');
    }
    if (s.startsWith('你在') && s.endsWith('离开了这个世界。')) return tr(s.slice(2).replace('离开了这个世界','去世'));
    if (s.startsWith('你还没满')) return tr(s.slice(1).replace('离开了这个世界','去世'));
    if (s === '你中风了。') return tr('你中风了');
    if (s.includes('」　今天')) return tr(s.replace('」　今天','」今天'));
    if (s.startsWith('这段人生') && s.includes('　')) return s.split('　').map(tr).join(' · ');
    if (/^\d+年，你出生/.test(s)) return s.match(/[^。]+。/g).map(part => catalog[part] ? t(part) : matchTemplate(part)).join(' ');
    // Film captions and locations can contain compound entries with their own separators.
    const ageLine = /^(\d+岁)　(.+)$/.exec(s);
    if (ageLine && !s.includes('　实际')) return tr(ageLine[1])+' · '+tr(ageLine[2]);
    const home = ' · 父母的家 · 与家人一起生活';
    if (s.endsWith(home)) return tr(s.slice(0,-home.length))+' · '+tr(home.slice(3));
    if (s.includes(' · ') && !s.includes(' · 有人在') && !s.startsWith('走过 ')) return s.split(' · ').map(tr).join(' · ');
    if (s.includes(' → ')) return s.split(' → ').map(tr).join(' → ');
    if (s.includes('　') && !s.includes('　实际') && !s.startsWith('母亲（')) return s.split('　').map(tr).join('  ');
    if (/^\d+岁，.+。/.test(s)) return s.replace(/。(\d+岁，)/g,'。\n$1').split('\n').map(part => part.replace(/^(\d+岁)，(.*)$/, (_,a,b) => tr(a)+' · '+tr(b))).join(' ');
    for (const prefix of ['父母外出打工，跟着祖辈长大','家里供不起了，你离开了学校']) {
        if (s.startsWith(prefix) && s.length > prefix.length) return t(prefix)+' · '+tr(s.slice(prefix.length+1));
    }
    if (s.includes('，后来') && !s.includes('，后来去了')) {
        const [before, jobs] = s.slice(0,-1).split('，后来');
        const list = jobs.replace('种过地，也','务农、').replace(/做过|当/g,'').split(/，又|、/);
        return tr(before) + ' · ' + t('后来从事{0}', [list.map(tr).join(', ')]);
    }
    if (s.includes('；')) return s.split('；').map(tr).join(' · ');
    if (s.endsWith('并入了籍。')) return tr(s.slice(0,-1));
    if (s.endsWith('并入了籍')) return tr(s.slice(0,-4)) + ' · ' + tr('并入了籍');
    if (s.includes('，后来去了')) return s.split('，').map(tr).join(' · ');
    if (s.includes('↑') || s.includes('↓')) return s.replace(/([一-鿿]+?)(略?)([↑↓])/g, (_,k,small,a) => tr(k)+(small?'↘':a));
    if (s.startsWith('约¥')) return '≈'+s.slice(1);
    if (s.startsWith('当') && catalog[s.slice(1)]) return tr(s.slice(1));
    if (s.includes('：') && !/^(如果生在|这段人生|拿来对比)/.test(s)) return s.split('：').map(tr).join(' · ');
    if (/ {2,}/.test(s)) return s.split(/ {2,}/).map(tr).join(' · ');
    if (s.endsWith('。') && /^(后来去了|读到|没成年就失去了)/.test(s)) return tr(s.slice(0,-1));
    const match = matchTemplate(s);
    if (match !== s) return match;
    if (s.includes('，') || s.includes('；')) return s.split(/[，；]/).map(tr).join(' · ');
    if (s.endsWith('。')) return tr(s.slice(0,-1));
    if (/^[^（）]+（\d+—\d*）$/.test(s)) return tr(s.split('（')[0]) + ' (' + s.split('（')[1].slice(0,-1) + ')';
    return location(s) || s;
}
function matchTemplate(s) {
    for (const [key, pattern] of templates) {
        const m = pattern.exec(s);
        if (m) return t(key, m.slice(1).map(localizeText));
    }
    return s;
}
// Return a display copy only. Scene.paint, save and replay always use the source.
function localizeEngineOutput(output) {
    if (typeof output === 'string') return localizeText(output);
    if (Array.isArray(output)) return output.map(localizeEngineOutput);
    if (!output || typeof output !== 'object') return output;
    const result = {};
    for (const k of Object.keys(output)) {
        result[k] = ['id','cid','born','scene','card','opt','trail','effect'].includes(k) ? output[k] : localizeEngineOutput(output[k]);
    }
    return result;
}
module.exports = { init, languages, setLang, detectLang, getLang, t, localizeText, localizeCountry, localizeCity, localizeEngineOutput };
