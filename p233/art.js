const E = require('./Engine.js'),
  Scene = require('./Scene.js'),
  Moments = require('./Moments.js')
const ink = '#3A312A',
  paper = '#F7EFE1',
  red = '#C94A29',
  teal = '#739C9D',
  muted = '#74675B'
function paint(g, model, seed, w, h) {
  const k = w / Scene.WIDTH
  g.save()
  g.beginPath()
  g.rect(0, 0, w, h)
  g.clip()
  g.scale(k, k)
  g.lineJoin = 'round'
  g.lineCap = 'round'
  for (const o of Scene.paint(model, h / k, seed).ops) {
    g.beginPath()
    if (o.t === 'r') g.rect(o.x, o.y, o.w, o.h)
    else if (o.t === 'c') g.arc(o.x, o.y, o.r, 0, 2 * Math.PI)
    else {
      g.moveTo(o.pts[0], o.pts[1])
      for (let i = 2; i < o.pts.length; i += 2) g.lineTo(o.pts[i], o.pts[i + 1])
      if (o.close) g.closePath()
    }
    if (o.fill) {
      g.fillStyle = o.fill
      g.fill()
    }
    if (o.stroke) {
      g.lineWidth = o.lw
      g.strokeStyle = o.stroke
      g.stroke()
    }
  }
  g.restore()
}
function fit(c, w, h) {
  const d = Math.min(3, window.devicePixelRatio || 1)
  c.width = Math.round(c.clientWidth * d)
  c.height = Math.round((c.width * h) / w)
  const g = c.getContext('2d')
  g.scale(c.width / w, c.height / h)
  return g
}
function scene(c, s, h = 132) {
  paint(fit(c, 360, h), s.mode === 'result' ? E.summary(s).card : E.sceneModel(s), s.seed0, 360, h)
}
function distribution(c, rows, china, tr) {
  const g = fit(c, 360, 200)
  const page = document.createElement('canvas')
  page.width = c.width
  page.height = c.height
  const serif = '"Songti SC","Noto Serif CJK SC",serif'
  const labels = rows.slice(0, 6)
  const stars = []
  g.textBaseline = 'middle'
  const text = (value, x, y, font, color, align = 'left') => {
    g.font = font
    g.fillStyle = color
    g.textAlign = align
    g.fillText(tr(value), x, y)
  }
  const wash = g.createLinearGradient(0, 0, 360, 200)
  wash.addColorStop(0, '#f9efd9')
  wash.addColorStop(0.5, '#fffaf0')
  wash.addColorStop(1, '#f7ecd6')
  g.fillStyle = wash
  g.fillRect(0, 0, 360, 200)
  g.fillStyle = '#bd553d46'
  g.fillRect(28, 0, 0.8, 200)
  g.fillStyle = '#739c9d52'
  for (let i = 0; i <= 6; i++) g.fillRect(0, 30 + 24 * i, 360, 0.7)
  text('✦', 14, 16, '15px serif', red, 'center')
  text('出生概率前六名', 37, 16, 'bold 14px ' + serif, '#375f59')
  g.save()
  g.translate(309, 15)
  g.rotate(-0.035)
  g.strokeStyle = red
  g.lineWidth = 1.4
  g.strokeRect(-39, -11, 78, 22)
  g.lineWidth = 0.5
  g.strokeRect(-37, -9, 74, 18)
  text((china ? '中国 ' : '世界 ') + rows.length, 0, 0.5, 'bold 13px ' + serif, '#aa391e', 'center')
  g.restore()

  labels.forEach(({ name, weight, percent }, i) => {
    const y = 42 + i * 24
    const width = (158 * weight) / labels[0].weight
    const accent = i === 0 ? red : teal
    text('0' + (i + 1), 14, y, 'bold 12px Georgia,serif', i ? muted : red, 'center')
    text(name, 37, y, '600 14px ' + serif, ink)
    g.fillStyle = '#e9e0d0'
    g.fillRect(116, y - 4, 158, 8)
    g.fillStyle = accent
    g.fillRect(116, y - 4, width, 8)
    g.fillStyle = '#fff6e550'
    g.fillRect(116, y - 3, width, 1)
    stars.push({ x: 116 + width, y, accent })
    text(percent, 350, y, 'bold 14px Arial,sans-serif', i ? '#305955' : '#ac3b20', 'right')
  })
  text('按真实人口权重抽取 · 其余地区见完整概率榜', 189, 187, '12px ' + serif, '#665542', 'center')
  page.getContext('2d').drawImage(c, 0, 0)
  return (t) => {
    g.drawImage(page, 0, 0, 360, 200)
    stars.forEach(({ x, y, accent }, i) => {
      const pulse = (1 + Math.sin(t * 0.0025 - i * 0.65)) / 2
      g.save()
      g.shadowColor = accent
      g.shadowBlur = (2 + 4 * pulse) * c.width / 360
      text('✦', x, y, (13 + 2 * pulse) + 'px serif', '#fff9df', 'center')
      g.restore()
    })
  }
}
function heat(g, s, x, y, w) {
  const step = w / 10
  for (let i = 0; i < 100; i++) {
    const v = (s.years || [])[i]
    g.fillStyle = v == null ? '#E5D9C5' : Moments.heat(v)
    g.fillRect(x + (i % 10) * step, y + Math.floor(i / 10) * step, step * 0.83, step * 0.83)
  }
}
function grid(c, s) {
  heat(fit(c, 200, 200), s, 0, 0, 200)
}
function poster(s, verse, tag, tr, gold) {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const g = c.getContext('2d'),
    m = E.summary(s)
  function label(v, x, y, size, color = ink, width = 900, bold = false) {
    g.font = (bold ? 'bold ' : '') + size + 'px "Songti SC","Noto Serif CJK SC",serif'
    g.fillStyle = color
    g.fillText(tr(String(v)), x, y, width)
  }
  function line(y) {
    g.fillStyle = '#D5C09D'
    g.fillRect(86, y, 908, 2)
  }
  g.fillStyle = paper
  g.fillRect(0, 0, 1080, 1350)
  g.fillStyle = '#E5D9C5'
  for (let i = 1; i < 4600; i++) g.fillRect((i * 137) % 1080, (i * 311) % 1350, (i % 4) + 1, 1)
  g.strokeStyle = '#A78D6A'
  g.lineWidth = 3
  g.strokeRect(36, 36, 1008, 1278)
  g.lineWidth = 1
  g.strokeRect(47, 47, 986, 1256)
  if (gold) {
    const foil = g.createLinearGradient(0, 0, 1080, 1350)
    ;['#825111', '#f6d486', '#af7222', '#fff1ab', '#ac7019'].forEach((v, i) => foil.addColorStop(i / 4, v))
    g.strokeStyle = '#483021'
    g.lineWidth = 64
    g.strokeRect(0, 0, 1080, 1350)
    g.strokeStyle = foil
    g.lineWidth = 12
    g.strokeRect(23, 23, 1034, 1304)
    for (const x of [55, 1025])
      for (const y of [55, 1295]) {
        g.save()
        g.translate(x, y)
        g.rotate(Math.PI / 4)
        g.fillStyle = '#b47a22'
        g.fillRect(-16, -16, 32, 32)
        g.fillStyle = '#fff0ad'
        g.fillRect(-7, -7, 14, 14)
        g.restore()
      }
    g.fillStyle = foil
    g.fillRect(86, 651, 908, 10)
    g.fillStyle = '#543825'
    g.fillRect(73, 69, 420, 78)
    g.strokeStyle = foil
    g.lineWidth = 3
    g.strokeRect(80, 76, 406, 64)
  }
  const forecast = s.mode === 'birth',
    D = require('./Data.js')
  const total = (s.cn ? D.china : D.countries).reduce((sum, v) => sum + v.b, 0)
  const odds = (100 * E.birthArea(s).b) / total
  const rarity = odds < 0.01 ? '<0.01%' : odds.toFixed(2) + '%'
  const temperament = { warm: '小太阳', driven: '追风少年', curious: '十万个为什么', lively: '快乐发动机' }[
    s.temper
  ]
  const title = forecast
    ? temperament
    : s.age >= 100
      ? '世纪见证人'
      : m.moved
        ? '远方收藏家'
        : m.jobs.length >= 3
          ? '斜杠人生家'
          : m.grandchildren
            ? '家族故事王'
            : s.knowledge >= 75
              ? '终身好奇家'
              : temperament
  const milestones = [
    s.schoolYears >= 12,
    m.jobs.length > 0,
    m.partnered,
    s.children > 0,
    m.house,
    m.moved,
    s.age >= 80,
  ].filter(Boolean).length
  const wealth = Math.round(s.assets)
  const metrics = forecast
    ? [
        ['当地预期寿命', m.le ? m.le + ' 岁' : '暂无'],
        ['家庭收入', '第 ' + s.quintile + ' 档'],
        ['初始幸福', s.happiness],
        ['出生地概率', rarity],
      ]
    : [
        ['享年', s.age + ' 岁'],
        ['资产 · 国际元', Math.abs(wealth) >= 10000 ? (wealth / 10000).toFixed(1) + ' 万' : wealth],
        ['成就数', milestones + ' / 7'],
        ['出生地概率', rarity],
      ]
  label(
    forecast ? '今 日 出 生 预 测' : gold ? '✦ 烫金手账人生档案' : '人 生 战 报',
    96,
    122,
    36,
    gold ? '#ffe29b' : red,
    400,
    true,
  )
  g.textAlign = 'right'
  label(
    '人生手账   /   ' + m.year + (forecast ? ' 年出生' : ' — ' + (m.year + m.age)),
    994,
    122,
    30,
    muted,
    422,
  )
  g.textAlign = 'left'
  g.save()
  g.translate(86, 164)
  paint(g, forecast ? E.sceneModel(s) : m.card, s.seed0, 908, 317)
  g.restore()
  label(s.name, 86, 563, 64, ink, 545, true)
  g.save()
  g.translate(688, 551)
  g.rotate(-0.052)
  g.strokeStyle = red
  g.lineWidth = 3
  g.strokeRect(-4, -49, 304, 69)
  g.textAlign = 'center'
  label(title, 148, 0, 36, red, 277, true)
  g.restore()
  label(
    m.bornName +
      '出生  ·  ' +
      s.sex +
      '  ·  ' +
      (forecast
        ? (s.urban ? '城镇' : '乡村') + '家庭  ·  ' + (s.siblings ? '家有兄姐' : '家中老大')
        : m.edu + '  ·  ' + (m.lastJob || m.headline)),
    86,
    622,
    34,
    ink,
    906,
  )
  line(657)
  g.textAlign = 'center'
  metrics.forEach(([name, value], i) => {
    const x = 194 + i * 231
    g.fillStyle = i % 2 ? '#e5ebe0' : '#f3e1c1'
    g.fillRect(x - 108, 688, 216, 144)
    label(name, x, 736, 28, muted, 200)
    label(value, x, 800, 44, i % 2 ? '#285b56' : '#9f371e', 198, true)
  })
  g.textAlign = 'left'
  if (forecast) {
    label('「 写给未来的我 」', 77, 924, 36, red, 600, true)
    label(s.history[0].text.split('。')[0] + '。', 86, 1004, 35)
    label('如果能从这里重新开始，你想成为什么样的人？', 86, 1063, 35)
    label('今日出生预测  /  模拟结果仅供娱乐', 86, 1146, 27, muted)
  } else {
    heat(g, s, 86, 880, 244)
    label('百年人生格  ·  一格一年', 86, 1162, 24, muted, 244)
    label('「 人生判词 」', 370, 910, 32, red, 290, true)
    if (tag) label('✦ ' + tag, 695, 910, 29, '#386460', 292, true)
    const chars = Array.from(verse)
    let y = 971
    while (chars.length && y < 1170) {
      const n = /[。，！？、」]/.test(chars[18] || '') ? 19 : 18
      label(chars.splice(0, n).join(''), 383, y, 33, ink, 606)
      y += 47
    }
  }
  line(1191)
  label('80亿分之10 · 人生手账', 86, 1258, 37, red, 522, true)
  g.textAlign = 'right'
  label('一生一印   /   ' + String(s.seed0).slice(-6), 994, 1258, 28, muted, 360)
  return c
}
module.exports = { scene, distribution, grid, poster }
