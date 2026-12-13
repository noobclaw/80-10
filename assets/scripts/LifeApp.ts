import { native, _decorator, Component, Node, Canvas, Camera, Layers, UITransform, Graphics, Color, Label,
    ScrollView, Mask, Vec2, AudioSource, AudioClip, resources, JsonAsset, view, ResolutionPolicy, sys, profiler, game, Game, isValid } from 'cc';
import { DEBUG } from 'cc/env';
import Data from './Data.js';
const {countries,dataInfo}=Data;
import Engine from './Engine.js';
import Net from './Net.js';
import Platform from './Platform.js';
import Store from './Store.js';
import NativeBridge from './IOSBridge.js';
import Ads from './Ads.js';
import Scene from './Scene.js';
import I18n from './I18n.js';
import Moments from './Moments.js';
import BirthPoints from './BirthPoints.js';
const {bindStorage,newPerson,area,phase,focuses,focusLabels,focusHints,birthArea,advance,nextDecision,choose,save,load,loadArchive,log,expectedLife,biography,lifeCode,replay,dataTag,memorial,sceneModel,themes,themeOfDay,eras}=Engine;
const {ccclass}=_decorator;
let palette=Moments.paper;
// 人民币显示：按购买力折算（1 国际元约合 4 元人民币），只是为了有个直观的量级，不是汇率。
const PPP_CNY=4;
const color=(s:string)=>new Color().fromHEX(s);
@ccclass('OneLifeApp')
export class OneLifeApp extends Component {
    private root!:Node;private body!:Node;private scroll!:ScrollView;private overlay:Node|null=null;
    private width=720;private height=1280;private mobile=true;private s:any=null;private screen='home';private guest:any=null;private undo:{shot:string,used:number,fresh?:boolean}|null=null;
    private clock=0;private births!:Label;private deaths!:Label;private ageLabel:Label|null=null;
    private worldPoints:number[][]=[];private dark=false;private camera!:Camera;private effects!:AudioSource;private musicSource!:AudioSource;private tapClip:AudioClip|null=null;private musicOn=true;private musicStarted=false;
    private options:any={world:'now',year:2026,draw:'birth',duration:60,origin:sys.localStorage.getItem('one-life.origin')||'CHN',mode:'world',gentle:false,currency:'USD',era:null};
    private tapTargets:{name:string,x:number,y:number,w:number,h:number}[]=[];
    private nav=0;private homeFresh=true;private kept:Record<string,any>={};
    // 设定存在本机：人生长度、出生抽法、是否出现战乱、金额显示、上次选的世界或中国。
    private loadOpts():void{try{const o=JSON.parse(sys.localStorage.getItem('one-life.options')||'{}');if([30,60,90].includes(o.duration))this.options.duration=o.duration;if(o.draw==='pop'||o.draw==='birth')this.options.draw=o.draw;if(o.mode==='china'||o.mode==='world')this.options.mode=o.mode;this.options.gentle=!!o.gentle;if(o.currency==='CNY'||o.currency==='USD')this.options.currency=o.currency;}catch(e){/* 存坏了就用默认值 */}}
    private saveOpts():void{try{const o=this.options;sys.localStorage.setItem('one-life.options',JSON.stringify({duration:o.duration,draw:o.draw,mode:o.mode,gentle:!!o.gentle,currency:o.currency}));}catch(e){/* 存不下就算了 */}}
    private today():string{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
    private close():void{this.overlay?.destroy();this.overlay=null;if(this.shareLate&&this.screen==='result'){this.shareLate=false;this.redrawResult();}}
    private shareLate=false;private flowered:Record<string,boolean>={};
    private redrawResult():void{const o=this.scroll?.getScrollOffset().y||0;this.result();if(o>0)this.scroll.scrollToOffset(new Vec2(0,o),0);}
    private birthKey(mode:string):string{return mode+'|'+(this.options.era||'');}
    private living(s:any):string{return s.refugee?'住在难民营里':s.age<18?(s.motherGone&&s.fatherGone?'跟着亲人生活':'父母的家 · 与家人一起生活'):s.partner?'与伴侣一起生活':s.children>0||(!s.motherGone||!s.fatherGone)&&s.age<26?'与家人一起生活':'一个人住';}
    private help():void{this.info('如果你正难受','游戏里的事有时会碰到真实的伤口。\n\n觉得撑不住的时候，请找一个信得过的人说一说，或者拨打全国统一心理援助热线 12356（中国内地）。\n\n有紧急危险时，请直接拨打当地的急救或报警电话（中国内地是 120 和 110）。',660);}
    private nativeSession?:ReturnType<typeof NativeBridge.install>;
    private stopObserving?:()=>void;
    start():void{
        Store.init(sys.localStorage,sys.isNative);
        if(sys.isNative && (sys.os===sys.OS.IOS || (sys.os===sys.OS.ANDROID && Store.isIapAvailable()))){
            this.nativeSession=NativeBridge.install(native.jsbBridgeWrapper,sys.localStorage);
            this.stopObserving=Store.onChange(active=>{
                if(!isValid(this.node))return;
                if(!active)this.options.era=null;
                this.setTheme(active && sys.localStorage.getItem('one-life.theme')==='midnight');
                if(this.root&&!this.overlay)this.show(this.screen);
            });
        }
        this.setTheme(sys.localStorage.getItem('one-life.theme')==='midnight'&&!this.locked());
        profiler.hideStats();bindStorage(sys.localStorage);this.s=load();this.loadOpts();this.loadBlocked();
        const size=view.getVisibleSize();const frame=view.getFrameSize();this.mobile=frame.width/frame.height<1.1;
        this.width=this.mobile?720:1440;this.height=Math.round(this.width*frame.height/frame.width);
        view.setDesignResolutionSize(this.width,this.height,ResolutionPolicy.SHOW_ALL);
        this.root=new Node('LifeCanvas');this.root.layer=Layers.Enum.UI_2D;this.node.addChild(this.root);
        this.root.addComponent(UITransform).setContentSize(this.width,this.height);const canvas=this.root.addComponent(Canvas);
        const camNode=new Node('InterfaceCamera');this.node.addChild(camNode);camNode.setPosition(0,0,1000);
        const camera=this.camera=camNode.addComponent(Camera);camera.projection=Camera.ProjectionType.ORTHO;camera.orthoHeight=this.height/2;
        camera.visibility=Layers.Enum.UI_2D;camera.clearColor=color(palette.paper);camera.near=.1;camera.far=2000;canvas.cameraComponent=camera;
        this.effects=this.node.addComponent(AudioSource);this.musicSource=this.node.addComponent(AudioSource);this.musicSource.loop=true;this.musicSource.volume=.1;this.musicOn=sys.localStorage.getItem('one-life.music')!=='off';
        resources.load('audio/tap',AudioClip,(e,a)=>{if(!e&&isValid(this.node))this.tapClip=a;});
        resources.load('audio/station',AudioClip,(e,a)=>{if(!e&&isValid(this.node))this.musicSource.clip=a;});
        Net.setEnabled(sys.localStorage.getItem('one-life.privacy')==='yes');
        this.show('home');
        // 从别人的分享点进来：直接看那段人生。
        const invited=Platform.launchLife(),nav0=this.nav;if(invited&&!this.blocked.has(String(invited)))Net.get(invited).then((d:any)=>{if(!d||!d.code||this.blocked.has(String(d.id))||!isValid(this.node)||nav0!==this.nav||this.overlay&&sys.localStorage.getItem('one-life.privacy'))return;const g=replay(d.code);if(!g)return;g.sharedId=d.id;g.flowers=d.flowers||0;this.guest=g;this.show('result');});
        resources.load('world-points',JsonAsset,(err,asset)=>{
            if(err||!isValid(this.node))return;
            this.worldPoints=asset.json as number[][];
            // A map refresh isn't navigation. Keep any pending shared-life lookup valid.
            if(this.screen==='home'&&!this.overlay)this.home();
        });
        game.on(Game.EVENT_HIDE,this.hide,this);
        if(DEBUG)(globalThis as any).__oneLife=()=>({screen:this.screen,state:this.s,targets:this.tapTargets,offset:this.scroll?.getScrollOffset().y||0,width:this.width,height:this.height});
    }
    private hide():void{this.musicSource?.pause();this.musicStarted=false;if(this.s){this.s.paused=true;save(this.s);}}
    private makeNode(name:string,parent=this.body):Node{const n=new Node(name);n.layer=Layers.Enum.UI_2D;parent.addChild(n);return n;}
    private box(x:number,y:number,w:number,h:number,fill=palette.card,parent=this.body,stroke=palette.rule):Node{
        const n=this.makeNode('Panel',parent);n.setPosition(x,-y);const t=n.addComponent(UITransform);t.setAnchorPoint(0,1);t.setContentSize(w,h);
        const g=n.addComponent(Graphics);g.fillColor=color(fill);g.strokeColor=color(stroke);g.lineWidth=1.5;
        if(h<=6){g.rect(0,-h,w,h);g.fill();}else{const r=Math.min(12,h/2,w/2);g.fillColor=color(stroke||fill);g.roundRect(0,-h,w,h,r);g.fill();if(w>3&&h>3){g.fillColor=color(fill);g.roundRect(1.5,-h+1.5,w-3,h-3,Math.max(0,r-1.5));g.fill();}}return n;
    }
    private seal(x:number,y:number,value:string,size=44):void{
        const n=this.makeNode('Seal');n.setPosition(x,-y);const g=n.addComponent(Graphics);g.lineWidth=2;g.fillColor=color(palette.red);g.roundRect(0,-size,size,size,3);g.fill();g.fillColor=color(palette.card);g.roundRect(2,-size+2,size-4,size-4,2);g.fill();g.fillColor=color(palette.red);g.roundRect(4,-size+4,size-8,size-8,1);g.fill();const l=this.text(value,5,3,size-10,size-6,size*.72,palette.onPrimary,n,true,true);l.horizontalAlign=Label.HorizontalAlign.CENTER;l.verticalAlign=Label.VerticalAlign.CENTER;
    }
    private archiveBorder(x:number,y:number,w:number,h:number):void{
        const n=this.makeNode('ArchiveBorder');n.setPosition(x,-y);const g=n.addComponent(Graphics);g.lineWidth=1.5;for(const [inset,tint] of [[0,palette.rule],[1.5,palette.card],[6,palette.rule],[7,palette.card]] as [number,string][]){g.fillColor=color(tint);g.roundRect(inset,-h+inset,w-inset*2,h-inset*2,Math.max(2,10-inset));g.fill();}
    }
    private lang = I18n.init(sys.localStorage);
    private tr(v:string):string { return I18n.localizeText(v); }
    private languageName():string {
        return '◐  ' + I18n.languages().find(l => l.code === this.lang)!.name;
    }
    private switchLang():void {
        const dialog = this.modal('语言', 850);
        I18n.languages().forEach(({code,name},i) => {
            const current = code === this.lang;
            this.button((current ? '✓  ' : '') + name,25,104+i*89,610,76,() => {
                I18n.setLang(code);
                this.lang = I18n.getLang();
                this.show(this.screen);
            },current,dialog,true);
        });
        this.button('返回',25,744,610,74,()=>this.close(),false,dialog);
    }
    private locked():boolean { return Store.isIapAvailable() && !Store.isPro(); }
    private setTheme(dark:boolean):void {
        this.dark=dark;
        palette=dark?Moments.midnight:Moments.paper;
        if(this.camera)this.camera.clearColor=color(palette.paper);
    }
    private toggleTheme():void {
        if(!this.dark && this.locked()){this.proCard();return;}
        this.setTheme(!this.dark);
        try {sys.localStorage.setItem('one-life.theme',this.dark?'midnight':'paper');}
        catch (_) { /* Keep this session's theme. */ }
        this.show('home');
    }
    private storeBusy=false;
    private proCard(back=()=>this.show('home'),tips=false,message='',prices?:Record<string,string>):void {
        if(!Store.isIapAvailable())return;
        const n=this.modal(tips?'打赏罐':'人生馆 Pro',tips?600:880),overlay=this.overlay;
        const current=()=>isValid(this.node)&&this.overlay===overlay&&isValid(n);
        const preview=Store.isPreview();
        const status=message||(preview?'网页模拟，不会扣款。':!prices?'正在载入…':!Object.keys(prices).length?'商店暂不可用，请稍后重试。':'');
        const center=(s:string,y:number,size:number,ink=palette.muted)=>{
            const l=this.text(s,32,y,596,56,size,ink,n);
            l.horizontalAlign=Label.HorizontalAlign.CENTER;
            l.verticalAlign=Label.VerticalAlign.CENTER;
        };
        const transact=async(id:string)=>{
            if(this.storeBusy||!current())return;
            if(id!=='restore'&&!preview&&!prices?.[id]){
                this.proCard(back,tips,'商店暂不可用，请稍后重试。');return;
            }
            this.storeBusy=true;
            this.proCard(back,tips,'正在处理…',prices||{});
            const pending=this.overlay;
            const result=id==='restore'?await Store.restore():await Store.purchase(id);
            this.storeBusy=false;
            if(!isValid(this.node))return;
            if(this.overlay!==pending){
                if(this.screen==='home'&&!this.overlay)this.show('home');
                return;
            }
            const done=tips?'谢谢你的支持！':id==='restore'?'已恢复购买。':'已解锁 Pro。';
            const messages:Record<string,string>={success:done,simulated:'模拟成功，未扣款。',cancelled:'已取消。',pending:'等待批准。',empty:'没有可恢复的购买。'};
            this.proCard(back,tips,messages[result]||'操作失败，请稍后重试。',prices);
        };
        const buy=(label:string,id:string,y:number,primary:boolean)=>{
            const price=prices?.[id];
            this.button(this.tr(label)+(price?'  ·  '+price:''),30,y,600,82,()=>transact(id),primary,n,true);
        };
        if(tips){
            center('打赏自愿，不会解锁 Pro。',95,23);
            buy('请开发者喝杯咖啡','tip_coffee',177,false);
            buy('请开发者吃顿饭','tip_meal',279,false);
            center(status,385,22,palette.teal);
        }else{
            const benefits=['全年代通行证 · 1970 / 1990 / 2050','午夜蓝夜间主题','永久免广告','无限次悔一步'];
            this.box(30,93,600,302,palette.paper,n);
            benefits.forEach((v,i)=>{
                const y=110+68*i;
                this.text('0'+(i+1),54,y+6,62,45,24,palette.teal,n,true,true);
                this.text(v,115,y,490,52,25,palette.ink,n).verticalAlign=Label.VerticalAlign.CENTER;
                if(i<3)this.box(54,y+59,552,1,palette.rule,n);
            });
            center(status,400,22,palette.teal);
            if(Store.isPro())center('已解锁 Pro。',475,28,palette.red);
            else buy('一次性买断 Pro','life_pro',462,true);
            this.button('恢复购买',30,562,600,76,()=>transact('restore'),false,n);
            this.button('请开发者喝杯咖啡',30,665,600,72,()=>{
                if(!this.storeBusy)this.proCard(back,true,'',prices);
            },false,n);
        }
        this.button('返回',30,tips?490:775,600,74,()=>{
            if(this.storeBusy){this.show('home');return;}
            if(tips)this.proCard(back,false,'',prices);
            else back();
        },false,n);
        if(!prices&&!preview)Store.products().then(rows=>{
            if(current())this.proCard(back,tips,message,Object.fromEntries(rows.map(p=>[p.id,p.displayPrice])));
        });
    }
    private blocked=new Set<string>();
    private loadBlocked():void {
        try {
            const ids=JSON.parse(sys.localStorage.getItem('one-life.blocked')||'[]');
            if(Array.isArray(ids))this.blocked=new Set(ids.map(String));
        }catch(_){ /* Ignore corrupt local data. */ }
    }
    private visibleLives(list:any[]):any[] {
        return list.filter(e=>!this.blocked.has(String(e.id)));
    }
    private report(id:string):void {
        const n=this.modal('举报并屏蔽',470);
        this.text('举报仅记录在本机，不会上传。屏蔽后，这段人生将不再显示。',30,115,600,165,25,palette.muted,n);
        this.button('取消',30,340,230,84,()=>this.close(),false,n);
        this.button('举报并屏蔽',276,340,354,84,()=>{
            const ids=new Set(this.blocked).add(id);
            try {sys.localStorage.setItem('one-life.blocked',JSON.stringify(Array.from(ids)));}
            catch(_){this.info('举报并屏蔽','本机存储空间不足，请稍后再试。',400);return;}
            this.blocked=ids;
            this.show('home');
        },true,n);
    }
    private measure:CanvasRenderingContext2D|null = null;
    private fit(label:Label,w:number,h:number):void {
        if (typeof document==='undefined') return;
        const ctx=this.measure || (this.measure=document.createElement('canvas').getContext('2d'));
        if (!ctx) return;
        const base=label.fontSize, ratio=label.lineHeight/base;
        ctx.font=(label.isBold?'bold ':'')+base+'px '+(label.fontFamily==='Arial'?'Arial':'"'+label.fontFamily+'", serif');
        const lines=label.string.split('\n');
        const widths=lines.map(line=>ctx.measureText(line).width);
        const max=Math.max(1,...widths);
        if (lines.length===1 && h<base*ratio*1.8) {
            const size=Math.min(base, Math.floor(base*w*.97/max), Math.floor(h/Math.min(1.25,ratio)));
            if (size>=base*.74 || h<base*1.65) {
                label.fontSize=Math.max(1,size);
                label.lineHeight=Math.min(h,Math.ceil(size*Math.min(1.25,ratio)));
                label.enableWrapText=false;
                return;
            }
        }
        // Leave room for accents, word breaks and the engine's own SHRINK pass.
        const blocks=lines.map(line=>(line.match(/[A-Za-zÀ-ž0-9’.-]+|./gu)||[]).map(word=>ctx.measureText(word).width));
        let size=base;
        for (;size>base*.5;size--) {
            let count=0;
            for (const row of blocks) {
                let used=0;count++;
                for (const width of row) {
                    if (used && (used+width)*size/base>w*.965) { count++;used=0; }
                    used+=width;
                }
            }
            if (count*Math.ceil(size*ratio)<=h) break;
        }
        label.fontSize=size;label.lineHeight=Math.ceil(size*ratio);
    }
    private text(value:string,x:number,y:number,w:number,h:number,size=24,ink=palette.ink,parent=this.body,serif=false,bold=false,raw=false):Label{
        if(!raw)value=this.tr(value);
        const n=this.makeNode('Text',parent);n.setPosition(x,-y);const t=n.addComponent(UITransform);t.setAnchorPoint(0,1);t.setContentSize(w,h);
        const l=n.addComponent(Label);l.string=raw?value:value.replace(/177个国家与地区/g,countries.length+'个国家与地区');l.fontSize=size;l.lineHeight=size*(serif?(value.includes('\n')?1.3:.95):1.55);l.color=color(ink);l.isBold=bold;
        l.fontFamily=serif?'Songti SC':'Arial';l.horizontalAlign=Label.HorizontalAlign.LEFT;l.verticalAlign=Label.VerticalAlign.TOP;
        l.overflow=Label.Overflow.SHRINK;l.enableWrapText=true;
        if (!this.lang.startsWith('zh')) {
            l.fontFamily=serif?'Georgia':'Arial';
            l.lineHeight=size*(serif && !value.includes('\n') ? 1.08 : 1.28);
            this.fit(l,w,h);
        }
        return l;
    }
    private button(value:string,x:number,y:number,w:number,h:number,action:()=>void,primary=false,parent=this.body,raw=false,locked=false):void{
        const header=value.startsWith('80亿分之一'),pill=header||value.includes('我走过的 ›')||value.includes('别人的 ›')||value.startsWith('◐');const n=this.box(x,y,w,h,header?palette.ink:primary?palette.red:palette.card,parent);const graphics=n.getComponent(Graphics)!;graphics.clear();const radius=pill?h/2:Math.min(h/2,24);graphics.strokeColor=color(primary?palette.red:palette.border);graphics.lineWidth=1.5;graphics.fillColor=graphics.strokeColor;graphics.roundRect(0,-h,w,h,radius);graphics.fill();graphics.fillColor=color(header?palette.ink:primary?palette.red:palette.card);graphics.roundRect(1.5,-h+1.5,w-3,h-3,Math.max(0,radius-1.5));graphics.fill();const pad=w<100?4:12;if(locked){
            graphics.strokeColor=color(palette.teal);graphics.lineWidth=3;
            graphics.roundRect(20,-h/2-2,14,15,7);graphics.stroke();
            graphics.fillColor=color(palette.teal);graphics.roundRect(16,-h/2-12,22,17,4);graphics.fill();
        }
        const padLeft=locked?42:pad;
        const label=this.text(value,padLeft,0,w-pad-padLeft,h,Math.min(this.mobile?25:14,h*.4),(primary||header)?palette.onPrimary:palette.ink,n,false,primary,raw||value.startsWith('◐'));
        label.verticalAlign=Label.VerticalAlign.CENTER;label.horizontalAlign=Label.HorizontalAlign.CENTER;
        n.on(Node.EventType.TOUCH_END,()=>{if(this.tapClip)this.effects.playOneShot(this.tapClip,.25);if(this.musicOn&&!this.musicStarted&&this.musicSource.clip){this.musicSource.play();this.musicStarted=true;}action();},this);if(parent===this.body||parent.name==='LifeToolbar')this.tapTargets.push({name:value,x,y,w,h});
    }
    private page(height:number):void{
        this.overlay=null;this.ageLabel=null;this.tapTargets=[];for(const n of [...this.root.children])n.destroy();
        const viewport=this.makeNode('Viewport',this.root);viewport.addComponent(UITransform).setContentSize(this.width,this.height);viewport.addComponent(Mask).type=Mask.Type.GRAPHICS_RECT;
        this.scroll=viewport.addComponent(ScrollView);this.scroll.horizontal=false;this.scroll.vertical=true;this.scroll.inertia=true;
        this.body=this.makeNode('Page',viewport);this.body.setPosition(-this.width/2,this.height/2);const t=this.body.addComponent(UITransform);t.setAnchorPoint(0,1);t.setContentSize(this.width,Math.max(height,this.height));this.scroll.content=this.body;
        this.box(0,0,this.width,Math.max(height,this.height),palette.paper,this.body,palette.paper);
    }
    private show(screen:string):void{this.nav++;if(screen!=='result')this.guest=null;if(this.screen!==screen){this.scroll?.scrollToTop(0);this.homeFresh=true;}this.screen=screen;if(screen==='home'){this.home();if(!sys.localStorage.getItem('one-life.privacy')&&!this.overlay)this.privacy(true);}else if(screen==='birth')this.birth();else if(screen==='life')this.life();else this.result();}
    private world(x:number,y:number,w:number,h:number):void{
        const n=this.makeNode('World');n.setPosition(x,-y);const g=n.addComponent(Graphics);g.fillColor=color(palette.map);
        for(const [a,b]of this.worldPoints)g.circle(a*w,-b*h,this.mobile?1.2:.9);g.fill();
        const clusters=[[.27,.36,2],[.51,.25,8],[.59,.57,5],[.73,.39,10],[.81,.36,6],[.88,.4,3]];
        for(const [a,b]of clusters){const cx=a*w,cy=-b*h;g.fillColor=color(palette.red+'37');g.circle(cx,cy,12);g.fill();g.fillColor=color(palette.paper);g.circle(cx,cy,10);g.fill();g.fillColor=color(palette.red+'5a');g.circle(cx,cy,8);g.fill();g.fillColor=color(palette.paper);g.circle(cx,cy,6);g.fill();g.fillColor=color(palette.red);g.circle(cx,cy,4);g.fill();}
    }
    private shares(x:number,y:number,w:number):void{const total=countries.reduce((n,c)=>n+c.b,0);const sorted=[...countries].sort((a,b)=>b.b-a.b).slice(0,9);const k=this.mobile?1.45:1;
        this.box(x,y,w,460*k);this.text('此刻出生的孩子，生在哪里',x+22,y+20,w-44,35*k,20*k,palette.ink,this.body,true,true);
        this.text(dataInfo.attribution,x+22,y+58*k,w-44,35*k,12*k,palette.muted);
        sorted.forEach((c,i)=>{const yy=y+(98+i*29)*k,p=c.b/total*100;this.text(c.ko,x+22,yy,w*.32,32*k,13*k);this.box(x+w*.35,yy+10,w*.53,8*k,palette.faint,this.body,palette.faint);this.box(x+w*.35,yy+10,w*.53*Math.min(1,p/17.6),8*k,palette.teal,this.body,palette.teal);this.text(p.toFixed(1)+'%',x+w*.9,yy,w*.09,32*k,12*k,palette.muted);});
        this.button('查看全部177个国家与地区的统计',x+22,y+392*k,w-44,42*k,()=>this.countryList());
    }
    private wordmark(x:number,y:number):void {
        const compact=['en','de','fr'].includes(this.lang), mobile=this.mobile;
        const width=mobile?590:556;
        this.text('80亿分之一',x,y,width,mobile?115:130,mobile?96:102,palette.ink,this.body,true,!mobile);
        this.seal(x+(compact?(mobile?236:258):width+10),y+(mobile?52:78),'一',mobile?38:42);
    }
    private home():void{
        if(typeof document!=='undefined'){
            document.documentElement.lang=this.lang;
            document.title=this.tr('80亿分之一');
        }
        if(this.mobile){this.mobileHome();return;}
        // 桌面宽屏：标题与出生在第一屏，下面依次是追思馆一整排、模拟里的人们与出生比例、三栏设定、说明。
        const x=80,W=1280,living=this.s?.mode==='life',old=this.homeFresh?0:this.scroll?.getScrollOffset().y||0;this.homeFresh=false;this.saveOpts();
        this.page(2500);
        this.button('80亿分之一  关于 ›',x,18,190,38,()=>this.aboutGame());
        this.button('我走过的 ›',x+205,18,130,38,()=>this.archive());
        this.button('别人的 ›',x+350,18,120,38,()=>this.others());
        this.button(this.languageName(),1200,18,160,42,()=>this.switchLang());
        if(Store.isIapAvailable())this.button('人生馆 Pro',830,18,156,42,()=>this.proCard());
        this.button(this.dark?'宣纸白':'午夜蓝',1000,18,184,42,()=>this.toggleTheme(),false,this.body,false,this.locked());
        this.wordmark(x,184);
        this.text('每一秒，世界上大约有四个孩子出生。按下「出生」，你会成为其中一个：生在哪里、生在谁家，都由不得你选。然后，把这一生从头走到尾。',x,415,620,90,18,palette.muted);
        this.box(x,545,620,98);this.box(x+310,560,1,68,palette.rule);
        this.births=this.text(String(Math.floor(this.clock*4.2)),x+24,553,270,48,36,palette.red,this.body,true);
        this.deaths=this.text(String(Math.floor(this.clock*1.9)),x+334,553,260,48,36,palette.teal,this.body,true);
        this.text('你打开这里以后，出生的孩子',x+24,607,270,28,12,palette.muted);
        this.text('同一段时间里，去世的人',x+334,607,260,28,12,palette.muted);
        const kept=this.text('每一段走完的人生，都会留在这里。',x,650,620,50,14,palette.teal);Net.now(this.session()).then((r:any)=>{if(!r||!isValid(kept.node))return;const e=r.recent&&r.recent[0],ago=e?Math.max(1,Math.round((Date.now()-e.t)/60000)):0;kept.string=this.tr('● 此刻有 '+r.online+' 人在这里过着各自的人生。'+(e?'\n'+(ago<60?ago+'分钟前':Math.round(ago/60)+'小时前')+' · 有人在'+e.place+(e.kind==='born'?'出生了':'走完了一生'):''));});
        this.world(800,76,560,276);
        this.box(800,365,560,62);this.box(812,380,82,30,palette.red);this.text('今日主题',818,383,70,25,14,palette.onPrimary);this.text('「'+themes[themeOfDay()]+'」　今天出生的每一段人生，都会在某个年纪遇到它。',906,380,438,34,15,palette.ink);
        this.button(living?'继续这一生':'出生',800,440,560,96,()=>this.beginBirth(),true);this.tapTargets.push({name:'出生按钮',x:800,y:440,w:560,h:96});
        this.text('设定不用改，直接出生也可以。按下之后再选生在世界还是中国。',800,552,560,34,14,palette.muted);
        this.button('♪ 轻柔的音乐',800,600,200,48,()=>{this.musicOn=!this.musicOn;sys.localStorage.setItem('one-life.music',this.musicOn?'on':'off');if(!this.musicOn){this.musicSource.stop();this.musicStarted=false;}this.info('音乐',this.musicOn?'背景音乐已开启。':'背景音乐已关闭。');});
        let y=730;this.box(x,y,W,2,palette.rule,this.body,palette.rule);y+=30;
        this.text('安放在这里的人生',x,y,500,44,26,palette.ink,this.body,true);this.text('每一段走完的人生都留在这里。点开一张，可以为它献一朵花。',x,y+44,800,30,15,palette.muted);this.button('查看全部 ›',x+W-150,y,150,42,()=>this.others());y+=92;
        this.lifeCards(x,y,W,4);y+=270;
        this.box(x,y,W,2,palette.rule,this.body,palette.rule);y+=30;
        this.people(x,y,600);this.shares(760,y,600);y+=470;
        this.box(x,y,W,2,palette.rule,this.body,palette.rule);y+=30;
        const col=(W-60)/3;
        this.text('一段人生的长度',x,y,col,36,17,palette.muted,this.body,true);[30,60,90].forEach((d,i)=>this.button('约'+(d===60?'1小时':d+'分钟'),x+i*(col/3),y+44,col/3-8,54,()=>{this.options.duration=d;this.home();},this.options.duration===d));
        this.text('出生怎么抽',x+col+30,y,col,36,17,palette.muted,this.body,true);([['birth','此刻出生的婴儿'],['pop','现在活着的人']] as string[][]).forEach((o,i)=>this.button(o[1],x+col+30+i*(col/2),y+44,col/2-8,54,()=>{this.options.draw=o[0];this.home();},this.options.draw===o[0]));
        this.text('沉重的内容',x+(col+30)*2,y,col,36,17,palette.muted,this.body,true);this.button((this.options.gentle?'✓ ':'')+'这一生不出现战乱',x+(col+30)*2,y+44,col,54,()=>{this.options.gentle=!this.options.gentle;this.home();},this.options.gentle);
        y+=140;this.about(x,y,W,()=>this.home(),false);
        if(old>0)this.scroll.scrollToOffset(new Vec2(0,old),0);
    }
    // 「这个模拟里的人们」：大家走出来的平均寿命和出生占比，旁边是真实的数字。
    private people(x:number,y:number,w:number):void{
        const f=this.mobile?1:.72,row=this.mobile?58:40;
        this.text('这个模拟里的人们',x,y,w,44*f+8,28*f+4,palette.ink,this.body,true);
        const note=this.text('每个人的一生都是随机的，聚得多了，就会越来越接近真实的统计。',x,y+52*f+6,w,60*f,20*f,palette.muted);
        const top=y+130*f;
        this.text('出生地',x,top,w*.34,30,17*f,palette.muted);this.text('出生占比',x+w*.34,top,w*.33,30,17*f,palette.muted).horizontalAlign=Label.HorizontalAlign.RIGHT;this.text('平均寿命',x+w*.67,top,w*.33,30,17*f,palette.muted).horizontalAlign=Label.HorizontalAlign.RIGHT;
        Net.stats(this.options.mode).then((r:any)=>{
            if(!isValid(note.node))return;
            if(!r||!r.top||!r.top.length){note.string=this.tr(r?'还没有人走完一生。数字会在这里慢慢长出来。':'现在连不上，这张表暂时空着。');return;}
            r.top.slice(0,6).forEach((e:any,i:number)=>{
                const ry=top+34*f+i*row;this.box(x,ry,w,1,palette.faint,this.body,palette.faint);
                this.text(e.name,x,ry+8*f,w*.30,row-10,23*f,palette.ink);
                this.text(e.share+'%　实际'+(e.realShare==null?'—':e.realShare+'%'),x+w*.30,ry+10*f,w*.37,row-10,19*f,palette.ink).horizontalAlign=Label.HorizontalAlign.RIGHT;
                this.text(e.meanAge+'岁　实际'+(e.realLe==null?'—':e.realLe+'岁'),x+w*.67,ry+10*f,w*.33,row-10,19*f,palette.ink).horizontalAlign=Label.HorizontalAlign.RIGHT;
            });
        });
    }
    private mobileHome():void{
        const old=this.homeFresh?0:this.scroll?.getScrollOffset().y||0;this.homeFresh=false;this.saveOpts();
        this.page(5140);const x=30,w=660;
        this.world(30,160,660,360);
        this.button(this.languageName(),445,20,245,64,()=>this.switchLang());
        this.button('80亿分之一  关于 ›',x,20,350,64,()=>this.aboutGame());
        this.button('我走过的 ›',x,100,190,60,()=>this.archive());
        this.button('别人的 ›',235,100,205,60,()=>this.others());
        this.button(this.dark?'宣纸白':'午夜蓝',455,100,235,60,()=>this.toggleTheme(),false,this.body,false,this.locked());
        if(Store.isIapAvailable())this.button('人生馆 Pro',465,1240,225,64,()=>this.proCard());
        this.wordmark(x+12,580);
        const desc=this.text('每一秒，世界上大约有四个孩子出生。按下「出生」，你会成为其中一个：生在哪里、生在谁家，都由不得你选。然后，把这一生从头走到尾。',x,740,w,160,27,palette.muted);if(this.lang.startsWith('zh'))desc.lineHeight=44;
        this.box(x,940,w,155);this.box(x+w/2,962,1,110,palette.rule);
        this.births=this.text(String(Math.floor(this.clock*4.2)),x+24,954,290,72,58,palette.red,this.body,true);
        this.deaths=this.text(String(Math.floor(this.clock*1.9)),x+354,954,280,72,58,palette.teal,this.body,true);
        this.text('你打开这里以后，出生的孩子',x+24,1036,290,40,20,palette.muted);
        this.text('同一段时间里，去世的人',x+354,1036,280,40,20,palette.muted);
        this.box(x,1120,w,100);this.box(x+16,1142,128,48,palette.red);this.text('今日主题',x+27,1150,110,36,22,palette.onPrimary);
        this.text('「'+themes[themeOfDay()]+'」今天出生的每一段人生，都会在某个年纪遇到它。',x+162,1137,w-182,70,23,palette.ink);
        this.button('看看别人的人生 ›',x,1240,420,64,()=>this.others());
        const kept=this.text('每一段走完的人生，都会留在这里。',x,1330,w,100,24,palette.teal);Net.now(this.session()).then((r:any)=>{if(!r||!isValid(kept.node))return;const e=r.recent&&r.recent[0],ago=e?Math.max(1,Math.round((Date.now()-e.t)/60000)):0;kept.string=this.tr('● 此刻有 '+r.online+' 人在这里过着各自的人生。'+(e?'\n'+(ago<60?ago+'分钟前':Math.round(ago/60)+'小时前')+' · 有人在'+e.place+(e.kind==='born'?'出生了':'走完了一生'):''));});

        this.text('安放在这里的人生',x,1500,w,50,30,palette.ink,this.body,true);this.button('查看全部 ›',x+w-200,1490,200,64,()=>this.others());
        this.lifeCards(x,1580,w,2);
        this.shares(x,1900,w);
        this.people(x,2580,w);
        this.text('出生的世界',x,3180,w,60,40,palette.ink,this.body,true);
        ([['world','世界 · 80亿人之一'],['china','中国 · 14亿人之一']] as string[][]).forEach((o,i)=>this.button(o[1],x+i*335,3280,320,80,()=>{this.options.mode=o[0];this.mobileHome();},this.options.mode===o[0]));
        this.text('一段人生的长度',x,3430,w,50,28);
        [30,60,90].forEach((d,i)=>this.button('约'+(d===60?'1小时':d+'分钟'),x+i*220,3500,200,70,()=>{this.options.duration=d;this.mobileHome();},this.options.duration===d));
        this.button('♪ 轻柔的音乐',x,3630,w,75,()=>{this.musicOn=!this.musicOn;sys.localStorage.setItem('one-life.music',this.musicOn?'on':'off');if(!this.musicOn){this.musicSource.stop();this.musicStarted=false;}this.info('音乐',this.musicOn?'背景音乐已开启。':'背景音乐已关闭。');});
        this.about(x,3760,w,()=>this.mobileHome());
        const dock=this.makeNode('HomeDock',this.root);dock.setPosition(-this.width/2,this.height/2);const living=this.s?.mode==='life';
        // 世界 / 中国 就放在出生按钮上面，不用翻到页面底下找。
        this.box(0,this.height-160,this.width,160,palette.card,dock);
        if(false)([['world','世界 · 80亿人之一'],['china','中国 · 14亿人之一']] as string[][]).forEach((o,i)=>this.button(o[1],x+i*335,this.height-232,325,70,()=>{this.options.mode=o[0];this.mobileHome();},this.options.mode===o[0],dock));
        this.button(living?'继续':'出生',x,this.height-134,w,110,()=>this.beginBirth(),true,dock);
        this.tapTargets.push({name:'固定出生按钮',x,y:this.height-134,w,h:110});
        if(old>0)this.scroll.scrollToOffset(new Vec2(0,old),0);
    }
    private aboutGame():void{this.info('关于「80亿分之一」','一段随机的人生，从出生走到最后。\n\n出生在哪里、家境如何、每一年会遇到什么，都按公开统计的可能性来抽；你能做的，是每一年的重心和一路上的抉择。\n\n走完的人生会留在「我走过的人生」里，也可以去看看别人的。',640);}
    private mobileLife():void{
        const old=this.scroll?.getScrollOffset().y||0,s=this.s,c=area(s),x=30,w=660;
        this.page(3320);
        const toolbar=this.makeNode('LifeToolbar',this.root);toolbar.setPosition(-this.width/2,this.height/2);
        this.box(0,0,this.width,205,palette.paper,toolbar);this.box(0,204,this.width,1,palette.rule,toolbar);
        const ageWidth=String(s.age).length*30+5,suffixX=x+ageWidth+8,yearX=suffixX+54,yearWidth=this.width-yearX-30;
        this.ageLabel=this.text(String(s.age),x,10,ageWidth,80,60,palette.ink,toolbar,true);this.text(this.lang==='fr' && s.age<2?'an':'岁',suffixX,31,45,44,26,palette.ink,toolbar,true);
        this.text((s.year+s.age)+'年 · '+s.name,yearX,42,yearWidth-180,40,22,palette.muted,toolbar);
        this.box(yearX,90,yearWidth,6,palette.faint,toolbar,palette.faint);
        this.button(s.paused?'▶':'❚❚',x,112,64,73,()=>{s.paused=!s.paused;save(s);this.mobileLife();},false,toolbar);
        this.tapTargets.push({name:s.paused?'▶ 继续':'❚❚ 暂停',x,y:112,w:64,h:73});
        [1,2,4,8,12,16].forEach((n,i)=>this.button(n+'×',100+i*64,112,60,73,()=>{s.speed=n;save(s);this.mobileLife();},s.speed===n,toolbar));
        this.button('下个抉择',486,112,134,73,()=>{nextDecision(s);this.show(s.mode==='result'?'result':'life');},false,toolbar);
        this.tapTargets.push({name:'下一个抉择 »',x:486,y:112,w:134,h:73});
        this.button('⋯',628,112,62,73,()=>this.lifeMenu(),false,toolbar);this.homeEntry();
        this.box(x,244,w,336);this.drawScene(x+1,245,w-2,208,sceneModel(s),s.seed0||s.seed);
        this.text(c.ko+(s.city==='难民营'?'':s.city)+' · '+this.living(s),x+28,474,w-56,95,28);

        [['health','健康',palette.green],['happiness','幸福',palette.gold],['knowledge','知识',palette.teal],['relations','关系',palette.red]].forEach(([key,label,tint],i)=>{const xx=x+i*169;this.box(xx,594,153,104);this.text(label,xx+14,603,125,28,20,palette.muted);this.text(String(Math.round(s[key])),xx+14,632,125,36,30,palette.ink,this.body,true,true);this.box(xx+14,678,125,8,palette.faint,this.body,palette.faint);this.box(xx+14,678,Math.max(1,125*Math.min(1,Math.max(0,s[key]/100))),8,tint,this.body,tint);});
        this.box(x,708,w,700);this.text('人生记录',x+30,734,300,60,32,palette.ink,this.body,false,true);
        this.text('最新的在前',x+280,748,345,35,19,palette.muted).horizontalAlign=Label.HorizontalAlign.RIGHT;
        this.button('母亲（'+(s.motherGone?'已去世':(s.mother+s.age)+'岁')+'）　家里还有'+(s.siblings+(s.fatherGone?0:1)+(s.partner?1:0)+s.children)+'人　 ›',x+30,804,w-60,65,()=>this.info('家人与生活','母亲 '+(s.motherGone?'已去世':(s.mother+s.age)+'岁')+'\n父亲 '+(s.fatherGone?'已去世':(s.father+s.age)+'岁')+'\n兄弟姐妹 '+s.siblings+'人\n伴侣 '+(s.partner?'有':'还没有')+'\n孩子 '+s.children+'人'));
        this.text('这一生，正在'+c.ko+'一年一年地过。',x+30,890,w-60,70,23,palette.teal);
        s.history.slice(0,3).forEach((e:any,i:number)=>{const yy=990+i*130;this.box(x+24,yy,76,40,palette.age);this.text(e.age+'岁',x+30,yy+3,66,34,21,palette.muted);this.box(x+30,yy+122,w-60,1,palette.rule);this.text(e.text,x+110,yy,w-145,115,25,palette.ink,this.body,false,i===0);});
        this.focus(x,1440,w);this.family(x,1840,w);this.peers(x,2140,w);this.lifeMap(x,2530,w);
        if(old>0)this.scroll.scrollToOffset(new Vec2(0,Math.min(old,1400)),0);
        if(s.pending)this.decision();
    }
    private lifeMenu():void{
        const n=this.modal('这一生',740);
        this.button('身份记录',25,115,610,80,()=>this.info('身份记录',this.s.name+' · '+this.s.sex+'性\n出生地：'+birthArea(this.s).ko+' · '+this.s.year+'年\n现在住在：'+area(this.s).ko+' · '+I18n.localizeCity(this.s.city)+'\n出身：'+'●'.repeat(this.s.quintile)+'○'.repeat(5-this.s.quintile)+'\n职业：'+this.s.job+'\n净资产：'+this.money(this.s.assets)+'\n年收入：'+this.money(this.s.income),640),false,n);
        this.button('自动抉择：'+(this.s.auto?'开':'关'),25,215,610,80,()=>{this.s.auto=!this.s.auto;save(this.s);this.life();},false,n);
        this.button('保存并离开',25,315,610,80,()=>{this.s.paused=true;save(this.s);this.show('home');},false,n);
        this.button('如果你正难受',25,415,610,80,()=>this.help(),false,n);
        this.button('✎ 记一句想法',25,515,610,80,()=>this.writeThought(),false,n);
        this.button('返回这一生',25,615,610,85,()=>this.close(),true,n);
    }
    private pickOrigin(page:number,again:()=>void):void{
        const list=[...countries].sort((a:any,b:any)=>b.pop-a.pop),per=8,pages=Math.ceil(list.length/per),n=this.modal('你实际出生在哪里？',860),close=()=>{this.overlay?.destroy();this.overlay=null;};
        this.text('只存在这台设备上，用来在结局时和那里的平均寿命比一比。',25,96,610,40,19,palette.muted,n);
        list.slice(page*per,page*per+per).forEach((c:any,i:number)=>this.button(c.ko,25+(i%2)*315,150+Math.floor(i/2)*84,295,70,()=>{this.options.origin=c.id;sys.localStorage.setItem('one-life.origin',c.id);close();again();},this.options.origin===c.id,n));
        if(page>0)this.button('‹ 上一页',25,500,295,66,()=>this.pickOrigin(page-1,again),false,n);
        if(page<pages-1)this.button('下一页 ›',340,500,295,66,()=>this.pickOrigin(page+1,again),false,n);
        this.text((page+1)+' / '+pages,25,580,610,36,18,palette.muted,n).horizontalAlign=Label.HorizontalAlign.CENTER;
        this.button('返回',25,740,610,72,close,true,n);
    }
    // 回放：按相簿的顺序把这一生一幕一幕放过去，每一幕配上那几年留下的纪录。
    private filmToken=0;
    private film(s:any,i:number,auto=true):void{
        const mem=memorial(s),frames=mem.album;if(!frames.length)return;const token=++this.filmToken,last=i>=frames.length-1,f=frames[Math.min(i,frames.length-1)],prev=i>0?frames[i-1].age:-1;
        const lines=(s.history as any[]).filter(h=>h.age>prev&&h.age<=f.age).sort((a,b)=>(b.big?1:0)-(a.big?1:0)).slice(0,3).sort((a,b)=>a.age-b.age);
        const n=this.modal(s.name+' · '+f.caption,880),stop=()=>{this.filmToken++;this.overlay?.destroy();this.overlay=null;};
        this.drawScene(25,100,610,256,f.scene,(s.seed0||s.seed)+f.age,n);
        this.text(lines.length?lines.map(h=>h.age+'岁　'+h.text).join('\n'):'这几年平平常常地过去了。',25,380,610,250,23,palette.ink,n);
        this.text((i+1)+' / '+frames.length+(last?'　·　这一生走到了这里':''),25,650,610,36,18,palette.muted,n).horizontalAlign=Label.HorizontalAlign.CENTER;
        if(i>0)this.button('‹ 上一幕',25,700,195,66,()=>this.film(s,i-1,false),false,n);
        if(!last)this.button('下一幕 ›',232,700,195,66,()=>this.film(s,i+1,false),false,n);
        this.button('关闭',440,700,195,66,stop,true,n);
        if(auto&&!last)this.scheduleOnce(()=>{if(this.filmToken===token&&isValid(n))this.film(s,i+1,true);},3.2);
    }
    // 隐私：第一次打开先说明会联网做什么，同意了才发请求；不同意也能完整地玩，只是看不到别人的人生。
    private privacy(first:boolean):void{
        const n=this.modal(first?'开始之前':'隐私政策',880),set=(yes:boolean)=>{sys.localStorage.setItem('one-life.privacy',yes?'yes':'no');Net.setEnabled(yes);this.nativeSession?.syncAds();this.overlay?.destroy();this.overlay=null;this.show('home');};
        this.text('这个游戏不用注册，不要手机号，也不收集你的任何个人资料。\n\n联网时它会做三件事：\n· 一生走完后，把这段虚构人生的「人生码」（随机数和你做过的选择）传到服务器，让别人也能看到；\n· 打开首页和出生时报一次到，用来显示此刻有多少人在线、最近有人在哪里出生；\n· 取回别人走完的人生、献花。\n\n服务器会看到你的网络地址，只用来防止刷请求，不会存进记录。带「▶」的按钮会播放平台提供的视频广告，不点就不会播。',25,100,610,560,21,palette.ink,n);
        this.button(first?'同意，开始':'同意联网',25,690,300,76,()=>set(true),true,n);
        this.button(first?'不联网，直接玩':'不联网',335,690,300,76,()=>set(false),false,n);
        this.text('以后可以在首页最下面的「隐私政策」里改。',25,790,610,40,18,palette.muted,n).horizontalAlign=Label.HorizontalAlign.CENTER;
    }
    private session():string{let id=sys.localStorage.getItem('one-life.session');if(!id){id=Math.random().toString(36).slice(2,12);sys.localStorage.setItem('one-life.session',id);}return id;}
    private beginBirth():void{
        if(this.s?.mode==='life'){this.show('life');return;}
        this.nav++;   // 之前点开的别人的人生，回应晚到了也不再打断
        // 按下「出生」先问一句：生在世界的某处，还是生在中国。
        if(this.locked())this.options.era=null;
        const list=eras(),n=this.modal('这一次，出生在哪里？',list.length?700:600),go=(mode:string)=>{this.options.mode=mode;this.options.theme=themeOfDay();this.close();this.saveOpts();
            // 还没开始的出生会留着：退回首页再点「出生」，看到的还是同一个人（换一种出生要看视频）。返回首页或重载也保留出生登记。
            const k=this.birthKey(mode),was=this.kept[k]||(this.s?.mode==='birth'&&this.s.opt?.mode===mode&&(this.s.opt?.era||null)===(this.options.era||null)?this.s:null);
            if(was&&was.mode==='birth'&&!!(was.opt&&was.opt.gentle)===!!this.options.gentle)this.s=was;else{this.s=newPerson(this.options);this.kept[k]=this.s;Net.now(this.session(),birthArea(this.s).ko);}
            save(this.s);this.landing(mode);};
        this.button('世界 · 80亿人之一',25,110,610,90,()=>go('world'),this.options.mode!=='china',n);
        this.text('按各国的出生人数，随机降生在地球上的某个地方。',25,208,610,60,21,palette.muted,n);
        this.button('中国 · 14亿人之一',25,290,610,90,()=>go('china'),this.options.mode==='china',n);
        this.text('降生在某个省份的城里或乡下，走一遍中考、高考、进厂、考公、买房、养老。',25,388,610,70,21,palette.muted,n);
        if(list.length){
            const all=[null,...list.slice(0,3).map(Number)],bw=(610-(all.length-1)*12)/all.length;
            all.forEach((era,i)=>{
                const locked=era!==null&&this.locked();
                this.button(era===null?'现在':era+'年',25+i*(bw+12),480,bw,62,()=>{
                    if(locked){this.proCard(()=>this.beginBirth());return;}
                    this.options.era=era;
                    this.beginBirth();
                },this.options.era===era,n,false,locked);
            });
        }
        this.button('再想想',25,list.length?590:490,610,72,()=>{this.overlay?.destroy();this.overlay=null;},false,n);
    }
    private homeEntry():void{
        const dock=this.makeNode('HomeEntry',this.root);dock.setPosition(-this.width/2,this.height/2);
        const x=this.mobile?510:this.width-250;
        this.button('‹ 首页',x,12,180,64,()=>{if(this.s){this.s.paused=true;save(this.s);}this.show('home');},false,dock);
    }
    private landing(mode:string):void{
        const n=this.modal('每一个起点，都值得被看见',700),token=this.nav,s=this.s;
        // 与首页相同的等距经纬投影；位置为出生地区的代表城市，不声称精确住址。
        const map=this.makeNode('LandingMap',n);map.setPosition(25,-200);const g=map.addComponent(Graphics);
        const dot=this.makeNode('LandingDot',n);dot.setPosition(25,-200);const d=dot.addComponent(Graphics);
        g.fillColor=color(palette.map);for(const [a,b]of this.worldPoints)g.circle(a*610,-b*300,1.3);g.fill();
        this.text(mode==='china'?'正在 14 亿人中为你寻找起点…':'正在 80 亿人中为你寻找起点…',25,110,610,60,24,palette.muted,n);
        const end=BirthPoints[birthArea(s).id]||[.78,.32],all=Object.entries(BirthPoints).filter(([id])=>mode!=='china'||id.startsWith('CN-')).map(([,point])=>point) as number[][];
        const paint=(p:number[],i:number)=>{d.clear();d.fillColor=color(palette.red+'32');d.circle(p[0]*610,-p[1]*300,18+i%3);d.fill();d.fillColor=color(palette.red);d.circle(p[0]*610,-p[1]*300,5);d.fill();};
        const finish=()=>{if(!isValid(n)||token!==this.nav||this.s!==s)return;this.close();this.show('birth');};
        paint(all[(s.seed0>>>0)%all.length],0);
        for(let i=1;i<=7;i++)this.scheduleOnce(()=>{if(isValid(n)&&token===this.nav)paint(i===7?end:all[((s.seed0>>>0)+i*23)%all.length],i);},i*.16);
        this.text('出生地区示意 · 代表城市位置',25,530,610,40,19,palette.muted,n);
        this.button('跳过',25,600,610,72,finish,false,n);this.scheduleOnce(finish,1.5);
    }
    private writeThought():void{
        const s=this.s;if(!s||s.mode!=='life')return;s.paused=true;save(s);
        const back=()=>this.show('life');
        if(typeof document==='undefined'){this.info('此刻的想法','当前宿主暂不支持文字输入。',420);return;}
        this.close();const layer=document.createElement('div');layer.style.cssText='position:fixed;inset:0;z-index:99999;background:#1f1c1888;display:grid;place-items:center;padding:24px';
        const form=document.createElement('form');form.style.cssText='box-sizing:border-box;background:#fffdf8;color:#1f1c18;border:double 6px #bca88c;padding:24px;width:min(100%,460px);font:18px sans-serif';
        const title=document.createElement('h3');title.textContent=this.tr('写一句此刻的想法');
        const input=document.createElement('textarea');input.setAttribute('aria-label',this.tr('此刻的想法'));input.maxLength=120;input.rows=4;input.style.cssText='box-sizing:border-box;width:100%;font:18px sans-serif;padding:12px;background:#f6f1e7';
        const hint=document.createElement('p');hint.textContent=this.tr('最多 60 字 · 只保存在这台设备上');
        const done=()=>{layer.remove();this.thoughtLayer=null;if(isValid(this.node)&&this.s===s)back();};
        const saveButton=document.createElement('button');saveButton.type='submit';saveButton.textContent=this.tr('保存想法');saveButton.style.cssText='padding:12px 14px;background:#c94a29;color:white;border:0;font:18px sans-serif';
        const cancel=document.createElement('button');cancel.type='button';cancel.textContent=this.tr('取消');cancel.style.cssText='padding:12px 14px;margin-left:8px;font:18px sans-serif';cancel.onclick=done;
        form.onsubmit=e=>{e.preventDefault();const text=Array.from(input.value.trim().replace(/\s+/g,' ')).slice(0,60).join('');if(!text){done();return;}if(!Moments.write(sys.localStorage,s.id,s.age,text)){hint.textContent=this.tr('本机存储空间不足，请稍后再试。');return;}done();};
        input.oninput=()=>{input.value=Array.from(input.value).slice(0,60).join('');};Object.assign(form.style,{background:palette.card,color:palette.ink,borderColor:palette.rule});
        Object.assign(input.style,{background:palette.paper,color:palette.ink});
        Object.assign(saveButton.style,{background:palette.red,color:palette.onPrimary});
        Object.assign(cancel.style,{background:palette.faint,color:palette.ink});
        form.append(title,input,hint,saveButton,cancel);layer.append(form);document.body.append(layer);this.thoughtLayer=layer;input.focus();
    }
    private thoughtLayer:HTMLElement|null=null;
    private birth():void{
        const s=this.s,c=area(s);this.page(2160);const x=this.mobile?30:360,w=this.mobile?660:720;
        this.box(x,40,w,1870);this.archiveBorder(x+10,50,w-20,1850);this.seal(x+w-240,62,'生');this.text('你出生了',x+24,58,w-300,48,30,palette.red,this.body,true,true);
        this.box(x+24,128,w-48,2,palette.ink,this.body,palette.ink);
        this.drawScene(x+24,154,w-48,250,sceneModel(s),s.seed0||s.seed);
        this.text('名字',x+24,435,w-48,35,18,palette.muted);this.text(s.name,x+24,480,w-48,75,44,palette.ink,this.body,true,true);
        this.text(s.history[0].text,x+24,575,w-48,150,24,palette.muted);
        this.text('中途关闭也会保存在这台设备上。回来后，可以继续这一生。',x+24,730,w-48,75,19,palette.muted);
        const local=!c.cn||!!c.hukou,facts=[['性别',s.sex==='女'?'女性':'男性'],[c.cn?'出生地区':'出生国家／地区',c.cn?(c.full||c.ko):c.ko],['出生地',I18n.localizeCity(s.city)],['家境','●'.repeat(s.quintile)+'○'.repeat(5-s.quintile)],['父母年龄','母亲'+s.mother+'岁'],['平均寿命',Number.isFinite(Number(c.le))?Number(c.le).toFixed(1)+'岁':'暂无数据'],['5岁前死亡概率',(c.u5/10).toFixed(1)+'%'],['人均GDP（PPP）','US$'+c.ppp.toLocaleString()]].filter((f,i)=>local||i<6);   // 香港、澳门、台湾的这两项在数据里是大陆全国值，不显示
        this.box(x+w/2-6,820,1,440,palette.rule);for(let r=0;r<=4;r++)this.box(x+24,820+r*110,w-48,1,palette.rule);
        facts.forEach(([a,b],i)=>{const xx=x+24+(i%2)*(w-48)/2,yy=835+Math.floor(i/2)*110;this.text(a,xx,yy,(w-60)/2,35,18,palette.muted);this.text(b,xx,yy+38,(w-60)/2,52,24,a==='家境'?palette.red:palette.ink,this.body,false,true);});
        this.world(x+24,1285,w-48,160);this.text('和你同一刻出生的几个人',x+24,1490,w-48,45,24,palette.ink,this.body,true);
        this.text(s.peers.map(p=>p.name+' · '+p.country).join('\n'),x+24,1550,w-48,160,20,palette.muted);
        this.button('返回',x+24,1795,160,65,()=>this.show('home'));
        this.button('开始这一生',x+200,1795,w-224,65,()=>{s.mode='life';this.undo=null;save(s);this.show('life');},true);
        this.homeEntry();
        if(Ads.ready())this.button(Store.isPro()?'换一种出生':'▶ 看一段视频，看看另一种出生',x,1940,w,75,()=>{Ads.show().then((ok:boolean)=>{if(!isValid(this.node))return;if(!ok){this.adMissed();return;}this.s=newPerson(this.options);this.kept[this.birthKey(this.options.mode)]=this.s;save(this.s);this.show('birth');});});
    }
    // 人生线：0 到 100 岁的一条线。走过的部分是实线，红点是现在（或终点），小点是每年留下的纪录，竖线是当地的预期寿命。
    // 暖光小景：Scene.paint 给出图形，这里照着画，外面套一层遮罩不让线画出框。
    private drawScene(x:number,y:number,w:number,h:number,model:any,seed:number,parent:Node=this.body):void{
        const frame=this.makeNode('Scene',parent);frame.setPosition(x,-y);const ft=frame.addComponent(UITransform);ft.setAnchorPoint(0,1);ft.setContentSize(w,h);const mask=frame.addComponent(Mask);mask.type=Mask.Type.GRAPHICS_STENCIL;const clip=frame.getComponent(Graphics)||frame.addComponent(Graphics);clip.clear();clip.fillColor=new Color(255,255,255,0);clip.roundRect(0,-h,w,h,12);clip.fill();
        const n=this.makeNode('SceneArt',frame);const g=n.addComponent(Graphics),k=w/Scene.WIDTH,pic=Scene.paint(model,h/k,seed||7,this.dark);
        for(const o of pic.ops as any[]){
            if(o.t==='r')g.rect(o.x*k,-(o.y+o.h)*k,o.w*k,o.h*k);else if(o.t==='c')g.circle(o.x*k,-o.y*k,o.r*k);
            else{g.moveTo(o.pts[0]*k,-o.pts[1]*k);for(let i=2;i<o.pts.length;i+=2)g.lineTo(o.pts[i]*k,-o.pts[i+1]*k);if(o.close)g.close();}
            if(o.fill){g.fillColor=color(o.fill);if(o.stroke){g.lineWidth=Math.max(1,o.lw*k);g.strokeColor=color(o.stroke);g.fill();g.stroke();}else g.fill();}
            else if(o.stroke){g.lineWidth=Math.max(1,o.lw*k);g.strokeColor=color(o.stroke);g.stroke();}
        }
    }
    // 追思馆的卡片：小景、名字、年份和一句话人生。点开就在本机重演这段人生。
    private lifeCards(x:number,y:number,w:number,count:number):void{
        const gap=20,cw=(w-gap*(count-1))/count,ch=cw*.42,note=this.text('正在取回最近走完的人生……',x,y+60,w,60,this.mobile?22:15,palette.muted);
        Net.list({tag:dataTag(),limit:count}).then((r:any)=>{
            if(!isValid(note.node))return;
            const list=this.visibleLives(r?.list||[]);
            if(!list.length){note.string=this.tr(r?.list?.length?'暂无可显示的人生。':r&&r.list?'还没有人留下走完的一生。你可以是第一个。':'现在连不上。不联网也可以照常开始自己的一生。');return;}
            note.node.destroy();
            list.slice(0,count).forEach((e:any,i:number)=>{
                const cx=x+i*(cw+gap),f=this.mobile?1:.72;const card=this.box(cx,y,cw,ch+150*f);
                if(e.card)this.drawScene(cx+1,y+1,cw-2,ch,e.card,(e.t||7)%100000);
                this.text((this.viewNeedsAd()?'▶ ':'')+e.name,cx+16,y+ch+10*f,cw-(e.flowers?150:32),44*f,28*f,palette.ink,this.body,true,true);
                this.text(e.year+' — '+(e.year+e.age)+' · '+e.bornName,cx+16,y+ch+54*f,cw-32,32*f,19*f,palette.muted);
                this.text(e.headline||'',cx+16,y+ch+88*f,cw-32,56*f,20*f,palette.ink);
                if(e.flowers)this.text('✿ '+e.flowers,cx+cw-110,y+ch+14*f,94,30*f,18*f,palette.red).horizontalAlign=Label.HorizontalAlign.RIGHT;
                card.on(Node.EventType.TOUCH_END,()=>this.viewLife(()=>Net.get(e.id)));
            });
        });
    }
    private lifeline(x:number,y:number,w:number,h:number,who:any=null):void{
        const s=who||this.s,n=this.makeNode('Lifeline');n.setPosition(x,-y);const g=n.addComponent(Graphics);
        const pad=this.mobile?36:24,x0=pad,x1=w-pad,span=x1-x0,by=h*.64,at=(age:number)=>x0+span*Math.min(100,Math.max(0,age))/100,done=s.mode==='result';
        g.fillColor=color(palette.faint);g.rect(x0,-by-2,span,4);g.fill();
        g.fillColor=color(palette.ink);g.rect(x0,-by-2,at(s.age)-x0,4);g.fill();
        g.fillColor=color(palette.rule);for(let a=0;a<=100;a+=10)g.rect(at(a)-.5,-by-9,1,7);g.fill();
        const seen:Record<number,number>={};g.fillColor=color(palette.teal);
        for(const e of s.history as any[]){const k=seen[e.age]=(seen[e.age]||0)+1;if(k<=4)g.circle(at(e.age),-(by-14-k*7),e.big?3.2:2);}g.fill();
        const le=expectedLife(birthArea(s),s.sex);
        if(le>0){g.fillColor=color(palette.gold);g.rect(at(le)-1,-by-2,2,this.mobile?30:22);g.fill();this.text('预期 '+Math.round(le),at(le)-60,by+(this.mobile?30:22),120,26,this.mobile?17:12,palette.gold,n).horizontalAlign=Label.HorizontalAlign.CENTER;}
        g.fillColor=color(palette.red);g.circle(at(s.age),-by,this.mobile?9:6);g.fill();
        const tag=this.text(s.age+'岁'+(done?' · 终':''),Math.min(w-170,Math.max(10,at(s.age)-80)),h*.08,160,40,this.mobile?26:17,palette.red,n,true,true);tag.horizontalAlign=Label.HorizontalAlign.CENTER;
        [0,50,100].forEach(a=>{this.text(String(a),at(a)-30,by+6,60,24,this.mobile?15:11,palette.muted,n).horizontalAlign=Label.HorizontalAlign.CENTER;});
    }
    private life():void{
        if(this.mobile){this.mobileLife();return;}
        const s=this.s,c=area(s),m=this.mobile;const oldOffset=this.scroll?.getScrollOffset().y||0;
        this.page(m?3200:1760);const x=m?30:80,w=m?660:1280;
        this.text('80亿分之一',x,18,180,45,m?26:17,palette.ink,this.body,true);
        this.ageLabel=this.text(s.age+'岁',x+190,8,140,65,m?44:36,palette.ink,this.body,true);
        this.text((s.year+s.age)+'年 · '+s.name+' · 1年≈'+Math.round(s.yearSec)+'秒',x,78,w,45,m?22:13,palette.muted);
        this.button(s.paused?'▶ 继续':'❚❚ 暂停',x,136,m?145:100,54,()=>{s.paused=!s.paused;save(s);this.life();});
        [1,2,4,8,12,16].forEach((n,i)=>this.button(n+'×',x+(m?155:110)+i*(m?100:60),136,m?90:52,54,()=>{s.speed=n;save(s);this.life();},s.speed===n));
        this.button('下一个抉择 »',x,207,m?310:200,64,()=>{nextDecision(s);this.show(s.mode==='result'?'result':'life');});
        this.button('保存并离开',x+(m?330:220),207,m?330:200,64,()=>{s.paused=true;save(s);this.show('home');});
        this.button('自动抉择：'+(s.auto?'开':'关'),x+440,207,200,64,()=>{s.auto=!s.auto;save(s);this.life();},!!s.auto);
        this.button('如果你正难受',x+660,207,200,64,()=>this.help());
        this.button('✎ 记一句想法',x+880,207,230,64,()=>this.writeThought());this.homeEntry();
        const left=x,center=m?x:420,right=m?x:1020;let y=300;
        if(!m){this.passport(left,y,320);this.stats(left,y+340,320);this.scene(center,y,580);this.focus(center,y+240,580);this.records(center,y+560,580);this.family(right,y,340);this.peers(right,y+280,340);this.lifeMap(right,y+650,340);}else{
            this.scene(x,y,660);y+=270;this.passport(x,y,660);y+=350;this.stats(x,y,660);y+=410;this.focus(x,y,660);y+=400;this.records(x,y,660);y+=570;this.family(x,y,660);y+=300;this.lifeMap(x,y,660);
        }
        if(oldOffset>0)this.scroll.scrollToOffset(new Vec2(0,Math.min(oldOffset,m?1900:500)),0);
        if(s.pending)this.decision();
    }
    private passport(x:number,y:number,w:number):void{const s=this.s,c=area(s);this.box(x,y,w,315);this.text('这个人',x+16,y+9,w-32,36,18,palette.red,this.body,false,true);this.box(x+16,y+43,w-32,2,palette.ink,this.body,palette.ink);
        this.text(s.name,x+20,y+65,w-40,48,31,palette.ink,this.body,true,true);
        this.text('性别        '+s.sex+'性\n出生地        '+birthArea(s).ko+' · '+s.year+'年\n居住地    '+I18n.localizeCity(s.city)+'\n出身        '+'●'.repeat(s.quintile)+'○'.repeat(5-s.quintile)+'\n职业        '+s.job,x+20,y+125,w-40,180,21,palette.ink);
    }
    private stats(x:number,y:number,w:number):void{const s=this.s;this.box(x,y,w,380);this.text('状态',x+20,y+18,w-40,40,26,palette.ink,this.body,false,true);
        const fields=[['health','健康',palette.green],['happiness','幸福',palette.gold],['knowledge','知识',palette.teal],['relations','人际关系',palette.red]];
        fields.forEach(([key,label,tint],i)=>{const yy=y+82+i*46;this.text(label,x+20,yy,104,36,19);this.box(x+130,yy+10,w-200,12,palette.faint,this.body,palette.faint);this.box(x+130,yy+10,(w-200)*Math.min(1,s[key]/100),12,tint,this.body,tint);this.text(String(Math.round(s[key])),x+w-56,yy,45,36,20);});
        this.text('净资产　'+this.money(s.assets)+'\n年收入　'+this.money(s.income),x+20,y+280,w-40,90,21,palette.muted);
    }
    private scene(x:number,y:number,w:number):void{this.box(x,y,w,220);this.drawScene(x+1,y+1,w-2,168,sceneModel(this.s),this.s.seed0||this.s.seed);this.text(area(this.s).ko+(this.s.city==='难民营'?'':this.s.city)+' · '+this.living(this.s),x+16,y+180,w-32,35,18);}
    private focus(x:number,y:number,w:number):void{const s=this.s;this.box(x,y,w,this.mobile?360:300);this.text('今年的重心',x+20,y+16,w-40,45,26,palette.ink,this.body,false,true);this.text(phase(s)+' · '+I18n.localizeCity(s.city)+' · '+area(s).ko+(focuses(s).length&&focusHints[s.focus]?' · '+focusHints[s.focus]:''),x+20,y+70,w-40,40,18,palette.muted);
        const fs=focuses(s);if(!fs.length)this.text('还是个婴儿，正由父母抚养。童年的点滴会慢慢累积；从六岁起，可以选择每一年的重心。这几年可以把速度调快一些。',x+20,y+120,w-40,165,this.mobile?24:20,palette.muted);
        else fs.forEach((f,i)=>{const col=i%3,row=Math.floor(i/3),bw=(w-56)/3;this.button(focusLabels[f],x+16+col*(bw+10),y+125+row*72,bw,60,()=>{s.focus=f;save(s);this.life();},f===s.focus);});
    }
    private records(x:number,y:number,w:number):void{this.box(x,y,w,this.mobile?530:850);this.text('人生记录',x+20,y+16,w-40,45,26,palette.ink,this.body,false,true);this.text('最新的在前',x+20,y+69,w-40,36,18,palette.teal);
        this.s.history.slice(0,this.mobile?4:7).forEach((e:any,i:number)=>{const yy=y+125+i*100;this.box(x+16,yy,70,35,palette.age);this.text(e.age+'岁',x+22,yy+3,60,30,17,palette.muted);this.box(x+20,yy+96,w-40,1,palette.rule);this.text(e.text,x+95,yy,w-115,90,20,palette.ink,this.body,false,i===0);});
    }
    private family(x:number,y:number,w:number):void{const s=this.s;this.box(x,y,w,260);this.text('家人与生活',x+20,y+20,w-40,45,26,palette.ink,this.body,false,true);this.text('母亲       '+(s.motherGone?'已去世':(s.mother+s.age)+'岁')+'\n父亲       '+(s.fatherGone?'已去世':(s.father+s.age)+'岁')+'\n兄弟姐妹       '+s.siblings+'人\n伴侣       '+(s.partner?'有':'还没有')+'\n孩子       '+s.children+'人',x+20,y+85,w-40,160,20);}
    private peers(x:number,y:number,w:number):void{this.box(x,y,w,350);this.text('和你同一刻出生的人',x+20,y+20,w-40,45,24,palette.ink,this.body,false,true);this.s.peers.forEach((p:any,i:number)=>{this.text(p.name,x+20,y+85+i*61,w-40,35,20);this.text(p.country+' · '+p.sex+(p.note?' · '+p.note:''),x+20,y+114+i*61,w-40,28,16,palette.muted);});}
    private lifeMap(x:number,y:number,w:number):void{const size=(w-60)/10,bottom=y+85+10*(size+2);this.box(x,y,w,145+10*(size+2));this.text('人生地图',x+20,y+20,w-40,45,26,palette.ink,this.body,false,true);for(let i=0;i<100;i++)this.box(x+20+i%10*(size+2),y+85+Math.floor(i/10)*(size+2),size,size,i<(this.s.years||[]).length?Moments.heat(this.s.years[i]):palette.faint,this.body,i===this.s.age?palette.red:palette.card);['低','中','高'].forEach((t,i)=>{this.box(x+20+i*(w-40)/3,bottom+12,14,14,Moments.heat([20,50,80][i]));this.text(t,x+42+i*(w-40)/3,bottom+5,(w-60)/3-22,32,18,palette.muted);});}
    private modal(title:string,height=520):Node{if(this.overlay)this.overlay.destroy();const mask=this.makeNode('ModalMask',this.root);mask.setPosition(-this.width/2,this.height/2);const bg=this.box(0,0,this.width,this.height,'#758488',mask,'#758488');const mg=bg.getComponent(Graphics)!;mg.clear();mg.fillColor=this.dark?new Color(4,11,25,175):new Color(31,28,24,135);mg.rect(0,-this.height,this.width,this.height);mg.fill();bg.on(Node.EventType.TOUCH_END,()=>{},this);
        const w=Math.min(660,this.width-50),x=(this.width-w)/2,y=(this.height-height)/2;const box=this.box(x,y,w,height,palette.card,mask);const cardArt=box.getComponent(Graphics)!;cardArt.clear();cardArt.lineWidth=1.5;cardArt.fillColor=color(palette.rule);cardArt.roundRect(0,-height,w,height,16);cardArt.fill();cardArt.fillColor=color(palette.card);cardArt.roundRect(1.5,-height+1.5,w-3,height-3,14.5);cardArt.fill();this.text(title,25,22,w-50,75,30,palette.ink,box,true,true);this.overlay=mask;
        // 窗口比弹窗矮的时候（横屏、很扁的浏览器窗口）把弹窗整体缩小，保证底下的按钮一定点得到。
        if(height>this.height-30){const k=(this.height-30)/height;box.setScale(k,k,1);box.setPosition((this.width-w*k)/2,-15);}
        return box;
    }
    private decision():void{const d=this.s.pending;if(!d)return;const back=this.canUndo()&&!/^(care|flee|ill-|resettle|reflect)/.test(String(d.id));   // 家人住院、逃难、生病这类时刻不放广告入口
        const reflect=/^reflect/.test(String(d.id));const n=this.modal(d.title,320+d.choices.length*95+(back||reflect?95:0));this.text(d.body,25,105,610,110,24,palette.muted,n);
        const shown=Date.now();
        d.choices.forEach((o:any,i:number)=>this.button(o.label,25,230+i*90,610,72,()=>{if(Date.now()-shown<450)return;this.undo={shot:JSON.stringify(this.s),used:this.undo?this.undo.used:0};choose(this.s,i);this.show(this.s.mode==='result'?'result':'life');},false,n));
        if(reflect)this.button('✎ 记一句想法',25,240+d.choices.length*90,610,66,()=>this.writeThought(),false,n);
        if(back)this.button(Store.isPro()?'悔一步':'▶ 看一段视频，回到上一个抉择',25,240+d.choices.length*90,610,66,()=>this.takeBack(),false,n);}
    // 悔一步：回到上一个抉择之前。免费版一生最多三次，每次看一段视频。
    private canUndo():boolean{return Ads.ready()&&!!this.undo&&(Store.isPro()||this.undo.used<3)&&!this.guest&&!this.undo.fresh;}
    private takeBack():void{const u=this.undo;if(!u)return;Ads.show().then((ok:boolean)=>{if(!isValid(this.node))return;if(!ok){this.adMissed();return;}const s=JSON.parse(u.shot);this.undo={shot:u.shot,used:u.used+1,fresh:true};this.close();
        // 从结局退回去重走：把刚才那个结局从「我走过的人生」里拿掉，等再走完时记新的。
        try{const k=(Engine as any).archiveKey,a=loadArchive().filter((p:any)=>p&&p.id!==s.id);if(k)sys.localStorage.setItem(k,JSON.stringify(a));}catch(e){/* 拿不掉就留着旧的 */}
        this.s=s;save(s);this.show('life');});}
    private adMissed():void{this.info('没有看完','视频没有播完，或者现在没有可播的视频，这一次不算。',360);}
    // 别人的人生每天免费看三段，之后每看一段视频再加五段。
    private views():any{let v:any={};try{v=JSON.parse(sys.localStorage.getItem('one-life.views')||'{}');}catch(e){v={};}if(!v||v.day!==this.today())v={day:this.today(),left:3};return v;}
    private viewsLeft():number{return Math.max(0,this.views().left|0);}
    private viewNeedsAd():boolean{return !Store.isPro()&&Ads.ready()&&this.viewsLeft()<=0;}
    // 打开一段别人的人生：先确认还有次数（没有就先看一段视频），取到并且重演成功了才扣一次；中途玩家已经去了别的页面，就不再把他拉回来。
    private viewLife(get:()=>Promise<any>,done?:()=>void):void{
        const open=()=>{const nav=this.nav;get().then((d:any)=>{if(!isValid(this.node)||nav!==this.nav)return;const g=d&&d.code&&!this.blocked.has(String(d.id))?replay(d.code):null;if(!g){this.info('没能打开','这一段暂时取不回来，没有扣次数。可以换一段，或者过一会儿再试。',400);return;}
            const v=this.views();if(!Store.isPro()&&Ads.ready()){v.left=Math.max(0,(v.left|0)-1);sys.localStorage.setItem('one-life.views',JSON.stringify(v));}g.sharedId=d.id;g.flowers=d.flowers||0;if(done)done();this.guest=g;this.show('result');});};
        if(!this.viewNeedsAd()){open();return;}
        Ads.show().then((ok:boolean)=>{if(!isValid(this.node))return;if(!ok){this.adMissed();return;}const v=this.views();v.left=5;sys.localStorage.setItem('one-life.views',JSON.stringify(v));open();});
    }
    private info(title:string,body:string,h=520):void{const n=this.modal(title,h);this.text(body,25,110,610,h-280,24,palette.muted,n);this.button('知道了',25,h-110,610,72,()=>this.close(),true,n);}
    // 首页下半段：怎么抽出生、是否出现战乱、这是怎么运作的、内容提示、求助与反馈。手机和桌面共用。
    private about(x:number,y:number,w:number,again:()=>void,full=true):number{
        const m=this.mobile,f=m?1:.78,bh=m?70:56,half=(w-20)/2,china=this.options.mode==='china';
        if(full){
        this.text('出生怎么抽',x,y,w,50,28*f);y+=m?62:46;
            ([['birth','此刻出生的婴儿'],['pop',china?'现在活着的14亿人':'现在活着的80亿人']] as string[][]).forEach((o,i)=>this.button(o[1],x+i*(half+20),y,half,bh,()=>{this.options.draw=o[0];again();},this.options.draw===o[0]));y+=bh+(m?30:20);
            this.button((this.options.gentle?'✓ ':'')+'这一生不出现战乱',x,y,w,bh,()=>{this.options.gentle=!this.options.gentle;again();},this.options.gentle);y+=bh+(m?50:34);
            this.box(x,y,w,2,palette.rule,this.body,palette.rule);y+=m?30:22;
        }

        const origin=countries.find((c:any)=>c.id===this.options.origin)||countries[0];
        this.button('拿来对比的出生地：'+origin.ko+' ›',x,y,half,bh,()=>this.pickOrigin(Math.max(0,Math.floor([...countries].sort((a:any,b:any)=>b.pop-a.pop).findIndex((c:any)=>c.id===origin.id)/8)),again));
        this.button('金额显示：'+(this.options.currency==='CNY'?'人民币':'美元'),x+half+20,y,half,bh,()=>{this.options.currency=this.options.currency==='CNY'?'USD':'CNY';again();});y+=bh+(m?30:20);
        this.button('这是怎么运作的？ ›',x,y,w,bh,()=>this.info('这是怎么运作的？','出生地按各地真实的出生人数（或现有人口）来抽，家境按当地的收入分布来抽。\n\n之后每一年，上学、工作、成家、生病、离世的可能性，都由世界银行等机构的公开统计推算，再加上你当年的选择。\n\n所以它不是剧本：同样的出生，每次走出来的一生都不一样。数字是统计上的可能性，不是对任何地方、任何人的评判。',760));y+=bh+(m?30:20);
        this.text('这里会出现死亡、疾病、战乱、贫穷、童工、失去亲人这些沉重的事，它们按真实统计的可能性发生，只用一两句话带过，不描写场面。适合16岁以上。',x,y,w,m?150:80,22*f,palette.muted);y+=m?170:92;
        this.text('数字来自世界银行等公开统计。文字和规则由开发者借助 AI 工具编写，运行时不调用 AI；里面的人都由规则生成，不是真人经历。',x,y,w,m?100:56,22*f,palette.muted);y+=m?125:70;
        this.button('隐私政策',x,y,w,bh,()=>this.privacy(false));y+=bh+(m?24:16);
        if(this.nativeSession?.privacyRequired){
            this.button('AdMob · '+this.tr('隐私政策'),x,y,w,bh,()=>this.nativeSession?.privacy(),false,this.body,true);
            y+=bh+(m?24:16);
        }
        const third=(w-40)/3;
        this.button('如果你正难受',x,y,third,bh,()=>this.help());
        this.button('意见反馈',x+third+20,y,third,bh,()=>{if(Platform.openForum())return;this.info('意见反馈','发现奇怪的地方、不合理的数字，或者有任何想法，欢迎在游戏的 TapTap 论坛里告诉我们。我们会持续修正。');});
        this.button('更新说明',x+(third+20)*2,y,third,bh,()=>this.info('更新说明','V1.1.0\n· 顶部常驻首页入口，暂停保存进度\n· 出生地球落点仪式，可跳过\n· 人生地图按逐年幸福着色\n· 本地随想便签与结局长图导出\n· 像素屋瓦、人物与树木细节\n· 分省统计出处核查与平台能力桥接',720));
        return y+bh;
    }
    private countryList(page=0):void{const all=[...countries].sort((a,b)=>b.b-a.b),per=12,pages=Math.ceil(all.length/per),n=this.modal('177个国家与地区',850),a=all.slice(page*per,page*per+per);
        this.text('按出生人数排列　·　预期寿命　·　人均GDP（PPP）',25,84,610,30,17,palette.muted,n);
        this.text(a.map((c:any,i:number)=>(page*per+i+1)+'　'+c.ko+'　'+Number(c.le).toFixed(1)+'岁　US$'+Math.round(c.ppp).toLocaleString()).join('\n'),25,120,610,530,22,palette.ink,n);
        if(page>0)this.button('‹ 上一页',25,662,295,64,()=>this.countryList(page-1),false,n);
        if(page<pages-1)this.button('下一页 ›',340,662,295,64,()=>this.countryList(page+1),false,n);
        this.text((page+1)+' / '+pages,25,734,610,30,17,palette.muted,n).horizontalAlign=Label.HorizontalAlign.CENTER;
        this.button('返回',25,770,610,60,()=>this.close(),true,n);}
    // 我走过的人生：过去走完的人生，分页看。打开其中一段只是「看」，不会动到正在进行的人生。
    private archive(page=0):void{const a=loadArchive(),per=5,pages=Math.max(1,Math.ceil(a.length/per)),close=()=>{this.overlay?.destroy();this.overlay=null;};const n=this.modal('我走过的人生',800);
        if(!a.length)this.text('还没有走完的人生。\n完成一生后，记录会留在这里。',25,120,610,220,26,palette.muted,n);
        else a.slice(page*per,page*per+per).forEach((s:any,i:number)=>this.button(s.name+' · '+s.age+'岁 · '+birthArea(s).ko,25,110+i*92,610,78,()=>{close();s.mine=true;this.guest=s;this.show('result');},false,n));
        if(page>0)this.button('‹ 上一页',25,585,295,62,()=>this.archive(page-1),false,n);
        if(page<pages-1)this.button('下一页 ›',340,585,295,62,()=>this.archive(page+1),false,n);
        if(a.length)this.text((page+1)+' / '+pages+'　共 '+a.length+' 段',25,655,610,34,18,palette.muted,n).horizontalAlign=Label.HorizontalAlign.CENTER;
        this.button('返回',25,700,610,72,close,true,n);}
    // 别人的人生：服务器只给人生码，这里用同一套规则在本机重演出来再看。
    private others(before:number|null=null):void{
        const n=this.modal('别人的人生',840);const wait=this.text('正在取回……',25,120,610,80,26,palette.muted,n);
        const close=()=>{this.overlay?.destroy();this.overlay=null;};
        this.button('返回',330,740,305,75,close,true,n);
        const rand=()=>{if(!before)this.button((this.viewNeedsAd()?'▶ ':'')+'随机遇见一段',25,740,290,75,()=>this.viewLife(()=>Net.random(dataTag()),close),false,n);};
        Net.list({tag:dataTag(),before:before||undefined}).then((r:any)=>{
            if(!isValid(n))return;
            if(!r||!r.list){wait.string=this.tr('现在连不上。\n不联网也可以照常开始自己的一生。');return;}
            rand();   // 列表取得回来，才给「随机遇见一段」
            const list=this.visibleLives(r.list);
            if(r.next)this.button('更早的 ›',25,655,610,66,()=>this.others(r.next),false,n);
            if(!list.length){wait.string=this.tr(r.list.length?'暂无可显示的人生。':before?'已经看到最早的一段了。':'还没有人留下走完的一生。\n你可以是第一个。');return;}
            wait.node.destroy();
            const paid=this.viewNeedsAd();if(paid)this.text('今天免费的三段看完了。带 ▶ 的要先看一段视频，看完可以再看五段。',25,78,610,30,17,palette.muted,n);
            list.slice(0,6).forEach((e:any,i:number)=>this.button((paid?'▶ ':'')+e.name+' · '+e.age+'岁 · '+e.bornName+(e.flowers?' · '+e.flowers+'朵花':''),25,110+i*90,610,76,()=>{
                this.viewLife(()=>Net.get(e.id),close);
            },false,n));
        });
    }
    private result():void{
        const s=this.guest||this.s,old=!!this.guest&&!!this.guest.mine,guest=!!this.guest&&!old,bio=biography(s),mem=memorial(s);const wide=!this.mobile,rows=Math.ceil(mem.album.length/(wide?3:2));const hall=330+140+190+(mem.album.length?90+rows*(wide?150:200):0)+mem.things.length*92+90+mem.moments.length*88+90+mem.last.length*88+60;this.page(wide?Math.max(1150,(guest?450:800)+hall):(guest?1500:1850)+hall);let x=wide?100:30,w=wide?560:660;
        // 上半页是一张可以直接截图的结局卡。
        this.box(x,30,w,890);this.archiveBorder(x+10,40,w-20,870);
        this.text(guest?'另一个人的一生':old?'一段过去的人生':'一段人生，走到了最后',x+28,56,w-240,40,22,palette.teal);
        this.text(s.name,x+28,104,w-56,90,54,palette.ink,this.body,true,true);
        this.text(s.year+' — '+(s.year+s.age)+' · '+(birthArea(s).full||birthArea(s).ko)+(s.abroad!=null?' → '+area(s).ko:'')+(s.cause?' · '+s.cause:''),x+28,198,w-56,68,24,palette.muted);
        this.lifeline(x,270,w,200,s);
        this.box(x+28,488,w-56,2,palette.faint,this.body,palette.faint);
        this.text(bio.lines.join('\n')+(bio.compare?'\n'+bio.compare:''),x+28,506,w-56,310,24,palette.ink);
        this.box(x+28,828,w-56,2,palette.ink,this.body,palette.ink);
        this.text('80亿分之一',x+28,846,220,44,26,palette.ink,this.body,true);
        this.text('走过 '+s.age+' 年 · 留下 '+s.history.length+' 个片段',x+w-360,852,332,36,20,palette.muted).horizontalAlign=Label.HorizontalAlign.RIGHT;
        this.text(guest?'在同一个世界上，\n有人这样过完了一生。':'八十亿人里，有过这样一个人。\n这一程，是你陪着走完的。',x,960,w,100,30,palette.ink,this.body,true);
        let y=1100;
        if(wide){x=720;w=620;y=115;}   // 宽屏：左边是结局卡，右边是按钮和人生馆
        this.button('保存结局长图',x,y,w,85,()=>{const r=Moments.exportEnding(s,biography(s),expectedLife(birthArea(s),s.sex),Moments.read(sys.localStorage,s.id),this.tr.bind(this),palette);if(!r.ok)this.info('保存结局长图',r.message||'请截图保存结局。',460);},true);y+=110;
        const notes=Moments.read(sys.localStorage,s.id);if(notes.length){const nh=90+notes.length*100;this.box(x,y,w,nh,palette.note);this.text('此刻的想法',x+20,y+14,w-40,45,26,palette.ink,this.body,true);notes.forEach((t:any,i:number)=>this.text(this.tr(t.age+'岁')+' · '+t.text,x+20,y+64+i*100,w-40,96,22,palette.ink,this.body,false,false,true));y+=nh+25;this.body.getComponent(UITransform)!.height+=nh+135;}else this.body.getComponent(UITransform)!.height+=110;this.homeEntry();
        const share=()=>{if(s.sharedId&&Platform.canShare()){this.button('发给好友',x,y,w,85,()=>{Platform.shareLife(s.sharedId,this.tr(s.name+'的一生'));});y+=110;}};
        if(guest){
            const count=this.text('已有 '+(s.flowers||0)+' 人献花',x,y,w,40,22,palette.muted);y+=55;
            this.button('献一朵花',x,y,w,85,()=>{const fid=String(s.sharedId);if(this.flowered[fid]){this.info('已经献过了','这一段人生，你已经献过一朵花。',360);return;}this.flowered[fid]=true;Net.flower(s.sharedId).then((r:any)=>{if(!isValid(this.node))return;if(!r){this.flowered[fid]=false;this.info('没有送到','现在连不上，这朵花没有送到。',360);return;}if(isValid(count.node))count.string=this.tr('已有 '+r.flowers+' 人献花');});},true);y+=110;
            share();
            this.button('再看一段',x,y,w,85,()=>this.others());y+=110;
        }else if(old){
            share();this.button('回到我走过的人生',x,y,w,85,()=>this.archive(),true);y+=110;
        }else{
            // 走完的一生自动留一份人生码在服务器上：没有名字以外的文字，也没有账号。
            if(!s.sharedId&&s.mode==='result')Net.submit(lifeCode(s)).then((r:any)=>{if(r&&r.id){s.sharedId=r.id;const live=load();if(live&&live.id===s.id)save(s);if(this.screen==='result'&&!this.guest&&this.s===s&&Platform.canShare()){if(this.overlay)this.shareLate=true;else this.redrawResult();}}});
            this.button('再出生一次',x,y,w,85,()=>{this.s=null;this.undo=null;this.beginBirth();},true);y+=110;
            share();
            this.button('看看别人的人生',x,y,w,85,()=>this.others());y+=110;
            this.button('我走过的人生',x,y,w,85,()=>this.archive());y+=110;
        }
        // ----- 人生馆：这段人生留下了什么 -----
        if(mem.album.length){this.button('▷ 回放这一生',x,y,w,85,()=>this.film(s,0));y+=110;}
        y+=20;this.box(x,y,w,2,palette.ink,this.body,palette.ink);y+=30;
        this.text('每一年的幸福',x,y,w,44,28,palette.ink,this.body,true);y+=58;
        if(mem.years.length){const n=this.makeNode('Years');n.setPosition(x,-y);const g=n.addComponent(Graphics),bw=w/Math.max(40,mem.years.length);mem.years.forEach((v:number,i:number)=>{const c=color(this.dark?Moments.heat(v,palette):v>=66?palette.red:v>=40?palette.gold:palette.teal);c.a=Math.round(110+145*Math.min(1,v/100));g.fillColor=c;const h=8+112*Math.min(1,Math.max(0,v/100));g.rect(i*bw,-120,Math.max(1,bw-1.5),h);g.fill();});}
        y+=132;this.text(this.dark?'一根柱子是一年。越高，那一年过得越好。':'一根柱子是一年。越高、越红，那一年过得越好。',x,y,w,36,19,palette.muted);y+=56;
        this.box(x,y+6,26,26,mem.colour.name==='靛蓝'||mem.colour.name==='灰蓝'?palette.teal:mem.colour.name==='青绿'?palette.green:mem.colour.name==='浅白'?palette.faint:mem.colour.name==='暖橙'?palette.gold:palette.red);
        this.text('这段人生的颜色是'+mem.colour.name+'：'+mem.colour.note+'。'+(mem.theme?'　那天的主题是「'+mem.theme+'」。':''),x+40,y,w-40,68,21,palette.ink);y+=84;
        {const o=countries.find((c:any)=>c.id===this.options.origin);if(o&&o.le&&o.id!==birthArea(s).id){const d=Math.round(s.age-o.le);this.text('如果生在'+o.ko+'：那里的预期寿命是 '+Math.round(o.le)+' 岁，这一生'+(d>=0?'比那多走了 '+d+' 年。':'比那少了 '+(-d)+' 年。'),x,y,w,60,21,palette.muted);y+=76;}}
        if(mem.album.length){
            this.text('相册',x,y,w,44,28,palette.ink,this.body,true);y+=62;
            const cols=wide?3:2,cw=(w-16*(cols-1))/cols,ch=cw*.42;
            mem.album.forEach((a:any,i:number)=>{const cx=x+(i%cols)*(cw+16),cy=y+Math.floor(i/cols)*(ch+50);this.box(cx,cy,cw,ch+2);this.drawScene(cx+1,cy+1,cw-2,ch,a.scene,(s.seed0||s.seed)+a.age);this.text(a.age===0&&!this.lang.startsWith('zh')?'你出生了':a.caption,cx+4,cy+ch+8,cw-8,34,18,palette.muted);});
            y+=Math.ceil(mem.album.length/cols)*(ch+50)+28;
        }
        this.text('留下的东西',x,y,w,44,28,palette.ink,this.body,true);y+=62;
        mem.things.forEach((t:any)=>{this.box(x,y,w,80);this.text(t.name,x+24,y+10,w*.42,60,26,palette.ink,this.body,true);this.text(t.note,x+w*.45,y+14,w*.55-24,56,21,palette.muted);y+=92;});
        if(mem.moments.length){y+=28;this.text('重要的时刻',x,y,w,44,28,palette.ink,this.body,true);y+=62;}
        mem.moments.forEach((h:any)=>{this.text(h.age+'岁',x,y+4,90,40,21,palette.red,this.body,true);this.text(h.text,x+96,y,w-96,80,23,palette.ink);y+=88;});
        y+=28;this.text('最后的时刻',x,y,w,44,28,palette.ink,this.body,true);y+=62;
        mem.last.forEach((h:any)=>{this.text(h.age+'岁',x,y+4,90,40,21,palette.muted,this.body,true);this.text(h.text,x+96,y,w-96,80,23,palette.ink);y+=88;});
        y+=20;
        // 两个要看视频的入口放在页面最下面，不抢在生平前面；没来得及长大的人生不放。
        if(!guest&&!old&&s.age>=6){
            if(this.canUndo()&&this.s===s){this.button(Store.isPro()?'从最后一个抉择重新走':'▶ 看一段视频，从最后一个抉择重新走',x,y,w,75,()=>this.takeBack());y+=95;}
            if(Ads.ready()&&s.opt&&s.seed0!=null){this.button(Store.isPro()?'同样的出生再活一次':'▶ 看一段视频，同样的出生再活一次',x,y,w,75,()=>{Ads.show().then((ok:boolean)=>{if(!isValid(this.node))return;if(!ok){this.adMissed();return;}this.undo=null;this.s=newPerson({...this.options,...s.opt,seed:s.seed0});this.options.mode=this.s.opt.mode;this.kept[this.birthKey(this.options.mode)]=this.s;save(this.s);this.show('birth');});});y+=95;}
        }
        if(guest&&s.sharedId!=null){
            this.button('举报并屏蔽',x,y,w,72,()=>this.report(String(s.sharedId)));y+=92;
        }
        this.button('如果你正难受',x,y,(w-20)/2,75,()=>this.help());
        this.button('回到首页',x+(w+20)/2,y,(w-20)/2,75,()=>this.show('home'));
        // 页面长度按实际内容收口，底下不留一大截空白。
        this.body.getComponent(UITransform)!.setContentSize(this.width,Math.max(this.height,(wide?Math.max(y+75,1080):y+75)+60));
    }
    private money(n:number):string{if(!n)return '—';return this.options.currency==='CNY'?'约¥'+Math.round(n*PPP_CNY).toLocaleString():'US$'+Math.round(n).toLocaleString();}
    update(dt:number):void{this.clock+=dt;if(this.screen==='home'){if(this.births?.isValid)this.births.string=String(Math.floor(this.clock*4.2));if(this.deaths?.isValid)this.deaths.string=String(Math.floor(this.clock*1.9));}
        if(this.screen==='life'&&!this.overlay){const age=this.s.age;advance(this.s,Math.min(dt,.25)*1000);if(this.s.mode==='result')this.show('result');else if(this.s.age!==age||this.s.pending)this.life();}}
    onDestroy():void{this.stopObserving?.();this.nativeSession?.close();this.thoughtLayer?.remove();game.off(Game.EVENT_HIDE,this.hide,this);if(DEBUG)delete(globalThis as any).__oneLife;}
}
