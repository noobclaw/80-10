import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {homedir} from 'node:os'
import {resolve} from 'node:path'
import {dependency,git,read,write,json,zip,sha,cjk,sdkUrl,schemaUrl,configName,validateConfig} from './playgama_common.mjs'
import {compileCatalog} from './playgama_catalog.mjs'
import {atlas,landscape} from './playgama_art.mjs'

const esbuild=dependency('esbuild'),acorn=dependency('acorn')
const out='dist/playgama/'
const config=JSON.parse(read('playgama/'+configName))
validateConfig(config)
const report={head:git('rev-parse','HEAD'),compiler:esbuild.version,catalog:compileCatalog('playgama/generated'),
  schema:'passed',sourcemap:false,obfuscated:false,hashes:{}}
const forbidden={
  cjk,storage:/localStorage|sessionStorage|document\s*\.\s*cookie/i,
  debug:/console\s*\.|debugger|sourceMappingURL|\beval\b|new\s+Function|\batob\b|\bbtoa\b|cgWords|sitelock|location\.hostname/i,
  channels:/crazygames|taptap|window\.tap|createRewardedVideoAd|getOnlineBattleManager|StoreKit|App Store|Google Play|steampowered|256btc|xhs|233DS|adUnitId|gtag|googletagmanager|findahelpline|xiaohongshu|redminitool|\biap\b|tipping|voucher|redeem|purchase/i,
  links:/window\s*\.\s*open|<\s*(?:input|textarea|a\s+href)\b|(?:https?:)?\/\/[\w.-]+\.[a-z]+|fonts\.googleapis/i,
  private:/private key|api[_-]?key|secret[_-]?key|access[_-]?token|sk-[a-z0-9]{20}|AKIA[A-Z0-9]{16}|\.gemini|\.app\/Contents|\/Users\x2f/i
}
function scan(code) {
  const text=code.replaceAll(sdkUrl,'').replaceAll(schemaUrl,'').replaceAll('http://www.w3.org/2000/svg','')
  for(const [key,re] of Object.entries(forbidden)) {
    const match=text.match(re)
    assert(!match,key+' '+match?.[0]+' at '+match?.index)
  }
  return Object.fromEntries(Object.keys(forbidden).map(k=>[k,0]))
}
const html=read('playgama/index.html')
assert(html.split('<head>')[1].trimStart().startsWith('<script src="'+sdkUrl+'"></script>'))
const options={target:'es2020',legalComments:'none',sourcemap:false,charset:'ascii'}
const bundle=esbuild.buildSync({...options,entryPoints:['playgama/main.js'],bundle:true,write:false,format:'iife',tsconfigRaw:{}}).outputFiles[0].text
// esbuild leaves non-ASCII punctuation in regex literals.
scan(bundle)
const js=bundle.replace(/[^\x00-\x7f]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
acorn.parse(js,{ecmaVersion:2020})
const css=esbuild.transformSync(read('playgama/paper.css'),{...options,loader:'css'}).code
for(const file of fs.readdirSync('playgama/generated')) scan(read('playgama/generated/'+file))
const files={'index.html':html,'game.js':js,'paper.css':css,[configName]:JSON.stringify(config,null,2)+'\n','atlas.svg':atlas}
for(let n=0;n<4;n++) files['stage-'+n+'.svg']=landscape(n)
report.scan=scan(Object.values(files).join('\n'))
for(const [name,code] of Object.entries(files)) assert(!/[^\x00-\x7f]/.test(code),name+' non-ASCII')
fs.mkdirSync('dist',{recursive:true})
const tmp=fs.mkdtempSync('dist/.pg-audio-')
try {
  // Redirect only the original generator's destination, never write to the source tree.
  const python=process.env.PG_PYTHON || homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3'
  const generator=read('tools/xhs_audio.py')
  assert.match(generator,/^OUT = /m)
  execFileSync(python,['-B','-c',generator.replace(/^OUT = .*$/m,'OUT = Path("'+tmp+'")')])
  for(const file of ['bgm.mp3','award.wav','ending.wav','fate.wav','page.wav','spin.wav'])
    files[file.endsWith('.wav')?'sfx-'+file:file]=fs.readFileSync(tmp+'/'+file)
} finally { fs.rmSync(tmp,{recursive:true}) }
fs.mkdirSync(out,{recursive:true})
for(const [name,data] of Object.entries(files)) {
  assert.match(name,/^[a-z0-9-]+\.(html|css|js|json|svg|mp3|wav)$/)
  write(out+name,data)
  report.hashes[name]=sha(out+name)
}
assert.deepEqual(fs.readdirSync(out).sort(),Object.keys(files).sort())
execFileSync('python3',['-B','-c',`
import pathlib,sys,zipfile
root=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2],"w") as z:
 for f in sorted(root.iterdir()):
  z.writestr(zipfile.ZipInfo(f.name),f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(sys.argv[2]) as z:
 assert z.testzip() is None and sorted(z.namelist())==sorted(f.name for f in root.iterdir())
 assert all(z.read(f.name)==f.read_bytes() for f in root.iterdir())`,resolve(out),zip])
report.zip={path:zip,bytes:fs.statSync(zip).size,sha256:sha(zip),verified:true}
assert(report.zip.bytes<10_000_000)
json('dist/playgama-build-report.json',report)
process.stdout.write(JSON.stringify(report.zip)+'\n')
