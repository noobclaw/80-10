'use strict';
// 简体转繁体的对照表。由 tools/make-hant.py 用 OpenCC（s2twp）从游戏里实际出现的文字生成，不要手改。
// chars：单字对照（'简繁简繁…' 两个一组）；phrases：一简对多繁时按词决定的写法，长的优先。
// complete 为 false 时游戏里不出现语言切换，避免出现半简半繁的画面。
Object.defineProperty(exports, '__esModule', { value: true });
const table = { complete: false, chars: '', phrases: {} };
let map = null, keys = null;
function convert(text) {
    if (!table.complete || !text) return text;
    if (!map) { map = new Map(); for (let i = 0; i + 1 < table.chars.length; i += 2) map.set(table.chars[i], table.chars[i + 1]); keys = Object.keys(table.phrases).sort((a, b) => b.length - a.length); }
    let out = '', i = 0; const s = String(text);
    outer: while (i < s.length) {
        for (const k of keys) if (s.startsWith(k, i)) { out += table.phrases[k]; i += k.length; continue outer; }
        out += map.get(s[i]) || s[i]; i++;
    }
    return out;
}
exports.table = table; exports.convert = convert; exports.ready = () => table.complete;
exports.default = { table, convert, ready: () => table.complete };
