'use strict';
// T7 content of the home sections and dialogs (what the crawler cannot judge: is the right thing shown).
const L = require('./lib.cjs'), fs = require('fs'), path = require('path'), rows = [];
const ok = (id, size, what, pass, note = '') => { rows.push({ id, size, what, verdict: pass ? 'PASS' : 'FAIL', note }); console.log((pass ? 'PASS ' : 'FAIL ') + id + ' [' + size + '] ' + what + (note ? '\n        - ' + note : '')); };
(async () => {
    for (const size of ['m', 'd']) { const M = size === 'm';
        L.Ads.setTest(true); L.fakeNet('online'); L.setSeed(2); let app = L.boot(...L.SIZES[size]); await L.settle(); let col = L.collect(app), txt = L.labels(app, col);
        ok('C1', size, 'memorial wall: cards online', L.tappables(app, col).filter(i => i.card).length === (M ? 2 : 4), L.tappables(app, col).filter(i => i.card).length + ' cards');
        ok('C2', size, 'people table: 6 rows with simulated and real numbers', txt.filter(s => /^[\d.]+%　实际[\d.]+%$/.test(s)).length === 6 && txt.filter(s => /^[\d.]+岁　实际[\d.]+岁$/.test(s)).length === 6);
        const pct = txt.filter(s => /^\d+\.\d%$/.test(s)); ok('C3', size, 'birth shares: 9 places with a percentage', pct.length === 9, pct.join(' '));
        ok('C4', size, 'online line and daily theme', txt.some(s => s.startsWith('● 此刻有 37 人')) && txt.some(s => s.includes('今日主题')));
        L.tap(app, '查看全部177'); { let n = 0, pg = 1; for (; pg < 40; pg++) { n += (L.labels(app).find(s => s.includes('US
        L.tap(app, '关于 ›'); ok('C6', size, 'top button opens the about text', L.modalTitle(app) === '关于「80亿分之一」'); L.tap(app, '知道了', true);
        L.tap(app, '更新说明'); const notes = L.labels(app).join(' '), ver = JSON.parse(fs.readFileSync(path.join(L.root, 'package.json'), 'utf8')).version, D = L.Data.default || L.Data; ok('C7', size, 'update notes match the data', notes.includes('世界 ' + D.countries.length + ' 个地区') && notes.includes('中国 ' + D.china.length + ' 个省级地区'), `notes say "${(notes.match(/世界 \d+ 个地区[^·]*统计/) || [''])[0]}"; data has ${D.countries.length} / ${D.china.length}; notes version ${(notes.match(/V[\d.]+/) || [''])[0]}, package.json ${ver}`); L.tap(app, '知道了', true);
        L.tap(app, '如果你正难受'); ok('C8', size, 'help dialog has the hotline numbers', /12356/.test(L.labels(app).join(' ')) && /120/.test(L.labels(app).join(' '))); L.tap(app, '知道了', true);
        L.tap(app, '♪ 轻柔的音乐'); ok('C9', size, 'music toggle stores its state and says so', L.cc.__store.get('one-life.music') === 'off' && L.labels(app).includes('背景音乐已关闭。')); L.tap(app, '知道了', true);
        // offline home
        L.fakeNet('offline'); app = L.boot(...L.SIZES[size]); await L.settle(); txt = L.labels(app);
        ok('C10', size, 'offline home: wall, table and online line degrade to text', txt.includes('现在连不上。不联网也可以照常开始自己的一生。') && txt.includes('现在连不上，这张表暂时空着。') && txt.includes('每一段走完的人生，都会留在这里。') && !L.tappables(app).some(i => i.card));
        L.tap(app, '别人的 ›'); await L.settle(); ok('C11', size, 'offline 别人的人生 dialog', L.labels(app).some(s => s.startsWith('现在连不上。')) && L.has(app, '返回'), L.has(app, '随机遇见一段') ? 'the 随机遇见一段 button is still shown offline; pressing it uses up a free view and does nothing' : ''); L.tap(app, '返回', true);
        // empty server
        L.fakeNet('online'); L.Net.default.list = async () => ({ list: [], next: null }); L.Net.default.stats = async () => ({ lives: 0, top: [] }); app = L.boot(...L.SIZES[size]); await L.settle(); txt = L.labels(app);
        ok('C12', size, 'empty server: wall and table say so', txt.includes('还没有人留下走完的一生。你可以是第一个。') && txt.includes('还没有人走完一生。数字会在这里慢慢长出来。'));
        // people table with missing real numbers, long place name
        L.fakeNet('online'); L.Net.default.stats = async () => ({ top: [{ name: '圣文森特和格林纳丁斯', share: 100, realShare: null, meanAge: 100.5, realLe: null }, { name: '波斯尼亚和黑塞哥维那', share: 12.34, realShare: 12.34, meanAge: 88.8, realLe: 77.7 }] }); app = L.boot(...L.SIZES[size]); await L.settle(); col = L.collect(app);
        const bad = L.checks(app, col).filter(c => ['shrunk', 'overlap'].includes(c.check)); ok('C13', size, 'people table with long names and missing real values', L.labels(app, col).includes('100%　实际—') && !bad.length, bad.map(b => b.check + ': ' + b.text + ' ' + b.detail).join(' ; '));
        // memorial card with long name / headline
        const S = L.buildSample(); L.Net.default.list = async () => ({ list: S.slice(0, 4).map(({ code, ...r }, i) => ({ ...r, name: i ? r.name : 'Oluwaseun Chukwuemeka-Adeyemi', headline: '在三个国家之间搬了五次家、做了大半辈子农活又进厂的人生', bornName: '圣文森特和格林纳丁斯', flowers: 12345 })), next: null }); app = L.boot(...L.SIZES[size]); await L.settle(); col = L.collect(app);
        const b2 = L.checks(app, col).filter(c => ['shrunk', 'overlap', 'text-leaves-card'].includes(c.check)); ok('C14', size, 'memorial card with a long name, long headline, 5-digit flowers', !b2.length, b2.map(b => b.check + ': "' + b.text + '" ' + b.where + ' ' + b.detail).join(' ; ')); if (b2.length && process.argv[2] === 'shots') L.draw(app, size + '-card-long-text', true);
    }
    fs.writeFileSync(path.join(__dirname, 'out', 'content.json'), JSON.stringify(rows, null, 1)); process.exit(0);
})().catch(e => { console.error('CONTENT FAILED', e); process.exit(1); });
)) || '').split('\n').length; if (!L.has(app, '下一页')) break; L.tap(app, '下一页'); } ok('C5', size, 'country list pages through all places', n === (L.Data.default || L.Data).countries.length, n + ' lines on ' + pg + ' pages'); } L.tap(app, '返回', true);
        L.tap(app, '重看'); const body = L.labels(app).filter(s => s.includes('十段')).join(' / '); ok('C6', size, 'top button "80亿分之一  重看 ›" (rewatch)', false, `opens a text dialog only: "${body}" — nothing is replayed and no "ten lives" sequence exists anywhere in this build`); L.tap(app, '知道了', true);
        L.tap(app, '更新说明'); const notes = L.labels(app).join(' '), ver = JSON.parse(fs.readFileSync(path.join(L.root, 'package.json'), 'utf8')).version, D = L.Data.default || L.Data; ok('C7', size, 'update notes match the data', notes.includes('世界 ' + D.countries.length + ' 个地区') && notes.includes('中国 ' + D.china.length + ' 个省级地区'), `notes say "${(notes.match(/世界 \d+ 个地区[^·]*统计/) || [''])[0]}"; data has ${D.countries.length} / ${D.china.length}; notes version ${(notes.match(/V[\d.]+/) || [''])[0]}, package.json ${ver}`); L.tap(app, '知道了', true);
        L.tap(app, '如果你正难受'); ok('C8', size, 'help dialog has the hotline numbers', /12356/.test(L.labels(app).join(' ')) && /120/.test(L.labels(app).join(' '))); L.tap(app, '知道了', true);
        L.tap(app, '♪ 轻柔的音乐'); ok('C9', size, 'music toggle stores its state and says so', L.cc.__store.get('one-life.music') === 'off' && L.labels(app).includes('背景音乐已关闭。')); L.tap(app, '知道了', true);
        // offline home
        L.fakeNet('offline'); app = L.boot(...L.SIZES[size]); await L.settle(); txt = L.labels(app);
        ok('C10', size, 'offline home: wall, table and online line degrade to text', txt.includes('现在连不上。不联网也可以照常开始自己的一生。') && txt.includes('现在连不上，这张表暂时空着。') && txt.includes('每一段走完的人生，都会留在这里。') && !L.tappables(app).some(i => i.card));
        L.tap(app, '众生'); await L.settle(); ok('C11', size, 'offline 别人的人生 dialog', L.labels(app).some(s => s.startsWith('现在连不上。')) && L.has(app, '返回'), L.has(app, '随机遇见一段') ? 'the 随机遇见一段 button is still shown offline; pressing it uses up a free view and does nothing' : ''); L.tap(app, '返回', true);
        // empty server
        L.fakeNet('online'); L.Net.default.list = async () => ({ list: [], next: null }); L.Net.default.stats = async () => ({ lives: 0, top: [] }); app = L.boot(...L.SIZES[size]); await L.settle(); txt = L.labels(app);
        ok('C12', size, 'empty server: wall and table say so', txt.includes('还没有人留下走完的一生。你可以是第一个。') && txt.includes('还没有人走完一生。数字会在这里慢慢长出来。'));
        // people table with missing real numbers, long place name
        L.fakeNet('online'); L.Net.default.stats = async () => ({ top: [{ name: '圣文森特和格林纳丁斯', share: 100, realShare: null, meanAge: 100.5, realLe: null }, { name: '波斯尼亚和黑塞哥维那', share: 12.34, realShare: 12.34, meanAge: 88.8, realLe: 77.7 }] }); app = L.boot(...L.SIZES[size]); await L.settle(); col = L.collect(app);
        const bad = L.checks(app, col).filter(c => ['shrunk', 'overlap'].includes(c.check)); ok('C13', size, 'people table with long names and missing real values', L.labels(app, col).includes('100%　实际—') && !bad.length, bad.map(b => b.check + ': ' + b.text + ' ' + b.detail).join(' ; '));
        // memorial card with long name / headline
        const S = L.buildSample(); L.Net.default.list = async () => ({ list: S.slice(0, 4).map(({ code, ...r }, i) => ({ ...r, name: i ? r.name : 'Oluwaseun Chukwuemeka-Adeyemi', headline: '在三个国家之间搬了五次家、做了大半辈子农活又进厂的人生', bornName: '圣文森特和格林纳丁斯', flowers: 12345 })), next: null }); app = L.boot(...L.SIZES[size]); await L.settle(); col = L.collect(app);
        const b2 = L.checks(app, col).filter(c => ['shrunk', 'overlap', 'text-leaves-card'].includes(c.check)); ok('C14', size, 'memorial card with a long name, long headline, 5-digit flowers', !b2.length, b2.map(b => b.check + ': "' + b.text + '" ' + b.where + ' ' + b.detail).join(' ; ')); if (b2.length && process.argv[2] === 'shots') L.draw(app, size + '-card-long-text', true);
    }
    fs.writeFileSync(path.join(__dirname, 'out', 'content.json'), JSON.stringify(rows, null, 1)); process.exit(0);
})().catch(e => { console.error('CONTENT FAILED', e); process.exit(1); });
