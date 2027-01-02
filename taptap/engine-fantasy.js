const { draw } = require('./data-fantasy')
const bonus = require('./bonus')
const stats = ['health', 'happiness', 'knowledge', 'coins']
const labels = ['健康', '幸福', '学识', '星币']
const focuses = ['养息', '寻欢', '研习', '采星']
const talents = ['灵泉之息', '听花耳', '过目成诗', '点石成星']
const focusHint = ['修复体力，少采星币', '增添幸福，耗费星币', '钻研星图，略耗体力', '积攒星币，少些闲情']
const work = ['守泉人', '酿梦师', '绘星师', '渡云商']
const events = [
  ['云鹿衔来一片清凉的叶子。', '山泉倒映出一轮蓝月。', '你在浮石上打了个盹。', '一只小苔灵替你捶了捶肩。'],
  ['你把笑声装进了海螺。', '一场糖雨落满窗台。', '你和纸鹤跳了一支圆舞。', '耳边飘来熟悉的风铃声。'],
  [
    '你在失落的卷轴里读懂星纹。',
    '你解开了藤蔓的结语。',
    '墨蝶在页边留下一首短诗。',
    '你发现了月影的第七种颜色。',
  ],
  [
    '星潮退去，岸上满是星屑。',
    '你用一束光换来几枚星币。',
    '云市的星砂卖了好价钱。',
    '你在旧木盒里找到星币。',
  ],
]
const choices = {
  5: [
    '小小的愿望',
    '屋檐下有一枚即将孵化的蛋，里面传来叩门声。',
    ['守到破壳，结识云雀', [-3, 9, 0, 0], '云雀'],
    ['画下蛋壳上的星纹', [0, -3, 9, 0], '星纹'],
  ],
  12: [
    '初遇引路人',
    '月下的两位旅人都愿意收你为徒。',
    ['跟守泉人寻药露', [10, -4, 3, 0], '守泉人'],
    ['跟酿梦师编好梦', [-4, 12, 0, 5], '酿梦师'],
    ['随星图自学绘星术', [-5, 0, 14, -8], '绘星师'],
  ],
  18: [
    '云上初航',
    '一艘载满星砂的空船停在渡口。登船会离开师门。',
    ['留下来继承手艺', [5, 0, 7, -6], '传承'],
    ['扬帆，成为渡云商', [-7, 4, 0, 26], '渡云商'],
  ],
  26: [
    '并肩的邀请',
    '灯会散场，那位总为你留灯的人递来半枚月佩。',
    ['合起月佩，一路同行', [0, 12, 0, -18], '同行'],
    ['各自远游，约定寄信', [-4, -3, 12, 14], '远游'],
  ],
  35: [
    '鲸背上的花园',
    '门前的云鲸背上，花园正一点点枯萎。',
    ['分出星砂，等花重开', [0, 13, 3, -26], '鲸园'],
    ['拓下花谱，寻找新种', [-9, -3, 16, 6], '花谱'],
    ['去云市替它召集花匠', [-4, 5, -3, 14], '花匠'],
  ],
  45: [
    '失色的夜空',
    '星环熄灭了一角。修复它需要一段鲜亮的回忆。',
    ['献出最快乐的一天', [6, -14, 12, 0], '补天'],
    ['买下满船流萤照亮它', [0, 7, 0, -42], '流萤'],
    ['记录黑夜里发光的草木', [-5, -3, 13, 15], '夜记'],
  ],
  56: [
    '雾桥两端',
    '雾桥只能再走一次。桥的另一边，会有谁等着你？',
    ['回到故乡，重开老屋', [12, 5, 0, -30], '归乡'],
    ['去未曾踏足的云港', [-8, 0, 8, 34], '云港'],
  ],
  66: [
    '一盏灯的去向',
    '你攒下的星火够点亮一座小屋。',
    ['开一间梦铺，收留迷途客', [-5, 13, 0, -22], '梦铺'],
    ['筑起观星台，绘完星图', [-7, 0, 14, -12], '星台'],
    ['守一炉温茶，静听落雪', [8, 3, -4, 0], '温茶'],
  ],
  77: [
    '寄往来时',
    '邮羽鸟能给儿时的你捎一句话。',
    ['记得善待自己', [10, 5, 0, 0], '善待'],
    ['别怕走远路', [-3, 9, 9, 0], '勇气'],
  ],
  88: [
    '归星前夜',
    '手账还剩一页空白。',
    ['写下所有相遇的名字', [0, 10, 0, -6], '相遇'],
    ['画下归航的路线', [4, 0, 7, 0], '航线'],
  ],
}
function random(s) {
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0
  return s.rng / 4294967296
}
function pick(s, a) {
  return a[Math.floor(random(s) * a.length)]
}
function log(s, text, major = false) {
  s.log.push({ age: s.age, text, major })
}
function change(s, d) {
  stats.forEach((key, i) => (s[key] = Math.max(0, Math.min(i === 3 ? 9999 : 100, s[key] + d[i]))))
}
function newLife(seed, mode = 0, gifts = {}) {
  const s = {
    seed: seed >>> 0,
    rng: seed >>> 0,
    mode,
    age: 0,
    stage: 'birth',
    log: [],
    years: [],
    marks: [],
    thoughts: [],
    pending: null,
    job: '拾光童子',
    focus: 0,
    choices: [],
  }
  s.region = draw(mode, random(s))
  s.name = pick(s, '羽星绯墨澜霁沐') + pick(s, ['小满', '寻灯', '流萤', '拾月', '望舒', '白露', '听潮'])
  s.sex = pick(s, ['男', '女'])
  s.talent = pick(s, talents)
  s.health = 58 + Math.floor(random(s) * 23)
  s.happiness = 43 + Math.floor(random(s) * 30)
  s.knowledge = 10 + Math.floor(random(s) * 18)
  s.coins = 16 + Math.floor(random(s) * 23)
  s[stats[s.region.affinity]] += 5
  s[stats[talents.indexOf(s.talent)]] += 4
  s.gifts = { ...gifts }
  bonus.apply(s, gifts)
  s.horizon = 70 + Math.floor(random(s) * 22)
  log(s, '初啼声落在' + s.region.town + '，一颗星为你亮起。', true)
  return s
}
function begin(s) {
  if (s.stage === 'birth') s.stage = 'life'
}
function offer(s) {
  const star = bonus.starLetter(s)
  if (star) return star
  const row = choices[s.age]
  if (row) {
    let [title, story, ...options] = row
    if (s.age === 35 && s.marks.includes('鲸语')) options.push(['用鲸语唤醒花灵', [6, 10, 8, 0], '鲸歌'])
    if (s.age === 45 && s.knowledge >= 65) options.push(['照着旧星图，织起星网', [-5, 10, 5, 8], '星网'])
    if (s.age === 56 && s.marks.includes('同行')) story = '旧日的伙伴握紧月佩，等你选定两人的归处。'
    return { title, story, options }
  }
  if ([22, 40, 62, 72].includes(s.age))
    return {
      reflection: true,
      title: '手账随想',
      story: pick(s, ['当夜风翻开旧页，哪一行让你停了下来？', '星河缓缓流过，今夜你想写下什么？']),
      options: [
        ['我想慢下来，听一听风。', [6, -2, 0, 0], '听风'],
        ['愿下一页仍有惊喜。', [-2, 7, 0, 0], '惊喜'],
        ['有些谜，值得用一生解开。', [0, -2, 6, 0], '求知'],
      ],
    }
  return null
}
function choose(s, i) {
  const p = s.pending,
    op = p && p.options[i]
  if (!op || s.coins + op[1][3] < 0) return false
  const [line, d, flag] = op
  change(s, d)
  s.choices.push([s.age, i])
  s.marks.push(flag)
  if (work.includes(flag)) s.job = flag
  if (p.reflection) s.thoughts.push({ age: s.age, line })
  log(s, line, true)
  s.years[s.age - 1] = s.happiness
  s.pending = null
  return true
}
function advance(s, steps = 1) {
  while (s.stage === 'life' && !s.pending && steps-- > 0) {
    s.age++
    const i = s.focus,
      roll = random(s)
    const d = [
      [3, 0, 0, -1],
      [0, 4, 0, -2],
      [-1, 0, 3, 0],
      [-1, -1, 0, 5],
    ][i].slice()
    if (talents[i] === s.talent && roll < 0.4) d[i]++
    if (s.age > 45) d[0] -= 1
    if (s.age > 65) d[0] -= 1
    if (s.marks.includes('同行') && s.age % 3 === 0) d[1] += 2
    if (s.age >= 18) d[3] += s.job === '渡云商' ? 3 : 1
    if (s.age % 4 === 0 && work.includes(s.job)) d[work.indexOf(s.job)] += 2
    d[1] += Math.floor(random(s) * 11) - 5
    if (s.coins + d[3] < 0) {
      d[i] = 0
      d[1] -= 3
    }
    if (roll < 0.22) {
      const j = Math.floor(random(s) * 4)
      d[j] -= j === 3 ? 9 : 7
      log(
        s,
        [
          '你在雾里迷了路，疲惫不堪。',
          '一封迟迟未到的信，让你有点失落。',
          '墨雨打湿了新绘的星图。',
          '修补破损的云帆耗去些星币。',
        ][j],
      )
    } else log(s, pick(s, events[i]))
    change(s, d)
    s.years.push(s.happiness)
    if (s.age >= 100 || s.age >= s.horizon + Math.floor(s.health / 9) || (s.age >= 52 && !s.health)) {
      s.stage = 'result'
      log(s, '灯火化作星光，手账轻轻合上。', true)
    } else s.pending = offer(s)
  }
}
function sceneModel(s) {
  const a = s.age,
    people = [{ role: 'me', age: a, sex: s.sex }]
  if (a < 18)
    people.push({ role: 'mother', sex: '女', age: a + 25 }, { role: 'father', sex: '男', age: a + 27 })
  if (s.marks.includes('同行'))
    people.push({ role: 'partner', sex: s.sex === '女' ? '男' : '女', age: a + 1 })
  const place =
    s.stage === 'result'
      ? 'memorial'
      : a < 6
        ? 'home'
        : a < 18
          ? 'field'
          : a >= 64
            ? 'yard'
            : s.marks.includes('归乡')
              ? 'home'
              : ['park', 'workshop', 'home', 'shop'][work.indexOf(s.job)] || 'home'
  return {
    stage: a < 2 ? 'baby' : a >= 60 ? 'elder' : 'adult',
    land: s.region.land,
    place,
    people,
    home: a > 26 && s.coins >= 60 ? 'house' : 'cottage',
  }
}
function biography(s) {
  const avg = Math.round(s.years.reduce((a, b) => a + b, 0) / Math.max(1, s.age))
  const points = s.age * 3 + s.knowledge + avg * 2 + Math.floor(Math.sqrt(s.coins) * 3)
  const verdict = s.marks.includes('鲸歌')
    ? '一曲鲸歌，百花复明'
    : avg >= 75
      ? '心中有灯，长夜如昼'
      : s.knowledge >= 80
        ? '穷尽星图，仍怀好奇'
        : s.coins >= 150
          ? '满帆星屑，归来是风'
          : s.marks.includes('同行')
            ? '月佩成双，山海同往'
            : '半生听雨，半生追光'
  const lines = [
    s.name + '生于' + s.region.name + '的' + s.region.town + '，后来成了' + s.job + '。',
    s.marks.includes('同行') ? '从灯会那晚起，身旁总有一人共赏月色。' : '一路独行，把思念折成了纸鹤。',
  ]
  if (s.thoughts.length) lines.push('曾写道「' + s.thoughts[s.thoughts.length - 1].line + '」')
  return { verdict, lines, avg, points }
}
function memorial(s, id) {
  return {
    id,
    name: s.name,
    seed: s.seed,
    region: s.region,
    age: s.age,
    job: s.job,
    coins: s.coins,
    years: s.years.slice(),
    scene: sceneModel(s),
    bio: biography(s),
    entries: s.log.filter((l) => l.major),
    double: false,
  }
}
function archive(state, s) {
  const record = memorial(s, ++state.livesDone)
  state.archive.unshift(record)
  state.archive.length = Math.min(50, state.archive.length)
  state.best = Math.max(state.best, record.bio.points)
  state.live = null
  return record
}
module.exports = {
  newLife,
  advance,
  choose,
  begin,
  sceneModel,
  biography,
  memorial,
  archive,
  stats,
  labels,
  focuses,
  focusHint,
  talents,
}
