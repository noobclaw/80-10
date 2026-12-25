// Merge grants by entitlement, not by summing inventory snapshots.
const codes=['LAURA666','LAURA888','XHS2026','VIP666','GIFT2026']
const grants=[[5,2,0],[8,0,3],[3,0,0,true],[6,4,4],[10,0,0]]
const tiers=[[3,0,0],[0,2,2],[5,0,0,true]]
const followKey='xhs_follow_gift_claimed_v1',welcome=[3,1,0]
const labels=['命运重掷券','黄金起点祝福','隐藏事件探索卡']
const skin='烫金手账人生档案'
const describe=a=>labels.map((v,i)=>a[i]?v+' ×'+a[i]:'').concat(a[3]?skin:'').filter(Boolean).join(' + ')
const dateKey=(y,m,d)=>[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-')
const day=()=>{const d=new Date();return dateKey(d.getFullYear(),d.getMonth()+1,d.getDate())}
const empty=()=>({version:2,redeemed:[],days:{},spent:[0,0,0],seen:false,followGiftClaimed:false})
function record(r,k,v){
  if(!/^\d{4}-\d{1,2}-\d{1,2}$/.test(k)||!Number.isInteger(v)||v<1||v>3)return
  // V1.0.1 wrote unpadded month/day. Never add the two spellings together.
  const key=dateKey(...k.split('-'))
  r.days[key]=Math.max(v,r.days[key]||0)
}
function stamp(r){
  r.shareRewardDate=day()
  r.shareRewardCount=r.days[r.shareRewardDate]||0
  return r
}
function merge(a,b){
  const r=empty()
  for(const src of [a,b]){
    if(!src)continue
    if(src.version>2||!Array.isArray(src.redeemed)||!src.days||!Array.isArray(src.spent))throw Error('invalid gifts')
    for(const i of src.redeemed)if(Number.isInteger(i)&&grants[i]&&!r.redeemed.includes(i))r.redeemed.push(i)
    for(const k of Object.keys(src.days))record(r,k,src.days[k])
    record(r,src.shareRewardDate,src.shareRewardCount)
    r.spent=r.spent.map((v,i)=>Number.isSafeInteger(src.spent[i])?Math.max(v,src.spent[i]):v)
    r.seen=r.seen||src.seen===true
    if(src[followKey]===true||src.followGiftClaimed===true)r.followGiftClaimed=r[followKey]=true
  }
  return stamp(r)
}
function stock(r){
  const counts=[0,0,0]
  let gold=false
  function add(a){counts.forEach((n,i)=>counts[i]+=a[i]);gold=gold||!!a[3]}
  const claimed=r.followGiftClaimed===true
  if(claimed)add(welcome)
  r.redeemed.forEach(i=>add(grants[i]))
  Object.values(r.days).forEach(n=>tiers.slice(0,n).forEach(add))
  return {counts:counts.map((v,i)=>Math.max(0,v-r.spent[i])),gold,today:r.days[day()]||0,seen:r.seen,claimed}
}
function wallet(has,call,notify){
  const key='one-life.xhs.gifts',collection='life_gifts'
  let data=stamp(empty()),available=false,cloud=false,chain=Promise.resolve(),local=Promise.resolve()
  // The wallet is the atomic grant. Mirror its permanent flag separately for recovery.
  function mirrorClaim(){
    call('setStorage',{key:followKey,data:'1'}).catch(()=>{}) // repaired on next launch
  }
  async function write(r){
    stamp(r)
    const res=await call('setStorage',{key,data:JSON.stringify(r)})
    if(!res||res.errMsg!=='setStorage:ok')throw Error('storage')
    if(r[followKey]&&!data[followKey])mirrorClaim()
    data=r
  }
  async function readCloud(){
    const res=await call('queryCloudStorage',{collection},2200)
    if(res.hasMore||!Array.isArray(res.items)||res.items.length>1)throw Error('cloud')
    return res.items[0]
  }
  function sync(){
    if(!available||!cloud)return
    chain=chain.then(async()=>{
      const row=await readCloud(), content=merge(data,row&&row.content)
      if(row&&JSON.stringify(content)===JSON.stringify(row.content))return
      if(JSON.stringify(content).length>64000)return
      const ack=await call(row?'updateCloudStorage':'addCloudStorage',{collection,items:[row?{id:row.id,content}:{content}]})
      if(ack.data[0].status==='UNKNOWN'){
        const check=await readCloud()
        if(check&&JSON.stringify(check.content)===JSON.stringify(content))return
      }
      if(ack.data[0].status!=='SUCCESS')throw Error('cloud')
    }).catch(()=>{cloud=false;notify('福利已在本机保存，云端暂未同步')})
  }
  async function init(keys){
    try{
      if(!keys||keys.includes(key)){
        const res=await call('getStorage',{key})
        if(res.data!=null&&res.data!=='')data=merge(data,JSON.parse(res.data))
      }
      if(!keys||keys.includes(followKey)){
        const flag=await call('getStorage',{key:followKey})
        if(flag.data==='1')data.followGiftClaimed=data[followKey]=true
      }else if(data[followKey])mirrorClaim()
      available=true
      cloud=['queryCloudStorage','addCloudStorage','updateCloudStorage'].every(n=>has(n,9510))
      if(!cloud)return
      const row=await readCloud(), combined=merge(data,row&&row.content)
      if(JSON.stringify(combined)!==JSON.stringify(data)){
        try{await write(combined)}catch(e){data=combined;available=false;throw e}
      }
      if((data[followKey]||data.seen||data.redeemed.length||Object.keys(data.days).length)&&(!row||JSON.stringify(row.content)!==JSON.stringify(data)))sync()
    }catch(e){cloud=false}
  }
  // Serialize read-modify-write, including an automatic guide mark racing a redemption.
  function commit(change){
    local=local.then(async()=>{
      if(!available){notify('存储不可用，暂时无法领取或使用福利');return false}
      const next=merge(data),result=change(next)
      if(!result)return false
      await write(next)
      sync()
      return result
    }).catch(()=>{notify('福利未保存，请重试');return false})
    return local
  }
  return {init,stock:()=>stock(data),
    claimFollow(){
      return commit(r=>{
        if(r.followGiftClaimed)return false
        r.followGiftClaimed=r[followKey]=true
        return describe(welcome)
      })
    },
    seen(){
      if(!available){data.seen=true;return}
      return commit(r=>{r.seen=true;return true})
    },
    redeem(value){
      const i=codes.indexOf(value.trim().toUpperCase())
      if(i<0)return notify('兑换码不正确，请重新输入')
      return commit(r=>{
        if(r.redeemed.includes(i))return notify('这份福利已领取过')
        r.redeemed.push(i)
        return describe(grants[i])
      })
    },
    share(){
      const k=day()
      return commit(r=>{
        const n=r.days[k]||0
        if(n>=3)return notify('今日分享福利已领满，明天继续')
        r.days[k]=n+1
        return describe(tiers[n])
      })
    },
    spend(i){
      return commit(r=>{
        if(!stock(r).counts[i])return false
        r.spent[i]++
        return true
      })
    }}
}
module.exports={wallet,labels,skin,tiers,describe,day}
