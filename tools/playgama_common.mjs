import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

export const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const local = createRequire(import.meta.url)
const shared = createRequire(resolve(root, '../laura-games-1/apps/reellegion/package.json'))
export function dependency(name,optional=false) {
  for (const from of [local, shared]) {
    let path
    try { path = from.resolve(name) }
    catch (error) {
      if (error.code === 'MODULE_NOT_FOUND') continue
      throw error
    }
    return from(path)
  }
  if (!optional) throw Error('Missing dependency ' + name)
}

export const sdkUrl = 'https://bridge.playgama.com/v2/stable/playgama-bridge.js'
export const schemaUrl = 'https://bridge.playgama.com/v2/stable/schema.json'
export const configName = 'playgama-bridge-config.json'
export const zip = 'dist/1-80-life-playgama.zip'
export const read = path => readFileSync(path,'utf8')
export const json = (path,value) => writeFileSync(path,JSON.stringify(value,null,2)+'\n')

// Bridge v2.5.3 (schemaUrl). Objects reject undeclared keys unless the
// schema explicitly allows extensions, e.g. per-platform SDK options.
const string = (v,path)=>assert.equal(typeof v,'string',path)
const boolean = (v,path)=>assert.equal(typeof v,'boolean',path)
const number = (v,path)=>assert(Number.isFinite(v),path)
const oneOf = values=>(v,path)=>assert(values.includes(v),path+' invalid value')
const array = item=>(v,path)=>{
  assert(Array.isArray(v),path+' must be an array')
  for (const [i,value] of v.entries()) item(value,path+'['+i+']')
}
const object = (fields,required=[],extra)=>(v,path)=>{
  assert(v && typeof v==='object' && !Array.isArray(v),path+' must be an object')
  for (const key of required) assert(Object.hasOwn(v,key),path+' missing '+key)
  for (const [key,value] of Object.entries(v)) {
    const check = Object.hasOwn(fields,key) ? fields[key] : extra
    assert(check,path+' unknown key '+key)
    check(value,path+'.'+key)
  }
}
const fieldsFor = (keys,check)=>Object.fromEntries(keys.map(key=>[key,check]))
const extensible = (fields,required)=>object(fields,required,()=>{})
const platformIds = [
  'crazy_games','discord','dlightek','facebook','game_distribution','gamepush','gamesnacks',
  'huawei','jio_games','lagged','microsoft_store','mock','msn','ok','playdeck','playgama',
  'poki','portal','qa_tool','reddit','samsung','standalone','telegram','tiktok','vk',
  'xiaomi','y8','yandex','youtube'
]
const platformId = oneOf(platformIds)
const platforms = object({
  crazy_games:extensible({xsollaProjectId:string,isSandbox:boolean,useUserToken:boolean}),
  discord:extensible({appId:string},['appId']),
  dlightek:extensible({appKey:string,adSenseId:string,adChannel:string,testMode:boolean},['appKey','adSenseId']),
  facebook:extensible({subscribeForNotificationsOnStart:boolean}),
  game_distribution:extensible({gameId:string},['gameId']),
  gamepush:extensible({projectId:string,publicToken:string},['projectId','publicToken']),
  huawei:extensible({appId:string},['appId']),
  jio_games:extensible({adTestMode:boolean}),
  lagged:extensible({devId:string,publisherId:string},['devId','publisherId']),
  microsoft_store:extensible({gameId:string,playgamaAdsId:string},['gameId','playgamaAdsId']),
  msn:extensible({gameId:string},['gameId']),
  samsung:extensible({admobInterstitialAdUnitId:string,admobRewardedAdUnitId:string,gameTitle:string}),
  telegram:extensible({adsgramBlockId:string}),
  tiktok:extensible({clientKey:string}),
  xiaomi:extensible({adSenseId:string,testMode:boolean},['adSenseId']),
  y8:extensible({gameId:string,adsenseId:string,channelId:string},['gameId']),
  yandex:extensible({useSignedData:boolean})
},[],extensible({}))

const placement = object({id:string,...fieldsFor(platformIds,string)},['id'])
const adFields = {disable:boolean,placementFallback:string,placements:array(placement)}
const preloadable = object({...adFields,preloadOnStart:string},['preloadOnStart','placementFallback','placements'])
const advertisement = object({
  interstitial:preloadable,rewarded:preloadable,banner:object(adFields),
  advancedBanners:object({disable:boolean,placementFallback:string},[],extensible({})),
  useBuiltInErrorPopup:boolean,useAdvertisementErrorPopup:boolean,builtInErrorPopupCooldown:number,
  minimumDelayBetweenInterstitial:number,initialInterstitialDelay:number
},['interstitial','rewarded'])

const amounts = array(object({id:string,amount:number},['id','amount']))
const task = object({id:string,targets:amounts,rewards:amounts},['id','targets','rewards'])
const byId = object({id:string},['id'])
const feature = object({platforms:array(platformId)})
const configShape = object({
  $schema:string,debug:boolean,forciblySetPlatformId:platformId,remoteConfigUrl:string,
  remoteConfigTimeout:number,remoteConfigTtl:number,sendAnalyticsEvents:boolean,
  disableLoadingLogo:boolean,showFullLoadingLogo:boolean,showLoadingText:boolean,
  game:extensible({adaptToSafeArea:boolean}),platforms,advertisement,
  crossPromo:object({title:string,source:oneOf(['config','platform']),
    games:array(object({url:string,name:string,icon:string},['url']))}),
  dailyRewards:object({rewards:array(string),cycle:boolean,resetOnMiss:boolean},['rewards']),
  tasks:array(object({id:string,type:oneOf(['daily','weekly','permanent']),items:array(task)},['id','type','items'])),
  achievements:array(object({id:string,name:string,description:string,lagged:byId,
    y8:object({achievement:string,achievementkey:string},['achievement','achievementkey'])},['id'])),
  payments:array(object({id:string,
    ...fieldsFor(['crazy_games','discord','facebook','huawei','microsoft_store','msn','portal','reddit','yandex'],byId),
    ...fieldsFor(['playdeck','playgama','qa_tool'],object({amount:number},['amount']))},['id'])),
  leaderboards:array(object({id:string,isMain:boolean,
    ...fieldsFor(['facebook','gamesnacks','jio_games','lagged','msn','qa_tool','y8','yandex','youtube'],string)},['id'])),
  device:object({useBuiltInOrientationPopup:boolean,supportedOrientations:array(oneOf(['landscape','portrait']))}),
  saas:object({baseUrl:string,publicToken:string,leaderboards:feature,social:feature})
},['$schema','advertisement'])

export function validateConfig(config) {
  configShape(config,'config')
  assert.equal(config.$schema,schemaUrl)
  // This port requires both units, unique IDs and valid references beyond draft-07.
  for (const type of ['interstitial','rewarded']) {
    const unit = config.advertisement[type]
    const ids = new Set(unit.placements.map(p=>p.id))
    assert.equal(ids.size,unit.placements.length,type+' duplicate placement')
    for (const key of ['preloadOnStart','placementFallback'])
      assert(ids.has(unit[key]),type+' invalid '+key)
  }
    // The public release uses just these two pairs.
  assert.deepEqual(config.advertisement.interstitial.placements.map(p=>p.id),['life_stage','life_end'])
  assert.deepEqual(config.advertisement.rewarded.placements.map(p=>p.id),['fate_reroll','second_chance'])
}

export const cjk = /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u
export const git = (...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd()
export const sha = file=>createHash('sha256').update(readFileSync(file)).digest('hex')
export const write = (path,value)=>writeFileSync(path,value)
