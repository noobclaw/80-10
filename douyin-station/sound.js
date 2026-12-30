// One ambient loop and two reusable voices per cue. The host owns the mute switch.
const tracks = {}
let active=false
function player(name,loop=false) {
  const a=dy.createInnerAudioContext()
  a.loop=loop
  a.volume=loop ? 0.28 : 0.68
  a.onError(err=>console.warn('音轨暂不可用',name,err.errMsg))
  a.src='audio/'+name+'.mp3'
  return a
}
function play(a) {
  const request=a.play()
  request?.catch(err=>{
    if(err.name!=='NotAllowedError')console.warn('音频播放中断',err.message)
  })
}
export function audible(on) {
  active=on
  try{
    if(on){
      if(!tracks.bgm)tracks.bgm=[player('bgm',true)]
      if(tracks.bgm[0].paused)play(tracks.bgm[0])
    }else{
      for(const group of Object.values(tracks))for(const a of group)a.pause()
    }
  }catch(err){console.warn('音频状态更新失败',err.message)}
}
export function cue(name) {
  if(!active)return
  try{
    if(tracks.bgm?.[0].paused)play(tracks.bgm[0])
    const group=tracks[name] || (tracks[name]=[player(name),player(name)])
    const a=group.shift()
    group.push(a)
    if(!a.paused||a.currentTime>0)a.seek(0)
    play(a)
  }catch(err){console.warn('音效暂不可用',err.message)}
}
