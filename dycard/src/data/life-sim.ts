import { birth, labels, type Profile, type Stats } from '../../opencard/src/data/life-birth'
export { draw, hero, emblem, labels, type Mode, type Profile } from '../../opencard/src/data/life-birth'

export function fromQuery(params: Record<string, string | undefined>) {
  const { mode, seed } = params
  if ((mode !== 'china' && mode !== 'world') || !seed || !/^\d{1,10}$/.test(seed) || Number(seed) > 4294967295) return null
  return birth(mode, Number(seed))
}

type Option = { line: string; note: string; gain: Stats; keepsake: string }
type Scene = { age: number; title: string; prompt: string; options: Option[] }
function option(line: string, note: string, gain: Stats, keepsake: string): Option {
  return { line, note, gain, keepsake }
}
const starts: Record<string, string> = {
  寒门烟火: '饭桌刚收好，家里人把纸箱展平，给你当画板。',
  朴素小康: '全家大扫除，你分到一个空纸箱和一盒彩笔。',
  书香中产: '家里又添了一摞书，装书的纸箱归你了。',
  殷实之家: '新沙发刚进门，你却看上了装它的大纸箱。',
  锦鲤世家: '家里抽中了烤箱，你抱着包装箱，觉得自己也中了。',
}

export function scene(p: Profile, past: Option[]): Scene {
  const [toy, trip, work, project] = past.map(item => item.keepsake)
  switch (past.length) {
    case 0: return {
      age: 8, title: '童年奇思',
      prompt: `${p.city}的一个下午，${starts[p.family]}你要把它变成什么？`,
      options: [
        option('造一艘只飞周日的火箭', '你把发射键装在饭桌底下。每到周日，全家跺一下脚，一起升空。', [3, 4, 10, 0], '火箭图纸'),
        option('开个只收笑声的小剧场', '外婆演树，演到一半树跑去翻锅了。全场笑到要求这棵树返场。', [0, 9, 0, 8], '手绘戏票'),
        option('做双大脚，去踩遍水洼', '两步就湿透了。你换上雨靴再走一次，把沿途的水洼画成了群岛。', [11, 5, 1, 0], '水洼地图'),
      ],
    }
    case 1: return {
      age: 18, title: '青春岔路',
      prompt: `第一次独自出远门，你把${toy}夹进日记。车站广播响了，${p.talent}的你打算去哪儿？`,
      options: [
        option('骑到海边，追第一班日出', '一路骑到海边，太阳还没上班。你替它拍了张空工位，寄回家。', [12, 4, 0, 2], '日出照片'),
        option('去老书店，找一本冷门书', '店主递来一本空白本，说最冷门的那本还等你写。你当场写了序。', [0, 3, 12, 3], '旅行序言'),
        option('搭慢车，听一车人的故事', `用一份${p.food}打开话匣子。下车时，你的本子上多了七种方言写的“再见”。`, [0, 5, 3, 10], '方言笔记'),
      ],
    }
    case 2: return {
      age: 28, title: '职场破局',
      prompt: `你在${p.city}办小展览。桌上摊着当年的${trip}，同事问：“怎么让路过的人愿意停一停？”`,
      options: [
        option('发明一台会回信的展柜', '观众塞进一个问题，柜子吐出上一位的答案。“今天穿什么？”“勇气。”', [0, 3, 11, 5], '回信展柜'),
        option('把开幕式办成露天野餐', '第一位观众带了一块桌布。等你致完辞，草地上已经拼出一张百米长桌。', [4, 8, 0, 7], '长桌野餐'),
        option('把整场展览背上街', '你背着小画框走了三条街，后面跟来一支队伍。大家都说散步也能看展，妙。', [12, 1, 1, 5], '流动画展'),
      ],
    }
    case 3: return {
      age: 38, title: '生活奇遇',
      prompt: `还记得那次${work}吗？一位老观众寄来一把钥匙，邀你一起打理街角的空铺子。第一天，你要做什么？`,
      options: [
        option('挂牌，专门寄存快乐', '有人寄存了第一声蝉鸣。整个冬天，街坊都来借两分钟夏天。', [0, 12, 2, 4], '声音罐头'),
        option('支张长桌，人人当一天店长', '第一任店长只有六岁，宣布午休三小时。全街的大人都来排队应聘。', [1, 3, 2, 12], '店长名册'),
        option('把后院改成香草迷宫', '你边看书边松土。薄荷自作主张抄了近道，迷宫从此有了清凉出口。', [9, 1, 8, 0], '薄荷书签'),
      ],
    }
    default: return {
      age: 58, title: '黄金岁月',
      prompt: `老铺子满二十岁。整理${project}时，你翻出了五十年前的${toy}。这份童年，今天交给谁？`,
      options: [
        option('留给自己，照着再玩一遍', `你给八岁的自己留了个座，摆好两份${p.food}。两份都吃完了，很公平。`, [6, 12, 0, 0], '双份点心'),
        option('交给街坊，办一晚回忆展', '大家带来自己的宝贝。散场后，一条街的窗户接力亮起，像在互相眨眼。', [0, 5, 2, 11], '一街灯火'),
        option('装订成书，最后一页留白', '书名叫《我还没玩够》。印刷师傅读完，又悄悄多订了十页白纸。', [2, 4, 12, 0], '留白的书'),
      ],
    }
  }
}

export function advance(p: Profile, current: Stats, choice: Option) {
  const next = current.map((value, i) => {
    const gain = choice.gain[i]
    return Math.min(100, value + gain + (i === p.affinity && gain >= 5 ? 3 : 0))
  }) as Stats
  const changes = next.flatMap((v, i) => v > current[i] ? [`${labels[i]} +${v - current[i]}`] : [])
  return { next, changes }
}

export const stamps = ['这一生值了', '逆风翻盘', '平淡就是福', '下局换个地']
const score = (values: Stats) => Math.round(values.reduce((sum, value) => sum + value, 0) / 4)

function award(values: Stats, growth: number) {
  const highest = Math.max(...values)
  const spread = highest - Math.min(...values)
  if (spread <= 9) return ['烟火气满贯王', '本来只想把日子过好，顺手把四门功课都修圆了。']
  if (growth >= 25) return ['逆风翻盘锦鲤', '起跑线只写了开头，你一口气续了五章。']
  if (values.filter(v => v >= 96).length >= 2) return ['斜杠传奇玩家', '别人给你留了一个格子，你在格子外又画了两行。']
  if (spread >= 42) return ['平行宇宙观察员', '把一件喜欢的事做到尽兴，其他宇宙也想借你的笔记。']
  return [
    ['自在慢活家', '鞋底磨出了花，你把路过的风景都过成了日常。'],
    ['人间清醒大师', '你很早就分清了“有空再说”和“今天就开心”。'],
    ['学海拾光者', '小时候问的那句为什么，后来变成了一整架书。'],
    ['满分社交达人', '你总能把一人份的小事，讲成一桌人的好回忆。'],
  ][values.indexOf(highest)]
}

// 同一出身的全部路径等权，以严格低于本局的路径数计算，平分不算超越。
export function finish(p: Profile, values: Stats, history: Option[]) {
  const total = score(values)
  const growth = total - score(p.initial)
  const [title, comment] = award(values, growth)
  let lower = 0
  let count = 0
  function compare(stats: Stats, choices: Option[]) {
    if (choices.length === 5) {
      count++
      if (score(stats) < total) lower++
      return
    }
    for (const choice of scene(p, choices).options) {
      compare(advance(p, stats, choice).next, [...choices, choice])
    }
  }
  compare(p.initial, [])
  return {
    title, total, growth, percent: Math.floor(100 * lower / count),
    comment: `从${history[0].keepsake}到${history[4].keepsake}，${comment}`,
  }
}

export type JournalEntry = {
  id: string
  name: string
  place: string
  family: string
  talent: string
  title: string
  total: number
  stamp: string
  events: string[]
}
export const journalKey = 'dycard_life_journal_v1'
export function readEntries(raw: unknown): JournalEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(item => item && typeof item.id === 'string' && Number.isFinite(item.total) &&
    [item.name, item.place, item.family, item.talent, item.title, item.stamp].every(v => typeof v === 'string') &&
    Array.isArray(item.events) && item.events.every((v: unknown) => typeof v === 'string')).slice(0, 8)
}
