import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { parseEnv } from 'node:util'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import path from 'node:path'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const require = createRequire(import.meta.url)
const dep = (name) => require(require.resolve(name, { paths: [process.cwd(), '../doodleboo-233'] }))
const read = (f) => fs.readFileSync(f, 'utf8')
const local = '.233-agent/publish.env'
const env = { ...(fs.existsSync(local) ? parseEnv(read(local)) : {}), ...process.env }
const value = (k) => (env['GAME_233_' + k] || '').trim()
const config = {
  gameId: value('ID'),
  appKey: value('APP_KEY'),
  cpId: value('CP_ID'),
  gamePackageName: value('PKG'),
  leaderboardId: value('RANK_ID'),
  isLandscape: false,
}
const out = 'dist/p233-staging',
  zip = 'dist/g05-80-10-233.zip'
fs.mkdirSync(out + '/audio', { recursive: true })
const write = (name, content) => {
  const file = out + '/' + name
  fs.writeFileSync(file, content)
  fs.chmodSync(file, 0o644)
}
function replace(body, a, b) {
  assert.equal(body.split(a).length, 2, a)
  return body.replace(a, () => b)
}
// Hook the channel items in memory. The shared simulation and data stay read-only.
let engine = read('assets/scripts/Engine.js')
for (const [a, b] of [
  [
    '    return s;\n}\nexports.newPerson',
    "    require('./bonus').apply(s,options.gifts);\n    return s;\n}\nexports.newPerson",
  ],
  [
    '    if (s.age < 15) childhood(s);',
    "    require('./bonus').explore(s,offer,option);\n    if (s.age < 15) childhood(s);",
  ],
  ['o.era || 0]));', 'o.era || 0].concat(o.gifts ? [o.gifts] : [])));'],
  ['v.length !== 14', '(v.length !== 14 && !(v.length === 15 && int(v[14],1,3)))'],
  ['newPerson({ seed: v[1]', 'newPerson({ gifts: v[14], seed: v[1]'],
])
  engine = replace(engine, a, b)
const cn = JSON.parse(read('data/china/provinces.json'))
const data = read('delivery/Data.js')
const stats = JSON.parse(data.split('module.exports = ')[1].trim().replace(/;$/, ''))
assert.equal(stats.countries.length, 177)
assert.equal(stats.china.length, 34)
assert.deepEqual(new Set(stats.china.map((p) => p.ko)), new Set(cn.provinces.map((p) => p.name)))
const moments = read('assets/scripts/Moments.js').split('function exportEnding(')
assert.equal(moments.length, 2)
const modules = {
  'Engine.js': engine,
  'Data.js': data,
  'Moments.js': moments[0] + 'module.exports={heat,endingCanvas};',
  'national.json': JSON.stringify(cn.national.le2020),
  'bonus': replace(read('p233/bonus.js'), '为家乡的星星画一张地图', '画下家乡的星空'),
}
for (const name of ['Scene.js', 'Hant.js']) modules[name] = read('assets/scripts/' + name)
const bundle = await dep('esbuild').build({
  entryPoints: ['p233/main.js'],
  write: false,
  bundle: true,
  format: 'iife',
  charset: 'utf8',
  minify: true,
  target: ['es2017', 'chrome80', 'safari15'],
  legalComments: 'none',
  tsconfigRaw: {},
  plugins: [
    {
      name: 'game-inputs',
      setup(build) {
        build.onResolve({ filter: /^\.\// }, ({ path: p }) =>
          Object.hasOwn(modules, p.slice(2)) ? { path: p.slice(2), namespace: 'game' } : undefined,
        )
        build.onLoad({ filter: /.*/, namespace: 'game' }, ({ path: p }) => ({
          contents: modules[p],
          resolveDir: path.resolve('p233'),
          loader: p.endsWith('.json') ? 'json' : 'js',
        }))
      },
    },
  ],
})
const js = bundle.outputFiles[0].text
const html = replace(
  read('p233/index.html'),
  '/*233-config*/{}',
  '/*233-config*/' + JSON.stringify(config).replaceAll('<', '\\u003c'),
)
const css = read('p233/paper.css')
dep('acorn').parse(js, { ecmaVersion: 2017 })
dep('acorn').parse(html.split('<script>')[1].split('</script>')[0], { ecmaVersion: 5 })
const release = js + html + css
if (/world-points|BirthPoints|点阵地图|出生概率图|百年人生地图/.test(release))
  throw Error('Geographic display in 233 release')
// Also reject anonymous normalized point clouds and keyed city pairs after minification.
if (/地图|经纬度|\b(?:lat|lng|lon|latitude|longitude|coordinates)\b|(?:\[0?\.\d+,0?\.\d+\],){4}|\b[A-Z]{3}:\[0?\.\d+,0?\.\d+\]/i.test(release))
  throw Error('Geographic data in 233 release')
const bad =
  /xhs|评论区|分享笔记|兑换码|关注领礼|赞赏作者|更多游戏|<input\b|<textarea\b|contenteditable|\bprompt\s*\(|saveCloudSave|adUnitId|\.pay\s*\(|render_game_to_text|advanceTime|\bmock\b|\bdebugger\b/i
if (bad.test(release)) throw Error('Forbidden content in release')
write('game.js', js)
write('index.html', html)
write('paper.css', css)
for (const file of ['bgm.mp3', 'award.wav', 'ending.wav', 'page.wav', 'spin.wav', 'fate.wav'])
  write('audio/' + file, fs.readFileSync('p233/audio/' + file))
execFileSync(
  'python3',
  [
    '-c',
    `
import sys,zipfile,hashlib
from pathlib import Path
root,archive=map(Path,sys.argv[1:])
files=sorted(p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file())
assert len(files)==9
with zipfile.ZipFile(archive,'w') as z:
 for name in files:
  assert name.isascii() and (root/name).stat().st_mode&0o777==0o644
  item=zipfile.ZipInfo(name)
  item.create_system=3
  item.external_attr=0o100644<<16
  z.writestr(item,(root/name).read_bytes(),zipfile.ZIP_DEFLATED,9)
with zipfile.ZipFile(archive) as z:
 assert z.testzip() is None and z.namelist()==files
 for i in z.infolist():
  assert i.external_attr>>16==0o100644 and z.read(i)==(root/i.filename).read_bytes()
  print(i.filename,i.file_size,'0644')
print(archive,archive.stat().st_size,hashlib.sha256(archive.read_bytes()).hexdigest())
`,
    out,
    zip,
  ],
  { stdio: 'inherit' },
)
console.log('ES2017 + ES5 boot OK, configured fields:', Object.values(config).filter(Boolean).length)
