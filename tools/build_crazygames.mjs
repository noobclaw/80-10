import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {homedir} from 'node:os'
import {resolve} from 'node:path'
import {dep,read,write,sha,head,zip,cjk,sdkURL,ffmpeg} from './crazygames_common.mjs'
import {compileCatalog} from './crazygames_catalog.mjs'
import {atlas,landscape} from './crazygames_art.mjs'

const esbuild=dep('esbuild'), acorn=dep('acorn')
const report={head,sourcemap:false,minified:true,compiler:esbuild.version,catalog:compileCatalog(),targets:{}}
const output='dist/crazygames-'
fs.mkdirSync('dist',{recursive:true})
const tmp=fs.mkdtempSync('dist/crazygames-audio-')
// Run the original score unchanged, redirecting only its output directory.
const python=process.env.CG_PYTHON || homedir()+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3'
execFileSync(python,['-B','-c',read('tools/xhs_audio.py').replace(/^OUT = .*$/m,'OUT = Path("'+tmp+'")')],{env:{...process.env,FFMPEG:ffmpeg}})

function scan(code,basic,qa) {
  const checks={
    cjk,console:/console\s*\.\s*log/,dynamic:/\beval\s*\(|new\s+Function\b/,
    legacy:/window\.tap\b|TapTap|StoreKit|App Store|Google Play|Game Center|Restore Purchases|xhs|xiaohongshu|233DS|MetaH5Ad|redminitool|createRewardedVideoAd|getOnlineBattleManager|\b(?:Ads|Net)\.js|voucher|redeem|tipping|[¥￥]/i,
    links:/https?:\/\/|href=["']\/\/|findahelpline|fonts\.googleapis|window\.open\(/i,
    secrets:/private key|api[_-]?key|secret[_-]?key|access[_-]?token|sk-[a-z0-9]{20}|AKIA[A-Z0-9]{16}|192\.168\.|\.internal\b/i,
    debug:/sourceMappingURL|debugger\b|advanceTime/,
    ...(!qa && {hook:/render_game_to_text/}),
    ...(basic && {requestAd:/requestAd|Fate Reroll|Watch ad|rewarded|midgame/})
  }
  const text=code.replace(sdkURL,'').replaceAll('http://www.w3.org/2000/svg','')
  for (const [name,re] of Object.entries(checks)) assert.doesNotMatch(text,re,name+' '+text.match(re)?.[0])
  return Object.fromEntries(Object.keys(checks).map(k=>[k,0]))
}

// Acorn processes the tree-shaken entry only. Exclude generated data tables
// and hot loop property access. Strings are decoded just once during boot.
function protect(js) {
  const strings=new Map(), edits=[]
  const index=s=>{ if(!strings.has(s)) strings.set(s,strings.size); return 'cgWords['+strings.get(s)+']' }
  function visit(n,p) {
    if(!n || typeof n!=='object') return
    if(n.type==='Literal' && typeof n.value==='string' && n.value.length>=3 && p?.key!==n)
      edits.push([n.start,n.end,index(n.value)])
    if(n.type==='TemplateLiteral' && p.type!=='TaggedTemplateExpression') {
      for(const q of n.quasis) if(q.value.cooked?.length>=3) edits.push([q.start,q.end,'${'+index(q.value.cooked)+'}'])
    }
    if(n.type==='MemberExpression' && !n.computed && /^(?:CrazyGames|SDK|init|game|data|settings|muteAudio|addSettingsChangeListener|requestAd|hostname|localStorage)$/.test(n.property.name))
      edits.push([n.object.end,n.end,(n.optional?'?.':'')+'['+index(n.property.name)+']'])
    for(const child of Object.values(n)) visit(child,n)
  }
  const tree=acorn.parse(js,{ecmaVersion:'latest'})
  // esbuild isolates generated CommonJS modules in initial wrapper factories.
  const boundary=js.indexOf("crazygames.com")
  assert.ok(boundary>0)
  const body=tree.body[0].expression.callee.body.body
  for(const node of body) if(node.end>boundary && node.type!=='VariableDeclaration') visit(node)
  for(const [a,b,replacement] of edits.sort((a,b)=>b[0]-a[0])) js=js.slice(0,a)+replacement+js.slice(b)
  assert.ok(strings.size>60 && strings.has('crazygames.com') && strings.has('Available only on CrazyGames'))
  const encoded=Buffer.from(JSON.stringify([...strings.keys()])).toString('base64')
  const code='(()=>{const cgWords=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob("'+encoded+'"),c=>c.charCodeAt(0))));'+js+'})();'
  acorn.parse(code,{ecmaVersion:'latest'})
  return {code,count:strings.size}
}

for (const target of ['basic','qa','full-qa']) {
  const path=output+target, basic=target!=='full-qa', local=target!=='basic', qa=target==='qa'
  fs.rmSync(path,{recursive:true,force:true})
  fs.mkdirSync(path)
  const put=(name,text)=>write(path+'/'+name,text)
  const options={minify:true,sourcemap:false,legalComments:'none',target:'es2020',charset:'utf8'}
  const raw=esbuild.buildSync({...options,entryPoints:['crazygames/main.js'],bundle:true,write:false,format:'iife',tsconfigRaw:{},
    define:{BASIC_LAUNCH:String(basic),ALLOW_LOCALHOST:String(local),READ_ONLY_QA:String(qa)}}).outputFiles[0].text
  scan(raw,basic,qa)
  const protectedJS=protect(raw)
  put('game.js',protectedJS.code)
  put('index.html',read('crazygames/index.html'))
  put('paper.css',esbuild.transformSync(read('crazygames/paper.css'),{...options,loader:'css'}).code)
  put('atlas.svg',atlas)
  for(let i=0;i<4;i++) put('stage-'+i+'.svg',landscape(i))
  for(const file of fs.readdirSync(tmp)) fs.copyFileSync(tmp+'/'+file,path+'/'+(file.endsWith('.wav')?'sfx-':'')+file)
  const files=fs.readdirSync(path).sort(), nested=files.filter(f=>!fs.statSync(path+'/'+f).isFile()).length
  const bytes=files.reduce((sum,f)=>sum+fs.statSync(path+'/'+f).size,0)
  assert.equal(nested,0)
  assert.ok(files.length<=15 && bytes<=5e6 && files.includes('index.html') && files.every(f=>/^[a-z0-9-]+\.(js|css|svg|html|mp3|wav)$/.test(f)))
  const code=files.filter(f=>/\.(svg|js|css|html)$/.test(f)).map(f=>read(path+'/'+f)).join('\n')
  assert.ok(code.includes('<script src="'+sdkURL+'"></script>'))
  report.targets[target]={basic,local,qa,nested,bytes,files,maps:0,encoded:protectedJS.count,...scan(code,basic,qa),
    hashes:Object.fromEntries(files.map(f=>[f,sha(path+'/'+f)]))}
}
fs.rmSync(tmp,{recursive:true})
execFileSync('/usr/bin/python3',['-B','-c',`import pathlib,zipfile
root=pathlib.Path("dist/crazygames-basic")
with zipfile.ZipFile("${zip}","w") as z:
 for f in sorted(root.iterdir()):
  z.writestr(zipfile.ZipInfo(f.name),f.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile("${zip}") as z:
 assert z.testzip() is None and sorted(z.namelist())==sorted(f.name for f in root.iterdir())
 assert all(z.read(f.name)==f.read_bytes() for f in root.iterdir())`])
report.zip={bytes:fs.statSync(zip).size,sha256:sha(zip),nested:0,identical:true}
write('dist/crazygames-build-report.json',report)
console.info(report.zip,report.targets.basic.bytes)

