import fs from 'node:fs'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {resolve} from 'node:path'
import {lab,turn,shots} from './crazygames_browser.mjs'
import {head,sha,zip,write,ffmpeg} from './crazygames_common.mjs'
import assert from 'node:assert/strict'

const dir='dist/crazygames-media/'
const ffprobe=resolve(process.env.FFPROBE || '../cg-pegburst/apps/pegburst/dist/ffprobe')
fs.mkdirSync(dir,{recursive:true})
const report={head,zip:sha(zip),covers:[],videos:[]}
const rig=await lab()
function describe(file){
  return {file,bytes:fs.statSync(dir+file).size,sha256:sha(dir+file)}
}
async function cover(style,width,height) {
  const file=`cover-${style}-${width}x${height}.png`
  const page=await rig.browser.newPage({viewport:{width,height}})
  const landscape=width>height,square=width===height
  const title='1/80: LIFE SIMULATOR'
  const src='data:image/svg+xml;base64,'+fs.readFileSync('dist/crazygames-basic/atlas.svg').toString('base64')
  await page.setContent(`<!doctype html><style>
  *{box-sizing:border-box}
  body{margin:0;display:flex;align-items:center;justify-content:center;flex-direction:${landscape?'row':'column'};height:100vh;
   background:radial-gradient(ellipse ${landscape?'41% 74% at 28% 48%':square?'64% 46% at 50% 33%':'74% 48% at 50% 33%'},#ffdf8a 16%,#d78536 46%,#276967 68%,#103c43 84%,#082832),
   #103844}
  body:before,body:after{position:absolute;content:'';inset:2.7vmin;border:2px solid #edbf74;border-radius:2.6vmin;
    background:radial-gradient(circle,#fbd48a 0 1px,transparent 1.7px) 0 0 / 5.7vmin 6.1vmin;opacity:.7}
  body:after{inset:3.4vmin;border:1px solid #d6a665;background:none;border-radius:6.4vmin}
  img,h1{position:relative;z-index:2}
  img{width:${landscape?'54vw':square?'63vmin':'90vmin'};filter:drop-shadow(0 1.3vmin 1.1vmin #09181f99)}
  h1{text-align:center;line-height:.99;color:#fff2bf;font:900 ${landscape?'8.5vmin':square?'7.9vmin':'8.5vmin'}/.99 Georgia;
     letter-spacing:.005em;word-spacing:.1em;text-shadow:0 .55vmin #983e24,0 1vmin 1.7vmin #021d25;margin:0;
     ${landscape?'width:43vw;padding-right:5vw':'width:100%;margin-top:-1.6vmin'}}
  span{font-size:${landscape?'24vmin':square?'19vmin':'25vmin'};color:#ffd47b;display:block;
    letter-spacing:-.045em;margin-bottom:${square?'2.5':'3.1'}vmin}
  ${landscape?'h1:before,h1:after{content:"";display:block;width:85%;margin:4vmin auto;border-top:.23vmin solid #f7cc78;border-bottom:.12vmin solid #f7cc78;height:.42vmin}':''}
  </style><img src="${src}" alt=""><h1><span>1/80:</span> LIFE${landscape?'<br> ':' '}SIMULATOR</h1>`)
  await page.locator('img').evaluate(el=>el.decode())
  assert.equal(await page.locator('h1').textContent(),title)
  await page.screenshot({path:dir+file,omitBackground:false})
  await page.close()
  const result=JSON.parse(execFileSync('/usr/bin/python3',['-B','-c',`
import json,sys
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGBA')
print(json.dumps(dict(width=im.width,height=im.height,alpha=im.getchannel('A').getextrema(),pureWhite=sum(p[:3]==(255,255,255) for p in im.getdata()))))
`,dir+file]))
  assert.deepEqual(result,{width,height,alpha:[255,255],pureWhite:0})
  report.covers.push({...describe(file),title,...result})
}

const fps=30
async function captureLife(style,width,height) {
  const r=await rig.open({width,height,touch:style==='portrait',target:'basic',host:'https://testgame.game-files.crazygames.com/',query:'muteAudio=true'})
  const {page,click,view}=r
  const frames=[],scenes=[]
  await view('home')
  await page.waitForFunction(()=>!document.getAnimations().length)
  // Capture the visual viewport, not Chrome's shorter browser-window surface.
  const capture=async()=>{
    const jpeg=await page.screenshot({type:'jpeg',quality:96})
    const sof=jpeg.indexOf(Buffer.from([0xff,0xc0]))
    assert.ok(sof>0)
    assert.equal(jpeg.readUInt16BE(sof+5),height)
    assert.equal(jpeg.readUInt16BE(sof+7),width)
    return jpeg
  }
  let recording=true
  const feed=(async()=>{
    while(recording)frames.push({data:await capture(),at:performance.now()/1000})
  })()
  // Forward recording failures after input processing and during cleanup.
  feed.catch(()=>{})
  const mark=async type=>{
    const shot=await page.evaluate(()=>{
      const box=document.querySelector('main').getBoundingClientRect()
      return {age:Number(document.querySelector('.identity strong')?.innerText.match(/\d+/)?.[0]||0),
       title:document.querySelector('.story h2,h1')?.innerText,
       choices:document.querySelectorAll('.choice').length,
       out:[...document.querySelectorAll('button')].filter(b=>b.offsetWidth && b.getBoundingClientRect().bottom>box.bottom).length,
       size:[innerWidth,innerHeight],text:document.body.innerText}
    })
    assert.deepEqual(shot.size,[width,height])
    assert.equal(shot.out,0)
    assert.doesNotMatch(shot.text,/Q_|[一-鿿ぁ-ヿ가-힯]/)
    // Each still end of a scene is a fresh browser capture. It also pins
    // quiet periods that would otherwise vary with browser load.
    const still=await capture()
    scenes.push({type,age:shot.age,choices:shot.choices,title:shot.title,still,start:frames.length})
  }
  try {
    await mark('home')
    await click('start');await view('spin')
    await page.waitForFunction(()=>!!document.querySelector('main.life'))
    await page.waitForFunction(()=>!document.getAnimations().length)
    await mark('birth')
    for(let i=0;i<400 && await page.locator('main.life').count();i++) {
      await turn(r,i%3,false)
      await page.waitForFunction(()=>!document.getAnimations().length)
      await mark(await page.locator('main.end').count()?'ending':'story')
    }
    recording=false;await feed
    assert.equal(scenes.at(-1).type,'ending')
    assert.deepEqual(r.errors,[])
    return {frames,scenes,inputs:r.actions.length,errors:r.errors}
  }finally{recording=false;await feed;await r.context.close()}
}

async function preview(style,width,height){
  const file=`preview-${style}-${width}x${height}.mp4`
  // Select a naturally long run for a trailer covering every age range.
  const lengths=[]
  let run
  do {
    run=await captureLife(style,width,height)
    lengths.push(run.scenes.at(-1).age)
    assert.ok(lengths.length<=15,'no long life for trailer')
  }while(lengths.at(-1)<65)
  const {frames,scenes,inputs,errors}=run
  const wheel=frames.slice(scenes[0].start,scenes[1].start)
  assert.ok(wheel.length>10)
  const selected=[scenes[0],scenes[1]]
  for(const [lower,upper] of [[1,5],[6,12],[13,19],[20,29],[30,39],[40,59],[60,116]]) {
    const list=scenes.slice(2,-1).filter(s=>s.age>=lower&&s.age<=upper)
    const beat=list.find(s=>s.choices>=3)||list.find(s=>s.choices)||list[0]
    if(beat) selected.push(beat)
  }
  selected.push(scenes.at(-1))
  assert.ok(selected.filter(s=>s.choices).length>=4)
  const video=[]
  const hold=(pic,n)=>{for(let i=0;i<n;i++) video.push(pic)}
  hold(scenes[0].still,19)
  for(let i=0;i<42;i++){
    const t=wheel[0].at+i/30
    video.push((wheel.findLast(f=>f.at<=t)||wheel[0]).data)
  }
  const middle=selected.slice(1,-1)
  const beats=[]
  for(const [i,scene] of middle.entries()) {
    const position=scenes.indexOf(scene)
    const transition=frames.slice(scenes[position-1].start,scene.start)
    const count=Math.round((i+1)*346/middle.length)-Math.round(i*346/middle.length)
    beats.push({frame:video.length,age:scene.age,title:scene.title,choices:scene.choices})
    if(position>1 && transition.length>=4) {
      for(let j=0;j<4;j++)video.push(transition[Math.floor((j+1)*transition.length/5)].data)
      hold(scene.still,count-4)
    } else hold(scene.still,count)
  }
  hold(selected.at(-1).still,73)
  assert.equal(video.length,16*fps)
  const encode=spawn(ffmpeg,['-v','error','-y','-f','image2pipe','-vcodec','mjpeg','-framerate',String(fps),'-i','pipe:0','-an','-vf','scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-color_range','tv','-colorspace','bt709','-c:v','libx264','-threads','3','-pix_fmt','yuv420p','-preset','fast','-crf','17','-movflags','+faststart',dir+file],{stdio:['pipe','ignore','inherit']})
  const finished=once(encode,'close')
  for(const data of video) if(!encode.stdin.write(data))await once(encode.stdin,'drain')
  encode.stdin.end()
  assert.equal((await finished)[0],0)
  const probe=JSON.parse(execFileSync(ffprobe,['-v','error','-show_entries','stream=codec_type,codec_name,width,height,pix_fmt,nb_frames:format=duration,size','-of','json',dir+file]))
  assert.equal(probe.streams.length,1)
  const {side_data_list,...props}=probe.streams[0]
  assert.deepEqual(props,{codec_type:'video',codec_name:'h264',width,height,pix_fmt:'yuv420p',nb_frames:'480'})
  assert.equal(Number(probe.format.duration),16)
  assert.ok(Number(probe.format.size)<=50e6)
  const buffer=fs.readFileSync(dir+file)
  assert.ok(buffer.indexOf('moov')>0 && buffer.indexOf('moov')<buffer.indexOf('mdat'))
  execFileSync(ffmpeg,['-v','error','-y','-ss','8','-i',dir+file,'-frames:v','1',shots+'video-'+style+'-frame.png'])
  report.videos.push({...describe(file),probe,audioStreams:0,faststart:true,source:'Chrome CDP native frames + real-input highlights',lengths,inputs,errors,captured:frames.length,wheelFrames:wheel.length,beats,ending:selected.at(-1).title})
}

try{
  await cover('landscape',1920,1080)
  await cover('portrait',800,1200)
  await cover('square',800,800)
  await preview('landscape',1920,1080)
  await preview('portrait',1080,1620)
  write(dir+'media-report.json',report)
  console.info(report.covers,report.videos)
}finally{await rig.close()}

