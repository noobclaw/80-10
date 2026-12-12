'use strict';
// 平台能力：分享给好友、读取「从哪段人生的分享点进来」。没有对应平台时全部安静地什么都不做。
// TapTap：tap.showShareboard({templateId, sceneParam})，模板在开发者后台建，sceneParam 会透传给被邀请的人。
// 微信：wx.shareAppMessage({title, query})。
Object.defineProperty(exports, '__esModule', { value: true });
let TAP_TEMPLATE = '';                    // TapTap 后台建好分享模板后把模板 ID 填在这里
function setTapTemplate(id) { TAP_TEMPLATE = String(id || ''); }
const hasTap = () => typeof tap !== 'undefined' && tap && typeof tap.showShareboard === 'function';
const hasWx = () => typeof wx !== 'undefined' && wx && typeof wx.shareAppMessage === 'function';
function canShare() { return (hasTap() && !!TAP_TEMPLATE) || hasWx(); }
function shareLife(id, title) {
    try {
        if (hasTap() && TAP_TEMPLATE) { tap.showShareboard({ templateId: TAP_TEMPLATE, sceneParam: 'life=' + id }); return true; }
        if (hasWx()) { wx.shareAppMessage({ title: title || '80亿分之一', query: 'life=' + id }); return true; }
    } catch (e) { /* 平台不支持就当没按 */ }
    return false;
}
// 启动参数里的人生编号。各平台放的位置不一样，都找一遍。
function pick(v) { if (!v) return ''; if (typeof v === 'string') { const m = /(?:^|[?&])life=([a-z0-9]{6,20})/.exec(v); return m ? m[1] : ''; } if (typeof v === 'object') return pick(v.life ? 'life=' + v.life : '') || pick(v.sceneParam) || pick(v.query) || pick(v.scene_param) || pick(v.extraData); return ''; }
function launchLife() {
    try {
        if (typeof tap !== 'undefined' && tap && typeof tap.getLaunchOptionsSync === 'function') { const id = pick(tap.getLaunchOptionsSync()); if (id) return id; }
        if (typeof wx !== 'undefined' && wx && typeof wx.getLaunchOptionsSync === 'function') { const id = pick(wx.getLaunchOptionsSync()); if (id) return id; }
        if (typeof location !== 'undefined' && location && location.search) return pick(location.search);
    } catch (e) { /* 读不到就当普通启动 */ }
    return '';
}
exports.setTapTemplate = setTapTemplate; exports.canShare = canShare; exports.shareLife = shareLife; exports.launchLife = launchLife; exports.pick = pick;
exports.default = { setTapTemplate, canShare, shareLife, launchLife, pick };

// Optional host bridge. No login, automatic upload, or local free-text storage access.
let lastCloudAttempt=-Infinity;
const SLOT='one_life';
function cloudHost(){return typeof tap!=='undefined'&&tap&&typeof tap.getCloudSaveManager==='function'&&typeof tap.getFileSystemManager==='function'&&tap.env&&tap.env.USER_DATA_PATH?tap:null;}
function invoke(obj,method,args={}){return new Promise(resolve=>{let settled=false;const timer=setTimeout(()=>done(null),5000);function done(v){if(settled)return;settled=true;clearTimeout(timer);resolve(v);}try{if(typeof obj[method]!=='function'){done(null);return;}const result=obj[method]({...args,success:r=>done(r||{}),fail:()=>done(null)});if(result&&typeof result.then==='function')result.then(done,()=>done(null));}catch(e){done(null);}});}
async function cloudSave(snapshot){try{
 const host=cloudHost();if(!host||Date.now()-lastCloudAttempt<60000)return null;
 // Explicit allowlist: a deterministic replay code and progress flags; no names or notes supplied by players.
 if(!snapshot||typeof snapshot.code!=='string'||snapshot.code.length>100000)return null;
 lastCloudAttempt=Date.now();const cloud=host.getCloudSaveManager(),fs=host.getFileSystemManager(),filePath=host.env.USER_DATA_PATH+'/one_life.json';
 const payload={code:snapshot.code,age:Number(snapshot.age)||0,paused:!!snapshot.paused,savedAt:Date.now()};
 const written=await invoke(fs,'writeFile',{filePath,data:JSON.stringify(payload),encoding:'utf8'});if(!written)return null;
 const list=await invoke(cloud,'getArchiveList');if(!list||!Array.isArray(list.saves))return null;const slot=list.saves.find(s=>s.name===SLOT);
 const args={archiveMetaData:{name:SLOT,summary:'One life progress',playtime:0},archiveFilePath:filePath};
 return await invoke(cloud,slot?'updateArchive':'createArchive',slot?{...args,archiveUUID:slot.uuid}:args);
 }catch(e){return null;}}
async function cloudLoad(){try{const host=cloudHost();if(!host)return null;const cloud=host.getCloudSaveManager(),fs=host.getFileSystemManager();const list=await invoke(cloud,'getArchiveList');const slot=list&&Array.isArray(list.saves)&&list.saves.find(s=>s.name===SLOT);if(!slot)return null;
 const file=await invoke(cloud,'getArchiveData',{archiveUUID:slot.uuid,archiveFileId:slot.fileId,targetFilePath:host.env.USER_DATA_PATH+'/one_life_load.json'});if(!file||!file.filePath)return null;const res=await invoke(fs,'readFile',{filePath:file.filePath,encoding:'utf8'});const data=res&&JSON.parse(res.data);return data&&typeof data.code==='string'?{code:data.code,age:Number(data.age)||0,paused:!!data.paused,savedAt:Number(data.savedAt)||0}:null;
 }catch(e){return null;}}
function hostAction(method){try{if(typeof tap==='undefined'||!tap||typeof tap[method]!=='function')return false;const p=tap[method]({fail:()=>{}});if(p&&typeof p.catch==='function')p.catch(()=>{});return true;}catch(e){return false;}}
function openForum(){return hostAction('openForum');}
function requestReview(){return hostAction('requestReview');}
Object.assign(exports,{cloudSave,cloudLoad,openForum,requestReview});
Object.assign(exports.default,{cloudSave,cloudLoad,openForum,requestReview});
