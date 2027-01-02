// 人丁权重只用于本手账。地貌决定景色，也影响初生禀赋。
const lands = ['hills', 'water-town', 'highland', 'grassland', 'karst', 'coast', 'plateau']
function regions(rows) {
  return rows.map(([name, town, weight], i) => ({ name, town, weight, land: lands[i % 7], affinity: i % 4 }))
}
const realms = regions([
  ['栖霞环', '眠鹿渡', 146],
  ['镜羽湾', '落星坞', 124],
  ['烛龙岭', '浮灯乡', 107],
  ['银穗原', '绒云集', 92],
  ['琉光洞天', '小萤埠', 84],
  ['鲸歌屿', '雾帆港', 75],
  ['丹鹤境', '折虹台', 66],
  ['枕月森', '翡翠巢', 62],
  ['澄梦泽', '莲铃岸', 57],
  ['鸣砂巅', '风匣屋', 51],
  ['驳云甸', '听雷堡', 47],
  ['岚晶窟', '千灯阶', 43],
  ['赤潮弧', '星螺洲', 38],
  ['绛雪庭', '白羽庐', 34],
  ['灵枝丘', '果眠庄', 29],
  ['虹鲤池', '水镜墟', 25],
  ['鹊影崖', '织梦坊', 19],
  ['曙芒野', '日轮栈', 12],
])
const towns = regions([
  ['云缬郡', '纱月城', 135],
  ['藕灯郡', '系舟城', 118],
  ['赤霄郡', '衔火城', 102],
  ['风籽郡', '牧羽城', 91],
  ['银盏郡', '织银城', 80],
  ['星涡郡', '双鲸城', 70],
  ['松露郡', '飞松城', 61],
  ['鹿笙郡', '叶哨城', 52],
  ['折波郡', '烟绡城', 42],
  ['暮萤郡', '月窖城', 36],
  ['青鸢郡', '纸翼城', 29],
  ['弦歌郡', '回音城', 18],
])
const modes = [
  { title: '星环七洲', unit: '邦域', list: realms },
  { title: '云州十二郡', unit: '郡城', list: towns },
]
function distribution(mode) {
  const list = modes[mode].list,
    total = list.reduce((n, r) => n + r.weight, 0)
  return list.map((r) => ({ ...r, percent: ((100 * r.weight) / total).toFixed(2) + '%' }))
}
function draw(mode, roll) {
  const list = modes[mode].list
  let point = roll * list.reduce((sum, r) => sum + r.weight, 0)
  return list.find((r) => (point -= r.weight) < 0) || list[list.length - 1]
}
module.exports = { modes, distribution, draw }
