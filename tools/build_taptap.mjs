import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { parse } from 'acorn'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const name = 'floating-life-h5',
  out = 'dist/' + name,
  zip = out + '.zip'
const read = (f) => fs.readFileSync(f, 'utf8')
const gates = [
  /render_game_to_text|advanceTime/i,
  /中国|美国|印度|日本|韩国|俄罗斯|乌克兰|以色列|巴勒斯坦|加沙|尼日利亚|巴西|德国|法国|英国|越南|泰国|印尼|菲律宾|北京|上海|广东|四川|浙江|江苏|山东|安徽|重庆|香港|澳门|台湾|世界银行|WDI|人口普查|统计局|地球|国际元|80亿|八十亿|177\s*国|34\s*省|户口|留守|中考|高考|考公|公务员|进厂|房贷|彩礼|强积金|文凭试|学测|公屋|养老金|医保|春运|国庆|战乱|难民|征兵|打仗|抑郁症|肺癌|胃癌|肝癌|乳腺癌|前列腺癌|车祸|夭折/i,
  /🎰|🎲|🃏|老虎机|拉霸|赌徒|赌博|高利贷|金拉杆|大满贯|安慰奖|滚轮|转盘|机柜|Gambler/i,
  /<input\b|<textarea\b|contenteditable|\bprompt\s*\(|adUnitId|App\s*Store|StoreKit|恢复购买|Game\s*Center|fonts\.googleapis|233leyuan|233xyx|MetaH5Ad|xhs|小红书|兑换码|\$0\.|¥\d|wss?:\/\/|https?:\/\//i,

  /WebSocket|RTCPeerConnection|RTCDataChannel|XMLHttpRequest|\bfetch\s*\(|\bimportScripts\b|\bInputField\b|真实人口|世界|现实地点|<iframe\b|(?:src|href)\s*=\s*["']\/\//i,
]
function gate(file, text) {
  for (const rule of gates) {
    const hit = rule.exec(text)
    if (hit) throw Error(file + ' 命中禁用项 ' + hit[0] + ' @ ' + hit.index)
  }
}
for (const f of fs.readdirSync('taptap').filter((f) => /\.(js|html|css)$/.test(f)))
  gate(f, read('taptap/' + f))
const heat = read('assets/scripts/Moments.js').match(/^function heat\(v\).*$/m)
assert(heat, 'heat function missing')
const result = await build({
  entryPoints: ['taptap/main.js'],
  write: false,
  bundle: true,
  target: ['es2017', 'chrome80', 'safari15'],
  minify: true,
  charset: 'utf8',
  format: 'iife',
  legalComments: 'none',
  tsconfigRaw: {},
  metafile: true,
  plugins: [
    {
      name: 'heat-only',
      setup(b) {
        b.onLoad({ filter: /\/Moments\.js$/ }, () => ({ contents: heat[0] + '\nmodule.exports={heat}' }))
      },
    },
  ],
})
for (const path of Object.keys(result.metafile.inputs))
  assert(/^(taptap\/[^/]+\.js|assets\/scripts\/(Scene|Moments)\.js)$/.test(path), path)
const script = result.outputFiles[0].text,
  html = read('taptap/index.html')
const files = { 'game.js': script, 'index.html': html, 'paper.css': read('taptap/paper.css') }
for (const [f, body] of Object.entries(files)) gate(f, body)
parse(script, { ecmaVersion: 2017 })
let inline = 0
for (const [, attr, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (/src/i.test(attr)) assert.equal(attr.trim(), 'src="game.js"')
  else {
    parse(body, { ecmaVersion: 5 })
    inline++
  }
}
for (const f of ['award.wav', 'bgm.mp3', 'ending.wav', 'fate.wav', 'page.wav', 'spin.wav']) {
  const data = fs.readFileSync('taptap/audio/' + f)
  assert(data.length > 1024)
  files['audio/' + f] = data
}
fs.mkdirSync(out + '/audio', { recursive: true })
for (const [file, data] of Object.entries(files)) {
  fs.writeFileSync(out + '/' + file, data)
  fs.chmodSync(out + '/' + file, 0o644)
}
const expected = Object.keys(files).sort()
assert.deepEqual(
  fs
    .readdirSync(out, { recursive: true })
    .filter((f) => f !== 'audio')
    .sort(),
  expected,
)
execFileSync('python3', [
  '-c',
  `
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from pathlib import Path
import sys
folder=Path(sys.argv[1])
with ZipFile(sys.argv[2],'w') as z:
 for f in sorted(folder.rglob('*')):
  if f.is_file():
   entry=ZipInfo(str(f.relative_to(folder.parent)),(2026,1,1,0,0,0))
   entry.external_attr=0o100644<<16
   z.writestr(entry,f.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
with ZipFile(sys.argv[2]) as z:
 assert z.testzip() is None
 for info in z.infolist():
  assert info.external_attr>>16==0o100644
  assert info.filename.isascii() and info.filename.startswith(folder.name+'/')
  assert z.read(info)==(folder.parent/info.filename).read_bytes()
`,
  out,
  zip,
])
const bytes = fs.statSync(zip).size
assert(bytes < 1500000)
const report = {
  name,
  screen_orientation: 1,
  files: expected.length,
  mode: '0644',
  inline,
  es2017: true,
  es5: true,
  forbiddenHits: 0,
  websocket: 0,
  rtc: 0,
  external: 0,
  js: Buffer.byteLength(script),
  unpacked: Object.values(files).reduce((sum, v) => sum + Buffer.byteLength(v), 0),
  bytes,
  sha256: createHash('sha256').update(fs.readFileSync(zip)).digest('hex'),
}
fs.mkdirSync('build/verify', { recursive: true })
fs.writeFileSync('build/verify/build.json', JSON.stringify(report, null, 2))
console.log(report)
