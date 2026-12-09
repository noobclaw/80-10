"use strict";
// 人生模拟规则层：不依赖 Cocos，可在 Node 中直接测试（tools/check-engine.cjs）。
// 所有随机都来自存档里的种子，读档重来得到同一结果。
// 模型说明见 README「规则模型」；这里的公式是游戏规则，不是现实预测。

exports.dataTag = exports.replay = exports.lifeCode = exports.biography = exports.summary = exports.RULES = exports.sceneModel = exports.birthArea = exports.loadArchive = exports.load = exports.save = exports.endLife = exports.nextDecision = exports.advance = exports.choose = exports.focuses = exports.focusHints = exports.focusLabels = exports.phase = exports.log = exports.newPerson = exports.area = exports.random = exports.liveKey = exports.archiveKey = exports.clamp = exports.bindStorage = exports.expectedLife = exports.quintileShare = exports.sourceLabel = void 0;
let storage;
function bindStorage(adapter) { storage = adapter; }
exports.bindStorage = bindStorage;
const Data = require("./Data.js");
const clamp = (n, a = 0, b = 100) => Math.min(b, Math.max(a, n));
exports.clamp = clamp;
exports.archiveKey = 'one-life.rebuild.archive.v2';
exports.liveKey = 'one-life.rebuild.current.v2';
const VERSION = 2;
// 规则版本：规则或文字一改就要加一。分享码只在同一规则版本、同一份数据下才能原样重演。
const RULES = '0.3.5';
exports.RULES = RULES;

// ---------- 随机 ----------
function random(s) { let x = s.seed | 0; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; s.seed = x >>> 0; return s.seed / 4294967296; }
exports.random = random;
const pick = (s, a) => a[Math.floor(random(s) * a.length)];
const chance = (s, p) => random(s) < p;
function gauss(s) { const u = Math.max(1e-9, random(s)), v = random(s); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function poisson(s, mean) { const L = Math.exp(-Math.max(0, mean)); let k = 0, p = 1; do { k++; p *= random(s); } while (p > L && k < 20); return k - 1; }
function weighted(s, weights) { const total = weights.reduce((n, w) => n + w, 0); let r = random(s) * total; for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; } return weights.length - 1; }

// ---------- 数据 ----------
const CHINA = Array.isArray(Data.china) ? Data.china : [];
// 别的年代：Data.eras = { '1960': { CHN: { le, u5, ppp, b, pop, … } } }。有这份数据时，那个年代出生的人用当年的数字。
const ERAS = Data.eras || {}, eraCache = new Map();
function inEra(c, era) { const patch = era && ERAS[era] && ERAS[era][c.id]; if (!patch) return c; const k = c.id + '@' + era; if (!eraCache.has(k)) eraCache.set(k, Object.assign({}, c, patch, { key: k })); return eraCache.get(k); }
const area = s => inEra(byId(s.country), s.era);
exports.area = area;
const birthArea = s => inEra(byId(s.born || s.country), s.era);
exports.birthArea = birthArea;
const known = id => Data.countries.some(c => c.id === id) || CHINA.some(c => c.id === id);
const byId = id => Data.countries.find(c => c.id === id) || CHINA.find(c => c.id === id) || Data.countries[0];
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const sourceLabel = () => (Data.dataInfo && Data.dataInfo.kind === 'worldbank' ? '世界银行 WDI' : '演示参数，非真实统计');
exports.sourceLabel = sourceLabel;
let FACT_CN = false;   // false：世界模式；'cn'：大陆省份，写「全国」；'region'：香港、澳门、台湾，这几项用的是大陆全国值，所以不写
const fact = text => (FACT_CN === 'region' ? '' : `（${FACT_CN ? text.replace('该地区', '全国') : text}；${sourceLabel()}）`);
const factMode = s => { const c = area(s); return c.cn ? (c.hukou ? 'cn' : 'region') : false; };
// 中国模式里用到的全国性事实，出处单独写。
const eduFact = s => { const c = area(s); return c.cn ? (c.eduYears ? cnFact(`${c.ko}15岁及以上人口平均受教育年限${c.eduYears}年`, CENSUS) : '') : fact(`该地区预期受教育年限约${num(c.eys, 12)}年`); };
const cnFact = (text, source) => `（${text}；${source}）`;
const CENSUS = '第七次全国人口普查';

// ---------- 统计工具 ----------
function normCdf(x) { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2); const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
function probit(p) { let lo = -8, hi = 8; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (normCdf(mid) < p) lo = mid; else hi = mid; } return (lo + hi) / 2; }
// 用基尼系数按对数正态分布推出五个收入组各自相当于人均水平的倍数。
const shareCache = new Map();
function quintileShare(gini) {
    const g = clamp(num(gini, .35), .2, .65), key = g.toFixed(3);
    if (!shareCache.has(key)) {
        const sigma = Math.SQRT2 * probit((1 + g) / 2), lorenz = p => (p <= 0 ? 0 : p >= 1 ? 1 : normCdf(probit(p) - sigma));
        shareCache.set(key, [1, 2, 3, 4, 5].map(q => (lorenz(q / 5) - lorenz((q - 1) / 5)) * 5));
    }
    return shareCache.get(key);
}
exports.quintileShare = quintileShare;

// ---------- 死亡率 ----------
// 5岁前：按该地区5岁以下死亡率分配到各年（第一年占七成）。
// 5岁后：意外底数 + 随年龄指数上升的老化项；老化项的水平按该地区、该性别的出生时预期寿命校准。
const AGING = .088, ACCIDENT = .0004, LATE = .06;   // LATE：85岁以后风险再加速，不然百岁老人会多得离谱
function hazardCurve(u5, level) { const q = clamp(u5, .5, 400) / 1000, h = []; for (let a = 0; a <= 115; a++) h.push(a === 0 ? q * .7 : a < 5 ? q * .3 / 4 : Math.min(.95, ACCIDENT + level * Math.exp(AGING * (a - 30) + (a > 85 ? LATE * (a - 85) : 0)))); return h; }
function lifeFromCurve(h) { let alive = 1, years = 0; for (let a = 0; a < h.length; a++) { years += alive * (1 - h[a] / 2); alive *= 1 - h[a]; } return years; }
const curveCache = new Map();
function curveFor(c, sex) {
    const key = (c.key || c.id) + sex;
    if (!curveCache.has(key)) {
        const target = clamp(num(c.le, 72) + (sex === '女' ? 1 : -1) * num(c.gap, 4) / 2, 35, 95);
        let lo = 1e-7, hi = .05;
        for (let i = 0; i < 50; i++) { const mid = Math.sqrt(lo * hi); if (lifeFromCurve(hazardCurve(c.u5, mid)) > target) lo = mid; else hi = mid; }
        curveCache.set(key, hazardCurve(c.u5, Math.sqrt(lo * hi)));
    }
    return curveCache.get(key);
}
const expectedLife = (c, sex) => lifeFromCurve(curveFor(c, sex));
exports.expectedLife = expectedLife;
const WEALTH_RISK = [1.22, 1.1, 1, .93, .87];
// 健康系数沿用 0.1.0 的写法；乘上这个常数，是为了让平均寿命仍落在该地区的预期寿命附近（由 tools/check-engine.cjs 核对）。
const HEALTH_NORM = 1.65;
function yearlyRisk(s) { const h = curveFor(area(s), s.sex)[clamp(s.age - 1, 0, 115)]; return Math.min(.97, h * (s.age <= 5 ? 1 : clamp((110 - s.health) / 40, .4, 2.5) * HEALTH_NORM) * WEALTH_RISK[s.quintile - 1]); }
function drawDeathAge(s, c, sex, from = 0) { const h = curveFor(c, sex); for (let a = from; a < h.length; a++) if (chance(s, h[a])) return a; return 115; }

// ---------- 文案 ----------
// 名字按性别分开；没有名单的地区用通用名单。
// 外国名字一律用中文音译，按大区各备一组；玩家看到的名字不含其他文字。
const NAME_SETS = {
    cn: { 男: ['林知远', '陆景行', '周予安', '陈沐言'], 女: ['许安宁', '沈星禾', '周予宁', '陈沐晴'] },
    jp: { 男: ['铃木悠真', '田中阳翔', '小林苍', '山本凑'], 女: ['佐藤阳葵', '高桥结衣', '中村凛', '伊藤纱良'] },
    kr: { 男: ['李敏俊', '金道允', '朴施宇', '崔夏准'], 女: ['金瑞妍', '朴智宇', '李夏恩', '郑秀雅'] },
    mn: { 男: ['巴特尔', '特木尔', '恩和', '甘巴特'], 女: ['萨仁', '娜仁', '乌兰', '其其格'] },
    sa: { 男: ['阿拉夫·夏尔马', '伊尚·库马尔', '罗汉·佩雷拉', '比卡什·塔帕'], 女: ['阿娜雅·帕特尔', '迪娅·辛格', '卡维亚·纳伊尔', '普丽娅·古隆'] },
    ar: { 男: ['奥马尔·哈桑', '优素福·哈利勒', '卡里姆·纳赛尔', '萨米尔·阿里'], 女: ['莱拉·哈桑', '努尔·拉赫曼', '玛丽亚姆·萨利赫', '亚斯敏·哈达德'] },
    ir: { 男: ['阿里·礼萨伊', '法尔哈德·卡里米', '鲁斯塔姆·纳扎罗夫', '哈米德·阿赫马迪'], 女: ['萨拉·莫拉迪', '娜希德·阿赫马迪', '扎赫拉·侯赛尼', '帕里莎·拉希米'] },
    tk: { 男: ['埃姆雷·耶尔马兹', '铁木尔·卡里莫夫', '努尔兰·阿赫梅托夫', '埃尔钦·阿利耶夫'], 女: ['艾谢·德米尔', '古丽娜拉·阿利耶娃', '艾古丽·努尔兰', '莱拉·马梅多娃'] },
    he: { 男: ['约纳坦·科恩', '丹尼尔·利维', '伊泰·本大卫', '奥马尔·曼苏尔'], 女: ['诺阿·米兹拉希', '塔玛尔·佩雷茨', '玛雅·弗里德曼', '莱拉·哈提卜'] },
    af: { 男: ['奇迪·埃泽', '科菲·门萨', '塔里库·贝克莱', '朱马·姆万吉'], 女: ['阿达·奥卡福', '阿玛拉·迪亚洛', '恩凯奇·巴洛贡', '万吉鲁·卡马乌'] },
    la: { 男: ['马特奥·加西亚', '迭戈·罗德里格斯', '胡安·埃尔南德斯', '卡洛斯·门多萨'], 女: ['索菲娅·马丁内斯', '卡米拉·洛佩斯', '瓦伦蒂娜·佩雷斯', '露西亚·拉米雷斯'] },
    pt: { 男: ['卢卡斯·席尔瓦', '加布里埃尔·桑托斯', '若昂·奥利维拉', '佩德罗·费雷拉'], 女: ['安娜·科斯塔', '玛丽亚·索萨', '比阿特丽斯·利马', '茱莉亚·阿尔维斯'] },
    pk: { 男: ['阿里·汗', '哈桑·拉扎', '伊姆兰·侯赛因', '比拉勒·阿赫迈德'], 女: ['阿伊莎·汗', '法蒂玛·马利克', '扎伊娜布·谢赫', '萨娜·乔杜里'] },
    vn: { 男: ['阮文明', '陈国俊', '黎光辉', '范德英'], 女: ['阮氏兰', '陈氏梅', '黎秋河', '范玉英'] },
    th: { 男: ['颂猜·乍仑', '阿南·蓬萨', '吴敏吞', '索昆·森'], 女: ['素妮·蓬萨', '玛丽·西里婉', '杜钦钦', '索菲·占'] },
    ph: { 男: ['何塞·雷耶斯', '马克·桑托斯', '胡安·德拉克鲁斯', '保罗·加西亚'], 女: ['玛丽亚·克鲁兹', '安吉拉·雷耶斯', '乔伊·巴蒂斯塔', '格蕾丝·拉莫斯'] },
    en: { 男: ['诺亚·米勒', '伊森·威尔逊', '奥利弗·布朗', '杰克·泰勒'], 女: ['艾玛·威廉姆斯', '奥利维娅·贝内特', '格蕾丝·克拉克', '露西·埃文斯'] },
    we: { 男: ['路易·马丁', '卢卡·罗西', '扬·穆勒', '埃里克·约翰松'], 女: ['莱娜·梅西耶', '卡米耶·贝尔纳', '安娜·施密特', '索菲·延森'] },
    sl: { 男: ['托马斯·诺瓦克', '安德烈·科瓦连科', '米哈伊尔·彼得罗夫', '马雷克·科瓦尔斯基'], 女: ['安娜·诺瓦克', '奥莉加·舍甫琴科', '叶卡捷琳娜·伊万诺娃', '玛丽亚·波佩斯库'] },
    se: { 男: ['布迪·桑托索', '阿古斯·维博沃', '阿兹兰·伊斯梅尔', '里兹基·普拉塔马'], 女: ['西蒂·拉赫玛', '黛薇·莱斯塔里', '努鲁·艾莎', '普特丽·安贾尼'] },
    pa: { 男: ['塔内·卡洛', '约瑟法·图伊', '彼得·纳马利乌', '西奥内·法莱'], 女: ['莱阿·塔玛', '梅蕾·瓦卡', '安娜·图伊', '塞拉·凯'] }
};
const NAME_IDS = {
    cn: 'CHN', jp: 'JPN', kr: 'KOR', mn: 'MNG', he: 'ISR', sa: 'IND NPL LKA BTN', pk: 'PAK BGD MDV', ir: 'IRN AFG TJK', tk: 'TUR UZB KAZ TKM KGZ AZE',
    ar: 'EGY SDN YEM IRQ DZA MAR SAU SYR JOR TUN PSE LBY ARE LBN OMN KWT QAT BHR MRT DJI COM SOM',
    af: 'NGA COD ETH TZA UGA KEN AGO MOZ ZAF NER MDG CIV CMR MLI GHA TCD BFA ZMB MWI SEN ZWE GIN BEN BDI RWA SSD TGO SLE CAF COG LBR ERI GMB NAM GAB GNB BWA GNQ LSO SWZ MUS STP CPV',
    la: 'MEX COL PER ARG VEN GTM ECU BOL HND DOM CHL PRY NIC SLV PAN CRI URY ESP', pt: 'BRA PRT', en: 'USA GBR CAN AUS NZL IRL JAM TTO BHS BRB GUY BLZ',
    we: 'DEU FRA ITA NLD BEL SWE CHE AUT DNK NOR FIN ISL LUX GRC CYP MLT HTI SUR', sl: 'RUS UKR POL ROU CZE HUN BLR SRB BGR SVK HRV MDA BIH ALB LTU XKX SVN MKD LVA EST MNE GEO ARM',
    se: 'IDN MYS BRN SGP', vn: 'VNM', th: 'THA MMR KHM LAO', ph: 'PHL TLS', pa: 'PNG SLB FJI VUT WSM KIR FSM'
};
const fullNames = {};
for (const [k, ids] of Object.entries(NAME_IDS)) for (const id of ids.split(' ')) fullNames[id] = NAME_SETS[k];
const anyNames = NAME_SETS.en;
const SURNAMES = '王李张刘陈杨黄赵吴周徐孙马朱胡郭何林高罗郑梁谢宋唐许邓冯韩曹曾彭萧蔡潘田董袁于余叶蒋杜苏魏程吕丁沈任姚卢'.split('');
const GIVEN = { 男: ['浩然', '子轩', '宇航', '书远', '书恒', '嘉豪', '志强', '建国', '文博', '思远', '沐阳', '天佑', '家乐', '承恩', '柏翰', '知远'], 女: ['欣怡', '梓涵', '雨桐', '诗琪', '佳宁', '思彤', '晓雯', '丽华', '婉清', '若溪', '可馨', '静怡', '雨晴', '安然', '雅婷', '怡君'] };
const nameFor = (s, id, sex) => (String(id).startsWith('CN-') ? pick(s, SURNAMES) + pick(s, GIVEN[sex]) : pick(s, (fullNames[id] || anyNames)[sex]));
const wealthWords = ['收入最低的五分之一', '偏低收入', '中等收入', '偏高收入', '收入最高的五分之一'];
const TEMPERS = { warm: '重感情', driven: '有冲劲', curious: '爱琢磨', lively: '坐不住' };
const TEMPER_LIKES = { warm: { family: 2.2, rest: 1.2 }, driven: { work: 2.2, learn: 1.3 }, curious: { learn: 2.2, hobby: 1.4 }, lively: { health: 1.8, hobby: 1.6 } };
const JOBS = {
    // 办公室职员 .55、技术人员 .7、手工艺师 .4 和退休后收入四成是 0.1.0 的原值；其余几种是新增的。
    farm: { n: '务农', pay: .25 }, manual: { n: '体力劳动者', pay: .35 }, service: { n: '服务业员工', pay: .45 }, craft: { n: '手工艺师', pay: .4 },
    clerk: { n: '办公室职员', pay: .55 }, tech: { n: '技术人员', pay: .7 }, pro: { n: '专业人士', pay: 1 }, civil: { n: '公务员', pay: .65 }, factory: { n: '工厂工人', pay: .5 }
};
const DAILY = {
    child: ['你在墙上量身高，比去年高了一截。', '你第一次看见海报上的远方，问了大人很多问题。', '你把饭里不爱吃的东西悄悄挑给了别人。', '夏天的傍晚，你在外面玩到天黑才回家。', '你学会了一首歌，一路唱着回去。', '你掉了一颗牙，把它小心收了起来。', '你和伙伴搭了一个只有你们知道的小窝。', '大人吵架的那天晚上，你很早就装睡了。', '你帮家里跑了一趟腿，回来得了夸奖。', '你生病躺了几天，窗外的声音听得特别清楚。', '你有了一个最要好的朋友。', '你怕黑，但没有告诉任何人。', '过节那天，你穿上了新衣服。', '你把攒下的零钱数了一遍又一遍。', '有人给你讲了一个故事，你记到很久以后。', '你第一次被大人认真地问了意见。', '你认得了回家的每一条小路。', '你和别的孩子比谁跑得快，输了也不服气。', '夜里停电，一家人挤在一起说话。', '你偷偷尝了大人的饭菜，被辣得直流眼泪。', '你捡到一样小东西，当成宝贝藏了起来。', '有人教你写自己的名字，你写了满满一页。', '你学会了骑车，膝盖上多了一块疤。', '下雨天，你和邻居家的孩子在屋檐下玩了一下午。', '你第一次自己去买东西，把找回的零钱攥得很紧。', '家里来了客人，你躲在门后偷偷看。', '你养的小动物走丢了，难过了好几天。', '你把一件旧玩具修好了，高兴了很久。'],
    teen: ['你个子窜得很快，衣服一年就短了。', '你写了很长的一段话，最后没有给任何人看。', '你第一次自己挣到了钱。', '你和家里顶了嘴，摔门出去走了很久。', '你发现自己擅长一件事，偷偷高兴。', '朋友搬走了，你们说好要常联系。', '你学着大人的样子处理了一件麻烦事。', '一次考试没考好，你把卷子藏了几天。', '你喜欢上一个人，没有说出口。', '你听到一首歌，反复听了一整个夏天。', '你第一次觉得家乡很小。', '你替朋友保守了一个秘密。', '有个下午你什么也没做，只是看着天。', '你开始攒钱，想买一样属于自己的东西。', '你被人误会了，没有解释。', '你第一次认真想了想自己以后要做什么。', '你有了一个不想告诉家里人的秘密。', '你迷上了一样东西，攒了很久的钱。', '你帮家里办成了一件事，大人第一次认真谢了你。', '你在很多人面前出了丑，后来发现没人记得。', '你和朋友约好以后要去同一个地方。', '有个晚上你睡不着，想了很多以后的事。', '你和最好的朋友吵了一架，过了一周才和好。', '你开始在意自己的样子。', '一位老师的一句话，你记了很多年。', '你熬夜做完了一件自己真正想做的事。', '你第一次独自出远门。', '你发现父母也有他们解决不了的事。'],
    adult: ['你加了很久的班，回家时街上已经没什么人。', '你给家里打了个电话，说了些不要紧的话。', '体检的单子上多了一项要注意的。', '你帮同事顶了一次班，对方请你吃了顿饭。', '你把欠了很久的一笔钱还清了。', '老朋友结婚，你坐了很久的车去喝喜酒。', '你修好了家里一样坏了很久的东西。', '这一年的开销比想的多，年底算账时你叹了口气。', '你认识了新邻居，互相送了点吃的。', '孩子问了一个你答不上来的问题。', '你去看了一位很久没见的长辈。', '工作换了个新搭档，磨合了好一阵。', '你在整理旧物时翻到一张照片，看了很久。', '你开始注意自己的身体，戒掉了一个坏习惯。', '一个平常的周末，你睡到了自然醒。', '你替别人做了担保，心里一直悬着。', '有个机会你犹豫了一下，就过去了。', '你学会了一样新本事，虽然不知道用不用得上。', '你和伴侣为一件小事冷战了几天。', '年底你回了一趟老家，发现路又修宽了。', '你生了一场小病，才想起很久没好好休息。', '邻居家办喜事，你去帮了一整天的忙。', '你把一个拖了很久的决定做了。', '有人向你借钱，你想了一夜。', '你学会了做一道家乡的菜。', '一场大雨把出门的计划全打乱了，你在家待了一天。', '你在路上被人认错，对方道歉时你们都笑了。', '你把旧衣服整理出来，送给了用得上的人。', '你和朋友分享了一顿简单的饭，聊到很晚。', '工作上的一件小事，让你觉得自己还是有用的。', '有些计划没有如期发生，日子照样往前走。', '你换了一条回家的路，发现一家没去过的小店。', '你攒钱买了一件想了很久的东西。', '一位旧友突然来信，你们约好再见面。', '你搬了一次家，扔掉很多东西，也留下一些。', '你开始记账，发现钱都花在了哪里。'],
    elder: ['你的老花镜又换了一副。', '你每天按时去同一个地方走一圈。', '孩子们回来看你，屋子里热闹了几天。', '你把一样用了很多年的东西送给了晚辈。', '你记不清一位老朋友的名字，想了一下午。', '天冷了，你早早把厚衣服翻了出来。', '你去送了一位老友最后一程。', '你开始把重要的东西放在固定的地方。', '有人来问你从前的事，你讲得很仔细。', '你种的东西今年长得特别好。', '你睡得越来越少，天不亮就醒了。', '你把旧相册从头到尾翻了一遍。', '你学会了用一样新东西，虽然慢，但学会了。', '一场小病拖了很久才好。', '你和老伴坐着晒太阳，谁也没说话。', '你把自己的事交代了一遍，心里踏实了些。', '你把年轻时的事讲给孩子们听，他们半信半疑。', '你的记性不如从前，开始把事情写在纸上。', '你坐在门口，看了一下午来来往往的人。', '有个年轻人来请教你，你讲得很高兴。', '你学着用一样新东西，学得很慢，但学会了。', '天气转凉，旧伤又开始疼。', '你把一些东西分给了家里人。', '早晨的散步成了你一天里最喜欢的时间。', '你翻出一张旧照片，看了很久。', '你把一门手艺教给了一个年轻人。', '老朋友又少了一位，你去送了他。', '你在窗台上种的东西开花了。', '晚饭后，你给很久没联系的人打了个电话。']
};
const REFLECT = {
    5: ['五岁的你，最离不开的是什么？', [['家里人的怀抱', { relations: 3, happiness: 2 }, 'family'], ['院子外面的世界', { knowledge: 2, happiness: 2 }, 'learn'], ['能跑能跳的身体', { health: 2, happiness: 2 }, 'health']]],
    15: ['十五岁，你最想证明什么？', [['我能靠自己', { knowledge: 2, happiness: 2 }, 'work'], ['有人懂我', { relations: 3, happiness: 2 }, 'family'], ['我和别人不一样', { knowledge: 2, happiness: 2 }, 'hobby']]],
    30: ['三十岁回头看，哪件事最值得？', [['一直没放下的人', { relations: 3, happiness: 2 }, 'family'], ['学到手的本事', { knowledge: 2, happiness: 2 }, 'learn'], ['咬牙撑过去的那几年', { knowledge: 2, happiness: 2 }, 'work']]],
    50: ['五十岁，你想把时间留给什么？', [['身边的人', { relations: 3, happiness: 2 }, 'family'], ['还没做完的事', { knowledge: 2, happiness: 2 }, 'work'], ['自己的身体', { health: 2, happiness: 2 }, 'health']]],
    70: ['七十岁，你怎么看这一路？', [['够了，我很知足', { relations: 3, happiness: 2 }, 'rest'], ['还有想见的人', { relations: 3, happiness: 2 }, 'family'], ['还有想弄明白的事', { knowledge: 2, happiness: 2 }, 'learn']]]
};

// ---------- 疾病 ----------
// 病种、起病年龄和轻重是游戏规则。三大类（慢性病／传染病／伤害）之间的比例来自该地区的死因构成；缺数据时用声明的默认比例。
// [编号, 名称, 类别, 最早年龄, 起病时健康下降, 不治疗时每年健康下降, 是否可致命, 只限性别]
const ILLS = [
    ['bp', '高血压', 'ncd', 35, 3, .5, 0], ['dm', '糖尿病', 'ncd', 35, 5, .7, 1], ['heart', '心脏病', 'ncd', 45, 10, 1, 1], ['stroke', '中风', 'ncd', 50, 14, 1, 1],
    ['lung', '慢性肺病', 'ncd', 45, 7, .9, 1], ['kidney', '肾病', 'ncd', 40, 8, .9, 1], ['joint', '关节炎', 'ncd', 45, 4, .3, 0], ['mood', '抑郁症', 'ncd', 18, 4, .4, 0],
    ['clung', '肺癌', 'ncd', 50, 14, 1.6, 1], ['cstom', '胃癌', 'ncd', 50, 13, 1.5, 1], ['cliver', '肝癌', 'ncd', 45, 14, 1.6, 1], ['cbreast', '乳腺癌', 'ncd', 40, 11, 1.2, 1, '女'], ['cpros', '前列腺癌', 'ncd', 60, 9, 1, 1, '男'],
    ['dement', '失智症', 'ncd', 72, 8, 1.2, 1],
    ['tb', '肺结核', 'com', 10, 10, 1.2, 1], ['malaria', '疟疾', 'com', 5, 8, 0, 1], ['hep', '肝炎', 'com', 15, 7, .6, 1], ['pneu', '肺炎', 'com', 5, 9, 0, 1], ['gut', '严重的肠道感染', 'com', 5, 7, 0, 1],
    ['crash', '车祸受伤', 'inj', 12, 12, .2, 1], ['fall', '摔伤', 'inj', 12, 8, .2, 1], ['workinj', '干活时受伤', 'inj', 15, 9, .2, 1]
];
const CANCER = new Set(['clung', 'cstom', 'cliver', 'cbreast', 'cpros']);   // 一生最多一种癌症
const INJ_LINE = { crash: '你出了一次车祸，养了很久才好。', fall: '你摔了一跤，养了很久才好。', workinj: '你干活时受了伤，养了很久才好。' };
const causeMix = c => { const m = [num(c.dncd, 70), num(c.dcom, 20), num(c.dinj, 10)], t = m[0] + m[1] + m[2] || 1; return { ncd: m[0] / t, com: m[1] / t, inj: m[2] / t }; };
function illness(s) {
    const a = s.age, c = area(s), mix = causeMix(c);
    for (const ill of s.ills) if (!ill.treated && ill.drain) s.health = clamp(s.health - ill.drain);
    if (a < 5 || s.ills.length >= 5) return;
    const base = clamp((a - 20) / 420 + (75 - s.health) / 500, .004, .2) * (s.war ? 1.5 : 1);
    if (!chance(s, base)) return;
    const young = a < 35, kind = ['ncd', 'com', 'inj'][weighted(s, [mix.ncd * (young ? .35 : 1), mix.com * (young ? 1.6 : 1), mix.inj * (young ? 1.8 : 1)])];
    const pool = ILLS.filter(i => i[2] === kind && a >= i[3] && (!i[7] || i[7] === s.sex) && !s.ills.some(x => x.id === i[0]) && (i[0] !== 'malaria' || mix.com > .2 && num(c.u5, 30) >= 20) && (i[0] !== 'workinj' || s.jobKind) && (!CANCER.has(i[0]) || !s.ills.some(x => CANCER.has(x.id))));
    if (!pool.length) return;
    const [id, name, , , hit, drain] = pick(s, pool);
    s.health = clamp(s.health - hit);
    const ill = { id, name, kind, since: a, drain, treated: false };
    s.ills.push(ill);
    const share = Math.round(mix[kind] * 100), label = { ncd: '慢性病', com: '传染病和母婴疾病', inj: '伤害' }[kind];
    if (drain && s.ills.filter(x => x.asked).length < 3) { ill.asked = true; offer(s, 'ill-' + id, kind === 'inj' ? name : id === 'stroke' ? '你中风了' : `查出了${name}`, (kind === 'inj' ? '伤得不轻，要养很久。' : '医生说，这个病要长期治。') + fact(`该地区约${share}%的死亡来自${label}`), [option('花钱好好治', { health: 10, focus: 'health' }, '要一笔钱', 'health', 'treat'), option(kind === 'inj' ? '自己慢慢养' : '先不治，回去再说', { health: 4, focus: 'balance' }, '不治的话身体会一年年变差', 'rest', 'endure')]); }
    else log(s, (kind === 'inj' ? INJ_LINE[id] : id === 'stroke' ? '你中风了。' : `你得了${name}。`) + fact(`该地区约${share}%的死亡来自${label}`));
}
function causeOfDeath(s) {
    if (s.age <= 5) return '幼年疾病';
    if (s.flags.warDeath) return '战乱';
    const deadly = s.ills.filter(i => (ILLS.find(x => x[0] === i.id) || [])[6] && (i.kind !== 'com' || s.age - i.since <= 3));
    if (deadly.length && chance(s, .8)) { const i = deadly[weighted(s, deadly.map(x => (x.treated ? 1 : 2.5) * (x.kind === 'inj' ? .1 : 1)))]; return i.kind === 'inj' ? '旧伤的并发症' : i.name; }
    if (s.age >= 88) return '年老体衰';
    const mix = causeMix(area(s));
    // 年轻人很少死于心脏病：三十岁以前慢性病的份量压低，意外的份量抬高，说法也换成「突发的疾病」。
    const young = s.age < 30;
    return [s.age < 40 ? '突发的疾病' : '突发的心脏病', '急性感染', '一场意外'][weighted(s, [mix.ncd * (young ? .2 : 1), mix.com, mix.inj * (young ? 4 : s.age < 45 ? 2.5 : 1)])];
}

// ---------- 战乱与迁移 ----------
// conf：该地区的冲突强度（0到1），由近五年的战斗死亡人数相对人口算出；没有数据就不会发生战乱。
// mig：每千人每年的净迁移（负数为净流出）；没有数据就不会出现出国的机会。
// 世界银行没有「约旦河西岸和加沙」的战斗死亡序列，那场冲突记在以色列名下；这里声明两地用同一个强度。
const CONF_FILL = { PSE: 1 };
// 每年开战的机会 = 强度 × WAR_RATE。一场仗打完后至少太平 12 年，之后再起的机会减半；中国模式不出现战乱（出国以后也一样）。
const WAR_RATE = .03, PEACE_YEARS = 12;
function war(s) {
    const c = area(s), a = s.age, conf = s.cn || s.opt && s.opt.gentle ? 0 : clamp(num(c.conf, CONF_FILL[c.id] || 0), 0, 1);   // 「不出现战乱」时当作没有冲突
    if (!s.war) {
        if (conf > 0 && !s.refugee && a >= (s.flags.peace || 0) && chance(s, conf * WAR_RATE * (s.flags.hadWar ? .5 : 1))) { s.war = { since: a }; s.flags.hadWar = true; s.happiness = clamp(s.happiness - 10); log(s, `战火烧到了你住的地方。` + fact('该地区近五年有武装冲突的伤亡记录'), true); if (a >= 12) offer(s, 'flee' + a, '走还是留', '很多人开始往外逃。', [option('带上能带的东西离开', { relations: -6, happiness: -4 }, '成为难民', 'family', 'flee'), option('留下来', { happiness: -3 }, '日子会很难', 'work')], true); }
        return;
    }
    s.health = clamp(s.health - 2); s.happiness = clamp(s.happiness - 3);
    if (s.inSchool && chance(s, .5)) { s.inSchool = false; s.schoolPlan = s.schoolYears; s.job = s.age < 15 ? '在家帮忙' : '待业'; log(s, '学校关了门，你的学业停在了这里。'); }
    if (s.jobKind && s.jobKind !== 'farm' && chance(s, .3)) { s.jobKind = null; s.job = '待业'; s.income = 0; log(s, '打仗以后，你的工作没了。'); }
    if (s.sex === '男' && a >= 18 && a <= 40 && !s.flags.served && chance(s, .2)) { s.flags.served = true; s.health = clamp(s.health - 8); log(s, '你被征去当兵，过了两年才回来。', true); }
    if (chance(s, .25)) { s.war = null; s.flags.peace = a + PEACE_YEARS; s.happiness = clamp(s.happiness + 6); log(s, '仗终于打完了。'); }
}
function richer(s, factor) { const here = ppp(s), list = Data.countries.filter(c => c.id !== s.country && num(c.ppp, 0) > here * factor); return list.length ? list[weighted(s, list.map(c => Math.sqrt(num(c.pop, 1))))] : null; }
function moveTo(s, dest, text) {
    if (!s.born) s.born = s.country;
    s.country = dest.id; s.abroad = s.age; s.urban = true; s.war = null; s.city = cityOf(s, dest);
    if (s.jobKind) { const down = { pro: 'tech', tech: 'clerk', clerk: 'service', craft: 'manual', farm: 'manual' }[s.jobKind] || s.jobKind; startJob(s, down); } else if (s.age >= 15 && !s.retired) s.job = '待业';
    log(s, `${text}${dest.ko}${s.city === '城里' ? '' : s.city}。`, true);
}
function migrate(s) {
    const a = s.age, c = area(s);
    if (s.refugee && a >= s.refugee + 1 && chance(s, .3)) {
        const dest = richer(s, 1.2);
        if (dest && chance(s, .5)) { s.flags.dest = dest.id; offer(s, 'resettle' + a, '有一个去别处安置的名额', `可以去${dest.ko}，从头开始。`, [option('去', { relations: -3, happiness: 4 }, '', 'work', 'resettle'), option('等着回家', { happiness: -2 }, '', 'family', 'waitHome')], true); }
        else if (!area(s).conf || chance(s, .5)) ACTS.goHome(s);
        return;
    }
    if (!s.abroad && !s.refugee && a >= 18 && a <= 45 && !s.flags.noAbroad && chance(s, clamp(-num(c.mig, 0) / 1000 * 4, 0, .03))) {
        const dest = richer(s, 1.5);
        if (dest) { s.flags.dest = dest.id; offer(s, 'abroad', '有一个出去工作的机会', `有一个去${dest.ko}工作的机会。挣得多，但要离开这里的一切。`, [option('出国', { relations: -8, happiness: 2 }, '在那边从低一级的工作做起', 'work', 'abroad'), option('留下', { relations: 2 }, '', 'family', 'stayHome')]); }
    }
    if (s.abroad && !s.flags.citizen && a - s.abroad >= 8 && chance(s, .2)) { s.flags.citizen = true; s.happiness = clamp(s.happiness + 4); log(s, `你在${area(s).ko}入了籍。`); }
}

// ---------- 出生 ----------
// 台湾在数据文件里的城镇人口比例和务农比例填的是全国值；这里先用当地公布的大致水平（城镇约八成、务农约百分之四），等数据任务补上正式出处。
const REGION_FILL = { tw: { urb: 80, agr: 4 } };
function newPerson(options = {}) {
    options = Object.assign({}, options);
    if (!(Number.isInteger(options.quintile) && options.quintile >= 1 && options.quintile <= 5)) delete options.quintile;
    if (!(Number.isInteger(options.year) && options.year >= 1900 && options.year <= 2100)) delete options.year;
    if (!(typeof options.country === 'string' && known(options.country))) delete options.country;
    const era = options.mode !== 'china' && options.era && ERAS[options.era] ? String(options.era) : null;
    if (era) options = Object.assign({}, options, { year: Number(era) });
    const opt = { era: era ? Number(era) : null, seed: 0, mode: options.mode === 'china' ? 'china' : 'world', draw: options.draw === 'pop' ? 'pop' : 'b', gentle: !!options.gentle, theme: Number.isInteger(options.theme) && THEMES[options.theme] ? options.theme : null, year: options.year || 2026, country: options.country || null, quintile: options.quintile || null };
    const s = { version: VERSION, seed: (options.seed >>> 0) || Math.floor(Math.random() * 4294967295) || 1, mode: 'birth', age: 0, part: 0, speed: 1, paused: false, auto: !!options.auto, focus: 'balance', health: 80, happiness: 52, knowledge: 50, relations: 50, assets: 0, income: 0, education: 0, schoolYears: 0, inSchool: false, job: '学龄前', jobKind: null, partner: null, partnerAge: 0, children: 0, kids: [], grandchildren: 0, ills: [], war: null, refugee: null, born: null, abroad: null, history: [], decisions: [], queue: [], pending: null, halt: false, trail: { p: [], f: [], a: [] }, year: options.year || 2026, duration: options.duration || 60, id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2), world: options.world || 'now', origin: options.origin || 'CHN', retired: false, alive: true, flags: {} };
    s.seed0 = s.seed;
    const field = options.draw === 'pop' ? 'pop' : 'b', list = options.mode === 'china' && CHINA.length ? CHINA : era ? Data.countries.map(x => inEra(x, era)) : Data.countries;
    let roll = random(s) * list.reduce((n, c) => n + c[field], 0), c = list[list.length - 1];
    for (const entry of list) { roll -= entry[field]; if (roll <= 0) { c = entry; break; } }
    if (options.country) c = byId(options.country);
    opt.seed = s.seed0; s.opt = opt; s.era = era; c = inEra(c, era);
    s.country = c.id;
    s.cn = !!c.cn; s.game = s.cn ? 'china' : 'world';
    s.sex = random(s) < (c.id === 'CHN' ? .528 : .512) ? '男' : '女';
    s.quintile = options.quintile || 1 + Math.floor(random(s) * 5);
    s.urban = random(s) * 100 < (REGION_FILL[c.region] ? REGION_FILL[c.region].urb : num(c.urb, 50)) || c.region === 'hk' || c.region === 'mo';
    s.city = s.urban ? cityOf(s, c) : '乡村';
    s.name = nameFor(s, c.id, s.sex);
    s.temper = pick(s, Object.keys(TEMPERS));
    s.wealth = quintileShare(c.gi)[s.quintile - 1];
    // 中国模式：户口随出生地的城乡；收入水平按该省城镇或农村居民人均可支配收入相对全国的倍数。香港、澳门、台湾没有户口这套制度。
    if (s.cn) { s.hukou = c.hukou ? (s.urban ? '城镇' : '农村') : null; s.inc = s.urban ? num(c.incU, 1) : num(c.incR, 1); }
    // 家人：父母各自按同一地区的死亡率走完一生；兄弟姐妹人数围绕总和生育率。
    s.mother = 24 + Math.floor(random(s) * 15);
    s.father = s.mother + Math.floor(random(s) * 7);
    s.motherDies = Math.max(1, drawDeathAge(s, c, '女', s.mother) - s.mother);
    s.fatherDies = Math.max(1, drawDeathAge(s, c, '男', s.father) - s.father);
    s.siblings = Math.floor(random(s) * Math.min(5, Math.max(1, c.tfr || 2)));
    s.wantKids = Math.min(8, poisson(s, num(c.tfr, 2.4)));
    // 计划上学年数：地区预期受教育年限，按家境、城乡和个人差异调整。
    s.schoolPlan = Math.round(clamp(num(c.eys, 12) + (s.quintile - 3) * 1.1 * clamp(num(c.gi, .35) / .35, .6, 1.7) + (s.urban ? .6 : -.9) + gauss(s) * 1.6, 0, 17));
    s.health = 74 + Math.round(random(s) * 18);
    s.happiness = 45 + Math.round(random(s) * 20);
    s.peers = Array.from({ length: 4 }, () => { const p = pick(s, s.cn ? CHINA : Data.countries), sex = chance(s, .51) ? '男' : '女'; return { name: nameFor(s, p.id, sex), country: p.ko, cid: p.id, sex, quintile: 1 + Math.floor(random(s) * 5), longevity: drawDeathAge(s, p, sex), note: '刚出生' }; });
    s.yearSec = s.duration * 60 / expectedLife(c, s.sex);
    log(s, `${s.year}年，你出生在${c.ko}${s.city === '乡村' ? '的乡村' : s.city}，家里属于当地${wealthWords[s.quintile - 1]}，是个${s.sex === '女' ? '女孩' : '男孩'}。${s.siblings ? `上面有${s.siblings}个兄弟姐妹。` : '你是家里第一个孩子。'}${s.hukou ? `户口本上写的是${s.hukou}户口。` : ''}`);
    return s;
}
exports.newPerson = newPerson;
function log(s, text, big = false) { s.history.unshift({ age: s.age, text, star: false, big }); if (big) s.halt = true; }
exports.log = log;

// ---------- 阶段与重心 ----------
function stage(s) { return s.age < 6 ? 'baby' : s.refugee ? (s.age < 15 ? 'kid' : 'idle') : s.inSchool ? (s.education >= 3 ? 'uni' : 'school') : s.age < 15 ? 'kid' : s.retired ? 'elder' : s.jobKind ? 'adult' : 'idle'; }
const PHASES = { baby: '童年', school: '求学', uni: '大学生活', kid: '没上学的童年', elder: '退休生活', adult: '成年生活', idle: '寻找工作' };
function phase(s) { return PHASES[stage(s)]; }
exports.phase = phase;
exports.focusLabels = { balance: '平衡生活', study: '专心学习', play: '玩耍交友', help: '帮助家人', sport: '运动', hobby: '兴趣爱好', work: '努力工作', family: '陪伴家人', health: '照顾健康', learn: '持续学习', rest: '休息', mind: '保持心智', parttime: '打零工', career: '准备找工作' };
exports.focusHints = { balance: '各方面都顾一点', study: '知识↑ 健康略↓', play: '快乐↑ 关系↑', help: '关系↑ 快乐↑', sport: '健康↑', hobby: '快乐↑', work: '收入↑ 健康↓ 关系↓', family: '关系↑ 快乐↑', health: '健康↑', learn: '知识↑', rest: '快乐↑ 健康↑ 关系略↓', mind: '知识↑', parttime: '有点收入 知识↓', career: '更容易找到工作 快乐↓' };
const FOCUS_SETS = { baby: [], school: ['study', 'play', 'help', 'sport', 'hobby'], uni: ['study', 'play', 'parttime', 'career', 'sport', 'hobby'], kid: ['help', 'play', 'parttime', 'sport'], idle: ['career', 'learn', 'parttime', 'family', 'health', 'hobby'], adult: ['work', 'balance', 'family', 'health', 'learn', 'hobby'], elder: ['family', 'health', 'mind', 'hobby', 'rest'] };
function focuses(s) { return FOCUS_SETS[stage(s)]; }
exports.focuses = focuses;
// [健康, 快乐, 知识, 关系]
// 前十二项是 0.1.0 的原值；打零工、准备找工作是 0.2.0 新增的两项。
const FOCUS_FX = { balance: [.3, 1, .5, 1], study: [-.3, -.2, 3, .2], play: [0, 3, .2, 2], help: [0, 1, .5, 3], sport: [2, 1, .3, 1], hobby: [.5, 3, 1, 1], work: [-1, -.5, .5, -.5], family: [.5, 2, .1, 3], health: [3, 1, 0, 0], learn: [0, .5, 2, 0], rest: [1, 2, 0, -.5], mind: [.1, 1, 2, 1], parttime: [-.3, -.2, -.5, .5], career: [-.2, -.5, 1, 0] };
const FOCUS_KIND = { study: 'learn', learn: 'learn', mind: 'learn', career: 'work', work: 'work', parttime: 'work', family: 'family', help: 'family', play: 'family', health: 'health', sport: 'health', hobby: 'hobby', rest: 'rest', balance: 'rest' };

// ---------- 抉择 ----------
const option = (label, effect = {}, hint = '', kind = '', act = '', w = 1) => ({ label, effect, hint, kind, act, w });
function offer(s, id, title, body, choices, repeat = false) {
    if (!repeat && s.decisions.includes(id)) return;
    s.queue.push({ id, title, body, choices });
    pump(s);
}
function pump(s) {
    while (!s.pending && s.queue.length) {
        s.pending = s.queue.shift();
        if (s.replaying) {
            // 自动选的当场选掉；玩家自己选的留到这一年走完再选，和当时的先后一致。
            const step = s.replaying.p[0];
            if (!step || step[1] !== 1) return;
            s.replaying.p.shift();
            const pickIndex = autoPick(s, s.pending.choices);
            if (pickIndex !== step[0]) s.replaying.bad = true;
            chooseNow(s, pickIndex, true);
        }
        else if (s.auto) chooseNow(s, autoPick(s, s.pending.choices), true);
    }
}
function autoPick(s, choices) { const likes = TEMPER_LIKES[s.temper] || {}; return weighted(s, choices.map(o => (o.w || 1) * (likes[o.kind] || 1))); }
function choose(s, index) { chooseNow(s, index, false); }
function chooseNow(s, index, auto) {
    if (!s || !s.pending) return;
    FACT_CN = factMode(s);
    const d = s.pending, o = d.choices[index];
    if (!o) return;
    for (const [key, value] of Object.entries(o.effect || {})) s[key] = typeof value === 'number' ? (s[key] || 0) + value : value;
    tidy(s);
    s.decisions.push(d.id);
    s.trail.p.push([index, auto ? 1 : 0]);
    s.pending = null;
    log(s, `${d.title}：${o.label}。`);
    if (o.act && ACTS[o.act]) ACTS[o.act](s);
    pump(s);
    save(s);
}
exports.choose = choose;
function tidy(s) { for (const key of ['health', 'happiness', 'knowledge', 'relations']) s[key] = clamp(s[key]); }
const ppp = s => num(area(s).ppp, 12000);
const pay = (s, kind) => Math.round(ppp(s) * JOBS[kind].pay * (.75 + .25 * s.wealth) * (.85 + s.knowledge / 300) * (s.cn && !s.abroad ? num(s.inc, 1) : 1));
const jobText = kind => (kind === 'farm' ? '开始务农' : '成为' + JOBS[kind].n);
// 做过的工作按先后记在 flags.jobs 里，生平和卡片从这里取（考上公务员、进城后换的工作都算）。
function startJob(s, kind) { s.jobKind = kind; s.job = JOBS[kind].n; s.income = pay(s, kind); s.inSchool = false; const list = s.flags.jobs || (s.flags.jobs = []); if (!list.includes(s.job)) list.push(s.job); s.flags.lastJob = s.job; }
function firstJob(s) {
    if (s.flags.trade) { s.flags.trade = false; return 'craft'; }   // 学了手艺的人，第一份工作就是手艺
    const c = area(s), farmShare = c.region === 'hk' || c.region === 'mo' || s.cn && s.urban ? 0 : clamp((REGION_FILL[c.region] ? REGION_FILL[c.region].agr : num(c.agr, 20)) / 100 * (s.urban ? .25 : 1.9), 0, .95);   // 香港、澳门是城市，不安排务农
    if (chance(s, farmShare) && s.education < 3) return 'farm';
    if (s.education >= 3) return chance(s, .35 + s.knowledge / 250) ? 'pro' : chance(s, .6) ? 'tech' : 'clerk';
    if (s.education === 2) return chance(s, .25 + (s.flags.prep ? .2 : 0)) ? 'clerk' : chance(s, .45) ? 'craft' : 'service';
    return chance(s, .55) ? 'manual' : 'service';
}
const cityOf = (s, c) => { const list = String((Data.cities && Data.cities[c.id]) || '').split(',').filter(Boolean); return list.length ? pick(s, list) : '城里'; };
const ACTS = {
    flee(s) { s.refugee = s.age; s.war = null; s.flags.peace = s.age + PEACE_YEARS; s.flags.retakeAt = null; s.inSchool = false; s.jobKind = null; s.income = 0; s.job = s.age < 15 ? '在家帮忙' : '待业'; s.assets = Math.round(Math.min(s.assets, s.assets * .3)); s.flags.homeCity = s.city; s.city = '难民营'; log(s, '你离开了家，住进了难民营。', true); },
    resettle(s) { const dest = byId(s.flags.dest); s.refugee = null; moveTo(s, dest, '你被安置到了'); },
    waitHome(s) { },
    goHome(s) { s.refugee = null; s.city = s.flags.homeCity || s.city; s.happiness = clamp(s.happiness + 5); log(s, '你回到了原来住的地方，很多东西已经不在了。', true); },
    abroad(s) { moveTo(s, byId(s.flags.dest), '你搬到了'); },
    stayHome(s) { s.flags.noAbroad = true; },
    vocational(s) { s.flags.prep = true; s.flags.vocational = true; s.schoolPlan = s.schoolYears + 3; s.job = '职校学生'; },
    gradWork(s) { leaveSchool(s, '毕业后你开始找工作'); },
    gradExam(s) { if (chance(s, clamp(CN.grad + (s.knowledge - 60) / 200, .08, .7))) { s.schoolPlan = s.schoolYears + 3; s.job = '研究生'; s.flags.master = true; log(s, '你考上了研究生。'); } else { log(s, '考研没有考上。'); leaveSchool(s, '你开始找工作'); } },
    civilExam(s) { if (chance(s, clamp(CN.civil + (s.knowledge - 60) / 400, .01, .2))) { s.inSchool = false; s.education = 3; startJob(s, 'civil'); s.flags.stable = true; log(s, '你考上了公务员。'); } else { log(s, '笔试没有过线。'); leaveSchool(s, '你开始找工作'); } },
    buyHouse(s) { s.flags.house = true; s.flags.mortgage = 20; s.assets -= Math.round(Math.max(s.assets * .8, s.income * 2)); s.owns = Object.assign({}, s.owns, { house: true }); },
    rentOn(s) { s.flags.rent = true; },
    careHome(s) { s.income = Math.round(s.income * .9); },
    carePay(s) { s.assets -= Math.round(ppp(s) * .15); },
    wedBig(s) { s.assets -= Math.round(Math.max(0, s.assets) * .5 + s.income * .5); },
    wedSmall(s) { },
    factoryOut(s) { s.flags.migrant = true; s.urban = true; s.city = '外省的工业区'; s.inc = 1; startJob(s, 'factory'); s.income = Math.round(s.income * 1.3); log(s, '你坐了很久的车，进了外省的一家工厂。'); },
    stayLocal(s) { if (!s.jobKind) leaveSchool(s, '你留在了本地'); },
    stay(s) { s.schoolPlan = Math.max(s.schoolPlan, s.schoolYears + 3); s.assets -= Math.round(ppp(s) * .08); },
    leave(s) { leaveSchool(s, '你离开了学校'); },
    apply(s) {
        if (s.war || s.refugee) { s.inSchool = false; s.schoolPlan = s.schoolYears; s.job = '待业'; log(s, '仗还在打，这一年没有地方可以考。'); return; }
        const c = area(s), p = clamp(num(c.ter, 35) / 100 * (.45 + s.knowledge / 90) * (.7 + s.quintile * .1), .03, .95);
        if (chance(s, p)) { s.education = 3; s.inSchool = true; s.job = '大学生'; s.schoolPlan = Math.max(s.schoolPlan, s.schoolYears + 4); s.assets -= 800; s.knowledge = clamp(s.knowledge + 8); log(s, '你被录取了。' + fact(`该地区高等教育毛入学率约${Math.round(num(c.ter, 35))}%`)); }
        else if (!s.flags.retook) offer(s, 'retake', '没有被录取', cnMainland(s) ? '分数线划出来，你差了一些。' : '名单上没有你的名字。', [option(cnMainland(s) ? '复读一年' : '再准备一年', { happiness: -3, knowledge: 3 }, '明年再试一次', 'learn', 'retake'), option('去找工作', {}, '', 'work', 'leave')]);
        else { log(s, '这一次还是没有被录取。'); leaveSchool(s, '你决定开始工作'); }
    },
    retake(s) { s.flags.retook = true; s.flags.retakeAt = s.age + 1; s.inSchool = false; s.job = '备考'; },
    trade(s) { s.knowledge = clamp(s.knowledge + 3); s.flags.prep = true; s.flags.trade = true; leaveSchool(s, '你去学了一门手艺'); },
    partner(s) { if (cnMainland(s) && !s.flags.hadPartner) offer(s, 'wedding', '两家坐下来商量婚事', '彩礼、房子、酒席，一样一样地谈。', [option('办得体面些', { relations: 4 }, '要花掉不少积蓄', 'family', 'wedBig'), option('一切从简', { happiness: 1 }, '', 'rest', 'wedSmall')]); if (s.flags.hadPartner) s.flags.remarried = true; s.flags.hadPartner = true; s.partner = '伴侣'; s.flags.partnerSince = s.age; s.flags.kidWait = Math.max(s.flags.kidWait || 0, s.age + 1); s.partnerAge = Math.max(18, s.age + Math.round(clamp(gauss(s), -2, 2) * 3)); s.partnerDies = Math.max(s.age + 1, drawDeathAge(s, area(s), s.sex === '女' ? '男' : '女', Math.max(16, s.partnerAge)) - (s.partnerAge - s.age)); },
    child(s) { addChild(s); },
    city(s) { s.urban = true; s.city = cityOf(s, area(s)); if (s.jobKind === 'farm') startJob(s, chance(s, .6) ? 'manual' : 'service'); else s.income = Math.round(s.income * 1.2); },
    treat(s) { s.assets -= 500; const ill = s.ills[s.ills.length - 1]; if (ill) ill.treated = true; },
    endure(s) { },
    switchJob(s) { const up = { farm: 'manual', manual: 'craft', service: 'clerk', clerk: 'tech', craft: 'tech', tech: 'pro' }[s.jobKind]; if (up && chance(s, .3 + s.knowledge / 200)) { startJob(s, up); log(s, `你换了工作，${jobText(up)}。`); } else { s.income = Math.round(s.income * .9); log(s, '新工作不如预想，收入反而少了一些。'); } },
    wait(s) { s.flags.kidWait = s.age + 3; },
    solo(s) { s.flags.meetWait = s.age + 2; },
    retire(s) { doRetire(s); },
    workOn(s) { s.flags.lateRetire = s.age + 5; }
};
function leaveSchool(s, text) {
    if (cnMainland(s) && s.hukou === '农村' && !s.urban && s.age >= 16 && s.age <= 24 && s.education < 3 && !s.flags.outAsked && text !== '你留在了本地') { s.flags.outAsked = true; s.inSchool = false; s.education = s.schoolYears >= 12 ? 2 : s.schoolYears >= 6 ? 1 : 0; log(s, `${text}，上了${s.schoolYears}年学。`); offer(s, 'goout', '老乡叫你一起出去', '外省的厂里在招人，包吃住。', [option('跟着去', { relations: -4 }, '挣得多，离家远', 'work', 'factoryOut'), option('留在本地', { relations: 2 }, '', 'family', 'stayLocal')]); return; }
    if (s.education < 3) s.education = s.schoolYears >= 12 ? 2 : s.schoolYears >= 6 ? 1 : 0;
    s.inSchool = false;
    if (s.age < (s.cn ? 16 : 15)) { s.job = '在家帮忙'; log(s, `${text}，上了${s.schoolYears}年学。` + eduFact(s)); return; }   // 中国模式（含香港、澳门、台湾）十六岁前不工作
    const c = area(s), idle = clamp(num(c.uem, 6) / 100 * (s.flags.prep ? 1.2 : 2.4), .02, .6);
    if (chance(s, idle)) { s.job = '待业'; s.jobKind = null; s.income = 0; s.flags.idleAt = s.age; log(s, `${text}，但一时没找到工作。` + fact(`该地区失业率约${num(c.uem, 6).toFixed(1)}%`)); }
    else { startJob(s, firstJob(s)); log(s, `${text}，${jobText(s.jobKind)}。`); }
}
function addChild(s) {
    const c = area(s), kid = { born: s.age, alive: true };
    s.kids.push(kid); s.children = s.kids.filter(k => k.alive).length;
    s.happiness = clamp(s.happiness + 6); s.assets -= 1500;
    log(s, s.kids.length === 1 ? '你的第一个孩子出生了。' : `你的第${s.kids.length}个孩子出生了。`);
    if (chance(s, clamp(num(c.u5, 30) / 1000 * WEALTH_RISK[s.quintile - 1], 0, .6))) kid.dies = s.age + (chance(s, .7) ? 0 : 1 + Math.floor(random(s) * 4));
}
function doRetire(s) { s.retired = true; const farmPension = cnMainland(s) && s.hukou === '农村' && (s.jobKind === 'farm' || s.flags.migrant && s.jobKind === 'factory'); if (farmPension) log(s, '你开始领城乡居民养老金。'); if (regionOf(s)) log(s, REGION_TEXT[regionOf(s)].retire); s.income = Math.round(s.income * (farmPension ? .15 : .4)); s.jobKind = null; s.job = '退休'; }

// ---------- 中国模式 ----------
// 文字全国通用：同一件事在每个省用同一套句子，各省只有数据不同。地方特色只写地方（吃的、天气、风景、节日），不写人。
// 没有分省出处的概率是游戏规则里声明的统一默认值，全国同值，句末不标统计出处。
const CN = { leftBehind: .3, follow: .25, highSchool: .5, grad: .25, civil: .03, house: .5 };
const CN_DAILY = {
    child: ['过年，你穿着新衣服挨家挨户拜年，口袋里塞满了糖。', '暑假的午后，你守着电视等动画片。', '学校开运动会，你在看台上喊哑了嗓子。', '你得了一张奖状，家里把它贴在了墙上。', '中秋的晚上，一家人分了一个月饼。', '清明那天，你跟着大人去上坟，回来路上摘了一把野花。'],
    teen: ['晚自习下课，你和同学在校门口买了一份炒饭。', '月考成绩贴出来，你在名单里找了很久。', '你把喜欢的歌抄在了本子的最后一页。', '体育课上测长跑，你跑完在操场边坐了很久。', '班里换座位，你的新同桌话很多。', '除夕的晚会开着，你在低头回消息。'],
    adult: ['春运的车站里，你拖着箱子挤上了回家的车。', '年夜饭的桌上，亲戚们挨个问起了你的近况。', '你在老家和工作的城市之间，来回了很多趟。', '购物节那天，你守到零点抢了一样东西。', '同学群里有人发了结婚请帖，你算了算该随多少礼。', '你给家里换了一台新电视。', '加班到很晚，你在楼下吃了一碗面。', '国庆长假，你堵在了高速上。'],
    elder: ['广场上的音乐一响，你就知道该下楼了。', '你学会了用手机视频，天天和孙辈说几句话。', '早上去公园，你有一个固定的位置。', '过年孩子们都回来了，家里住不下，你很高兴。', '你把攒下的钱分成几份，写了个条子收好。', '老同事聚了一次，来的人比上回又少了。']
};
function cnMainland(s) { const b = birthArea(s); return s.cn && !s.abroad && !!b.hukou; }
function cnChildhood(s) {
    const a = s.age;
    if (!cnMainland(s) || s.hukou !== '农村' || s.flags.cnKid || s.flags.lostm || s.flags.lostf || a < 1 || a > 12 || s.urban) return;
    if (chance(s, CN.leftBehind / 8)) { s.flags.cnKid = 'left'; s.relations = clamp(s.relations - 6); s.happiness = clamp(s.happiness - 5); log(s, '爸妈去外地打工了，你留在老家，跟着爷爷奶奶过。过年的时候他们才回来。', true); }
    else if (chance(s, CN.follow / 8)) { s.flags.cnKid = 'follow'; s.urban = true; s.city = cityOf(s, area(s)); s.inc = num(area(s).incU, 1); s.knowledge = clamp(s.knowledge + 3); s.relations = clamp(s.relations - 3); log(s, a < 6 ? `爸妈带你去了${s.city}，你在城里长大。户口还在老家。` : `爸妈带你去了${s.city}，你在城里上学。户口还在老家。`, true); }
}
function cnAfterNine(s) {
    // 初中毕业：普通高中，还是职业学校
    const p = clamp(CN.highSchool + (s.knowledge - 55) / 120 + (s.quintile - 3) * .04 + (s.urban ? .06 : -.06), .12, .95);
    if (chance(s, p)) { s.schoolPlan = Math.max(s.schoolPlan, 12); log(s, '中考成绩出来了，你考上了普通高中。'); return; }
    offer(s, 'zhongkao', '中考没过普高线', '分数差了一些。接下来有两条路。', [option('去读职业学校', { knowledge: 2 }, '三年后带着一门技术出来', 'learn', 'vocational'), option(s.age < 16 ? '不读了，先在家帮忙' : '出去打工', {}, s.age < 16 ? '到十六岁才能出去找活' : '', 'work', 'leave')]);
}
function cnAfterUni(s) {
    offer(s, 'aftergrad', '毕业这一年', '宿舍里的人各有各的打算。', [option('直接找工作', {}, '', 'work', 'gradWork'), option('考研', { happiness: -2, knowledge: 3 }, '再备考一年，不一定考得上', 'learn', 'gradExam'), option('考公务员', { happiness: -2 }, '很多人报名，录取的很少', 'rest', 'civilExam')]);
}
function cnAdult(s) {
    const a = s.age;
    const rg = regionOf(s);
    if (!cnMainland(s) && !rg) return;
    if (s.jobKind && !s.flags.house && !s.flags.rent && a >= 27 && a <= 42 && chance(s, .12)) offer(s, 'house', rg ? REGION_TEXT[rg].house[0] : '要不要买房', rg ? REGION_TEXT[rg].house[1] : '首付要掏空家里的积蓄，之后每个月还贷。', [option('贷款买房', { happiness: 3 }, '背上很多年的房贷', 'family', 'buyHouse'), option('继续租房', { happiness: -1 }, '', 'work', 'rentOn')]);
    if (s.flags.mortgage > 0) { s.flags.mortgage--; s.assets -= Math.round(s.income * .25); if (!s.flags.mortgage) { s.happiness = clamp(s.happiness + 6); log(s, '最后一笔房贷还完了。'); } }
    for (const [who, age, key] of [['母亲', s.mother + a, 'm'], ['父亲', s.father + a, 'f']]) if (!s.flags['lost' + key] && !s.flags['care' + key] && age >= 66 && a >= 25 && chance(s, .05)) {
        s.flags['care' + key] = true;
        offer(s, 'care' + key, `${who}住院了`, rg ? '医药费一部分要自己付，还要有人陪着。' : '医保报销之后，剩下的要自己付。', [option(s.jobKind ? '请假回去照顾' : '回去照顾', { relations: 5, happiness: -2 }, s.jobKind ? '这一年工作会受影响' : '', 'family', 'careHome'), option('出钱请人照顾', { relations: 1 }, '要一笔钱', 'work', 'carePay')]);
    }
}
// 地方句子：只给还住在出生省份的人；U: 只给城里，R: 只给乡下。
function localLines(s, key) {
    const b = birthArea(s), f = b.flavor;
    if (s.abroad || s.flags.migrant || !f) return [];
    const list = Array.isArray(f) ? (key === 'child' || key === 'teen' ? f : []) : f[key] || [];
    return list.filter(l => !/^[UR]:/.test(l) || l[0] === (s.urban ? 'U' : 'R')).map(l => l.replace(/^[UR]:/, ''));
}
function cnDailyPool(s, key) { return CN_DAILY[key].concat(localLines(s, key)); }
// 香港、澳门、台湾：升学、住房、养老的说法各不相同，这里只换文字，规则不变。
const REGION_TEXT = {
    hk: { exam: ['文凭试', '考完最后一科，你在试场外站了很久。'], retire: '你开始领强积金里攒下的钱。', house: ['要不要买楼', '首期要攒很多年。也可以继续租，或者申请公屋。'] },
    mo: { exam: ['升大学', '中学的最后一年，你报了联考。'], retire: '你开始领养老金，每年还有一笔现金分享。', house: ['要不要买楼', '首期要攒很多年，之后每个月供楼。'] },
    tw: { exam: ['学测', '考完那天，你把参考书全收进了箱子。'], retire: '你开始按月领养老金。', house: ['要不要买房', '头期款要攒很多年，之后每个月还贷。'] }
};
const regionOf = s => (s.cn && !s.abroad ? birthArea(s).region : null);

// ---------- 一生的摘要、生平与分享码 ----------
// 全部由规则和固定句式生成，没有玩家输入的文字。
function summary(s) {
    const b = birthArea(s), here = area(s), gone = s.mode === 'result';
    const edu = s.flags.master ? '研究生' : s.education >= 3 ? '大学' : s.flags.vocational ? '职业学校' : s.schoolYears >= 12 ? '高中' : s.schoolYears >= 9 ? '初中' : s.schoolYears >= 6 ? '小学' : s.schoolYears > 0 ? `${s.schoolYears}年学` : '没上过学';
    const jobs = Array.isArray(s.flags.jobs) && s.flags.jobs.length ? s.flags.jobs.slice() : Array.from(new Set(s.history.slice().reverse().map(h => (/成为([^，。（]+?)[。，（]/.exec(h.text) || [])[1] || (/开始务农|回到地里/.test(h.text) ? '务农' : /进了外省的一家工厂/.test(h.text) ? '工厂工人' : null)).filter(Boolean)));
    return {
        id: s.id, rules: RULES, game: s.game || 'world', name: s.name, sex: s.sex, born: b.id, bornName: b.ko, bornCity: s.flags.homeCity || null, urbanBirth: s.hukou ? s.hukou === '城镇' : null, hukou: s.hukou || null,
        year: s.year, age: s.age, alive: !gone, cause: s.cause || null, quintile: s.quintile, le: num(b.le, null), edu, schoolYears: s.schoolYears, jobs, lastJob: s.flags.lastJob || jobs[jobs.length - 1] || null,
        partnered: !!s.flags.hadPartner, remarried: !!s.flags.remarried, kids: s.kids.length, kidsLost: s.kids.filter(k => !k.alive).length, grandchildren: s.grandchildren,
        moved: s.abroad != null ? here.ko : null, citizen: !!s.flags.citizen, refugee: s.history.some(h => h.text.includes('难民营')), war: s.history.some(h => h.text.startsWith('战火')), served: !!s.flags.served,
        leftBehind: s.flags.cnKid === 'left', followed: s.flags.cnKid === 'follow', migrant: !!s.flags.migrant, house: !!s.flags.house, ills: s.ills.map(i => i.name),
        lostMother: s.motherGone || null, lostFather: s.fatherGone || null,
        headline: headline(s, jobs, edu), card: cardScene(s, jobs)
    };
}
exports.summary = summary;
// 一句话人生：追思馆卡片上的那一行。
function headline(s, jobs, edu) {
    const last = s.flags.lastJob || jobs[jobs.length - 1], kids = s.kids.length;
    if (s.age < 6) return '还没来得及长大的人生';
    if (s.age < 18) return '停在少年时的人生';
    if (s.age >= 100) return '走过了整整一个世纪的人生';
    if (s.abroad != null) return `离开故乡，在${area(s).ko}度过后半生的人生`;
    if (s.history.some(h => h.text.includes('难民营'))) return '在战火里逃过难的人生';
    if (jobs.length >= 3) return `做过${jobs.length}种工作，最后是${last}的人生`;
    const farm = last === '务农', did = farm ? '种地' : `当${last}`;
    if (last && kids >= 3) return `一边${did}，一边养大${kids}个孩子的人生`;
    if (last) return s.age >= 50 ? (farm ? '种了大半辈子地的人生' : `做了大半辈子${last}的人生`) : (farm ? '种过地的人生' : `做过${last}的人生`);
    if (kids) return `养育了${kids}个孩子的人生`;
    return s.age >= 60 ? '平平常常走到老的人生' : '走得有些早的人生';
}
// 卡片上的小景：不用人生终点的画面，用这个人壮年时的样子。
function cardScene(s, jobs) {
    const sm = sceneModel(s), a = s.age, j = jobs.join('、');
    const place = a < 6 ? 'home' : a < 18 ? (sm.urban ? 'classroom' : 'field') : /务农/.test(j) ? 'field' : /工厂/.test(j) ? 'factory' : /建筑|搬运|司机/.test(j) ? 'site' : /手艺|工匠/.test(j) ? 'workshop' : /店|服务|生意|摊/.test(j) ? 'shop' : /办公|专业|技术|教师|医|公务/.test(j) ? 'office' : a >= 62 ? (sm.urban ? 'park' : 'yard') : 'home';
    const people = [{ role: 'me', age: a, sex: s.sex }];
    if (a < 12) people.push({ role: 'mother', age: a + 27, sex: '女' });
    if (s.flags.hadPartner && a >= 20) people.push({ role: 'partner', age: a, sex: s.sex === '女' ? '男' : '女' });
    if (a >= 26 && a < 62) for (let i = 0; i < Math.min(2, s.kids.length); i++) people.push({ role: 'child', age: 9 - i * 4, sex: i ? '女' : '男' });
    return { stage: a >= 62 ? 'elder' : a < 2 ? 'baby' : a < 13 ? 'kid' : 'adult', place, home: sm.home, land: sm.land, urban: sm.urban, abroad: sm.abroad, people, grandchildren: a >= 62 ? Math.min(2, s.grandchildren) : 0 };
}
// 人生馆：这段人生留下的东西、重要的时刻、最后的时刻、每一年的幸福。全部由规则从这一生的经历里挑出来。
function memorial(s) {
    const m = summary(s), jobs = m.jobs.join('、'), things = [], add = (name, note) => { if (things.length < 8) things.push({ name, note }); };
    if (m.schoolYears >= 9) add(/大学|研究生|本科|大专/.test(String(m.edu)) ? '录取通知书' : '毕业证书', `读了${m.schoolYears}年书`);
    if (m.leftBehind) add('父母寄回来的信', '小时候父母在外地打工');
    if (/务农/.test(jobs)) add('一把旧锄头', '种过地');
    if (/工厂/.test(jobs)) add('厂牌', '在流水线上站过');
    if (/手艺|技术|工匠|建筑|司机/.test(jobs)) add('工具箱', '靠手上的本事吃饭');
    if (/办公室|专业|教师|医|公务/.test(jobs)) add('工牌', '在办公室里待过很多年');
    if (m.served) add('旧军装', '被征去当过兵');
    if (m.partnered) add('结婚照', m.remarried ? '后来又有了一位伴侣' : '和一个人过了很多年');
    if (m.kids > 0) add('全家福', `养育了${m.kids}个孩子`);
    if (m.grandchildren > 0) add('孙辈画的画', `见到了${m.grandchildren}个孙辈`);
    if (m.house) add('房门钥匙', '有过一处自己的房子');
    if (m.moved) add('护照', `后来去了${m.moved}`); else if (m.migrant) add('一张旧车票', '离开家乡去过外省');
    if (m.refugee) add('难民登记卡', '在难民营里住过');
    if (m.ills.length) { if (/受伤|摔伤/.test(m.ills[0])) add('一瓶旧伤药', '身上带着一处旧伤'); else add('药盒', `和${m.ills[0]}相处过`); }
    if (m.age >= 60) add('老花镜', '活到了要戴它的年纪');
    if (!things.length) add(m.age < 6 ? '一双小鞋' : '一个旧书包', m.age < 6 ? '还没来得及长大' : '走得太早');
    const asc = s.history.slice().reverse(), big = asc.filter(h => h.big), moments = (big.length > 10 ? big.filter((h, i) => i % Math.ceil(big.length / 10) === 0) : big).slice(0, 10).map(h => ({ age: h.age, text: h.text }));
    const avg = k => (s.years && s.years.length ? s.years.reduce((n, v) => n + v, 0) / s.years.length : s.happiness);
    const tone = [['happiness', avg(), '暖橙', '大半时候是高兴的'], ['knowledge', s.knowledge, '靛蓝', '一直在学东西'], ['relations', s.relations, '柿红', '身边总有人'], ['health', s.health, '青绿', '身体一直不错']].sort((a, b) => b[1] - a[1])[0];
    const colour = m.age < 13 ? { name: '浅白', note: '还没来得及染上颜色' } : tone[1] < 45 ? { name: '灰蓝', note: '这一生过得不容易' } : { name: tone[2], note: tone[3] };
    const album = (s.album || []).map(a => ({ age: a.age, scene: a.scene, caption: a.age === 0 ? '出生' : `${a.age}岁 · ${a.job}` }));
    return { album, colour, theme: s.opt && s.opt.theme != null ? THEMES[s.opt.theme].name : null, things, moments, last: s.history.slice(0, 3).reverse().map(h => ({ age: h.age, text: h.text })), years: (s.years || []).slice(0, 120) };
}
exports.memorial = memorial;
// 所有出生地的名字（服务器用来核对客户端报上来的地名，只收名单里有的）。
exports.facts = id => { const c = byId(id), list = c && c.cn ? CHINA : Data.countries, total = list.reduce((n, x) => n + x.b, 0); return c ? { le: num(c.le, null), share: +(c.b / total * 100).toFixed(1) } : null; };
exports.places = () => Data.countries.map(c => c.ko).concat(CHINA.map(c => c.ko));
const WEALTH_SHORT = ['最低的五分之一', '偏低的一档', '中间的一档', '偏高的一档', '最高的五分之一'];
// 生平：lines 是给结局卡用的三到五句；paragraphs 是结局页的完整版；compare 是与出生地预期寿命的对照。
function biography(s) {
    const m = summary(s), you = '你', lines = [], P = [];
    const where = m.bornName + (m.urbanBirth === false ? '乡下' : m.urbanBirth === true ? '城里' : '');
    lines.push(`${m.year}年生在${where}，家里的收入在当地属于${WEALTH_SHORT[m.quintile - 1]}，是个${m.sex === '女' ? '女孩' : '男孩'}。`);
    const kid = [];
    if (m.leftBehind) kid.push('父母外出打工，跟着祖辈长大');
    if (m.followed) kid.push('跟着父母进城上学');
    if (m.lostMother && m.lostMother < 18 || m.lostFather && m.lostFather < 18) kid.push('没成年就失去了' + (m.lostMother && m.lostMother < 18 && m.lostFather && m.lostFather < 18 ? '父母' : m.lostMother && m.lostMother < 18 ? '母亲' : '父亲'));
    const school = m.schoolYears ? (m.edu.endsWith('年学') ? `只上了${m.edu}` : m.edu === '小学' ? '读完小学' : `读到${m.edu}`) : m.age < 7 ? '还没到上学的年纪' : '没有上过学';
    lines.push((kid.length ? kid.join('，') + '；' : '') + school + (m.jobs.length ? `，后来${m.jobs.length > 2 ? (m.jobs.includes('务农') ? '种过地，也' : '') + '做过' + m.jobs.filter(j => j !== '务农').slice(0, 3).join('、') : m.jobs.map(j => (j === '务农' ? '务农' : '当' + j)).join('，又')}` : '') + '。');
    const fam = [];
    if (m.partnered) fam.push(m.remarried ? '有过两位伴侣' : '有过一位伴侣'); else if (m.age >= 30) fam.push('一直一个人');
    if (m.kids) fam.push(`养育了${m.kids}个孩子` + (m.kidsLost ? `，其中${m.kidsLost}个没能长大` : '') + (m.grandchildren ? `，见到了${m.grandchildren}个孙辈` : ''));
    if (fam.length) lines.push(fam.join('，') + '。');
    const road = [];
    if (m.war) road.push('经历过战乱'); if (m.refugee) road.push('当过难民'); if (m.served) road.push('被征去当过兵');
    if (m.migrant) road.push('在外省的工厂做过工'); if (m.moved) road.push(`后来去了${m.moved}` + (m.citizen ? '并入了籍' : ''));
    if (m.house) road.push('还了很多年房贷');
    if (road.length) lines.push(road.join('，') + '。');
    if (!m.alive) lines.push(m.age <= 1 ? `还没满一岁，就因${m.cause}去世。` : `${m.age}岁时因${m.cause}去世。`); else lines.push(`现在${m.age}岁。`);
    let compare = '';
    if (!m.alive && m.le && m.age >= 6) { const d = Math.round(m.age - m.le); compare = d >= 3 ? `比${m.bornName}的预期寿命（${m.le}岁）多活了${d}年。` : d <= -3 ? `比${m.bornName}的预期寿命（${m.le}岁）少活了${-d}年。` : `和${m.bornName}的预期寿命（${m.le}岁）差不多。`; }
    // 完整版：按人生阶段把记录里的大事串起来
    const big = s.history.slice().reverse().filter(h => h.big || /^(你被录取了|你考上了|你从|你找到了工作|你的第|你有了第一个孙辈|你在[^，。]+入了籍|你失业了|最后一笔房贷|中考成绩|查出了)/.test(h.text));
    const stages = [['童年', 0, 12], ['少年', 13, 19], ['青年', 20, 39], ['中年', 40, 64], ['晚年', 65, 200]];
    for (const [title, from, to] of stages) { const part = big.filter(h => h.age >= from && h.age <= to).map(h => `${h.age}岁，${h.text.replace(/（[^）]*）$/, '').replace(/^(查出了[^：。]+)：[^。]*。/, '$1。')}`); if (part.length) P.push({ title, text: part.join('') }); }
    return { name: m.name, title: `${m.name}（${m.year}—${m.alive ? '' : m.year + m.age}）`, lines, compare, paragraphs: P, summary: m };
}
exports.biography = biography;
// 分享码：种子、开局选项和一路上的选择。拿到它就能在同一规则、同一份数据下把这一生原样重演出来，不需要服务器保存任何内容。
const b64 = { enc: t => (typeof Buffer !== 'undefined' ? Buffer.from(t, 'utf8').toString('base64') : btoa(unescape(encodeURIComponent(t)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec: t => { const x = t.replace(/-/g, '+').replace(/_/g, '/'); return typeof Buffer !== 'undefined' ? Buffer.from(x, 'base64').toString('utf8') : decodeURIComponent(escape(atob(x))); } };
// 数据指纹：规则版本相同但统计数据不同，重演也会不同，所以码里两样都带。
let TAG = null;
function dataTag() { if (TAG) return TAG; const t = JSON.stringify(Object.keys(ERAS).length ? [Data.countries, CHINA, ERAS] : [Data.countries, CHINA]); let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (TAG = RULES + '.' + (h >>> 0).toString(36)); }
exports.dataTag = dataTag;
function lifeCode(s) { const o = s.opt || {}; return b64.enc(JSON.stringify([dataTag(), o.seed, o.mode === 'china' ? 1 : 0, o.draw === 'pop' ? 1 : 0, o.year, o.country, o.quintile, s.age, s.trail.p.map(x => x[0] * 2 + x[1]), s.trail.f, s.trail.a, o.gentle ? 1 : 0, o.theme == null ? -1 : o.theme, o.era || 0])); }
exports.lifeCode = lifeCode;
// 重演。成功返回走完（或走到分享时那个年龄）的状态；规则版本不同、数据不同或码被改过时返回 null。
function replay(code) {
    let v;
    try { v = JSON.parse(b64.dec(String(code))); } catch { return null; }
    // 码里每一格都只能是规定的类型和范围：别人提交的码会被服务器公开，不能让任何自由文字混进来。
    const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi, bit = x => x === 0 || x === 1;
    if (!Array.isArray(v) || v.length !== 14 || v[0] !== dataTag()) return null;
    if (!int(v[1], 1, 4294967295) || !bit(v[2]) || !bit(v[3]) || !int(v[4], 1900, 2100) || !(v[5] === null || (typeof v[5] === 'string' && known(v[5]))) || !(v[6] === null || int(v[6], 1, 5)) || !int(v[7], 0, 116)) return null;
    if (!Array.isArray(v[8]) || v[8].length > 400 || !v[8].every(n => int(n, 0, 63))) return null;
    if (!Array.isArray(v[9]) || v[9].length > 130 || !v[9].every(e => Array.isArray(e) && e.length === 2 && int(e[0], 0, 116) && typeof e[1] === 'string' && Object.prototype.hasOwnProperty.call(FOCUS_FX, e[1]))) return null;
    if (!Array.isArray(v[10]) || v[10].length > 130 || !v[10].every(e => Array.isArray(e) && e.length === 2 && int(e[0], 0, 116) && bit(e[1]))) return null;
    if (!bit(v[11]) || !int(v[12], -1, THEMES.length - 1) || !(v[13] === 0 || (int(v[13], 1, 3000) && ERAS[v[13]]))) return null;
    const keep = storage, noStore = { getItem: () => null, setItem: () => { } };
    storage = noStore;
    try {
        const s = newPerson({ seed: v[1], mode: v[2] ? 'china' : 'world', draw: v[3] ? 'pop' : 'b', year: v[4], country: v[5] || undefined, quintile: v[6] || undefined, gentle: v[11] === 1, theme: v[12] >= 0 ? v[12] : undefined, era: v[13] || undefined });
        if (v[5] && s.country !== v[5]) return null;
        s.mode = 'life'; s.auto = false;
        s.replaying = { p: v[8].map(n => [n >> 1, n & 1]), f: v[9].slice(), a: v[10].slice(), bad: false };
        for (let i = 0; i < 130 && s.mode === 'life' && s.age < v[7] && !s.replaying.bad; i++) {
            completeYear(s);
            while (s.pending && !s.replaying.bad) {
                const step = s.replaying.p.shift(), d = s.pending;
                if (!step) { if (s.age !== v[7]) s.replaying.bad = true; break; }
                if (step[1] === 1 || !d.choices[step[0]]) { s.replaying.bad = true; break; }
                chooseNow(s, step[0], false);
            }
        }
        const ok = !s.replaying.bad && s.age === v[7] && !s.replaying.p.length;
        delete s.replaying;
        s.trail = { p: v[8].map(n => [n >> 1, n & 1]), f: v[9].map(e => [e[0], e[1]]), a: v[10].map(e => [e[0], e[1]]) };   // 重演出来的人生带着同一份足迹，再生成的码和原来的一样
        return ok ? s : null;
    } catch { return null; } finally { storage = keep; }
}
exports.replay = replay;

// ---------- 画面要画什么 ----------
// 只描述「这一年该画什么」，不管怎么画。美术和界面按这份数据出图，规则层不依赖任何引擎。
function sceneModel(s) {
    const c = area(s), a = s.age, st = stage(s);
    const home = s.refugee ? 'camp' : s.flags.migrant && !s.flags.house ? 'dorm' : s.flags.house || s.owns && s.owns.house ? (s.urban ? 'flat-own' : 'house') : s.urban ? (s.quintile >= 4 ? 'flat' : s.quintile <= 1 ? 'crowded' : 'flat-small') : s.quintile <= 2 ? 'hut' : 'cottage';
    const place = s.mode === 'result' ? 'memorial' : s.war ? 'war' : st === 'baby' ? 'home' : s.inSchool ? (s.education >= 3 ? 'campus' : 'classroom') : st === 'kid' ? (s.urban ? 'street' : 'field') : s.retired ? (s.urban ? 'park' : 'yard') : { farm: 'field', manual: 'site', factory: 'factory', service: 'shop', craft: 'workshop', clerk: 'office', tech: 'office', pro: 'office', civil: 'office' }[s.jobKind] || 'home';
    const people = [{ role: 'me', age: a, sex: s.sex }];
    if (!s.motherGone && (a < 22 || s.flags.carem)) people.push({ role: 'mother', age: s.mother + a, sex: '女' });
    if (!s.fatherGone && (a < 22 || s.flags.caref)) people.push({ role: 'father', age: s.father + a, sex: '男' });
    if (s.flags.cnKid === 'left' && a < 16) { people.splice(1); people.push({ role: 'grandparent', age: 62 + a, sex: '女' }); }
    if (s.partner) people.push({ role: 'partner', age: s.partnerAge + (a - (s.flags.partnerSince || a)), sex: s.sex === '女' ? '男' : '女' });
    for (const k of s.kids) if (k.alive && a - k.born < 20) people.push({ role: 'child', age: a - k.born, sex: null });
    return {
        stage: st, place, home, urban: !!s.urban, land: s.abroad ? null : c.land || null, cn: !!s.cn && !s.abroad, region: regionOf(s), abroad: !!s.abroad,
        wealth: s.quintile, mood: s.happiness >= 66 ? 'high' : s.happiness < 38 ? 'low' : 'mid', frail: s.health < 40, ill: s.ills.some(i => !i.treated && i.drain),
        people, grandchildren: s.grandchildren, year: s.year + a, focus: s.focus,
        last: s.history[0] ? { age: s.history[0].age, big: !!s.history[0].big, text: s.history[0].text } : null
    };
}
exports.sceneModel = sceneModel;

// ---------- 每年发生的事 ----------
function schooling(s) {
    const c = area(s), a = s.age;
    if (a === 6) {
        if (s.schoolPlan <= 0) { s.job = '在家帮忙'; log(s, '到了上学的年纪，家里没有送你去学校。' + eduFact(s)); }
        else { s.inSchool = true; s.education = 1; s.job = '小学生'; offer(s, 'school', '第一天上学', '教室里坐满了不认识的孩子。', [option('坐到前排去', { focus: 'study', knowledge: 4 }, '', 'learn'), option('先找个伴', { focus: 'play', relations: 5 }, '', 'family'), option('盯着窗外的操场', { focus: 'sport', health: 2, happiness: 2 }, '', 'health')]); }
    }
    if (s.flags.retakeAt === a) { s.flags.retakeAt = null; if (s.refugee || s.war) { s.job = '待业'; return; } ACTS.apply(s); return; }
    if (!s.inSchool) return;
    s.schoolYears++;
    if (s.education < 3 && s.schoolYears === 6) { s.job = '中学生'; s.education = 2; log(s, '你升入了中学。'); }
    if (cnMainland(s) && s.education < 3 && s.schoolYears === 9 && !s.decisions.includes('zhongkao') && !s.flags.zk) { s.flags.zk = true; cnAfterNine(s); if (s.pending || !s.inSchool) return; }
    if (s.flags.vocational && s.schoolYears >= s.schoolPlan) { leaveSchool(s, '你从职业学校毕业了'); return; }
    if (s.education === 3) { if (s.schoolYears >= s.schoolPlan) { if (s.flags.master) { log(s, '你研究生毕业了。'); s.knowledge = clamp(s.knowledge + 5); leaveSchool(s, '毕业后你开始找工作'); } else if (cnMainland(s)) { log(s, '你从大学毕业了。'); cnAfterUni(s); } else { log(s, '你从大学毕业了。'); leaveSchool(s, '毕业后你开始找工作'); } } return; }
    if (s.schoolYears >= 12) {
        if (cnMainland(s)) offer(s, 'after', '高考', '六月，考了两天。教室外面站满了等着的家长。', [option('填志愿，上大学', {}, '能不能录取要看分数', 'learn', 'apply', s.schoolPlan > 12 ? 4 : 2), option('学一门手艺', {}, '早点有收入', 'hobby', 'trade'), option('直接去工作', {}, '', 'work', 'leave')]);
        else offer(s, 'after', regionOf(s) ? REGION_TEXT[regionOf(s)].exam[0] : '中学读完了', regionOf(s) ? REGION_TEXT[regionOf(s)].exam[1] : '接下来的路要自己选。', [option('申请大学', {}, '录取并不容易，还要一笔学费', 'learn', 'apply', s.schoolPlan > 12 ? 4 : 1), option('学一门手艺', {}, '早点有收入', 'hobby', 'trade'), option('直接去工作', {}, '', 'work', 'leave')]);
        return;
    }
    if (s.schoolYears >= s.schoolPlan) {
        if (cnMainland(s) && s.schoolYears < 9) { s.schoolPlan = 9; return; }   // 九年义务教育
        if (s.quintile === 1 && chance(s, .6)) { leaveSchool(s, '家里供不起了，你离开了学校'); return; }
        offer(s, 'stay' + s.schoolYears, '家里希望你回来帮忙', `你已经上了${s.schoolYears}年学。继续读下去，家里要多撑几年。`, [option('想办法继续读', { happiness: -2, relations: -2 }, '家里会更紧', 'learn', 'stay'), option('回家帮忙', { relations: 3 }, '', 'family', 'leave')], true);
    }
}
function childhood(s) {
    const c = area(s), a = s.age, frail = clamp(num(c.u5, 30) / 250, .01, .5);
    if (a === 1 && typeof c.imm === 'number' && random(s) * 100 > c.imm) { s.health = clamp(s.health - 5); log(s, '你没能按时打上疫苗。' + fact(`该地区一岁儿童百白破疫苗接种率约${Math.round(c.imm)}%`)); }
    if (a < 10 && chance(s, frail * .5)) { s.health = clamp(s.health - 4 - random(s) * 6); log(s, pick(s, ['你发了几天高烧，家里人轮流守着你。', '一场腹泻让你瘦了一圈。', '你咳了一整个雨季才好。'])); }
    if (a >= 7 && a < 15 && !s.inSchool && typeof c.clab === 'number' && !s.flags.work && chance(s, c.clab / 100 * 1.5)) { s.flags.work = true; s.knowledge = clamp(s.knowledge - 3); log(s, '你开始跟着大人干活挣钱。' + fact(`该地区7至14岁儿童参与劳动的比例约${Math.round(c.clab)}%`)); }
    if (a < 12 && s.siblings > 0 && !s.flags.sibLoss && chance(s, clamp(num(c.u5, 30) / 1000 * s.siblings * .25, 0, .3))) { s.flags.sibLoss = true; s.siblings--; s.happiness = clamp(s.happiness - 8); log(s, '家里一个年幼的孩子没能活下来。' + fact(`该地区每千名儿童约${Math.round(num(c.u5, 30))}人活不到5岁`), true); }
}
function work(s) {
    const c = area(s), a = s.age;
    if (s.retired || s.inSchool || a < (s.cn ? 16 : 15) || s.refugee) return;
    if (!s.jobKind && a >= 65) { s.retired = true; s.job = '退休'; return; }
    if (!s.jobKind) {
        if (s.job === '备考' || s.flags.idleAt === a) return;   // 刚写了「一时没找到工作」的那一年，不再接着写「找到了」
        const found = clamp(.55 + (s.focus === 'career' ? .25 : 0) + s.knowledge / 400, .2, .95);
        if (chance(s, found)) { const farmed = (s.flags.jobs || []).includes('务农'); startJob(s, firstJob(s)); log(s, s.jobKind === 'farm' ? (farmed ? '你回到地里，接着种地。' : '你开始务农。') : `你找到了工作，成为${s.job}。`); } else if (chance(s, .4)) log(s, '这一年你还是没找到稳定的工作。');
        return;
    }
    if (chance(s, clamp(num(c.uem, 6) / 100 * (s.education >= 3 ? .35 : .6), .005, .25))) { s.flags.lostJob = JOBS[s.jobKind].n; s.jobKind = null; s.job = '待业'; s.income = 0; s.happiness = clamp(s.happiness - 6); log(s, '你失业了。' + fact(`该地区失业率约${num(c.uem, 6).toFixed(1)}%`)); return; }
    if (a >= 25 && a < 50 && chance(s, .045)) offer(s, 'switch' + a, '另一份工作找上门', '收入可能更高，也可能不如现在稳。', [option('去试试', { happiness: 1 }, '有风险', 'work', 'switchJob'), option('留在原处', { relations: 1 }, '', 'rest')], true);
    if (!s.urban && a >= 16 && a <= 32 && chance(s, clamp(num(c.urb, 50) / 100 * .08, .005, .08))) offer(s, 'city', '有人叫你一起进城', '城里挣得多，但要离开熟悉的人。', [option('进城', { relations: -4, happiness: 1 }, '收入上升，离家远了', 'work', 'city'), option('留在村里', { relations: 2 }, '', 'family')]);
    const due = s.flags.lateRetire || 62 + (s.jobKind === 'farm' ? 6 : 0);
    if (a >= due) { if (s.jobKind === 'farm' || s.flags.lateRetire) { log(s, s.jobKind === 'farm' ? '你干不动了，把活交给了年轻人。' : '你办了退休。'); doRetire(s); } else offer(s, 'retire', '该不该停下来', '身边同龄的人开始退休。', [option('退休，多陪家人', { focus: 'family', relations: 5 }, '收入降到四成', 'family', 'retire'), option('退休，培养新的兴趣', { focus: 'hobby', happiness: 6 }, '收入降到四成', 'hobby', 'retire'), option('退休，认真照顾健康', { focus: 'health', health: 5 }, '收入降到四成', 'health', 'retire'), option('再干几年', {}, '', 'work', 'workOn')]); }
}
function family(s) {
    const a = s.age, c = area(s);
    for (const [who, at, key] of [['母亲', s.motherDies, 'm'], ['父亲', s.fatherDies, 'f']]) if (a === at && !s.flags['lost' + key]) {
        s.flags['lost' + key] = true; s[key === 'm' ? 'motherGone' : 'fatherGone'] = a; s.happiness = clamp(s.happiness - (a < 18 ? 14 : 8)); if (a < 18) s.schoolPlan = Math.max(cnMainland(s) ? 9 : 0, Math.min(s.schoolPlan, s.schoolYears + 2));
        log(s, `你的${who}去世了。`, true);
        if (s.flags.lostm && s.flags.lostf && a >= 18) { const left = Math.round(ppp(s) * s.wealth * .5); s.assets += left; if (left > 0) log(s, '父母留下的东西分到了你手里。'); }
    }
    if (!s.partner && !s.refugee && a >= (cnMainland(s) ? (s.sex === '男' ? 22 : 20) : 18) && a <= (s.flags.hadPartner ? 72 : 48) && a >= (s.flags.meetWait || 0) && chance(s, clamp(.09 + s.relations / 450, .06, .3) * (s.flags.hadPartner ? .45 : 1))) offer(s, 'meet' + a, s.flags.hadPartner ? '又遇见一个人' : '遇见一个人', s.flags.hadPartner ? '你没想过还会再有这样的心情。' : '和这个人待在一起，时间过得很快。', [option('走近一些', { relations: 8, happiness: 7 }, '', 'family', 'partner', 2), option('先顾好自己', { knowledge: 3 }, '', 'work', 'solo')], true);
    if (s.partner && a === s.partnerDies) { s.partner = null; s.flags.meetWait = a + 3; s.happiness = clamp(s.happiness - 12); s.relations = clamp(s.relations - 6); log(s, '你的伴侣去世了。', true); }
    if (s.partner && a < 55 && s.relations < 28 && chance(s, .06)) { s.partner = null; s.flags.meetWait = a + 2; s.happiness = clamp(s.happiness - 6); log(s, '你和伴侣分开了。', true); }
    if (s.partner && a >= 18 && a <= 42 && s.kids.length < s.wantKids && a >= (s.flags.kidWait || 0) && chance(s, .42)) { if (!s.kids.length) offer(s, 'child', '要不要孩子', '你们开始认真谈这件事。', [option('要一个孩子', {}, '', 'family', 'child', 2), option('再等等', { relations: 3 }, '', 'work', 'wait')], true); else addChild(s); }
    for (const kid of s.kids) {
        if (kid.alive && kid.dies === a) { kid.alive = false; s.children = s.kids.filter(k => k.alive).length; s.happiness = clamp(s.happiness - 18); log(s, '你的一个孩子夭折了。' + fact(`该地区每千名儿童约${Math.round(num(c.u5, 30))}人活不到5岁`), true); }
        if (kid.alive && !kid.grand && a - kid.born >= 24 && a - kid.born <= 40 && chance(s, clamp(num(c.tfr, 2.4) / 30, .02, .2))) { kid.grand = true; s.grandchildren++; s.happiness = clamp(s.happiness + 4); log(s, s.grandchildren === 1 ? '你有了第一个孙辈。' : `你有了第${s.grandchildren}个孙辈。`); }
    }
}
function body(s) {
    illness(s);
}
function peersTick(s) {
    for (const p of s.peers) {
        const c = byId(p.cid), a = s.age;
        if (a >= p.longevity) { p.note = `${p.longevity}岁时去世`; continue; }
        const school = Math.round(clamp(num(c.eys, 12) + (p.quintile - 3) * 1.1, 0, 16));
        p.note = a < 6 ? `${a}岁` : a < 6 + school ? `${a}岁 · 在上学` : a < 15 ? `${a}岁 · 在家帮忙` : a < 63 ? `${a}岁 · 在工作` : `${a}岁 · 年纪大了`;
    }
}
function autoFocus(s) {
    const fs = focuses(s);
    if (!fs.length) return;
    if (!s.auto) { if (!fs.includes(s.focus)) s.focus = fs.includes('balance') ? 'balance' : fs[0]; return; }
    if (fs.includes(s.focus) && s.age % 3) return;
    const likes = TEMPER_LIKES[s.temper] || {};
    s.focus = s.health < 40 && fs.includes('health') ? 'health' : fs[weighted(s, fs.map(f => likes[FOCUS_KIND[f]] || 1))];
}
// 日常片段：同一句用过就不再出现，整组用完才重新开始。
// 一句日常要和这个人的处境对得上：没有孩子就不出现「孩子们回来看你」，伴侣不在了就不出现「老伴」，没在上学就不写课堂。
function fits(s, line) {
    const a = s.age;
    if (/孙/.test(line) && !s.grandchildren) return false;
    if (a >= 20 && /孩子|晚辈/.test(line) && !s.kids.some(k => k.alive)) return false;
    if (/老伴|伴侣|爱人|两口子/.test(line) && !s.partner) return false;
    if (/爸妈|父母|给家里打|家里人/.test(line) && s.motherGone && s.fatherGone) return false;
    if (a >= 20 && /加班|同事|工作上|搭档|顶了一次班|单位|下班|工资|工作的城市/.test(line) && (!s.jobKind || s.jobKind === 'farm')) return false;
    if (/体育课|考试|卷子|老师|班里|同桌|放学|作业|课|晚自习|月考|成绩|奖状|运动会|学校/.test(line) && !s.inSchool) return false;
    if (a < 20 && /同学|上学/.test(line) && !s.inSchool) return false;
    if (/上班/.test(line) && (!s.jobKind || s.jobKind === 'farm')) return false;
    if (/挣到了钱/.test(line) && s.cn && a < 16) return false;
    if (/老家/.test(line) && (regionOf(s) === 'hk' || regionOf(s) === 'mo')) return false;
    return true;
}
function daily(s) {
    const key = s.age < 13 ? 'child' : s.age < 20 ? 'teen' : s.age < 65 ? 'adult' : 'elder', pool = cnMainland(s) ? cnDailyPool(s, key).concat(DAILY[key]) : s.cn && !s.abroad ? localLines(s, key).concat(DAILY[key]) : DAILY[key], used = s.flags['d' + key] || (s.flags['d' + key] = []);
    if (s.war || s.refugee) return;   // 打仗和逃难的年份不写平常日子
    if (used.length >= pool.length) used.length = 0;
    const left = pool.map((_, i) => i).filter(i => !used.includes(i) && fits(s, pool[i]));
    if (!left.length) return;
    const i = pick(s, left);
    used.push(i); log(s, pool[i]);
}
const ALBUM_AGES = [0, 6, 12, 18, 25, 35, 50, 65, 80, 95];
// 今日主题：同一天出生的每一段人生，都会在某个年纪遇到同一件事。由日期决定，记在人生码里。
const THEMES = [
    { name: '远行', age: 19, stat: 'knowledge', line: '这一年你出了一趟远门，第一次知道外面有多大。' },
    { name: '家书', age: 24, stat: 'relations', line: '你认认真真给家里写了一封信，说了平时说不出口的话。' },
    { name: '手艺', age: 16, stat: 'knowledge', line: '有人手把手教了你一样本事，你练了很久。' },
    { name: '邻里', age: 33, stat: 'relations', line: '邻居家出了事，你去搭了把手，从此两家走得很近。' },
    { name: '歇一歇', age: 41, stat: 'health', line: '这一年你给自己放了几天假，什么也没做，好好睡了几天。' },
    { name: '重逢', age: 52, stat: 'happiness', line: '你和一位失散多年的老朋友重新联系上了。' },
    { name: '种树', age: 9, stat: 'happiness', line: '你亲手种下一棵小树，隔几天就去看它长高了没有。' }
];
exports.themes = THEMES.map(t => t.name);
exports.eras = () => Object.keys(ERAS).sort();
exports.themeOfDay = (date = new Date()) => Math.floor(date.getTime() / 864e5 + 8 / 24) % THEMES.length;   // 按北京时间换日
function completeYear(s) {
    (s.years || (s.years = [])).push(Math.round(s.happiness));   // 每年的幸福，人生馆里画成一排小柱子；不参与任何随机
    if (ALBUM_AGES.includes(s.age)) (s.album || (s.album = [])).push({ age: s.age, scene: sceneModel(s), job: s.job });   // 相簿：几个年纪各留一张，不参与随机
    const th = s.opt && s.opt.theme != null ? THEMES[s.opt.theme] : null;
    if (th && s.age === th.age && !s.war && !s.refugee) { s[th.stat] = clamp(s[th.stat] + 4); log(s, th.name === '家书' && s.motherGone && s.fatherGone ? '你认认真真写了一封信，写给已经不在的人，没有寄出去。' : th.line, true); }
    FACT_CN = factMode(s);
    // 记下这一年结束时的重心和是否自动：重演一生时照着走。
    // 重演时每年开头都把重心和自动摆回当时的样子（不只在变化的那一年），这样中途被抉择改过又被玩家点回来的情况也对得上。
    if (s.replaying) { const r = s.replaying; if (r.f.length && r.f[0][0] === s.age) r.focus = r.f.shift()[1]; if (r.a.length && r.a[0][0] === s.age) r.auto = !!r.a.shift()[1]; if (r.focus != null) s.focus = r.focus; if (r.auto != null) s.auto = r.auto; }
    else { const t = s.trail; if (!t.f.length || t.f[t.f.length - 1][1] !== s.focus) t.f.push([s.age, s.focus]); if (!t.a.length || !!t.a[t.a.length - 1][1] !== !!s.auto) t.a.push([s.age, s.auto ? 1 : 0]); }
    s.age++; s.part = 0;
    const fx = FOCUS_FX[s.focus] || FOCUS_FX.balance;
    ['health', 'happiness', 'knowledge', 'relations'].forEach((k, i) => s[k] = clamp(s[k] + fx[i] + (random(s) - .5) * 2 - (k === 'health' && s.age > 50 ? .7 : 0)));
    if (s.focus === 'parttime') s.assets += Math.round(ppp(s) * .05);
    if (s.age >= 18 && s.income > 0) { const gain = s.income * (s.focus === 'work' ? 1.06 : 1.02); s.income = Math.round(gain); s.assets = Math.round(s.assets + gain * .18 - (s.children ? gain * .04 : 0)); }
    if (random(s) < yearlyRisk(s) * (s.war ? 1.6 : 1) || s.age >= 115) { if (s.war && chance(s, .4)) s.flags.warDeath = true; endLife(s); return; }
    if (s.age < 15) childhood(s);
    if (s.cn) { cnChildhood(s); cnAdult(s); }
    schooling(s);
    work(s);
    family(s);
    body(s);
    war(s);
    migrate(s);
    if (REFLECT[s.age]) { const [q, opts] = REFLECT[s.age]; offer(s, 'reflect' + s.age, `${s.age}岁，停一停`, q, opts.map(o => option(o[0], o[1], '', o[2]))); }
    if (s.age > 5 && chance(s, .42)) daily(s);
    peersTick(s);
    autoFocus(s);
    save(s);
}
function advance(s, ms) {
    if (!s || s.mode !== 'life' || s.paused || s.pending) return;
    let n = ms / 1000 * s.speed / s.yearSec;
    while (n > 0 && s.mode === 'life' && !s.pending) { const step = Math.min(n, 1 - s.part); s.part += step; n -= step; if (s.part >= .999999) completeYear(s); }
}
exports.advance = advance;
// 快进到下一个抉择；遇到至亲离世这类大事会停下来。
function nextDecision(s) {
    if (!s || s.mode !== 'life') return;
    s.paused = false; s.halt = false;
    if (s.pending) return;
    for (let i = 0; i < 120 && s.mode === 'life' && !s.pending && !s.halt; i++) completeYear(s);
}
exports.nextDecision = nextDecision;
function endLife(s) {
    s.mode = 'result'; s.alive = false; s.pending = null; s.queue = [];
    s.cause = causeOfDeath(s);
    const here = area(s);
    log(s, (s.age <= 1 ? `你还没满一岁，就因${s.cause}离开了这个世界。` : `你在${s.age}岁时因${s.cause}离开了这个世界。`) + (here.cn ? cnFact(`${here.ko}出生时预期寿命约${num(here.le, 72)}岁`, here.hukou ? CENSUS : '当地统计部门') : fact(`该地区出生时预期寿命约${num(here.le, 72)}岁`)));
    const records = loadArchive();
    if (!records.some(p => p.id === s.id)) { records.unshift(JSON.parse(JSON.stringify(s))); try { storage.setItem(exports.archiveKey, JSON.stringify(records.slice(0, 50))); } catch { /* 存储已满时只保留当前这一生 */ } }
    save(s);
}
exports.endLife = endLife;
function save(s) {
    try {
        storage.setItem(exports.liveKey, JSON.stringify(s));
        if (s.mode === 'result') { const a = loadArchive(), i = a.findIndex(x => x.id === s.id); if (i >= 0) { a[i] = s; storage.setItem(exports.archiveKey, JSON.stringify(a)); } }
        return true;
    }
    catch { return false; }
}
exports.save = save;
// 存档要过这一关才用：缺字段、类型不对、数字坏掉的一律当作没有存档，免得走到一半出错。
function sound(s) {
    const n = x => typeof x === 'number' && Number.isFinite(x), arr = Array.isArray;
    return !!s && typeof s === 'object' && s.version === VERSION && typeof s.country === 'string' && known(s.country) && (s.born == null || known(s.born))
        && ['birth', 'life', 'result'].includes(s.mode) && Number.isInteger(s.age) && s.age >= 0 && s.age <= 130 && ['health', 'happiness', 'knowledge', 'relations', 'assets', 'income', 'seed', 'year', 'part', 'speed'].every(k => n(s[k]))
        && Number.isInteger(s.quintile) && s.quintile >= 1 && s.quintile <= 5 && typeof s.name === 'string' && typeof s.sex === 'string' && typeof s.focus === 'string' && Object.prototype.hasOwnProperty.call(FOCUS_FX, s.focus)
        && arr(s.history) && s.history.every(h => h && typeof h.text === 'string' && n(h.age)) && arr(s.kids) && arr(s.peers) && arr(s.queue || []) && s.flags && typeof s.flags === 'object' && !arr(s.flags)
        && s.trail && arr(s.trail.p) && arr(s.trail.f) && arr(s.trail.a) && s.opt && typeof s.opt === 'object' && (s.pending == null || (typeof s.pending === 'object' && arr(s.pending.choices) && s.pending.choices.length > 0));
}
function load() {
    try { const s = JSON.parse(storage.getItem(exports.liveKey)); return sound(s) ? s : null; }
    catch { return null; }
}
exports.load = load;
function loadArchive() {
    try { const x = JSON.parse(storage.getItem(exports.archiveKey) || '[]'); return Array.isArray(x) ? x.filter(sound) : []; }
    catch { return []; }
}
exports.loadArchive = loadArchive;
