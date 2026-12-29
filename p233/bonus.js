// Apply identical starting bonuses on reroll. No RNG calls.
function apply(s, gifts) {
  if (!gifts) return
  s.opt.gifts = gifts
  if (gifts & 1) {
    s.health = Math.min(100, s.health + 8)
    s.happiness = Math.min(100, s.happiness + 8)
    s.knowledge += 8
  }
}
function explore(s, offer, option) {
  if (!(s.opt.gifts & 2) || s.age !== 8) return
  offer(
    s,
    'starLetter',
    '隐藏高光 · 来自星空的信',
    '你画下的夜空被选入了一本儿童星图。编辑给你留了一页空白，你想用它做什么？',
    [
      option('为家乡的星星画一张地图', { knowledge: 12, happiness: 4 }, '学识 +12 · 幸福 +4'),
      option('邀小伙伴们写下各自的愿望', { relations: 12, happiness: 6 }, '人脉 +12 · 幸福 +6'),
    ],
  )
}
module.exports = { apply, explore }
