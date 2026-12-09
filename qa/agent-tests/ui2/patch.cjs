'use strict';
// One-off: adapts the round-1 harness copies in this folder to the round-2 UI (new labels, scaled dialogs, new checks).
const fs = require('fs'), path = require('path');
function patch(file, reps) { const p = path.join(__dirname, file); let s = fs.readFileSync(p, 'utf8'); for (const [a, b, all] of reps) { if (a instanceof RegExp) { if (!a.test(s)) throw new Error(file + ': no match ' + a); s = s.replace(a, b); } else { if (!s.includes(a)) throw new Error(file + ': no match ' + a.slice(0, 60)); s = all ? s.split(a).join(b) : s.replace(a, b); } } fs.writeFileSync(p, s); }
const lineWith = key => new RegExp('^.*' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '.*$', 'm');
patch('cc-stub.cjs', [["setPosition(x, y) { this.x = x; this.y = y || 0; }", "setPosition(x, y) { this.x = x; this.y = y || 0; } setScale(x, y) { this.sx = x; this.sy = y == null ? x : y; }"]]);
patch('lib.cjs', [
  ["function boot(w, h, keepStore = false) { cc.__frame.width = w; cc.__frame.height = h; if (!keepStore) cc.__store.clear();", "function boot(w, h, keepStore = false) { cc.__frame.width = w; cc.__frame.height = h; if (!keepStore) { cc.__store.clear(); cc.__store.set('one-life.privacy', 'yes'); }"],
  ["const walk = (n, ax, ay, layer, parentItem) => {\n        ax += n.x; ay += n.y;", "const walk = (n, ax, ay, layer, parentItem, sc = 1) => {\n        ax += n.x * sc; ay += n.y * sc; sc *= (n.sx || 1);"],
  ["const x = ax + W / 2 - t.ax * t.width, y = VH / 2 - ay - (1 - t.ay) * t.height, it = { node: n, layer, x, y, w: t.width, h: t.height,", "const x = ax + W / 2 - t.ax * t.width * sc, y = VH / 2 - ay - (1 - t.ay) * t.height * sc, it = { node: n, layer, x, y, w: t.width * sc, h: t.height * sc, sc,"],
  ["for (const c of n.children) walk(c, ax, ay, layer, parentItem); return; }", "for (const c of n.children) walk(c, ax, ay, layer, parentItem, sc); return; }"],
  ["it.tx = l.horizontalAlign === 1 ? x + (t.width - tw) / 2 : l.horizontalAlign === 2 ? x + t.width - tw : x; it.ty = y + (l.verticalAlign === 1 ? (t.height - th) / 2 : l.verticalAlign === 2 ? t.height - th : 0); it.tw = tw; it.th = th; }", "it.tx = x + sc * (l.horizontalAlign === 1 ? (t.width - tw) / 2 : l.horizontalAlign === 2 ? t.width - tw : 0); it.ty = y + sc * (l.verticalAlign === 1 ? (t.height - th) / 2 : l.verticalAlign === 2 ? t.height - th : 0); it.tw = tw * sc; it.th = th * sc; }"],
  ["for (const c of n.children) walk(c, ax, ay, layer, me);", "for (const c of n.children) walk(c, ax, ay, layer, me, sc);"],
  ["const BAD = /undefined|NaN|null|\\[object|原站|原作|1in8b|韩/i;", "const BAD = /undefined|NaN|null|\\[object|原站|原作|1in8b|纪录|相簿|机率|快转|珍藏|追思馆|众生|[\\uAC00-\\uD7AF\\u1100-\\u11FF\\u3130-\\u318F\\u3040-\\u30FF]/i;\nconst LATIN_OK = /US\\$|GDP|PPP|TapTap|V\\d|AI/g;\nfunction latinText(app, col = collect(app)) { return col.items.filter(i => i.kind === 'label' && /[A-Za-z]/.test(i.text.replace(LATIN_OK, ''))).map(i => i.text.slice(0, 70)); }\nfunction next(app) { const b = tappables(app).find(i => /^下(一)?个抉择/.test(i.text || '')); if (!b) throw new Error('no reachable button: next decision'); tapItem(b); }\nfunction tail(col) { return col.pageH - Math.max(0, ...col.items.filter(i => i.layer === 'page' && !i.swallow && i.kind !== 'other' && !(i.kind === 'panel' && i.w >= col.W && i.h >= col.pageH)).map(i => i.y + i.h)); }"],
  ["checks, badText, BAD,", "checks, badText, BAD, latinText, next, tail, inter,"],
]);
const NEXT = [/L\.tap\((\w+), '下一个'\)/g, 'L.next($1)'];
patch('crawl.cjs', [NEXT,
  ["'提供意见', '更新说明', '家人与生活', '身份纪录'", "'意见反馈', '更新说明', '家人与生活', '身份记录', '关于「80亿分之一」', '没有看完', '没能打开', '已经献过了', '没有送到'"],
  ["if (t === '过去的人生') return 'archive:' + (lab.length > 1 ? 'list' : 'empty');", "const pgOf = () => { const pg = (txt.find(s => /^\\d+ \\/ \\d+/.test(s)) || '1 / 1').match(/^(\\d+) \\/ (\\d+)/), a = +pg[1], b = +pg[2]; return b === 1 ? 'only' : a === 1 ? 'first' : a === b ? 'last' : 'mid'; };\n    if (t === '开始之前' || t === '隐私政策') return 'privacy:' + t; if (t === '我走过的人生') return 'archive:' + (lab.length > 1 ? pgOf() : 'empty');"],
  ["if (/个国家与地区$/.test(t)) return 'countries';", "if (/个国家与地区$/.test(t)) return 'countries:' + pgOf();"],
  ["/回到最后一个抉择/", "/从最后一个抉择重新走/"],
  ["for (let i = 0; i < 5; i++) { await birth(app)", "for (let i = 0; i < 6; i++) { await birth(app)"],
  ["const b = L.badText(app, col); if (b.length) out.badText[sg] = [...new Set(b)].slice(0, 20);", "const b = L.badText(app, col); if (b.length) out.badText[sg] = [...new Set(b)].slice(0, 20); const lt = L.latinText(app, col); if (lt.length) out.latin = [...new Set([...(out.latin || []), ...lt])].slice(0, 60); out.maxTail = Math.max(out.maxTail || 0, app.screen === 'result' ? Math.round(L.tail(col)) : 0);"],
]);
patch('play.cjs', [
  ["else { act('下一个'); out.stats.nextTaps++; }", "else { trail.push('next'); L.next(app); out.stats.nextTaps++; }"],
  ["'换一次出生'", "'另一种出生'", true], ["'身份纪录'", "'身份记录'"], ["'追思馆'", "'我走过的人生'"],
  ["maxChoices: 0,", "maxChoices: 0, young: 0, adResultChecked: 0, maxTail: 0, sens: 0, sensIds: {}, backOffered: 0, latin: [], badNames: [],"],
  ["    return col;\n}", "    if (app.s) for (const nm of [app.s.name, ...(app.s.peers || []).map(p => p.name)]) if (/[A-Za-z\\uAC00-\\uD7AF\\u3040-\\u30FF]/.test(String(nm)) && out.stats.badNames.length < 30 && !out.stats.badNames.includes(nm)) out.stats.badNames.push(nm);\n    for (const t of L.latinText(app, col)) if (out.stats.latin.length < 30 && !out.stats.latin.includes(t)) out.stats.latin.push(t);\n    return col;\n}"],
  ["if (title !== s.pending.title) throw", "{ const sm = /^(care|flee|ill-|resettle|reflect)/.exec(String(s.pending.id)); if (sm) { out.stats.sens++; out.stats.sensIds[sm[1]] = (out.stats.sensIds[sm[1]] || 0) + 1; if (back) fail(life, 'take-back ad button inside decision ' + s.pending.id, trail); } if (back) out.stats.backOffered++; }\n                    if (title !== s.pending.title) throw"],
  ["if (style === 2 && size === 'm' && life % 2 === 0) { act('⋯', true);", "if (style === 2 && life % 2 === 0) { if (size === 'm') act('⋯', true);"],
  ["if (ads === 'on' && !adBtn.some(t => /同样的出生再活一次/.test(t))) fail(life, 'relive button missing with ads on', trail);",
   "{ const adIt = L.tappables(app, col).filter(t => /看一段视频/.test(t.text)), memBottom = Math.max(...col.items.filter(i => i.layer === 'page' && i.kind === 'label' && !i.parent).map(i => i.y));\n              if (s.age < 6) { out.stats.young++; if (adIt.length) fail(life, 'ad buttons on the result page of a life that ended at age ' + s.age + ': ' + adBtn.join(','), trail); }\n              else if (ads === 'on') { if (!adBtn.some(t => /同样的出生再活一次/.test(t))) fail(life, 'relive button missing with ads on', trail); for (const b of adIt) if (b.y < memBottom) fail(life, 'ad button above memorial content: ' + b.text + ' y=' + Math.round(b.y) + ' memorial text down to ' + Math.round(memBottom), trail); out.stats.adResultChecked++; }\n              out.stats.maxTail = Math.max(out.stats.maxTail, Math.round(L.tail(col))); }"],
]);
patch('layout.cjs', [NEXT, ["'珍藏'", "'我走过的 ›'", true], ["'众生'", "'别人的 ›'", true], ["'提供意见'", "'意见反馈'"], ["['简体中文', 'home + info(language)'], ['重看', 'home + info(rewatch)']", "['关于 ›', 'home + info(about)'], ['隐私政策', 'home + privacy']"], ["['返回', '知道了'].includes(t.text)); L.tapItem(close);", "['返回', '知道了', '同意联网'].includes(t.text)); L.tapItem(close); await L.settle();"], ["'身份纪录'", "'身份记录'"], ["'追思馆'", "'我走过的人生'"]]);
patch('content.cjs', [
  [lineWith("ok('C5'"), "        L.tap(app, '查看全部177'); { let n = 0, pg = 1; for (; pg < 40; pg++) { n += (L.labels(app).find(s => s.includes('US$')) || '').split('\\n').length; if (!L.has(app, '下一页')) break; L.tap(app, '下一页'); } ok('C5', size, 'country list pages through all places', n === (L.Data.default || L.Data).countries.length, n + ' lines on ' + pg + ' pages'); } L.tap(app, '返回', true);"],
  [lineWith("ok('C6'"), "        L.tap(app, '关于 ›'); ok('C6', size, 'top button opens the about text', L.modalTitle(app) === '关于「80亿分之一」'); L.tap(app, '知道了', true);"],
  ["L.tap(app, '众生')", "L.tap(app, '别人的 ›')"],
]);
console.log('patched');
