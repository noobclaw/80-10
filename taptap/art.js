const Scene = require('../assets/scripts/Scene')
const { heat } = require('../assets/scripts/Moments')
const { distribution } = require('./data-fantasy')
const serif = '"Songti SC","STSong","Noto Serif CJK SC",serif'
function fit(c, w, h) {
  const scale = Math.max(2, window.devicePixelRatio || 1)
  c.width = Math.round(w * scale)
  c.height = Math.round(h * scale)
  const g = c.getContext('2d')
  g.scale(scale, scale)
  return g
}
function star(g, x, y, r, color) {
  g.fillStyle = color
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      d = i % 2 ? r * 0.27 : r
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  g.fill()
}
function cover(c, mode) {
  const g = fit(c, 390, 190)
  const disc = (x, y, r, color) => {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  const path = (d, color) => {
    g.fillStyle = color
    g.fill(new Path2D(d))
  }
  const grad = g.createLinearGradient(0, 0, 0, 185)
  grad.addColorStop(0, '#f9efda00')
  grad.addColorStop(0.78, '#f9dfaa')
  grad.addColorStop(1, '#f6e4bf')
  g.fillStyle = grad
  g.fillRect(0, 0, 390, 190)
  disc(325, 72, 33, mode ? '#d9ad68' : '#df8154')
  disc(325, 72, 29, mode ? '#ffe7a2' : '#ee9761')
  g.strokeStyle = '#b68d505e'
  g.lineWidth = 0.8
  for (const r of [106, 112, 159]) {
    g.beginPath()
    g.arc(195, 131, r, 0, Math.PI * 2)
    g.stroke()
  }
  for (let i = 0; i < 21; i++) star(g, (i * 57 + 9) % 385, (i * 31) % 110, 1 + (i % 4), '#ba884b')
  for (let i = 0; i < 3; i++) {
    g.beginPath()
    g.moveTo(0, 180)
    for (let x = 0; x <= 390; x += 2) {
      const y =
        112 +
        i * 22 +
        Math.sin(x * 0.09 + i * 4) * 6 +
        Math.cos(x * 0.023 + i) * 9 +
        Math.sin(x * 0.32) * 2 +
        18 * Math.sin(x * 0.009) -
        Math.abs(195 - x) * 0.12
      g.lineTo(x, y)
    }
    g.lineTo(390, 183)
    g.fillStyle = ['#bbc1a7', '#789f91', '#376965'][i]
    g.fill()
    g.fillStyle = '#fff1cb99'
    for (let j = 0; j < 19; j++) g.fillRect((j * 61) % 390, 100 + i * 27 + (j % 6) * 3, 10 + j * 3, 1)
  }
  function tower(x, y, k) {
    g.save()
    g.translate(x, y)
    g.scale(k, k)
    path('M-48 14L-31 6L-18 4L-14 -2L17 -3L25 4L37 6L56 19H-43Z', '#284f4e')
    for (let j = 0; j < 4; j++) {
      g.fillStyle = '#254e4c'
      g.fillRect(-10 + j, -14, 20 - 2 * j, 16)
      g.fillStyle = '#edba76'
      for (let a = -1; a <= 1; a++) g.fillRect(a * 4 - 1, -9, 2, 5)
      path('M-21 -16Q-15 -10 -2 -21L0 -25L2 -21Q15 -10 21 -16L17 -11H-17Z', '#234b49')
      g.translate(0, -14)
      g.scale(0.88, 1)
    }
    g.restore()
  }
  tower(mode ? 326 : 54, 137, 0.96)
  tower(mode ? 56 : 351, 133, 0.55)
  path('M0 151Q56 139 129 159T240 150Q328 127 390 145V190H0Z', '#eed8ae')
  path(
    'M0 147Q94 139 145 156Q48 147 10 166L0 169ZM390 125Q343 133 328 143L252 154Q360 143 390 157Z',
    '#214c4b',
  )
  for (let i = 0; i < 76; i++) {
    g.fillStyle = i % 3 ? '#fff2d4' : '#be905b'
    g.fillRect((i * 71) % 390, 151 + ((i * 13) % 34), (i % 19) + 4, 0.8)
  }
  path('M175 158L210 158L201 162L183 162Z M193 157L193 133L181 155Z', '#9d3c27')
  path('M195 155L195 137L203 153Z', '#fffae5')
  for (let i = 0; i < 4; i++) {
    const x = 282 + i * 12,
      y = 106 - i * 7
    g.strokeStyle = '#614636'
    g.stroke(new Path2D(`M${x} ${y}q4 0 5 3q2 -4 6 -4`))
  }
}
function chart(mode) {
  const list = distribution(mode)
  return list
    .slice(0, 6)
    .map(
      (r, i) =>
        `<div class="bar"><small>0${i + 1}</small><b>${r.name}</b><span><i style="width:${(100 * r.weight) / list[0].weight}%"></i></span><strong>${r.percent}</strong></div>`,
    )
    .join('')
}
function paint(g, model, seed, w, h) {
  g.save()
  g.scale(w / 360, h / 126)
  const colors = {
    '#B5A497': '#80a69b',
    '#FCE8C5': '#f9ebcb',
    '#FBE3BA': '#ffe6b6',
    '#E6D5B8': '#c2c995',
    '#59636E': '#33605d',
  }
  for (const o of Scene.paint(model, 126, seed).ops) {
    g.beginPath()
    if (o.t === 'r') g.rect(o.x, o.y, o.w, o.h)
    else if (o.t === 'c') g.arc(o.x, o.y, o.r, 0, Math.PI * 2)
    else {
      g.moveTo(o.pts[0], o.pts[1])
      for (let i = 2; i < o.pts.length; i += 2) g.lineTo(o.pts[i], o.pts[i + 1])
      if (o.close) g.closePath()
    }
    if (o.fill) {
      g.fillStyle = colors[o.fill] || o.fill
      g.fill()
    }
    if (o.stroke) {
      g.lineWidth = o.lw
      g.strokeStyle = o.stroke
      g.stroke()
    }
  }
  for (let i = 0; i < 15; i++)
    star(g, ((i * 97 + seed) % 350) + 5, ((i * 37) % 46) + 6, (i % 3) + 1, '#fffce2')
  g.restore()
}
function scene(c, model, seed) {
  c.width = 720
  c.height = 252
  paint(c.getContext('2d'), model, seed, c.width, c.height)
}
function grid(g, years, x, y, size) {
  for (let i = 0; i < 100; i++) {
    g.fillStyle = i < years.length ? heat(years[i]) : '#e7dbc2'
    g.fillRect(x + (i % 20) * size, y + Math.floor(i / 20) * size, size * 0.84, size * 0.84)
  }
}
function heatGrid(c, years) {
  grid(fit(c, 320, 80), years, 1, 1, 16)
}
function poster(r, gold) {
  const c = document.createElement('canvas')
  c.width = 1080
  c.height = 1350
  const g = c.getContext('2d')
  g.fillStyle = '#fbefd6'
  g.fillRect(0, 0, 1080, 1350)
  for (let i = 0; i < 12345; i++) {
    g.fillStyle = '#9d713514'
    g.fillRect((i * 149) % 1080, (i * 371) % 1350, 3, 2)
  }
  g.strokeStyle = gold ? '#bd8627' : '#48766c'
  for (const [x, width] of [
    [32, 12],
    [52, 2],
  ]) {
    g.lineWidth = width
    g.strokeRect(x, x, 1080 - 2 * x, 1350 - 2 * x)
  }
  for (const x of [56, 1024]) for (const y of [56, 1294]) star(g, x, y, 32, g.strokeStyle)
  function line(text, y, size, color = '#372c25') {
    g.textAlign = 'center'
    g.font = 'bold ' + size + 'px ' + serif
    g.fillStyle = color
    g.fillText(text, 540, y, 914)
  }
  line(gold ? '✦ 烫金手账人生档案' : '浮世手账 · 重开人生', 132, 42, g.strokeStyle)
  line(r.bio.verdict, 238, 72, '#943d2a')
  g.save()
  g.translate(90, 283)
  paint(g, r.scene, r.seed, 900, 315)
  g.restore()
  line(r.name + '  ·  ' + r.region.name + '  ·  ' + r.job + '  ·  ' + r.age + ' 岁', 683, 44)
  line(r.bio.lines[1], 757, 34)
  line('百年人生格    ·    每一格，都是一载光阴', 850, 34, '#34665c')
  grid(g, r.years, 101, 898, 44)
  line(
    '星币 ' + r.coins + '    ·    幸福 ' + r.bio.avg + '    ·    星印 ' + r.bio.points * (r.double ? 2 : 1),
    1205,
    41,
  )
  line(gold ? '浮世手账 · 重开人生' : '第 ' + r.id + ' 卷   ✦   星落成章', 1262, 28, '#995128')
  return c.toDataURL('image/png')
}
module.exports = { cover, chart, scene, heatGrid, poster }
