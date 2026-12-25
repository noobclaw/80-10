// Public UI, real pointer input, simulated host responses. No production test hooks.
module.exports=async function social({start,page,tap,shot,check,read,calls,inventory,waitText,state,complete,live,E}){
  const key='one-life.xhs.gifts',file='xhsfile://tmp/card.png'
  async function buttons(where){
    check(await read(()=>{
      const keys=['pk','note']
      const buttons=keys.map(k=>document.querySelector('#app [data-key='+k+']'))
      const [a,b]=buttons.map(el=>el.getBoundingClientRect())
      return buttons[0].innerText==='评论区晒人生'&&buttons[1].innerText==='分享笔记'&&
        a.right<b.left&&Math.abs(a.y-b.y)<1&&buttons.every(el=>{
          const r=el.getBoundingClientRect()
          return r.height>=40&&r.top>0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
        })
    }),where+' primary social pair visible side by side before scrolling')
  }
  async function png(where){
    const bytes=Buffer.from((await read(()=>window.png)).split(',')[1],'base64')
    check(bytes.toString('ascii',1,4)==='PNG'&&bytes.readUInt32BE(16)===1080&&bytes.readUInt32BE(20)===1350,where+' 1080x1350 PNG')
    return bytes
  }
  async function payloads(where){
    const pk=(await calls('interactionOpenApi')).at(-1).arg,note=(await calls('postNote')).at(-1).arg
    const payload=pk.payload,image=payload.media_bean[0]
    check(pk.saveToAlbum===false&&payload.action==='post_comment'&&payload.content&&image.media_type==='image'&&
      image.cover_image_url===file&&Buffer.byteLength(payload.miniToolSnapshotInfo)<=2048,where+' comment payload')
    check(note.title&&note.content&&note.pageType==='photo_publish'&&note.mediaInfo.image_resources[0].url===file,where+' note payload')
    return JSON.parse(payload.miniToolSnapshotInfo)
  }
  await start()
  await buttons('home')
  check(await read(()=>document.querySelector('main').scrollHeight<=document.querySelector('main').clientHeight+1),'home fits 390x844')
  for(const [width,height] of [[320,640],[375,667]]){
    await page().setViewportSize({width,height})
    await buttons(width+' narrow')
  }
  await page().setViewportSize({width:390,height:844})
  await shot('v102-home')
  await read(()=>{window.commentResult={routed:true,errMsg:'interactionOpenApi:ok',posted:true};window.noteResult={errMsg:'postNote:ok'}})
  await tap('pk')
  await inventory([3,0,0],false,1,'home comment first tier')
  const forecast=await png('forecast')
  require('fs').writeFileSync('dist/xhs-smoke/v102-forecast.png',forecast)
  await tap('note')
  await inventory([3,2,2],false,2,'home note second tier')
  const birth=await payloads('home')
  check(birth.age===0&&birth.seed>0&&!(await read(()=>window.data))[E.liveKey]&&forecast.equals(await png('same day')),'stable prediction without creating a save')
  await tap('new');await tap('begin');await complete();await tap('later')
  await buttons('ending')
  await shot('v102-result')
  await tap('pk')
  await inventory([8,2,2],true,3,'ending comment third tier')
  await waitText('今日分享福利已领满，明天继续')
  const before=await read(()=>window.data['one-life.xhs.gifts'])
  await tap('note')
  await waitText('今日分享福利已领满，明天继续')
  const end=await payloads('ending')
  check(end.age===(await live()).age&&end.seed===(await live()).seed0&&!forecast.equals(await png('ending')),'ending snapshot and distinct card')
  check((await calls('writeTempFile')).length===4&&(await calls('interactionOpenApi')).length===2&&
    (await calls('postNote')).length===2&&before===await read(()=>window.data['one-life.xhs.gifts']),'fourth publish still invoked, wallet unchanged')
  await inventory([8,2,2],true,3,'fourth reward delta zero')
  const cloud=await read(()=>window.giftCloud),wallet=JSON.parse(before)
  check(/^\d{4}-\d\d-\d\d$/.test(wallet.shareRewardDate)&&wallet.days[wallet.shareRewardDate]===3&&
    wallet.shareRewardCount===3&&cloud.content.shareRewardDate===wallet.shareRewardDate&&cloud.content.shareRewardCount===3,'local date and shared cap persisted twice')
  await start({giftCloud:cloud,data:{[key]:JSON.stringify({...wallet,days:{[wallet.shareRewardDate]:1},shareRewardCount:1})}})
  await inventory([8,2,2],true,3,'higher same-day cloud count wins')
  await read(()=>window.noteResult={errMsg:'postNote:ok'})
  await tap('note');await inventory([8,2,2],true,3,'cap after merge')
  const old={redeemed:[],spent:[0,0,0],days:{'2026-1-2':2},seen:false,xhs_follow_gift_claimed_v1:true}
  await start({jan2:true,data:{[key]:JSON.stringify(old)},giftCloud:{id:cloud.id,content:{...old,days:{'2026-01-02':3}}}})
  await inventory([11,3,2],true,3,'legacy and canonical Jan 2 merge once with welcome')
  await tap('follow')
  check(await page().locator('[data-key=welcome]').isDisabled(),'legacy welcome remains disabled')
  await start({snapshot:JSON.stringify(birth)})
  await tap('challenge')
  check((await live()).seed0===birth.seed&&!(await state()).inventory.today,'prediction snapshot restores only birth')
  await start({version:9480000,missing:['interactionOpenApi','postNote']})
  await buttons('legacy')
  await tap('pk');await waitText('人生战报已存相册，去评论区贴图晒一晒吧')
  await png('album')
  await tap('note');await waitText('人生战报已存相册，去发笔记吧')
  check((await calls('saveImageToPhotosAlbum')).length===2&&(await calls('saveImageToPhotosAlbum')).every(c=>c.arg.filePath===file),'both legacy fallbacks save file')
  await inventory([0,0,0],false,0,'album no credit')
  await start({version:9489999});await tap('pk')
  check(!(await calls('interactionOpenApi')).length&&(await calls('saveImageToPhotosAlbum')).length===1,'pre-949 even if injected')
  await start({missing:['interactionOpenApi'],deny:true})
  await tap('pk')
  check((await state()).modal==='preview'&&await read(()=>document.querySelector('#poster canvas').height===1350),'denied permission keeps preview')
  await inventory([0,0,0],false,0,'preview no credit')
  await start()
  for(const result of [{routed:true},{routed:true,errMsg:'interactionOpenApi:ok'},{posted:true,data:{canceled:true}},{posted:true,draft:true},{routed:false},{errMsg:'interactionOpenApi:fail'}]){
    await page().evaluate(r=>window.commentResult=r,result)
    await tap('pk');await inventory([0,0,0],false,0,'unconfirmed comment '+JSON.stringify(result))
  }
  await read(()=>{
    const timer=window.setTimeout
    window.setTimeout=(f,t,...args)=>{if(t===15000){window.setTimeout=timer;t=40}return timer(f,t,...args)}
    window.commentResult=new Promise(resolve=>timer(()=>resolve({posted:true}),250))
  })
  await tap('pk');await waitText('操作取消或未完成');await page().waitForTimeout(300)
  await inventory([0,0,0],false,0,'late success after timeout ignored')
  await read(()=>{
    window.noteResult={errMsg:'postNote:ok'}
    window.commentResult=new Promise(resolve=>window.finishComment=()=>resolve({posted:true}))
  })
  await tap('pk');await tap('note');await read(()=>window.finishComment())
  check(!(await calls('postNote')).length,'parallel buttons single flight')
  await inventory([3,0,0],false,1,'parallel reward once')
  const blur=()=>read(()=>window.dispatchEvent(new Event('blur')))
  const focus=()=>read(()=>window.dispatchEvent(new Event('focus')))
  const away=async ms=>{await blur();await page().waitForTimeout(ms);await focus()}
  await start();await tap('follow')
  await shot('v102-follow')
  const elapsed=ms=>page().evaluate(ms=>{
    const clock=Date.now
    let now=clock()
    Date.now=()=>now
    window.dispatchEvent(new Event('blur'))
    now+=ms
    window.dispatchEvent(new Event('focus'))
    Date.now=clock
  },ms)
  await elapsed(1199);await inventory([0,0,0],false,0,'1199 ms no grant')
  await elapsed(1200);await waitText('已自动到账关注见面礼')
  await inventory([3,1,0],false,0,'1200 ms exactly one grant')
  await start();await tap('follow')
  await away(120);await inventory([0,0,0],false,0,'brief blur no grant')
  await blur();await tap('later');await page().waitForTimeout(1300);await tap('follow');await focus()
  await inventory([0,0,0],false,0,'closed guide clears prior blur')
  await away(1300)
  await waitText('已自动到账关注见面礼：重抽 +3、金色祝福 +1！')
  await inventory([3,1,0],false,0,'1300 ms auto claim')
  const disabled=()=>read(()=>{const b=document.querySelector('[data-key=welcome]');return b.disabled&&b.innerText==='见面礼已领取'})
  check(await disabled(),'auto disabled with claimed label')
  const saved=await read(()=>({data:window.data,giftCloud:window.giftCloud}))
  check(JSON.parse(saved.data[key]).followGiftClaimed&&saved.giftCloud.content.followGiftClaimed,'auto local + cloud lifetime flag')
  await away(1300)
  const box=await page().locator('[data-key=welcome]').boundingBox()
  await page().mouse.click(box.x+box.width/2,box.y+box.height/2,{clickCount:15})
  await tap('later');await tap('follow');await away(1300)
  await inventory([3,1,0],false,0,'repeated return and rapid taps zero delta')
  check((await calls('setStorage')).filter(c=>c.arg===key).length===1&&await disabled(),'one atomic wallet write')
  // Preserve only the simulated SDK stores across a real browser reload.
  await page().evaluate(o=>window.name=JSON.stringify(o),saved)
  await page().reload()
  await page().waitForFunction(()=>!!window.render_game_to_text)
  await tap('follow');await away(1300)
  check(await disabled()&&!(await calls('setStorage')).length,'reload disabled no new writes')
  await inventory([3,1,0],false,0,'reload zero delta')
  await start({giftCloud:saved.giftCloud});await tap('follow')
  check(await disabled(),'cloud only lifetime flag')
  await inventory([3,1,0],false,0,'cloud recovery once')
  await start();await tap('follow')
  const hide=v=>page().evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden})
    document.dispatchEvent(new Event('visibilitychange'))
  },v)
  await hide(true);await page().waitForTimeout(1300);await hide(false)
  await waitText('已自动到账关注见面礼')
  await inventory([3,1,0],false,0,'visibility auto grant')
  await start();await tap('follow');await blur();await page().waitForTimeout(1300)
  await read(()=>{
    const b=document.querySelector('[data-key=welcome]')
    b.click();window.dispatchEvent(new Event('focus'));b.click()
  })
  await inventory([3,1,0],false,0,'manual + focus same turn')
  check((await calls('setStorage')).filter(c=>c.arg===key).length===1,'manual race one write')
}
