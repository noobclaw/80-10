export type Mode = 'world' | 'china'
export type Stats = [number, number, number, number]
export const labels = ['健康', '幸福', '学识', '人脉']
export const hero = 'https://lf-aihub.douyinpic.com/obj/developer/card_7724893903681375011_ext/imagex-q75/22c124dc54e2.jpg'
export const emblem = 'https://lf-aihub.douyinpic.com/obj/developer/card_7724893903681375011_ext/imagex-q75/06286b702c1e.jpg'

// 年度出生规模的游戏近似权重（千人）。只在各自的候选池内归一化。
type Place = [region: string, city: string, weight: number, specialty: string, names?: string]
const chineseNames = '陈沐言 林知夏 许小满 方可欣 苏禾 沈一舟 陆星野 周乐陶 夏清和 温晓棠 陶然 叶微澜'
const world: Place[] = [
  ['中国', '成都', 9540, '蛋烘糕'],
  ['印度', '孟买', 23187, '香料奶茶', '阿南 雅拉 阿琼 米拉 妮莎'],
  ['尼日利亚', '拉各斯', 7560, '番茄焖饭', '阿约 阿达 奇迪 图恩德'],
  ['印尼', '雅加达', 4468, '沙爹串', '德维 阿迪 莉娜 布迪'],
  ['巴基斯坦', '拉合尔', 6888, '烤馕', '萨拉 阿里 法蒂玛 哈桑'],
  ['巴西', '里约', 2550, '芝士面包', '若昂 卢卡斯 安娜 贝拉'],
  ['美国', '纽约', 3654, '贝果', '艾拉 杰米 诺亚 麦克斯'],
  ['墨西哥', '墨西哥城', 2010, '玉米饼', '迭戈 索菲亚 马特奥 露西亚'],
  ['日本', '东京', 720, '鲷鱼烧', '佐藤葵 青木遥 小川莲 山田悠'],
  ['韩国', '首尔', 238, '海苔饭卷', '金夏恩 李智宇 朴秀妍 崔俊'],
  ['法国', '巴黎', 660, '可颂', '路易 艾玛 雨果 蕾雅'],
  ['德国', '柏林', 675, '碱水面包', '汉娜 费利克斯 本 米娅'],
  ['英国', '伦敦', 660, '司康', '乔治 莉莉 奥利弗 罗丝'],
  ['意大利', '罗马', 370, '冰淇淋', '卢卡 朱莉娅 马可 基娅拉'],
  ['埃及', '开罗', 2370, '炸豆丸', '努尔 奥马尔 雅丝敏 阿米尔'],
  ['土耳其', '伊兹密尔', 970, '芝麻圈', '埃米尔 艾拉 德尼兹 埃杰'],
  ['澳大利亚', '悉尼', 295, '肉派', '杰克 露比 奥利 奥利维娅'],
  ['加拿大', '温哥华', 365, '枫糖饼', '利亚姆 艾娃 亨利 艾米'],
  ['瑞士', '苏黎世', 79, '巧克力', '卢卡斯 米娅 诺亚 拉拉'],
  ['新加坡', '牛车水', 34, '咖椰吐司', '林恩 陈嘉乐 黄诗敏 李凯'],
  ['挪威', '奥斯陆', 54, '肉桂卷', '奥拉 英格丽 艾玛 埃里克'],
  ['冰岛', '雷克雅未克', 4.3, '黑麦面包', '比约恩 安娜 艾纳 索尔'],
  ['新西兰', '奥克兰', 58, '蛋白霜饼', '奥利维亚 诺亚 艾拉 里奥'],
  ['阿根廷', '罗萨里奥', 480, '牛奶糖', '米娅 莱昂 露娜 华金'],
]
const china: Place[] = [
  ['北京', '东城', 132, '糖葫芦'], ['天津', '南开', 69, '煎饼果子'],
  ['河北', '石家庄', 450, '缸炉烧饼'], ['山西', '太原', 208, '刀削面'],
  ['内蒙古', '呼和浩特', 132, '奶豆腐'], ['辽宁', '沈阳', 194, '鸡架'],
  ['吉林', '长春', 110, '粘豆包'], ['黑龙江', '哈尔滨', 121, '大列巴'],
  ['上海', '徐汇', 118, '生煎包'], ['江苏', '南京', 426, '桂花糕'],
  ['浙江', '杭州', 410, '葱包桧'], ['安徽', '合肥', 365, '烘糕'],
  ['福建', '福州', 285, '鱼丸'], ['江西', '南昌', 301, '拌粉'],
  ['山东', '济南', 649, '油旋'], ['河南', '郑州', 762, '胡辣汤'],
  ['湖北', '武汉', 386, '热干面'], ['湖南', '长沙', 403, '糖油粑粑'],
  ['广东', '广州', 1133, '虾饺'], ['广西', '南宁', 420, '老友粉'],
  ['海南', '海口', 86, '椰子糕'], ['重庆', '渝中', 191, '小面'],
  ['四川', '成都', 530, '蛋烘糕'], ['贵州', '贵阳', 415, '丝娃娃'],
  ['云南', '昆明', 393, '过桥米线'], ['西藏', '拉萨', 49, '糌粑'],
  ['陕西', '西安', 280, '肉夹馍'], ['甘肃', '兰州', 186, '牛肉面'],
  ['青海', '西宁', 55, '甜醅'], ['宁夏', '银川', 61, '八宝茶'],
  ['新疆', '乌鲁木齐', 240, '烤包子'], ['台湾', '台北', 135, '凤梨酥'],
  ['香港', '九龙', 37, '菠萝包'], ['澳门', '氹仔', 3.6, '蛋挞'],
]
const families = ['寒门烟火', '朴素小康', '书香中产', '殷实之家', '锦鲤世家']
const habits: Stats[] = [[5, 4, 0, 2], [4, 5, 2, 2], [1, 2, 9, 2], [4, 3, 4, 5], [3, 7, 3, 5]]
const talents = ['爱琢磨', '重感情', '有冲劲', '乐天派']
const affinity = [2, 3, 0, 1]

export function xorshift32(value: number) {
  let x = value || 0x6d2b79f5
  x ^= x << 13
  x ^= x >>> 17
  x ^= x << 5
  return x >>> 0
}

export function birth(mode: Mode, seed: number) {
  let state = xorshift32(seed)
  const roll = (limit: number) => {
    state = xorshift32(state)
    return state / 4294967296 * limit
  }
  const pool = mode === 'world' ? world : china
  const total = pool.reduce((sum, place) => sum + place[2], 0)
  let ticket = roll(total)
  const [region, city, weight, food, names = chineseNames] =
    pool.find(place => (ticket -= place[2]) < 0) ?? pool[pool.length - 1]
  const candidates = names.split(' ')
  const name = candidates[Math.floor(roll(candidates.length))]
  const family = Math.floor(roll(families.length))
  const talent = Math.floor(roll(talents.length))
  const initial = habits[family].map((bonus, i) =>
    Math.min(88, 45 + Math.floor(roll(30)) + bonus + (i === affinity[talent] ? 9 : 0))
  ) as Stats
  const notes = [
    `你研究${food}的第一步，是先尝三份。`,
    `你把最后一口${food}留给了来串门的发小。`,
    `听说有${food}，你学走路的进度快了一倍。`,
    `一份${food}，就能把周一过成周末。`,
  ]
  const percent = weight * 100 / total
  return {
    mode, seed, region, city, food, name, initial, family: families[family],
    place: `${region} · ${city}`, talent: talents[talent], affinity: affinity[talent],
    number: seed, note: notes[talent],
    chance: `${percent.toFixed(percent < 0.01 ? 3 : percent < 1 ? 2 : 1)}%`,
  }
}

export type Profile = ReturnType<typeof birth>

export function draw(mode: Mode, previous?: Profile | null) {
  const seed = 1 + Math.floor(Math.random() * 4294967295)
  return birth(mode, seed === previous?.seed ? seed % 4294967295 + 1 : seed)
}
